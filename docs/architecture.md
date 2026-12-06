# VOID PROTOCOL v1.5.11 架构

项目是无第三方运行依赖的浏览器单人 Canvas 游戏。`dist/` 本身就是发布源文件，不需要打包或构建；Node.js 20 及以上用于本地静态服务、测试和检查工具。私人站点直接托管 `dist/`，无需 Node 服务。

## 所有权与依赖方向

```mermaid
flowchart TD
  HTML[dist/index.html] --> Game[game.js / 编排与战斗状态]
  Game --> Pref[platform/preferences.js]
  Game --> Keyboard[platform/keyboard.js]
  Game --> Holds[platform/combat-holds.js]
  Game --> Look[platform/look.js]
  Game --> Audio[platform/audio.js]
  Game --> World[presentation/world.js]
  Game --> Weapon[presentation/weapon.js]
  Game --> Forecast[combat-step.js / 只读战斗步预测]
  Game --> Reload[reload.js / 换弹计时与单次机会]
  Forecast --> Rules[combat.js 等底层规则]
  Game --> Helpers[平铺规则、绘制与 HUD 辅助模块]
  World --> Projection[presentation/projection.js]
  World --> Helpers
  Weapon --> Combo[combo.js]
  Helpers --> Rules[combat.js 等底层规则]
  Start[server.cjs / 启动] --> Static[server/static-server.cjs]
  Static --> Asset[server/asset-path.cjs]
  Static --> Validators[server/asset-validators.cjs]
  Static -. HTTP 只读文件 .-> HTML
```

`game.js` 是浏览器组合入口，拥有 DOM、输入监听器、输入接受门槛、Pointer Lock 请求及提示、失焦与页面生命周期、音效触发、帧循环、战斗时钟、菜单预览、震屏随机数以及实际作战状态。入口创建设置、键盘、持续作战来源、视角输入和音效播放器实例，注入所需的回调，并在每帧把当前值与对象引用交给表现层。`nextCombatStep` 每次用当前数值与数组引用调用 `forecastCombatStep(maxSeconds,snapshot,projectMovement,projectCharge)`；`update`、`updateStep` 继续负责战斗事件编排和每步提交。

`combat-step.js` 拥有只读事件候选、有限值与 `1e-8` 最小步长政策、接触分数到秒数的换算及移动收窄后的重算。snapshot 只借用本次同步查询的玩家、敌人、弹丸、资源、罐体、终端、环境与掩体对象，不缓存或写入。入口提供包含 `lookStep` 的 `playerMovement` 闭包与 `chargeStep` 投影，并通过 `nextRiftBoundary` 计算裂隙候选。查询依赖既有规则模块，不依赖平台、表现、DOM 或入口。终端预演只修改浅副本；同一弹丸的玩家与斩弹接触始终乘以该次原始轨迹时长。候选数组次序、活动吸引场 `1/240` 限步和追踪弹 `life>4` 转向条件保持原样，不增加普通攻击冷却或四秒阈值切片。

`loot.js` 导出共享的 `lootContact(item,from,to)`，通过 `sweepMovingCircle` 使用原有 1.35 米拾取半径。预测与入口的实际收集使用同一函数；资源奖励和收集先于伤害的提交顺序仍由入口负责。

`expansion.js` 的 `nextRiftBoundary(wave,warnings,cooldownSeconds)` 只查询裂隙事件的剩余时间。已有预警时取最早的有限爆炸时间，无预警时只在警报波次考虑下一轮倒计时。入口沿用战斗切片的有限值、最小步长及预算规则。帧跨过预警倒计时末尾时，有意增加一次切片，先提交到期时的位置，再由同一帧余量推进新预警。计时、锁定、HUD、声音和伤害仍由 `game.js` 按原顺序提交。这项对齐只覆盖裂隙的到期时刻。

暂停与死亡战报共用 `#overlay-dialog`，其阅读起点由入口的 `pause(dead=false)` 负责。只有通过既有状态守卫的成功转换，在标题、战报、按钮和可见性更新完毕后，将 `scrollTop` / `scrollLeft` 清零，再以 `focus({preventScroll:true})` 聚焦 `#overlay-title`。标题的 `tabindex="-1"` 允许程序聚焦并保持普通 Tab 顺序；拒绝的重复调用保留当前阅读位置与焦点。从详情回到先前暂停的作战仍走同一转换，不新增通用弹窗框架或键盘策略。

技能按钮文字由入口本地的 `renderSkillHud()` 单独拥有，只读取 `role` / `skillCD` 并写入 `#skill-button.textContent`。`sync()` 调用它，因此部署、波次整备、技能使用及资源收集等现有同步路径立即反映状态。通过既有守卫的 `pause` / `openDetails`，以及保留原有无守卫契约的 `showUpgrades`，在其他 HUD 快照旁调用它；被既有守卫拒绝的转换不重绘技能文字。正冷却采用护盾已有的 `Math.max(.1,Math.ceil((skillCD-1e-9)*10)/10).toFixed(1)`，显示容差不改变实际可用性。`renderCombatInfo` 继续经 `sync` 更新技能提示，保留 50 毫秒战斗信息与 100 毫秒雷达节奏；渲染器不推进时间，也不改变技能资源、费用或伤害。

`reload.js` 无导入，以 `createReload`、`clearReload`、`beginReload`、`reloadView`、`attemptReload`、`advanceReload` 管理 `{remaining,duration,attempted}`。开始时捕获时长，活动中拒绝重新开始；只读 view 裁剪进度并统一判断含 `1e-9` 容差的 45%–65% 闭区间，已用机会优先显示 `missed`。正常与精准完成先清理状态，只各返回一次完成结果。模块沿用有效调用方的时长和秒数，不增加输入规范化。

入口只保存一个 `reloadState`；本地 `clearReload` 和 `reloadProgress` 是薄包装。入口保留角色、作战状态、弹匣与备弹门槛，随后根据状态结果转移弹药、播放原有完成音效、发出精准反馈并同步 HUD。推进仍在 `updateStep` 原倒计时位置，位于通知计时之后、玩家移动之前；暂停、详情、强化和死亡不推进。开局、开波、回菜单在原位置清理全部字段。`nextCombatStep` 和武器帧继续使用名为 `reloading` 的秒数属性，值来自 `reloadState.remaining`；不新增预测候选、HUD 节奏或绘制布局。

领域规则主要位于平铺的 `dist/*.js` 辅助模块中，按显式参数计算移动、攻击、成长与事件。部分历史模块同时导出规则和绘制方法，例如 `capacitors.js`、`sector-events.js`、`refraction.js`；`expansion.js` 也保留既有兼容重导出。它们并非全部纯规则层，这轮保留已有调用关系，不进行额外的大规模搬迁。

表现层通过 `drawWorld(ctx, frame)`、`drawWeapon(ctx, frame)` 接收当前画面。`frame` 是普通对象，借用对象引用仅供本次同步绘制读取；绘制不推进时钟、不调用随机数、不发放奖励，也不修改战斗对象。投影单独接受相机、眼高和视口参数。世界绘制保留 0.15 近裁面、深度相同时多边形先于线段、原有眼高规则及透明度复位。

平台层 `createPreferences({lookup, storage, reducedMotion, onChange})` 负责两个入口的灵敏度、震屏控件、数值规范化和持久化。`storage` 是惰性提供函数，读取或写入失败时仍可使用当前设置；实例独立，初始化不写存储。`onChange` 更新入口实时倍率，输入处理不反复查询 DOM。

`createKeyboardInput({getState,actions,hold,release})` 返回 `keydown` / `keyup`，负责键盘快捷键路由、原生控件让行、重复按键和默认行为策略。`actions` 提供 `details()`、`escape()`、`upgrade(index)`、`dodge()`、`skill()`、`overdrive()`、`tactical()`、`reload()`；升级索引为 0–2。模块不导入浏览器全局、存储、规则或表现层，不自行注册监听器或保存战斗状态。每次事件读取当前状态，动作结束后再次确认作战状态才记录按住；keyup 无条件释放键盘来源。入口保留动作实现，把来源设置与释放交给持续作战实例；释放键盘不会取消仍按住的触屏方向。非作战界面的移动键保持原生滚动；Tab 仅在作战和详情中切换详情，其余四种状态保持焦点导航。

`createCombatHolds()` 无导入，私有保存键盘 Set、触屏来源 Map、鼠标开火来源和合并值。`holdKey(code)` / `releaseKey(code)`、`setMouseFire(pressed)` 与 `beginTouch(source,pointerId,binding)` / `endTouch(source,pointerId)` 共用一次重算路径：方向为键盘 OR 对应触屏，开火为鼠标 OR 所有开火触屏。source 仅作不透明身份，绑定由入口显式传入 `{key:code}` 或 `{fire:true}`，并在接受时复制；模块不访问 DOM、动作、时钟或随机源，不新增按键过滤。重复来源不替换拥有者，错误指针与重复结束无效果。

`keys` / `shooting` 是只读 getter；keys map 仅借用于本次同步读取，入口不缓存或写入，也不保存可写镜像。`clear()` 先清空所有来源和合并值，再一次性返回旧 `[source,pointerId]` 捕获记录。入口保留 `clearCombatInput`，先调用 clear，再清 aiming/look，最后释放原生捕获；同步 lostpointercapture 回调只能看到已清理的状态。入口继续负责 playing 守卫、preventDefault、setPointerCapture 与一次即时攻击；三种结束事件仅提交 endTouch。鼠标右键与键盘动作后的 playing 复核仍在原位置。forecast 的 shooting 仍为普通布尔值，movement 仍接受当前 getter 返回的普通 map。

`createLookInput({canvas,getState,isPointerLocked,getSensitivity,readAngles,writeAngles})` 持有当前边缘坐标和单个触屏手指。入口负责注册返回的 `mousemove`、`touchstart`、`touchmove`、`touchend`，将 `touchcancel` 接到同一个释放方法。事件使用实时灵敏度，`writeAngles(angles,{centerAim})` 只修改当前玩家的两个角度，接受鼠标事件时一并居中准心。`clearEdge()` 只清除边缘坐标，`clear()` 同时清除触屏手势。适配器由注入回调读取状态，无需浏览器全局或时钟。

`previewAngles(angles,dt,{width,height})` 根据本次传入的 CSS 视口计算 48 像素边带。未锁定时，有效边缘位置可持续转向，小视口两侧边带重叠时优先匹配左侧和上侧。投影返回新角度，输入和手势原点均可供下一次预测继续使用。`lookStep(dt)` 将投影合入玩家副本，`nextCombatStep` 用它预测移动与接触，`updateStep` 在同一个战斗步骤提交角度。

`createSoundPlayer({createContext})` 拥有当前页面的开关、Web Audio 上下文和私有音色表。入口注入惰性的浏览器设备工厂，在原有作战位置调用 `play(cue)`，包括两种战区脉冲和两种换弹结果。已知提示音在开启时才会申请设备，随后复用可用上下文。声音独立安排振荡器与增益包络，从当前设备时钟开始，支持同时播放。播放时可以尝试恢复暂停的上下文，并即时安排包络。恢复一旦拒绝，播放器断开该次提示音的振荡器与增益包络，下一次提示音可以重试。已关闭的上下文在下一次有效播放时替换。设备同步异常由播放器隔离。

开启期间的包络接到同一个增益为 1 的输出。静音会断开输出并丢弃引用，振荡器按原计划停止，通过 `onended` 清理各自节点。重新开启后仅在下次有效播放时建立新输出，旧音尾不会重新接入。`setEnabled(value)` 返回生效的布尔值，只读 `enabled` 报告当前开关，纯切换无需创建设备。入口用生效值更新原生按钮文字和 `aria-pressed`。如果设备断开抛错，播放器仍丢弃旧引用，故障设备的实际输出取决于断开是否成功。

服务端只负责本地静态文件：`server.cjs` 读取端口并监听，`createStaticServer({root})` 返回尚未监听的 HTTP server，路径解析器解码并限制访问根目录。`asset-validators.cjs` 只提供纯函数 `assetEntityTag(metadata)` 和 `matchesIfNoneMatch(header,currentTag)`，没有导入、缓存或监听器；静态服务保留响应决策、文件描述符和清理的所有权。浏览器模块不导入服务端，服务端不导入浏览器代码。新增平台与表现模块不反向导入组合入口；平台层不依赖规则或表现层，表现层不依赖平台层，平铺辅助模块不反向依赖新增层。

## 完整生产源文件清单

以下列出全部 `dist/` 文件和本地服务源码。规则与绘制混合的历史文件按其实际职责说明。

| 文件 | 所有权与职责 |
| --- | --- |
| `dist/index.html` | 页面结构、菜单、HUD、触屏控件及原生 ESM 入口 |
| `dist/style.css` | 战场、HUD、暂停、强化与响应式样式 |
| `dist/menu-entry.css` | 主菜单和进入战场区域样式 |
| `dist/game.js` | 组合入口、状态、动作、输入监听器与捕获生命周期、音效触发、事件推进与帧循环 |
| `dist/combat-step.js` | 只读战斗切片预测、候选边界、移动重算与接触时间单位换算 |
| `dist/platform/preferences.js` | 灵敏度与震屏实例、控件同步、容错持久化 |
| `dist/platform/combat-holds.js` | 键盘、鼠标与不透明触屏来源的私有持有、OR 合并、指针所有权与一次性清理记录 |
| `dist/platform/keyboard.js` | 注入依赖的键盘路由、原生控件与弹层导航、重复按键和默认行为策略 |
| `dist/platform/look.js` | 即时鼠标与单指触屏视角、边缘坐标、只读角度投影 |
| `dist/platform/audio.js` | 私有提示音参数、惰性 Web Audio 上下文、输出连接、包络及清理 |
| `dist/presentation/projection.js` | 相机变换、屏幕投影、近裁面裁剪 |
| `dist/presentation/world.js` | 世界绘制、深度排序及场景/实体/特效组合 |
| `dist/presentation/weapon.js` | 第一人称步枪、相位刃和连段绘制 |
| `dist/combat.js` | 掩体、射线、连续碰撞、弹药与弱点命中几何 |
| `dist/reload.js` | 换弹剩余秒数、捕获时长、单次精准机会与共享只读窗口判定 |
| `dist/progression.js` | 属性、强化过滤/抽选/预览、波次与敌方属性 |
| `dist/blade.js` | 刃击/斩弹判定、挂钩锚点与路径移动 |
| `dist/attacks.js` | 敌方攻击规划、发射、冲锋与轮转顺序 |
| `dist/attack-visuals.js` | 弹丸、光束、预警与冲击特效绘制 |
| `dist/combo.js` | 三段挥砍状态、姿态插值与刀光轨迹 |
| `dist/battlefields.js` | 六大战区定义、掩体布局与波次选区 |
| `dist/navigation.js` | 敌方绕掩体路径导航 |
| `dist/movement.js` | 玩家步行、冲刺、贴边移动及位移预测 |
| `dist/expansion.js` | 导弹转向、裂隙到期查询及爆炸规则、既有场景兼容重导出 |
| `dist/v11.js` | 角色说明、战报、挂钩预览、威胁聚合与属性行 |
| `dist/loot.js` | 掉落类型、概率选择、角色资源效果与共享拾取接触规则 |
| `dist/hunt.js` | 猎杀契约创建、时限与完成状态 |
| `dist/overdrive.js` | 连杀积蓄、超载激活、时限与攻击间隔倍率 |
| `dist/tactical.js` | 战术终端交互、范围、充能与奖励状态 |
| `dist/dodge.js` | 相位闪避位移、冷却与反击窗口 |
| `dist/capacitors.js` | 脉冲罐、连锁引爆、射线/爆炸判定与罐体绘制 |
| `dist/sector-events.js` | 战区环境事件、作用范围、移动影响与预警绘制 |
| `dist/threat-pacing.js` | 当前威胁预警计数，供入口协调攻击节奏 |
| `dist/refraction.js` | 织盾减伤来源、掩体遮挡与护盾连线绘制 |
| `dist/radar.js` | 雷达与战术地图绘制 |
| `dist/scenery.js` | 场地、主题掩体、外部装饰与星空绘制 |
| `dist/visuals.js` | 掩体和敌方模型绘制 |
| `dist/buff-hud.js` | 强化叠层、罗马数字与 HUD 节点更新 |
| `server.cjs` | 本地启动配置、监听地址和启动错误处理 |
| `server/static-server.cjs` | HTTP 方法、响应头、流式发送与连接生命周期 |
| `server/asset-path.cjs` | URL 解码、路径与 symlink 根目录限制 |
| `server/asset-validators.cjs` | 纯元数据弱 ETag 生成和完整 If-None-Match 字段解析 |

开发工具为 `scripts/check.mjs`（递归语法检查与检查命令入口）和 `scripts/module-graph.mjs`（模块引用、绑定、循环与边界验证）。测试共用 `tests/game-runtime.js` 的 VM 夹具；夹具仅注入入口明确导入的名称及别名，模块自身通过原生 ESM 加载，不把整个命名空间暴露给入口。

## 静态服务与限制

运行 `npm start` 或 `node server.cjs`，默认地址为 `127.0.0.1:4177`；`PORT` 支持 0–65535，0 请求系统分配端口。导入服务模块不会占用端口。普通 GET 与 HEAD 返回一致的 200、类型、长度及弱 ETag，HEAD 不发送正文；响应继续使用 `Cache-Control: no-cache` 和 `X-Content-Type-Options: nosniff`。路径解析、预先 stat、打开文件、描述符 stat 及断连检查完成后，才依据描述符元数据生成 ETag 并检查 `If-None-Match`。匹配的 GET / HEAD 返回 304，保留 ETag、no-cache、nosniff 和 Node 自动 Date，没有 Content-Type、Content-Length、正文或读取流；提前返回仍经过同一 finally 关闭描述符。未匹配的 200 继续流式发送原有字节。

`If-None-Match` 使用大小写敏感的弱比较，接受强标签、`W/` 标签、空格或 Tab、逗号列表、空成员和整个字段的 `*`；引号内逗号和字面反斜杠属于标签。整个字段都必须合法，匹配后仍有畸形后缀、未闭引号、小写 `w/`、混合通配符等均按未匹配处理。未提供标签、陈旧标签和仅有 If-Modified-Since 均返回 200。其他方法为 405 并提供 `Allow: GET, HEAD`；非法编码为 400，目录越界和越界 symlink 为 403，缺失或非普通文件为 404，意外 I/O 错误为 500，这些检查不能由条件请求绕过。读取使用文件流，连接断开时释放资源。

弱 ETag 将数字 Stats 的 size、mtimeMs、ctimeMs、dev、ino 以版本化格式连接，不按秒取整，不读取内容或暴露路径。它不是内容摘要：相同内容遇到元数据变化可能重传，不同内容若五项元数据全部重复则可能错误返回 304。这是开发者自有本地预览接受的折衷，不能保证检测任意重写。服务不增加日期验证器、范围、压缩、watcher 或应用缓存。节省仅限本地正文传输与读取流工作；打开和 stat 仍执行，私人托管站点独立提供 `dist/`，不据此推断托管性能。

这里没有账号、数据库、存档同步、排行榜、多人同步、业务 API 或应用级鉴权。本地服务仅绑定 loopback；私人站点的 owner-only 权限由原托管项目负责，不能把静态服务当成远程业务后端。页面中的设置仅保存在当前浏览器。

## 扩展约定

先确定状态归属，再添加参数明确的小模块。新规则使用领域对象和数值参数，不读取 DOM 或浏览器存储；新的画面逻辑通过画面参数读取状态，保持无副作用。设置继续通过平台实例同步菜单与暂停入口，新增网络功能必须另行设计服务、协议与数据所有权。

当前检查器有意只识别项目实际使用的 ESM 声明：单行 `import {name, original as alias} from './file.js';`、单行具名重导出以及单名称的 `export function`、`export const/let/var` 声明。引用需使用明确扩展名和相对路径。动态导入、默认/命名空间/副作用导入、跨行导入、星号重导出、默认导出、多个变量合写的导出等会给出文件与不支持语法的诊断；确需新形式时先增加临时模块测试，再扩展检查器。它不是通用 ECMAScript 解析器：Node 的 `--check` 负责语法正确性，原生 import 测试验证实际非入口模块的链接与求值。

词法检查遇到紧随 `}` 的 `/` 会报告文件、行号与歧义，因为该位置可能是对象表达式后的除法，也可能是语句块后的正则字面量；工具不猜测并跳过后续源码。对象除法可给对象加括号，语句块后的正则可用明确的语句分隔。字符串、注释、模板文本及已支持位置的正则内容仍被正确屏蔽。

提交前运行 `npm test`、`npm run check` 和 `git diff --check`。检查命令递归覆盖 `dist/`、`server/`、`scripts/` 中所有 JS/CJS/MJS 与根 `server.cjs`，验证全部浏览器模块（包括未被入口引用的文件）、具名绑定与重导出、循环、浏览器/服务端及新层边界，并检查首页本地 script/link 资源是否存在。工具不启动服务、不执行组合入口。

## 回归策略

战斗切片模块在没有浏览器全局的 Node 中原生导入，使用实际移动、冲锋、终端、斩弹与圆形接触规则验证秒单位。原生用例覆盖零及小于 epsilon 的预算、逾期与非有限候选、持射和角色门槛、死亡跳过、延迟与零速弹丸、追踪弹原有四秒门槛、连续收窄及同轨迹多次接触的时长。掩体提前截断路径后，再检验终端、冲锋和弹丸的较短移动终点。冻结嵌套 snapshot 后重复查询，核对终端与全部借用对象未被修改；共享拾取测试独立验证 1.35 米边界、穿越比例和冻结输入。实际入口仍保留 `nextCombatStep`，已有包裹计数与收集、终端先修复后受击等回归保持原断言。

原有作战回归保留共享运行时对入口闭包的访问，继续验证两角色、六战区、事件次序、连续碰撞、暂停冻结、波次强化与重开清理。换弹原生测试覆盖独立实例、全字段清理、捕获时长、活动中拒绝重启、冻结对象查询、进度裁剪、窗口边界与容差、早晚及重复尝试、完成后不重复返回事件。真实入口测试保留旧行为断言，观察实际声音实例的 play 调用，核对普通/精准完成、反馈寿命与重复操作；`.4` 秒换弹推进 `.38` 后持射，预测 `.04` 预算的下一步约为 `.02`，实际跨过终点并消费余量后为 ammo 29、reserve 22、shotCD 约 `.12`。原生 forecast 的数值 snapshot 和全部绘制特征不变。设置使用原生 import 测试实例独立、存储异常、减少动态效果和双入口同步。表现层使用原生 import、冻结画面对象和记录 Canvas 指令验证投影、裁剪、深度顺序及没有 DOM/随机数副作用；六战区 × 双角色及暂停/菜单共 14 组绘制特征将浮点数归一到百万分之一，以容纳跨平台三角函数末位差异。

技能 HUD 回归在同一真实入口运行时通过菜单角色选择、部署、按钮 `click()` 和已注册 Q 键处理器验证即时文字，不调用 RAF 就断言成功技能的实际冷却与费用。两角色覆盖十分位边界、极小正余量、暂停/死亡/详情/强化快照及两秒冻结、重开/下一波就绪、冷却芯收集和周期刷新。重复拒绝技能同时核对资源、计数、报告、计时器和文案；暂停/详情拒绝案例保留既有 UI，强化则另测原有无守卫契约。自动化可证明下一次 50 毫秒刷新前的状态同步，浏览器手动操作另行记录。

裂隙的原生模块测试覆盖警报波次、活动预警优先、非有限候选和到期值。共享 VM 以 `advanceFrame` 比较跨越到期时刻的整帧和拆帧，检查预警位置、剩余预警时间、玩家移动和实际扣血。重复预测会核对玩家、预警和计时器状态，入口测试也覆盖下一轮倒计时冻结及暂停、死亡和重开。

键盘适配器在无浏览器全局的 Node 中原生导入，独立验证八类动作、控件让行、重复按键、动态状态、无条件释放与实例隔离；共享运行时验证死亡/强化 Tab、非作战方向键和真实强化卡的数字键选择。VM 节点提供普通 `click()` 激活与 `focus(options)` 更新 `document.activeElement` 的行为，记录焦点选项及滚动偏移，导入仍限于入口声明的具名绑定。暂停/战报回归覆盖双轴滚动复位、更新完成后聚焦标题、重复调用保留阅读位置、详情返回和回菜单重新部署。既有失焦、混合输入、闪避、战术终端与精准换弹断言继续保留；原生焦点顺序、实际滚动和标题可见性由浏览器另行验证。

视角适配器通过 Node 原生导入验证鼠标与触屏倍率、俯仰限幅、实时灵敏度、目标过滤、有效边缘坐标与原始鼠标位移、锁定抑制、手势归属和实例隔离。数值投影覆盖边带界线、越界饱和、视口变化、零尺寸及重叠边带，并验证重复预测后同一步投影结果一致。VM 通过入口已注册的事件验证重开、失焦、页面隐藏、粗指针锁定分支和触屏监听器选项。战斗回归比较重复预测与直接推进的角度和位置，并验证边缘转向触发斩弹后跑完一帧且只发放一次奖励。

音效模块通过 Node 原生导入和记录型设备验证 22 组包络、重叠播放、惰性构造、20 毫秒静音、新旧输出隔离、节点清理及设备失效后重试。共享 VM 可在源码求值前注入 `AudioContext`，验证部署、步枪开火与命中、相位刃挥砍、按钮状态和暂停到重新部署的页内选择。独立 Node 进程以严格模式验证真实入口的恢复拒绝。记录型设备观察节点连接和调度，真实浏览器的键盘操作与扬声器输出需要另行验证。

静态服务使用临时根目录、真实 HTTP、文件与 symlink 覆盖状态码、GET/HEAD、路径限制、流中断及启动生命周期。验证器纯测试覆盖五项元数据、弱比较、完整字段语法及畸形后缀；真实 HTTP 覆盖稳定标签、强弱与列表再验证、空文件、304 头部、条件请求错误优先级和描述符关闭。转发真实 IO 的描述符包装只控制 stat 的毫秒值，验证相同长度内容改写及 mtime / ctime 分别失效，不依赖等待或平台时间戳精度；304 包装确认没有创建读取流。模块检查使用临时嵌套模块验证缺失文件、错误具名绑定/重导出、循环、层边界与不支持语法；检查命令还用独立进程验证嵌套语法失败的退出码和诊断。实际非入口浏览器模块全部在没有浏览器全局对象的 Node 进程中原生导入。

持续作战来源的原生测试覆盖两种 OR 释放顺序、同方向与多开火触屏、冲刺、移动与开火独立、绑定捕获、错误指针、重复开始结束、清理记录只返回一次、旧释放与新手指、独立实例、重复只读查询、不透明来源和不新增 code 白名单。实际注册入口覆盖两角色 × 暂停恢复、详情关闭、强化卡片、重开、死亡重新部署、回菜单开始六种转换，另含 blur / document.hidden；每次先持有键盘加触屏移动、鼠标加触屏开火，再核对无残留、新手势与旧释放。同步原生捕获释放替身在回调中检查所有来源已清空。保留移动距离、弹药、射速、闪避与精准换弹余帧数值断言；VM 只能证明入口逻辑，不能证明设备或原生捕获时序。

CI 配置在 Linux / Node.js 20 运行相同的测试与检查，并检查提交范围空白。自动化不能代替真实浏览器对画面、输入、Pointer Lock、设备尺寸与长局性能的检查；各次发布说明分别记录实际自动化、浏览器和未覆盖项目。
