# 战斗切片预测模块设计

2026-12-05。延续用户要求的全项目模块化与连续SDD。本轮在裂隙锁定修复发布后，独立抽出game.js中nextCombatStep的只读预测。目标是让战斗事件候选、单位换算和反复收窄在一个可原生导入的规则模块中受测，入口继续管理实时状态与提交。当前真实后端已经分为启动、路径、HTTP生命周期和验证器；本轮不凭空增加业务服务。

## 范围与所有权

原生JS/Canvas、Node>=20、无第三方依赖，两角色六战区，无训练。版本1.5.8。保留全部玩法、状态与对象身份、绘制和输入行为。禁止读取、修改、提交、发布无关未跟踪sites/。controller负责既有GitHub main普通推送、精确提交CI与owner-private Site发布。

新增平铺dist/combat-step.js，具名导出forecastCombatStep(maxSeconds,snapshot,projectMovement,projectCharge)，返回秒数。snapshot仅借用本次同步查询的领域对象，字段为player,role,shooting,shotCD,reloading,dodgeRemaining,slashTime,slashRange,sectorEvent,capacitors,riftBoundarySeconds,enemies,tacticalEvent,loot,bolts,covers。projectMovement(seconds)返回既有playerMovement结果，其中player/wasDodging/phaseTime/walkTime供预测读取；projectCharge(enemy,playerTo,seconds,playerFrom)使用既有chargeStep。依赖combat.js、blade.js、expansion.js、tactical.js和loot.js的规则函数；不依赖DOM、平台、表现或game.js。

入口nextCombatStep(dt)成为薄组合器，每次以当前值/数组调用forecastCombatStep。传入projectMovement闭包调用playerMovement(lookStep(seconds),keys,stats.speed,sectorEvent,covers,dodgeState,grapple,seconds)，传chargeStep作为projectCharge。没有跨切片缓存。入口仍通过nextRiftBoundary计算riftBoundarySeconds。lookStep、chargeStep、update、updateStep、advanceFrame及RAF均保留原职责和调用位置。

将入口lootContact(item,from,to)原样移到dist/loot.js具名导出：sweepMovingCircle(item.x,item.z,item.x,item.z,from,to,1.35)。loot.js导入combat.js。game.js的收集提交与新预测模块使用同一函数，不能复制第二个拾取半径。无资源效果或概率变更。

## 等价约束

完整保留原候选遍历次序，不能加入敌人普通cooldown、追踪弹4秒阈值或其他计时器。额外切片会改变按提交次数轮转的attackCursor，故本轮不能混入新的时间政策。

1. 初始step=maxSeconds。有限候选才取min(step,max(1e-8,seconds))；预算小于1e-8或为0仍不扩张预算；零/负有限候选遵循原有epsilon政策；NaN/Infinity候选忽略。不添加输入规范化改变原边界。
2. 持射且正值的shotCD、reloading；正dodgeRemaining；刃角色且正slashTime；活动pull的1/240；arming罐体、战区remaining、riftBoundarySeconds，顺序均与原nextCombatStep一致。
3. previewMovement在每次需要时按当前step重算。接触取min(wasDodging?phaseTime:Infinity,walkTime)，早于step则缩短并重算，降至1e-8即退出，不能复用较长路径终点。
4. 依当前数组顺序处理活敌：attack.remaining，dash.remaining，尚未命中的冲锋projectCharge；contactTime已为秒。仅available/charging终端：remaining，advanceTacticalEvent({...event},motion.player,step,player)；completedAt为秒且不得写原终端。
5. 活loot依次life、移动预测、保留本次duration，再lootContact乘duration。活bolts在delay>0时只切delay并continue；活动弹切life、移动预测，保存duration。只在homing且life>4时steerRocket。玩家接触与斩弹分数均乘同一duration；掩体rayBox距离除speed，仅speed>0才计算。下一实体使用已经收窄的新step。
6. 不修改snapshot或借用实体，不推进时钟、随机、HUD、声音、奖励；只使用纯投影。保留全部既有测试断言与真实入口nextCombatStep，已有包裹计数测试继续有效。

## 验收与交付

先在提取前记录既有帧/碰撞/移动/预演测试基线。原生模块新增测试覆盖：无候选预算0及小于epsilon；有限、到期、非有限候选与最早值；角色/持射门槛；pull限步；死亡实体跳过；delayed与active弹不同；零速无除零；homing的现有life门槛；终端拷贝与秒单位；loot/玩家/斩弹同一轨迹duration的分数换算；收窄后重算移动再判断终端/弹丸。用冻结的嵌套snapshot和重复查询证明无写入；注入回调只投影，不自己写状态。可使用真实领域函数构造几何，避免只断言mock调用。

原有实际入口的幂等投影、边缘转向斩弹、闪避冲锋纳秒上限、贴墙再接触、拾取/终端先修复后受击、死亡引信、弹丸释放、预警轮转、裂隙锁定和暂停等用例全部保留并通过。controller核对update..RAF块在提取前后字节一致，lootContact语义一致。npm test、npm run check、范围空白；独立任务审查与整轮审查。真实浏览器双角色启动/暂停/菜单错误为空。精确CI与私人发布完成后记录远程IDs。没有实际观察到的警报波次、设备或长局性能不宣称验证。

## 设计选择

选择直接提取一个规则函数和共享lootContact；未选单纯把update循环搬到回调包装，因为所有事件规则仍会留在入口。未选把全局状态改成类/事件总线，因为会同时改变大量提交所有权，难以分别验证。若按数组顺序或原时长换算提取有误，成本是伤害/拾取事件顺序回归，以上真实入口与原生规则测试和双审查负责拦截。
