# Reload State Ownership Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Give precision reload timing and its single attempt one independently testable owner while preserving combat behavior.

**Architecture:** A native state module owns remaining/captured duration/attempted and one shared phase predicate. The entry owns eligibility, ammo, sound, feedback, HUD and original commit ordering. Forecast/presentation keep numeric inputs.

**Tech Stack:** Native JS/Canvas/ESM, Node>=20, node:test/VM, no dependencies.

**Spec:** `docs/superpowers/specs/2026-12-06-reload-state-design.md`

**Delivery recovery:** Follow the spec's execution recovery note. v1.5.9 GitHub/CI/source synchronization succeeded; private deployment upload remains pending after platform network failures. Independent local implementation/review may proceed, but history must distinguish those gates and publication must still be recovered by the controller.

## Global Constraints

- 版本 1.5.10，在 v1.5.9 发布后实施。原生 JS/Canvas/ESM、Node>=20、无第三方依赖，两角色六战区，无训练。
- 禁止读取、修改、提交或发布无关未跟踪 `sites/`。保留当前工作树。
- 保留所有玩法、键鼠触屏入口、声音、反馈、弹药与伤害政策。controller 负责现有 GitHub main 普通推送、精确提交 CI 和现有 owner-private Site。
- 没有新战斗边界、HUD 节拍、CSS 或布局变化。入口保留资格、弹药、效果和提交顺序；禁止可写计时镜像。
- 不新增输入规范化或计时政策，不虚构性能/硬件验证。

## Review Focus

- Running reload keeps its captured duration even if live stats change.
- A spent early/late attempt never becomes eligible again; action and HUD use exactly one window rule.
- Normal and precision completion emit one ammo transfer and one completion effect, including frame remainder and repeated calls.
- Pause/details/upgrade/death freeze; start/wave/home clear every field without retaining old attempts.
- Forecast/draw retain seconds/progress inputs and existing update ordering; fixture migration preserves every old behavioral assertion.

---

### Task 1: Extract reload state and integrate original effects

**Files:**
- Create: `dist/reload.js`, `tests/reload.test.js`, `docs/v1.5.10-release.md`.
- Modify: `dist/game.js`, `tests/precision-reload.test.js`, `tests/game.test.js`, `tests/build-options.test.js`, `tests/presentation.test.js`, `tests/skill-hud.test.js`, `package.json`, `dist/index.html`, `README.md`, `docs/architecture.md`, `docs/v1.5.9-release.md`.

**Interfaces:**
- Implement all six exact APIs and state/phase/result strings in binding spec: createReload, clearReload, beginReload, reloadView, attemptReload, advanceReload. Module has no imports. Window defined only in reloadView; preserve .45/.65 and 1e-9 tolerance, progress clamp and captured duration.
- One entry reloadState; local clearReload/reloadProgress wrappers remain thin. Numeric forecast/draw fields remain named reloading, sourced from remaining; tests/combat-step.test.js native snapshots and presentation frame property names therefore do not change.
- doReload eligibility/effects remain entry-owned. updateStep advances at old countdown position; no added scheduler candidates. Only mechanical VM fixture adaptation, no writable legacy aliases. Controller's prior remote closure is `.planning/skill-hud-2026-12-05/remote-results.md`.

- [ ] Record baseline `node --test tests/precision-reload.test.js tests/game.test.js tests/build-options.test.js tests/presentation.test.js tests/skill-hud.test.js tests/counter-runtime.test.js tests/frame-pacing.test.js`. Add native tests from spec before module, run `node --test tests/reload.test.js` and record expected missing-interface RED.
- [ ] Implement native state module; test full states, captured duration, active begin refusal, frozen view, progress bounds, .45/.65, inside epsilon and just outside, early/late/repeated attempts, normal/precision once-only clear, inactive advance and instance independence. Run native GREEN.
- [ ] Adapt entry consumers and all named VM fixtures, preserving old assertions and actual handlers. Add actual-entry one-transfer/one-effect tests for normal completion plus same-frame remainder and repeated action/advance; precision completion plus repeated action/advance. Add binding spec's actual-entry .4/.38 held-fire adapter case: nextCombatStep(.04)≈.02 (1e-9), pure query, update(.04) ends ammo29/reserve22/shotCD≈.12 with interval.14. Retain captured duration, input/eligibility gates, freezes/resets, numeric forecast and draw baselines. No production edits outside task scope.
- [ ] Update 1.5.10 version/README/architecture/release evidence; append actual v159 remote closure to its history. New controller/reviews/browser/CI/privatepublish remain pending until actual. No network or helper agents.
- [ ] After all code/test/version/document edits, run `node --test tests/reload.test.js tests/precision-reload.test.js tests/game.test.js tests/build-options.test.js tests/presentation.test.js tests/skill-hud.test.js tests/counter-runtime.test.js tests/frame-pacing.test.js tests/combat-step.test.js`; then npm test, npm run check, git diff --check. Self-review original order/effects/guards, list fixtures migrated and unchanged assertions. Explicit-file commit. Full assigned SDD report includes baseline, RED/GREEN commands/output, files, commits, self-review, concerns/limits; keep ignored report local, never force-add.

Controller owns fresh independent checks, native browser normal reload/freeze/resume/precision observation, task+whole-release review and remote delivery; never claim reliable manual subframe timing from a screenshot.
