# Combat Step Forecast Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Make combat step prediction independently importable and testable while retaining event timing and state ownership.

**Architecture:** One flat pure forecast module consumes a borrowed snapshot and existing movement/charge projectors. Composition owns state and commits. Shared loot contact belongs to loot.js.

**Tech Stack:** Native JS/Canvas/ESM, Node>=20, node:test/VM, no dependencies.

**Spec:** `docs/superpowers/specs/2026-12-05-combat-step-design.md`

## Global Constraints

- 原生JS/Canvas、Node>=20、无第三方依赖，两角色六战区，无训练。版本1.5.8。
- 保留全部玩法、状态与对象身份、绘制和输入行为。禁止读取、修改、提交、发布无关未跟踪sites/。
- 完整保留原候选遍历次序，不能加入敌人普通cooldown、追踪弹4秒阈值或其他计时器。
- 不修改snapshot或借用实体，不推进时钟、随机、HUD、声音、奖励；只使用纯投影。保留全部既有测试断言与真实入口nextCombatStep。
- lookStep、chargeStep、update、updateStep、advanceFrame及RAF均保留原职责和调用位置。
- controller负责既有GitHub main普通推送、精确提交CI与owner-private Site发布。VM/浏览器/硬件证据据实区分。

## Review Focus

- A narrowed movement endpoint must be projected again before subsequent charge/terminal/projectile queries; repeated forecasts cannot mutate the eventual simulation.
- Multiple contacts of the same projectile use the same original trajectory duration, even after the first contact narrows step.
- Delayed projectiles skip active contact rules; dead entities, role/holding gates, zero speed and existing homing threshold retain behavior.
- Zero and subepsilon budgets cannot expand; nonfinite candidates ignored; finite overdue candidates use existingepsilon and remain bounded.
- Shared loot contact keeps radius1.35 and production collect-before-damage ordering; terminal prediction clones mutable state.

---

### Task 1: Extract combat forecast and share loot contact

**Files:**
- Create: `dist/combat-step.js`, `tests/combat-step.test.js`, `docs/v1.5.8-release.md`.
- Modify: `dist/game.js`, `dist/loot.js`, `tests/loot.test.js`, `package.json`, `dist/index.html`, `README.md`, `docs/architecture.md`, `docs/v1.5.7-release.md`.

**Interfaces:**
- `forecastCombatStep(maxSeconds,snapshot,projectMovement,projectCharge) -> seconds` in combat-step.js. Snapshot fields: `player,role,shooting,shotCD,reloading,dodgeRemaining,slashTime,slashRange,sectorEvent,capacitors,riftBoundarySeconds,enemies,tacticalEvent,loot,bolts,covers`.
- `projectMovement(seconds)` returns existing playerMovement result. `projectCharge(enemy,playerTo,seconds,playerFrom)` uses chargeStep. No browser/platform imports. Preserve all six equivalent-policy sections of binding spec.
- Move exact `lootContact(item,from,to)` to loot.js, export named and import sweepMovingCircle there. Radius1.35. Entry and forecast share it.
- Entry `nextCombatStep(dt)` calls forecast with fresh currentvalues/references; movement callback calls `playerMovement(lookStep(seconds),keys,stats.speed,sectorEvent,covers,dodgeState,grapple,seconds)`; pass chargeStep and `nextRiftBoundary(wave,riftWarnings,riftTimer)` result. No cachedsnapshot.

- [ ] Record baseline `node --test tests/game.test.js tests/frame-pacing.test.js tests/moving-charges.test.js tests/moving-projectiles.test.js tests/walking-collision.test.js tests/swept-loot.test.js tests/swept-tactical.test.js tests/swept-parry.test.js tests/capacitor-runtime.test.js tests/sector-events-runtime.test.js tests/rift-runtime.test.js tests/attack-pacing-runtime.test.js`. Inspect original nextCombatStep and save startingcommit so controller can compare unchanged commitblocks.
- [ ] Add native forecast tests with actual expectedseconds: no candidates budgets .04,0,1e-10 unchanged; due0/negative→min(budget,1e-8); NaN/Infinity candidates ignored; earliest shot/reload/dodge/slash gating; activepull1/240; arming tank vs idle; warning/terminal/enemyexpiry priorities; deadskips; delayedbolt onlydelay; stationarybolt life no dividebyzero; hominglife>4 existingpolicy. Missingexport RED acceptable for new pure interface; baselineactualentry proves previousbehavior.
- [ ] Add geometric tests using real rules: fractional loot/player/slash candidates retain originalduration; projectile multiplecontact distinguishes recomputedduration bug; earlywall movement clip followed by terminal/projectile projection requires shorterendpoint; chargingterminal completes at predictedseconds with originalsnapshot untouched. Frozen nestedstate+repeatquery covers no mutation, with projectors pure. Add loot contact native tests for stationary inside/outside, moving cross and fraction, frozeninput. Every ReviewFocus row must have a concrete case.
- [ ] Extract original reducer/preview/candidatecode with snapshot fields and callbacks. Preserve candidateorder, lifetime>4 condition, per-trajectoryduration, epsilon and budget. Keep entry thin; remove only movedlootContact declaration; preserve originalupdate..RAF text exactly. No additional policies or unrelated imports cleanup.
- [ ] Run focused baselinefiles plus combat-step/loot tests, then `npm test`, `npm run check`, `git diff --check`. Self-review complete scoped diff, commit explicitfiles. Record counts/commands and any platformlimits.
- [ ] Update1.5.8/version/README/architecture ownership, inventory and regressionstrategy. Append actualv157remote closure from controller `.planning/rift-boundary-2026-12-05/remote-results.md`. Newcontroller/review/browser/CI/publication remainpending. Fullreport to assignedSDDreportpath with baseline/RED/GREEN/files/selfreview/concerns. No networkpublication or helperagents.

Controller owns taskreview+wholereleasereview,freshvalidation, byteidentitycheck for update..RAF and actualbrowser double-role startup/pause/menu, then ordinarymainpush,exactCI,privatepublication. Preserve evidence,do not attempt broadcleanup after earliercleanuprejection.
