# 音效播放器与立即静音

2026-12-05。用户授权持续优化、模块化和 Subagent-driven 执行。本设计承接 `.planning/audio-2026-12-05/audit.md` 的实际入口探针：部署音开始后20毫秒关闭声音，按钮为OFF但未改变已连接的音频图；固定按钮名称没有开关状态；`resume()` 的异步拒绝逃过同步catch。记录型设备验证了这些条件，未做扬声器听测。

## 目标与范围

将音色、Web Audio 上下文和输出所有权迁入 `dist/platform/audio.js`。关闭声音立即断开本次启用期间的共同输出，重新开启不会恢复旧音尾；按钮同时公开 `aria-pressed`。设备缺失、同步失败和恢复拒绝不得中断战斗或制造未处理拒绝。保留现有22组声学参数、叠加和触发位置。

这是控制器的范围选择。保持原生JS/Canvas、Node>=20、无第三方依赖、两角色六战区、无新手训练，后端静态服务和视角/战斗时序保持现状。版本1.5.6，既有GitHub和owner-private Site按原流程交付。不读取、改动或发布无关未跟踪 `sites/`。不增加音乐、音量滑块、持久化音效偏好、事件总线或应用服务。

## 模块与所有权

导出单一工厂 `createSoundPlayer({createContext})`，返回 `play(cue)`、`setEnabled(value)` 和只读getter `enabled`。默认enabled为true，setEnabled用Boolean规范化并返回应用后的布尔值。工厂无浏览器全局、DOM、计时器、监听器或战斗导入。入口注入惰性工厂 `()=>new(window.AudioContext||window.webkitAudioContext)()`，创建播放器或切换开关不能调用该工厂。

模块私有提示表，字段顺序为 `[frequency,duration,type,volume,end]`：

| cue | 参数 |
| --- | --- |
| overdrive | [760,.22,'triangle',.04,1300] |
| dodge | [550,.12,'triangle',.025,180] |
| capacitorArm | [520,.1,'triangle',.025,920] |
| pulse | [110,.22,'triangle',.035,40] |
| sectorWarning | [520,.12,'triangle',.02,780] |
| sectorRing | [180,.15,'triangle',.018,540] |
| sectorPulse | [180,.15,'triangle',.018,90] |
| dodgeEvade | [850,.1,'triangle',.025,1200] |
| damage | [70,.2,'sawtooth',.06,30] |
| counter | [960,.12,'triangle',.035,360] |
| slash | [440,.15,'sawtooth',.05,110] |
| parry | [950,.07,'triangle',.03,500] |
| hook | [700,.15,'triangle',.04,250] |
| deploy | [180,.4,'sine',.05,600] |
| precisionReload | [880,.08,'triangle',.03,1200] |
| reloadFinish | [550,.08,'triangle',.03,800] |
| reloadStart | [220,.2,'triangle',.025,500] |
| skill | [240,.25,'sawtooth',.05,900] |
| rifleFire | [880,.12,'sawtooth',.035,90] |
| rifleHit | [480,.06,'triangle',.03,180] |
| riftWarning | [330,.18,'triangle',.025,880] |
| enemyAttack | [130,.12,'triangle',.012,50] |

未知cue无操作且不建设备。有效且启用的play才惰性创建并复用context；工厂失败不缓存失败值，后续play可重试。每个cue保留独立oscillator与gain，设置波形，频率由frequency指数滑向max(20,end)，gain由volume指数滑向.001；从当前context.currentTime开始，duration后停止。各包络接入当前启用期的一个共同输出gain，其值为1，输出连接destination。同步调用仍同步安排声音，不等待resume Promise，也不跨事件重新播放。

context为suspended时调用resume，并立即安装拒绝处理；同步抛错也被隔离。恢复失败不变更enabled、不缓存Promise或重放队列；下一次有效play可以再次尝试。其他设备同步异常均隔离，战斗继续。可用context复用；closed context在下次play丢弃并重建。每个实例拥有自己的context、开关和输出。

setEnabled(false)断开当前共同输出并丢弃引用，即使disconnect抛错也不能留下可被重连的旧引用。已安排的oscillator仍按原停止时刻结束。setEnabled(true)只改变开关，不创建设备、不重连任何旧输出；下一次play在原可用context上建立新输出。重复相同setEnabled是幂等的。正常结束的voice通过onended断开自己的oscillator/gain，清理失败也不得冒泡；不引入活动声音注册表、RAF或额外时钟。

入口保留动作是否成功、cue变体、按钮注册和作战状态；把所有原tone调用在原位置替成soundPlayer.play(cue)，移除tone实现及sound/audio闭包变量。重开、暂停、恢复、死亡、回菜单保留当前页开关。HTML声音按钮默认“声音 ON”、固定名称“切换声音”和 `aria-pressed="true"`；点击仅根据setEnabled的返回值同步文字及aria-pressed。保留原生button的Enter/Space行为，不自建键盘监听。

## 验收

先用真实入口与注入记录型设备复现静音尾声和语义状态缺失，留下改动前失败结果；新模块缺失的import失败单独记为初始化RED。原生模块测试检查22个cue全部数值、叠加、时钟、惰性/复用、实例隔离、静音零建设备、20毫秒断输出、立即重开无旧音尾、下次新输出、onended清理、未知cue、factory/同步失败与重试、closed重建、resume拒绝被处理且下一次播放可恢复。断开失败只证明隔离与引用丢弃，不宣称故障设备仍物理静音。

共享VM仅在必要处增加初始化前的可选AudioContext注入，默认行为不变；删除其对sound闭包变量的直接写入。实际按钮点击验证初始/关闭/开启的文字与aria状态、生命周期保留选择、部署和步枪开火/命中及刃击的真实cue路由；保留旧战斗断言。

运行聚焦音效及入口回归、全量npm test、npm run check、范围空白检查。控制器另做真实浏览器ESM启动、两角色部署/暂停/回菜单、按钮点击与Enter/Space语义状态检查。没有音频采集能力时明确不声称扬声器听测或浏览器硬件故障验证。独立任务与整轮审查后，普通main推送、精确提交CI、私人Site发布并记录。下一轮文档补录前一版交付事实。
