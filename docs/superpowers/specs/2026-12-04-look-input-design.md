# 视角输入边界设计

2026-12-04。承接完整架构清单和 `.planning/look-input-2026-12-04/audit.md`，继续用户授权的自主模块化与 Subagent-driven 执行。此次目标是让鼠标、触屏与未锁定时的边缘转向拥有一致、可独立验证的所有权，同时保持现有战斗顺序。

## 目标与取舍

新增 `dist/platform/look.js`，私有持有边缘坐标和当前视角手指；入口只提供当前作战状态、锁定状态、灵敏度和角度读写。原生鼠标、触屏移动仍立即改变当前玩家角度，让紧随其后的攻击使用新朝向。边缘转向只在既有模拟步骤中提交；碰撞预测可以重复计算而不消耗任何输入。

这是控制器选择的行为保持型拆分。保留原生 JS/Canvas、Node>=20、无第三方依赖、双角色和六战区；不增加训练、网络 API、账号或数据服务。不修改不相关 `sites/`，不读取其内容。v1.5.4 本地服务模块保持不变。版本为1.5.5，既有 GitHub 与 owner-private Site 延续原发布方式。

不引入输入总线或通用相机框架。锁定请求、错误提示、暂停/生命周期、事件注册、触屏按钮捕获、按住来源合并、攻击、移动和时间推进仍由 `game.js` 编排。对缺失或非有限原生 movementX/Y 的兼容修复，以及零尺寸视口政策均不是这次拆分的行为变更；下面明确保留当前算法。

## 模块契约

```js
createLookInput({
  canvas,
  getState,          // () => 当前状态字符串
  isPointerLocked,   // () => Boolean(document.pointerLockElement)
  getSensitivity,    // () => 当前实时倍率
  readAngles,        // () => 当前玩家 {yaw,pitch}
  writeAngles,       // (angles, {centerAim}) => 同步更新当前玩家角度
})
// 返回 mousemove, touchstart, touchmove, touchend, clearEdge, clear,
// previewAngles(angles, dt, {width,height}) => 新 {yaw,pitch}
```

工厂不导入浏览器全局、规则或表现模块，不自行注册事件、存储设置或读取时钟。每个实例状态独立。读写回调每次指向当前玩家，不能因重新部署更换 player 而继续写旧对象。写入只更新 yaw/pitch，不能替换 player。`centerAim:true` 仅用于已接受的鼠标移动；触屏为false。

### 即时鼠标

- 非playing时不修改角度、准心或边缘状态。
- 未锁定且 target 存在又不是canvas时，清边缘并返回；target缺失仍接受。
- 未锁定且 clientX/clientY 都有限时记录边缘坐标，否则清边缘；锁定移动也清边缘。
- yaw增加movementX × .0024 × 实时灵敏度；pitch减少movementY × .002 × 实时灵敏度，限制[-.8,.8]。不要额外默认或规范化原生delta。
- 接受的零移动也将准心置(.5,.5)。锁定使用任意 truthy pointerLockElement，而非强制等于canvas。

### 触屏手势

- playing且尚无手势时，changedTouches[0]建立id和起点；空列表无操作。
- 只在playing且changedTouches含当前id时更新：yaw增加横移 × .006 × 灵敏度，pitch减少纵移 × .004 × 灵敏度，同样限制[-.8,.8]；更新该手指原点，然后preventDefault一次。不重置准心。
- 第二手指不能接管；不相关移动、结束或取消不能释放当前手势。
- matching touchend/touchcancel在任何状态都可释放。下一次手势从新起点开始；不能自动继承第二手指。
- clearEdge只清边缘；clear同时清边缘和手势。锁定/离开画布保留触屏手势，完整状态切换仍走clearCombatInput。

### 只读边缘投影

`previewAngles`复制给定yaw/pitch。当有边缘位置且当前未锁定时，对每轴使用48 CSS像素边带：v<48时为-min(1,(48-v)/48)，否则v>size-48时为min(1,(v-size+48)/48)，否则0；yaw增加横轴 × dt × 1.8 × 灵敏度，pitch减少纵轴 × dt × 1.3 × 灵敏度并限制[-.8,.8]。按调用传入的当前CSS宽高与实时锁定/灵敏度计算。零或小于96尺寸时保留先判断前缘的既有优先级。

无活动边缘或锁定时原样返回角度，即使原pitch超出范围也不额外clamp。投影不修改输入angles、手势原点或内部边缘，不调用writeAngles，不读取状态以另加playing守卫；相同参数重复调用得到相同结果。

## 入口接线与顺序

入口在可能触发clear/lock/start之前创建实例。替换全部edgeLook/touchPos访问，不保留全局调试镜像。现有openDetails/showUpgrades/pause开头清边缘保持原位置，特别是pause守卫前的清除。lock在coarse early return前清边缘。clearCombatInput清所有手势，再按原顺序释放捕获的按钮。mouseleave保留mouseShooting/aiming处理并仅清边缘。

原有mousemove和canvas touch监听器使用模块handler；touchstart的passive:true、touchmove的passive:false，以及touchend/cancel共用释放handler保持明确。pointerlockchange/error、mousedown/up、contextmenu、blur/visibility和按钮处理不迁入新模块。

`lookStep(dt)`保留为复制player并合并previewAngles的薄包装。`nextCombatStep`内运动预测和`updateStep`内一次提交的位置不变；不向RAF或事件队列挪动边缘积分。此顺序是碰撞与斩弹正确性的必要条件。

## 验收与证据

原生import测试验证模块无浏览器依赖、即时角度/两端clamp、实时灵敏度、目标过滤、有限client坐标、锁定抑制、零移动准心、单手指归属、清除差异和实例隔离。对边带边界、越界饱和、当前宽高、零/小尺寸做数值表；重复不同dt投影后一次提交应与直接一次提交一致，且没有写回回调。

保留既有测试断言；`tests/game.test.js`与`tests/swept-parry.test.js`直接写edgeLook的设置迁为已注册mousemove事件，并以角度/状态/完整帧/一次斩弹等可见结果断言，不暴露调试setter。加强实际入口的重复预测不影响最终旋转/移动、blur/hidden清除、coarse锁定请求清边缘但保留手指的测试。必要时仅以可选注入扩展VM的coarse环境和监听器选项记录，不改变默认运行时契约。

执行定向输入、帧推进和斩弹测试，再全量npm test、npm run check和范围空白检查。控制器检查实际浏览器ESM启动、开始/暂停/返回/双角色路径；能用原生鼠标时检查视角和居中准心。不能操作的原生PointerLock、手机硬件和长局性能明确列为未验证。远程交付记录最终main、对应CI、私人Site源码与部署，不把本地断言当成远程成功。
