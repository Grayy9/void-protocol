# 持续作战输入的来源所有权

2026-12-06。延续用户要求的模块化管理，计划为 v1.5.11。审计报告 `.planning/post-reload-2026-12-06/audit.md` 的生产入口探针和 30 项定向回归表明现有行为正常，本轮是所有权重构，不宣称修复已观察到的游戏错误。

## 目标与边界

当前入口分别持有键盘 Set、触屏 Map、鼠标开火标志，以及合并后的 keys/shooting。它们由多个事件入口修改，六类生命周期负责清理。将来源和合并规则交给一个独立实例，入口继续决定何时接受输入、何时触发动作、何时中断以及如何操作浏览器捕获。已有 keyboard 模块保留按键路由，look 模块保留指向手势；不能把这些职责合并成通用输入框架。

原生 JS/Canvas/ESM、Node>=20、零第三方依赖，两角色六战区，无新手训练。保留当前隔离工作树，禁止读取、修改、提交或发布无关未跟踪 `sites/`。不增加后台服务、网络接口、事件总线、状态框架、游戏计时边界或输入过滤政策。保留鼠标右键瞄准/挂钩、所有键鼠/触屏入口、声音与玩法。controller 负责独立验证、普通 GitHub main 推送、精确提交 CI 和现有 owner-private Site；平台网络失败时保留待发布记录，不虚构闭环。

## 模块接口

新增无导入的 `dist/platform/combat-holds.js`，导出 `createCombatHolds()`。每个实例私有持有来源和合并值，不访问 DOM、浏览器全局、时钟、随机数、动作或游戏状态。

- `holdKey(code)` / `releaseKey(code)`：设置/释放一个键盘来源并重算该 code 的 OR 合并值。保持原有 code 真值政策，不新加白名单；释放后允许保留 false 属性。
- `setMouseFire(pressed)`：设置鼠标开火来源并重算开火 OR 值；入口传入原有布尔值。
- `beginTouch(source,pointerId,binding)`：source 为不透明身份（入口传按钮），binding 为显式 `{key:code}` 或 `{fire:true}`。已存在该 source 时返回 false，不替换拥有者；否则捕获该次绑定和 pointerId、更新相应合并值并返回 true。模块不读取 source.dataset 或其他 DOM 属性。独立按钮即使映射同一方向也各自拥有手指。
- `endTouch(source,pointerId)`：只有 source 和 pointerId 都匹配才能删除并重算，成功返回 true；错误或已结束的来源返回 false，无变化。重复 up/cancel/lostpointercapture 无效果。
- `clear()`：同时清除键盘、触屏、鼠标和合并值，返回此前的 `[source,pointerId]` 数组供入口释放捕获；重复 clear 返回空数组。清除必须在任何浏览器 releasePointerCapture 前完成，避免同步捕获丢失回调重新操作旧来源。
- 只读 getter `keys` 返回当前合并 map，`shooting` 返回当前合并布尔值。map 借用于本次同步读取，clear 可以更换 map；入口不得跨清理缓存。getter 本身不写状态。外部生产代码不得修改 map 或另外持有可写镜像。

同一方向为 keyboard OR 所有对应触屏按钮；开火为 mouse OR 任一 fire 触屏来源。移动和开火互不影响。两实例完全独立。保留已有代码对合法按键/指针的假设，不引入通用输入规范化。

## 入口适配

入口只持有一个 combatHolds，移除独立的 keys/shooting/keyboardHolds/touchHolds/mouseShooting 和重复合并函数。键盘回调调用 holdKey/releaseKey；鼠标原位置 setMouseFire 后立即 fire，释放/离开画布原位置只清鼠标来源；瞄准和 look 清理不移动。移动、闪避方向、持续开火及 forecast 的现有使用点读取实例当前 getter。forecast 的 shooting 仍为普通布尔值，movement 仍收普通 map，其模块和数值接口不变。

bindTouchHold 保留 playing 门槛、preventDefault、setPointerCapture 及三个结束处理器；用 beginTouch/endTouch 的结果接受或拒绝，同一次接受的触屏 fire 在原动作入口只调用一次。移动按钮传入 dataset 的 code，开火按钮传 fire 绑定；新模块不调用 fire。已持有/错误指针/非作战 press 不捕获且不重复触发动作。clearCombatInput 薄包装仍在原生命周期调用，先清实例并保存旧触屏记录，再清 aiming/look，然后按旧记录释放捕获；同步旧捕获回调不可影响刚清理的状态。

不改变 keyboard 的动作后 playing 复核；不改变暂停、详情、升级、启动/重启、死亡和返回菜单的接受门槛。blur 与 hidden 仍走现有 suspendRun。清理后旧 release 无法阻止新手指重新获得来源。

## 验收与迁移

原生测试先缺接口 RED，再 GREEN，覆盖 OR 合并的两种释放顺序、同方向不同按钮、冲刺、移动/开火独立、错误指针/重复开始结束、新指针重获、完整清理与捕获记录只返回一次、实例独立、只读查询和不新过滤 code。

保留 mixed-input/touch-buttons/input-interruptions/touch-controls 全部旧行为断言，以生产注册处理器补齐两角色×六生命周期矩阵、blur/hidden、捕获释放重入、即时动作和持续攻击节奏、拒绝输入无捕获无攻击，以及键盘动作后状态复核。测试必须保留实际移动距离、弹药、射速和闪避方向的数值断言，不能仅比较集合大小。VM 不模拟原生捕获顺序，不把 VM 结果冒充真实手机证据。

移除旧变量后仅机械迁移直接访问其闭包的 fixture；原生 forecast/movement snapshot 字段不改，不扩大 gameRuntime 导入器。实施前在 v1.5.10 稳定源码枚举所有遗留访问（包括新换弹持射测试），逐项列入最终 plan。以注册事件或实例接口替代旧测试赋值，保留旧断言的场景和数值。

最终执行定向回归、npm test、npm run check、范围空白检查、独立任务与整轮审查。controller 浏览器检查键盘移动/开火、中断后重新获取；若工具支持原生多指/混合输入才声称对应覆盖，否则记录设备限制并以生产入口自动化补足。无布局变化，不新增 CSS/HTML 控件。版本/README/架构/历史使用实际证据，当前远程门保持 pending，直至真实结果返回。

## 选择与风险

选择小型注入无关实例，避免在入口保留五个可写所有者；仅抽合并谓词不能统一生命周期清理。风险是缓存旧 map、只清输出未清来源、捕获释放重入和重复即时 fire。原生状态测试、原入口数值回归和独立审查分别约束。模块化改善可测试性，不声称性能提升。
