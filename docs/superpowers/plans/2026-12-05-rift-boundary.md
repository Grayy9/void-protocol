# Rift Warning Boundary Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Lock rift warnings at the countdown expiry, so crossing the same expiry in a differently divided render frame does not shift the blast center and change damage.

**Architecture:** Pure nextRiftBoundary query in existing expansion rules feeds the existing finite boundary reducer. Composition retains all timer mutation, warnings, damage and event order.

**Tech Stack:** Native JS/Canvas/ESM, Node>=20, node:test/VM, no dependencies.

**Spec:** `docs/superpowers/specs/2026-12-05-rift-boundary-design.md`

## Global Constraints

- 保留原生JS/Canvas、Node>=20、无第三方依赖、两角色六战区、不增加训练或业务API。
- 版本1.5.7，后端静态服务和音效/输入模块保持现状。不读取、修改或发布无关未跟踪sites/。
- 此次有意增加必要到期切片，不声称整个模拟对任意帧划分完全确定；不同时重构完整战斗调度。
- 新规则为纯秒数查询，不修改数组、warning或player，不读时钟/DOM/随机数；入口保留所有创建、扣时、重置、HUD、音效、伤害和提交顺序。
- 保留boundary只接受有限值、1e-8下限以及不超过当前预算的政策；已有预警期间不推进下一轮倒计时。
- 保留所有既有行为断言；Node/VM、真实浏览器与远程发布证据据实区分。

## Review Focus

- Countdown expires midframe while walking: warning center/remaining/time/position and later damage must agree with split-frame execution.
- Active warnings take priority over cooldown even outside alert waves; multiple and nonfinite candidates cannot hide a finite earlier warning.
- Zero/negative due values must not stall a complete frame; preserve existing epsilon reduction and no query mutation.
- Pause/death before lock freezes warning creation; redeploy and non-alert waves cannot inherit a rift trigger.
- Added expiry slice must retain existing projectile release, parry, warning allocation, capacitor death, pickup and terminal order; run the focused real entry regressions.

---

### Task 1: Query and honor the next rift expiry

**Files:**
- Modify: `dist/expansion.js`, `dist/game.js`, `tests/rift.test.js`, `tests/rift-runtime.test.js`, `package.json`, `dist/index.html`, `README.md`, `docs/architecture.md`, `docs/v1.5.6-release.md`.
- Create: `docs/v1.5.7-release.md`.

**Interfaces:**
- `nextRiftBoundary(wave,warnings,cooldownSeconds)` returns minimum finite `remaining` when warnings nonempty, otherwise finite cooldown for `isRiftAlertWave(wave)`, otherwise Infinity. Preserve zero/negative returned values. No state writes.
- Add named import to existing expansion import. Replace only the current rift warning boundary loop at the same position with `boundary(nextRiftBoundary(wave,riftWarnings,riftTimer))`. Do not move or modify updateStep's rift commit branch, sound or damage logic.

- [ ] Before product edit, add actual-entry regression fixture using existing gameRuntime. Isolate stage by clearing enemies/bolts/covers/loot/capacitors and nulling hunt/tactical/sector; setwave4,player{x:0,z:0,yaw:0,pitch:0},stats.speed5,riftWarnings[],riftTimer.005,hp100,shield0,KeyWtrue. Compare advanceFrame(1/60) with advanceFrame(.005) thenadvanceFrame(1/60-.005). Assert warning.target.z=.025,remaining1.4-(1/60-.005),equal playerz/time. Continue33×1/60 walking,releaseW,60×1/60 and assert bothhp100,playerz2.833333333333333 with tolerance. Record old actual assertion failure and exact76/100 difference,not module-import failure.
- [ ] Add pure query tests for4/8 alertwaves,ordinary0/1/5,empty/multiplewarnings,active precedence evenordinarywave,finite+Infinity/NaN mix,allnonfinite,nonfinitecooldown,zero/negative,deep-frozen data/repeat queries. Missingnamedexport RED can be recorded separately;actual-entry RED is player bug evidence.
- [ ] Implement pure query and single callsite substitution. Keep borrowed identities and all existing scheduling order. Add runtime queries that snapshot timer/player/warnings,repeatnextCombatStep and confirm pure and.005result;zero/negativecooldown complete bounded advanceFrame and createonewarning;existingwarning leavesnextcooldownfrozen;ordinarywave ignorescooldown;pause/deathbeforeexpiry frozen;restartclear. Keep all earlier assertions.
- [ ] Run `node --test tests/rift.test.js tests/rift-runtime.test.js tests/frame-pacing.test.js tests/moving-charges.test.js tests/moving-projectiles.test.js tests/walking-collision.test.js tests/swept-loot.test.js tests/swept-tactical.test.js tests/swept-parry.test.js tests/capacitor-runtime.test.js tests/sector-events-runtime.test.js tests/attack-pacing-runtime.test.js`;then `npm test`, `npm run check`, `git diff --check`. Review complete staged diff, verify only intended timer boundary changes in combat source,commit scopedfiles.
- [ ] Update1.5.7/version/README/architecture with rule ownership and specific timing fix;document intentional additionalexpiry slice,not universal determinism. Append controller-suppliedactualv156record `.planning/audio-2026-12-05/remote-results.md`;newreview/browser/CI/publishpending. Write full taskreport with oldRED/newGREENcommands/results,counterexample,files,selfreview,concerns and limits;returncompactstatus/commits/testsummary.

Controller owns independent task/whole-release reviews,freshvalidation,actualbrowserstartup/pause/menu,no nativefourthwaveclaimwithout observation,ordinarymainpush/exactCI/privateSite. No helper agents or network publication.
