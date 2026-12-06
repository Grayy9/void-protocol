# 精准换弹状态所有权设计

2026-12-06。延续现有项目的模块化优化。只读审计没有发现新的可复现后端缺陷，因此本轮不增加服务或业务接口。当前精准换弹由入口的三个独立变量保存，动作与 HUD 重复定义 45%–65% 判定，倒计时和重置分散在生命周期中。本轮让这些计时规则归属一个可原生测试的小模块；这是维护性改进，不声称修复已出现的换弹错误。

## 范围与职责

执行恢复说明：v1.5.9 已普通推送至 GitHub main，精确提交 CI 通过，私人站点源码也已同步；部署包上传被平台网络错误阻断。该发布门仍待完成并保留实际失败证据。本轮允许先进行独立的本地模块实现和审查，不将源码同步冒充已发布；v1.5.9 历史只记录真实状态，后续继续恢复私人发布。

版本 1.5.10，在 v1.5.9 发布后实施。原生 JS/Canvas/ESM、Node>=20、无第三方依赖，两角色六战区，无训练。禁止读取、修改、提交或发布无关未跟踪 `sites/`。保留所有玩法、键鼠触屏入口、声音、反馈、弹药与伤害政策。controller 负责现有 GitHub main 普通推送、精确提交 CI 和现有 owner-private Site。保留当前工作树。

新增平铺 `dist/reload.js`，不导入其他模块、DOM、平台、表现、入口、时钟或随机源。一个状态对象 `{remaining:0,duration:0,attempted:false}` 拥有倒计时、启动时捕获的时长和单次机会。接口：

- `createReload()` 返回独立空闲对象。
- `clearReload(state)` 将三个字段重置为空闲值。
- `beginReload(state,duration)`：已在装填（`remaining>0`）返回 false 且不写入；否则复制 duration 到 duration/remaining，attempted=false，返回 true。入口传入原有有效时长，不增加新的规范化、最短时长或延长政策。
- `reloadView(state)` 只读返回 `{progress,phase}`。progress 保留原式：duration>0 时 `max(0,min(1,1-remaining/duration))`，否则 0。remaining>0 时，attempted 优先得到 `missed`，否则 progress 在 `.45-1e-9` 至 `.65+1e-9` 的闭区间得到 `window`，其余 `waiting`；非活动为 `ready`。此处是窗口的唯一判定。
- `attemptReload(state)`：非活动或机会已用返回 `ignored` 且不写入；活动时查询同一个 reloadView，命中窗口则 clear 后返回 `precision`，否则只设置 attempted=true 并返回 `missed`。重复调用不能再次报告完成。
- `advanceReload(state,elapsedSeconds)`：非活动返回 `idle`；否则执行原有 `remaining=max(0,remaining-elapsedSeconds)`，归零时 clear 并返回 `complete`，未结束返回 `pending`。只消费入口原有有效时间，不改帧或预测预算，不新增输入规范化。

`game.js` 只持有一个 reloadState，移除可写的 reloading/reloadDuration/reloadAttempted 镜像。保留本地 clearReload 薄包装（将导入的清除函数别名），以及 reloadProgress 薄只读包装以便既有入口测试和武器帧继续使用。角色、作战状态、弹匣和备弹门槛仍由 doReload 保留；missed 才 sync，ignored 不产生效果。正常/精准完成由入口各调用一次原有弹药转移、对应音效、精准反馈和 sync。结束状态已由规则清除，不保留第二份计时器。

updateStep 在原倒计时位置调用 advanceReload；complete 立即完成弹药和效果，pending 更新原有武器提示。其前后原有顺序不变，暂停/详情/升级/死亡不推进。开局、开波、返回菜单仍在原位置清除状态。fire/Q 检查 remaining；战斗预测和武器表现的既有 `reloading` 数值字段只读取 reloadState.remaining，接口不变。renderWeaponGuidance 从同一次 reloadView 读取 progress/phase，不再复制窗口常量。没有新战斗边界、HUD 节拍、CSS 或布局变化。

## 验收

产品修改前记录当前精准换弹、实际入口与表现回归基线。先写原生接口测试观察缺失接口 RED，再实现状态模块及入口适配，保留所有旧断言。必要时只机械调整既有 VM 内部变量的赋值与读取到 reloadState；不得为让测试通过保留可写镜像。原生测试覆盖独立实例、全字段清除、启动时长捕获/活动中重启拒绝、只读进度裁剪、闭区间两端与 just-outside、浮点容差、早/晚/重复尝试、正常和精准完成、完成后继续推进不再完成。查询可接冻结对象。

实际入口测试保留空弹自动装填、低备弹/扩容、键盘 repeat、触屏/HUD、fire/Q 阻止、刃角色排除、非作战冻结、开局/开波/菜单清理，以及 `.4` 秒装填进行中把 stats.reloadTime 改为 1.45 后仍按原时长计算的既有断言。新增正常和精准完成各转移一次弹药、各触发一次对应音效/反馈的断言，含跨过正常结束点后的同帧余量；使用实际 SoundPlayer 注入设备计数或临时替换该实例的 play 观察调用，不以伪造函数重写装填行为。保持原有表现绘制基线与 forecast 数值单位。

必须另以真实 gameRuntime 覆盖入口的秒数适配与持射：隔离环境、补给、罐体、终端和危险敌人，步枪 ammo=12、reserve=40、reloadTime=.4、interval=.14，开始装填后 update(.38)，置 shooting=true 且 shotCD=0。nextCombatStep(.04) 应约为 .02（容差 1e-9），查询不改变状态；随后 update(.04) 跨结束点并消费余量，最终 ammo=29、reserve=22、shotCD 约为 .12。此用例不能用原生 forecast 的自造数值 snapshot 代替。

定向回归、npm test、npm run check、提交范围空白检查；独立任务及整轮审查。controller 复核 diff 的更新位置和界面节奏，实际浏览器普通装填、暂停/恢复及可实现的精准操作，无法可靠手动命中的精确时刻由实际入口测试证明，不能夸大浏览器证据。记录版本、架构、实现/控制器/远程证据的区别，补齐 v1.5.9 实际发布闭环。未经实测不声称手机硬件、长局或性能收益。

## 选择与代价

选择与 dodge/overdrive 类似的显式状态对象，消除三个写入所有者和重复窗口判定。只抽窗口谓词会留下分散的计时/清理所有权；事件总线或通用状态框架会扩大本轮范围。主要风险是完成效果重复、捕获时长被实时属性覆盖、原提交顺序移动及 VM 夹具漏迁移；上述原生状态测试、实际入口和双审查分别约束这些风险。
