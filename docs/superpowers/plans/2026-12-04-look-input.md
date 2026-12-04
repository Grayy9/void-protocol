# Look Input Boundary Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Give native look gestures one private owner and independently testable policy while preserving immediate aim and pure combat previews.

**Architecture:** Add one injected platform adapter; keep event registration, lock/pause/attack orchestration and the two simulation call sites in game.js. The adapter owns edge/finger state and returns read-only projected angles.

**Tech Stack:** Native ESM/Canvas, Node>=20, node:test/VM; no dependencies or build step.

**Spec:** `docs/superpowers/specs/2026-12-04-look-input-design.md`

## Global Constraints

- Preserve native JS/Canvas, Node>=20, no third-party dependencies, two roles and six sectors; no tutorial, accounts, APIs or data services.
- Do not inspect/change unrelated sites/. Backend modules remain unchanged.
- Immediate mouse/touch angle application; no queue or RAF relocation. Repeated simulation previews must not consume input or write angles.
- Private edge/finger state, no debug mirrors. Keep lock, lifecycle, holds/capture, attacks, movement and simulation order in game.js.
- Preserve existing numeric policies, finite-client checks, truthy lock semantics and clearEdge/clear distinction, including coarse early return and rejected pause.
- Keep all original behavioral assertions; replace only direct edgeLook fixture access with events and observable behavior. No extra malformed-delta or zero-size policy changes.
- Version1.5.5; exact historical1.5.4 remote evidence supplied by controller. New native/CI/publication evidence must remain honest.

## Review Focus

- Repeated edge previews before a commit cannot overrotate or change collision/parry order; exercise actual nextCombatStep and retain the complete-frame parry regression.
- A new player object after start must receive subsequent input; callbacks read live player and sensitivity.
- clearEdge during lock/leave must preserve a look finger, but full lifecycle clearing must discard it; include coarse early return, blur and hidden transitions.
- Off-canvas/unlocked moves and irrelevant fingers cannot rotate or steal input; include absent target, empty changedTouches, locked target override and matching cancel outside playing.
- Viewport resize and pitch limits cannot create hidden normalization; table-test boundaries, no-edge out-of-range pitch, and zero/small viewport characterization.

---

### Task 1: Own mouse, touch and edge look in an injected platform adapter

**Files:**
- Create: `dist/platform/look.js`, `tests/look-input.test.js`, `docs/v1.5.5-release.md`.
- Modify: `dist/game.js`, `tests/game.test.js`, `tests/swept-parry.test.js`, `tests/input-interruptions.test.js`, `package.json`, `dist/index.html`, `README.md`, `docs/architecture.md`, `docs/v1.5.4-release.md`.
- Optional only if needed for meaningful runtime regressions: `tests/game-runtime.js` (coarse option/listener-options recording) and `tests/look-sensitivity.test.js`. Default runtime behavior and existing assertions must be preserved.

**Interfaces:**
- Export `createLookInput({canvas,getState,isPointerLocked,getSensitivity,readAngles,writeAngles})`; callback meanings and exact constants are in the binding spec (read that spec before coding).
- Return `mousemove(event)`, `touchstart(event)`, `touchmove(event)`, `touchend(event)`, `clearEdge()`, `clear()`, `previewAngles(angles,dt,{width,height})`.
- `writeAngles({yaw,pitch},{centerAim})` mutates only current player's yaw/pitch; composition recenters aim only for true. `previewAngles` returns new yaw/pitch without any writes or consumption.
- Keep `lookStep(dt)` returning a cloned full player merged with projected angles; its preview and commit positions remain unchanged.

- [ ] Add native-import adapter tests before product edits. Cover immediate mouse factors.0024/.002 and touch.006/.004, both pitch limits±.8, live sensitivity, zero-move centerAim, nonplaying/target filtering, finite client vs raw delta handling, truthy lock suppression, one finger and matching-only preventDefault/release, clear vs clearEdge, instances. Missing-module RED is initialization evidence, not a prior bug.
- [ ] Add numeric projection tests:48CSSpixel boundaries, speeds1.8/1.3, both signs/saturation, current width/height, zero/small leading-band priority, untouched pitch with no edge/lock, repeated varied-dt previews with frozen angle input and no write callback. A direct one-step projection must equal the same projection after repeated previews.
- [ ] Before removing closure state, migrate existing game/swept-parry directedgeLook fixtures to native registered mousemove events and visible angle/completeframe/parry assertions. Run `node --test tests/game.test.js tests/swept-parry.test.js tests/look-sensitivity.test.js tests/input-interruptions.test.js` against old production to establish preserved baseline (existing behavior tests should pass). Do not represent this behavior-preserving extraction as a behavioral bug RED.
- [ ] Implement the injected module without browser/combat imports or event listeners; integrate it before startup can call clear/lock. Replace every old state access; preserve mouse/touch math, event passive options, preguard edge clears and all attack/hold/capture/lifecycle ordering. Keep native requestPointerLock and its error messages unchanged. Keep preview/commit scheduling exactly in place.
- [ ] Strengthen runtime regressions through registered events: fresh start writes new player; blur/hidden full clear; coarse lock clears edge but keeps finger; rejected pause clears edge without full clear; listener passive flags if optional harness extension is used. Compare angle/movement after repeated nextCombatStep previews against a direct commit and retain swept-parry complete-frame exactly-once reward.
- [ ] Run focused `node --test tests/look-input.test.js tests/look-sensitivity.test.js tests/input-interruptions.test.js tests/touch-controls.test.js tests/mixed-input.test.js tests/frame-pacing.test.js tests/game.test.js tests/swept-parry.test.js tests/keyboard-input.test.js`, then full `npm test`, `npm run check`, `git diff --check`. No checker changes expected; recursive graph/native imports discover the new module. Self-review full diff and commit only scoped files.
- [ ] Update version1.5.5, architecture ownership/inventory/contracts/regression strategy, README and release note. Append controller-supplied actual v1.5.4 remote record. Record tests honestly, distinguish adapter/VM from native device validation, leave new remote gates pending. Write detailed task-1-report containing files, commands/results, preserved baseline, import RED/GREEN, self-review and concerns; return compact status/commits/test summary.

Controller owns task review, fresh validation, actual browser QA, whole-release review, ordinary main push/exact-head CI, and existing owner-private Site publication. No worker helpers or network publishing.
