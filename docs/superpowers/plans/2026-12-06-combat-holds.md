# Combat Hold Ownership Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Give held keyboard, mouse and touch combat input one independently testable owner while preserving existing actions and movement.

**Architecture:** A platform instance owns sources, pointer identity and their merged views. The entry retains event registration, state guards, capture APIs, immediate actions and interruption policy. Keyboard routing, look gestures, movement and forecast remain separate.

**Tech Stack:** Native JS/Canvas/ESM, Node>=20, node:test/VM, zero dependencies/build step.

**Spec:** `docs/superpowers/specs/2026-12-06-combat-holds-design.md`

## Global Constraints

- 原生 JS/Canvas/ESM、Node>=20、零第三方依赖，两角色六战区，无新手训练。
- 保留当前隔离工作树，禁止读取、修改、提交或发布无关未跟踪 `sites/`。
- 不增加后台服务、网络接口、事件总线、状态框架、游戏计时边界或输入过滤政策。
- 保留鼠标右键瞄准/挂钩、所有键鼠/触屏入口、声音与玩法。
- controller 负责独立验证、普通 GitHub main 推送、精确提交 CI 和现有 owner-private Site；平台网络失败时保留待发布记录，不虚构闭环。
- 无布局变化，不新增 CSS/HTML 控件。原生 forecast/movement snapshot 字段不改，不扩大 gameRuntime 导入器。
- 版本为1.5.11。先完成v1.5.10整轮审查与GitHub同步；站点上传如仍被平台网络阻断，独立本地工作可继续，两个版本的发布状态须如实保留。

## Review Focus

- Releasing one input source preserves another source's movement or fire, in either release order and with two touch buttons on the same direction.
- A duplicate/wrong/stale pointer cannot replace or release the current owner; end, cancel and capture-loss can repeat safely.
- Clear removes every source before native capture release, including a synchronous lost-capture callback; the next gesture acquires immediately.
- Entry never caches a merged key map across clear; both roles resume without stale motion/fire after all six transitions and suspension.
- Accepted mouse/touch attacks fire immediately once and retain cadence; rejected inputs do not capture/fire and keyboard actions recheck the resulting state.

---

### Task 1: Extract held-source ownership and preserve input integration

**Files:**
- Create: `dist/platform/combat-holds.js`, `tests/combat-holds.test.js`, `docs/v1.5.11-release.md`.
- Modify entry/docs/version: `dist/game.js`, `docs/architecture.md`, `docs/v1.5.10-release.md`, `README.md`, `package.json`, `dist/index.html` (version only).
- Retain/extend actual-handler suites: `tests/mixed-input.test.js`, `tests/touch-buttons.test.js`, `tests/input-interruptions.test.js`, `tests/touch-controls.test.js`.
- Mechanical internal-fixture/readback migration only: `tests/awareness.test.js`, `tests/capacitor-runtime.test.js`, `tests/dodge-runtime.test.js`, `tests/frame-pacing.test.js`, `tests/game.test.js`, `tests/moving-projectiles.test.js`, `tests/moving-charges.test.js`, `tests/rift-runtime.test.js`, `tests/sector-events-runtime.test.js`, `tests/settings-keyboard.test.js`, `tests/swept-loot.test.js`, `tests/swept-parry.test.js`, `tests/swept-tactical.test.js`, `tests/walking-collision.test.js`, **`tests/precision-reload.test.js`**.

**Interfaces:**
- New import-free `createCombatHolds()` returns `holdKey(code)`, `releaseKey(code)`, `setMouseFire(pressed)`, `beginTouch(source,pointerId,binding):boolean`, `endTouch(source,pointerId):boolean`, `clear():Array<[source,pointerId]>`, getter `keys` and getter `shooting`, exactly as binding spec.
- Keyboard/touch keys OR together; mouse/touch fire OR together. Source identity is opaque. Explicit `{key:code}` or `{fire:true}` is supplied by entry; never inspect a source's DOM properties. Capture the accepted binding and owning pointer. Retain false key properties if useful; do not add filtering/normalization.
- `clear()` clears private sources and merged outputs before returning old captures once. `keys` is a borrowed synchronous map: no production writable mirrors or cached map across clear. Entry owns aiming/look and native capture release.
- Remove `keys`, `shooting`, `keyboardHolds`, `touchHolds`, `mouseShooting` owners and duplicate sync functions from entry. Preserve local `clearCombatInput` lifecycle wrapper. Keep plain `shooting` boolean forecast field and plain movement-map arguments with current getter reads.
- Keep browser guards/preventDefault/capture and immediate fire in the entry. Accepted press keeps `preventDefault` before capture, then the original action. End/cancel/lost-capture call `endTouch`; no module action callbacks. Mouse/look/right-button and keyboard post-action state recheck remain at original locations.
- Controller remote closure source for previous version: `.planning/reload-state-2026-12-06/remote-results.md`; only copy actual available outcomes. If not present yet, ask controller for its completion, not invent IDs.

**Settled v1.5.10 fixture inventory (controller rg scan, 2026-12-06):**

| Existing access | Assigned migration |
| --- | --- |
| `keys.KeyW/KeyD/KeyA/ShiftLeft/ArrowRight = true/false` in movement/combat fixtures | `combatHolds.holdKey`/`releaseKey` with exact same code and scenario; do not modify native snapshot objects |
| `keys={}` in moving-projectiles/moving-charges | `combatHolds.clear()` in isolated fixture setup; preserve subsequent dodge/player/bolt setup and numerical assertions |
| `shooting=true` in awareness/capacitor/frame-pacing/game/precision-reload | `combatHolds.setMouseFire(true)` at the same fixture point |
| Entry `keys`/`shooting` readbacks in touch/game/awareness/settings and sprint expression in moving-projectiles | Current getters, no cached aliases |
| `keyboardHolds.has/size/spread` only in settings-keyboard | These cases have no active touch. Observe current key truth values, truthy key count/list instead of exposing private Set. Preserve all assertion calls and before/after run snapshots. Native module and mixed-source suites separately pin source independence. |

Other rg matches in combat-step/combat/loot/module-graph/keyboard-input/asset-validators are explicit snapshots, parameter names or ordinary strings, not legacy entry access; leave those files unchanged. `tests/game-runtime.js` already loads declared named imports and must remain unchanged. The post-reload audit predates the precision-reload held-fire assignment; its omission is corrected above.

- [ ] Record prechange baseline: `node --test tests/mixed-input.test.js tests/touch-buttons.test.js tests/input-interruptions.test.js tests/touch-controls.test.js tests/settings-keyboard.test.js tests/precision-reload.test.js tests/dodge-runtime.test.js tests/frame-pacing.test.js`. Record existing assertion-call counts for every modified existing test file.
- [ ] Write `tests/combat-holds.test.js` before product module and run `node --test tests/combat-holds.test.js`. Record expected missing-module/interface RED. Cover both OR-release orders; independent same-direction sources; sprint; mouse/fire OR both orders; direction/fire independence; duplicate begin, wrong pointer, repeat end and new pointer reacquisition; clear records once, fresh view after clear, stale release after new hold; independent instances; repeated getter reads without mutation; no code whitelist and no DOM access. Use opaque objects as sources, include one whose property getters throw to catch DOM inspection. Do not change product to sanitize unrelated input classes.
- [ ] Implement native instance to GREEN. Keep private source stores and one recomputation path for key/fire merged values. `clear` resets before returning captures. Do not add dependencies, browser global reads, actions or lifecycle logic. Run native suite.
- [ ] Integrate entry at the existing producers/consumers. Adapt assigned fixtures mechanically and retain all previous assertions/scenarios/numeric values, including the reload `.4/.38/.04` held-fire result `ammo29/reserve22/shotCD≈.12` and forecast≈.02. Native forecast/movement fixtures, reload rules, keyboard/look, CSS/audio/presentation remain unchanged. Any newly discovered departing-owner access outside this inventory needs a controller scope ruling before editing.
- [ ] Extend actual registered-handler coverage in the four input suites. Both roles × six transitions are pause/resume, details/close, upgrade/card, restart, death/redeploy and home/start; hold keyboard+touch movement and mouse+touch fire before each. After transition, prove no residual movement/attack, then new gesture plus old release preserves fresh movement/fire. Include blur and `document.hidden` suspension. For capture reentrancy, stub existing buttons' capture check/release to synchronously deliver old `onlostpointercapture`; prove all sources already cleared and fresh reacquisition works. Retain numerical movement/ammo/cadence/dodge checks. Accepted mouse/touch press performs one immediate primary attack; continuous cadence unchanged; duplicate/wrong-pointer/noncombat press does not capture/attack. Preserve production keyboard action-then-playing recheck (upgrade selection and details/pause) through actual events. VM evidence is not native capture/device evidence.
- [ ] Update1.5.11 package/menu version, README, architecture inventory and release note with actual implementation evidence; append previous1.5.10 actual closure supplied by controller. New task/whole reviews/controller/browser/CI/privatepublication start pending. No network calls or helper agents from implementer.
- [ ] After all edits, run `node --test tests/combat-holds.test.js tests/mixed-input.test.js tests/touch-buttons.test.js tests/input-interruptions.test.js tests/touch-controls.test.js tests/settings-keyboard.test.js tests/precision-reload.test.js tests/dodge-runtime.test.js tests/frame-pacing.test.js tests/combat-step.test.js`; `npm test`; `npm run check`; `git diff --check`. Record commands/counts/exits, compare old assertion calls and inspect protected files. Self-review input acceptance/order, no cached/writable mirrors, capture clear order and fixture scope. Explicit-file commit; report baseline/RED/GREEN/results/files/commits/limits to assigned ignored SDD report, never force-add it.

Controller owns independent task/whole-release review, fresh full/module/range checks, native browser keyboard/fire/interruption/reacquisition where supported, GitHub exact-head CI and private Site publication. Preserve pending remote/physical-device limits truthfully; do not claim performance or gameplay bug fixes from an ownership refactor.
