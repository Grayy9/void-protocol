# Modular Runtime and Static Backend Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Upgrade VOID PROTOCOL to v1.5.0 with modular static backend, isolated preferences and rendering, and enforceable module validation while preserving combat.

**Architecture:** Keep `dist/game.js` as browser composition/simulation root. Extract platform preferences and snapshot-driven presentation; split the existing local HTTP launcher into request and path modules. Static hosting remains unchanged.

**Tech Stack:** JavaScript ESM, Canvas, Node.js built-ins, node:test; no third-party runtime dependencies.

**Spec:** `docs/superpowers/specs/2026-12-04-modular-runtime-design.md`

## Global Constraints

- 保持无第三方运行依赖；支持 Node.js 20 及以上。
- 保留 `node server.cjs`、`npm start`、默认 `127.0.0.1:4177` 和根路径首页。
- 私人站点继续静态托管 `dist/`，保持现有 project_id 和 owner-only 访问范围。
- 保留双角色、六大战区、波次、强化、输入、音效和现有 HUD；不新增新手训练。
- `nextCombatStep`、`update`、`updateStep` 的事件次序、碰撞算法及随机数消耗保持一致。
- 已有 405 项测试及其行为断言继续有效；不得删除断言来通过重构。
- 未跟踪的 `sites/` 不修改、不提交。

## Review Focus

- Denied localStorage getters and multiple isolated preference instances must not crash or leak state: Task 2 tests.
- Renderer must not mutate shared enemies/effects or consume RNG: Task 3 frozen-snapshot and gameplay-frame tests.
- Near-plane geometry, six sectors and both weapon roles must still produce finite Canvas output: Task 3 tests.
- Encoded separators, malformed paths, symlinks and aborted HTTP requests must not escape the root or crash the process: Task 1 real HTTP tests.
- New nested ESM imports must resolve with actual named bindings, without hidden VM dependencies or cycles: Task 4 module graph/native import tests and browser smoke.

---

### Task 1: Modular static backend

**Files:** Create `server/asset-path.cjs`, `server/static-server.cjs`, `tests/static-server.test.js`; modify `server.cjs`.

**Interfaces:** `createStaticServer({root}) -> http.Server` (not listening); asset path module used only by server. Launcher defaults loopback port 4177, supports `PORT=0` and valid integer ports, reports actual bound URL; invalid configuration/startup failure exits nonzero with concise error.

- [ ] Write real HTTP tests against temporary assets and ephemeral listener. Cover GET `/` and nested JS with query, MIME/length, HEAD matching GET without body, 405 + Allow, malformed encoding 400, encoded traversal and outside symlink 403, missing/directory 404, internal failures 500 without exposing filesystem paths, abort followed by successful request, two independently started servers and clean shutdown. Include launcher subprocess default/configuration tests without occupying the user's existing port.
- [ ] Observe the new contract tests fail before implementation; record exact command and expected failures.
- [ ] Implement path resolution with decode once, null/backslash/invalid target handling and lexical plus realpath containment; permit in-root symlinks. Request handler streams ordinary files, handles disconnects/errors, sets correct type, length, no-cache and nosniff. Preserve browser entry behavior and no import side effects.
- [ ] Run focused tests and full `npm test`, syntax/diff check; self-review and commit explicit task files.

### Task 2: Isolated platform preferences

**Files:** Create `dist/platform/preferences.js`, `tests/preferences.test.js`; modify preference bootstrap only in `dist/game.js` and consolidate the duplicated sandbox in `tests/game.test.js`.

**Interfaces:** `createPreferences({lookup, storage, reducedMotion=false, onChange=()=>{}})` returns getters `lookSensitivity`, `screenShake` and methods `setLookSensitivity(value,persist=true)`, `setScreenShake(value,persist=true)`. `storage` is a function returning storage, invoked inside try/catch. lookup resolves existing paired control IDs. onChange receives current `{lookSensitivity,screenShake}` after a user set; initialization uses getters after factory returns.

- [ ] Add direct tests for independent instances, missing/throwing storage, throwing storage getter and setter, rounding/clamp/default, reduced-motion fallback, explicit saved preference, no startup writes, menu/pause synchronization with real instance values and stored strings. Observe missing module/API failures.
- [ ] Before importing the new factory in game.js, switch the duplicate bootstrap in `tests/game.test.js` to shared `gameRuntime` while retaining every original assertion. The duplicate hardcoded import list otherwise breaks the full suite at this task's gate.
- [ ] Move existing preference logic and binding into module without changing keys (`void-protocol-look-sensitivity`, `void-protocol-screen-shake`), limits (0.5–2.0 and 0–1), one-decimal quantization, displays (`×`, `%`) and all input multipliers. Keep entry `let lookSensitivity,screenShake` updated via onChange for existing regression observability. Do not touch simulation/input behavior.
- [ ] Run preference/sensitivity/shake/keyboard tests and `npm test`; self-review and commit explicit files.

### Task 3: Snapshot-driven world and weapon presentation

**Files:** Create `dist/presentation/projection.js`, `dist/presentation/world.js`, `dist/presentation/weapon.js`, `tests/presentation.test.js`; modify only render-related imports/functions/frame calls in `dist/game.js`.

**Interfaces:** `drawWorld(ctx,frame)` and `drawWeapon(ctx,frame)` receive explicit values and read-only entity references; projection exports named helpers with explicit camera/viewport/eyeHeight arguments. Frame uses width/height/focal/view/eyeHeight/time plus only the scene fields each renderer reads; weapon uses width/height/role/bladeSwing/aiming/walk/recoil/ammo/reloading/reloadProgress (number).

- [ ] Characterize existing production Canvas commands on controlled fixed frames for six sectors and both roles, and rendering on paused/menu states; capture deterministic expectations in tests/fixtures if useful. Add direct projection tests with hand-derived coordinates (forward point maps to center), world geometry tests (points crossing 0.15 clip; behind geometry omitted), plus frozen state render purity and independent invocation tests. New module contract tests fail before extraction; preserve existing characterization during extraction.
- [ ] Extract projection/camera and scene drawing (including sky, covers, enemies, shields, warnings, resources, tactical nodes, projectiles, effects and hook) and weapon geometry. Preserve color/near clipping/stable sort/opacity behavior. Pass explicit snapshot from frame; retain shake RNG, preview enemy generation, clocks and damage flash in entry. Do not introduce global getter context, browser globals inside presentation, mutation, or RNG.
- [ ] Ensure unused entry rendering imports/arrays are removed and render modules remain browser/Node importable. Run focused drawing, shake, scenery and whole `npm test`; record entry size reduction and commit.

### Task 4: Integration, module validation and v1.5.0 documentation

**Files:** Modify `tests/game-runtime.js`, `package.json`, `.github/workflows/verify.yml`, `README.md`, `dist/index.html`; create `scripts/check.mjs`, `scripts/module-graph.mjs` if needed, `tests/module-graph.test.js`, `docs/architecture.md`, `docs/v1.5.0-release.md`.

**Interfaces:** `npm run check` checks nested published JS and server/script JS/CJS syntax and browser module imports/cycles/layer boundaries, returning nonzero with actionable file/reference on failures; reusable graph helper may serve tests. Node20 compatible. Keep existing `npm test` and `npm start`.

- [ ] Fix named import binding resolution in shared `tests/game-runtime.js` (use only requested imports/aliases; no Object.assign namespace leaks); keep narrow one-line named imports if a complete parser is unnecessary. The duplicate suite was already consolidated in Task 2.
- [ ] Test graph on temporary sample modules for missing import/incorrect named binding, cycle, browser-to-server reference and valid nested DAG; run native ESM imports on actual non-entry modules without DOM. Test helpful error exit for syntax failure and successful recursive validation including nested files. No external parser dependency.
- [ ] Add recursive validation command and wire CI to it. Correct entry module imports as needed, without reformatting untouched combat code.
- [ ] Update package/footer to 1.5.0, Node engine >=20 and README current release/commands. Write architecture doc with full production source inventory, dependency diagram, composition/domain/presentation/platform/server ownership, service limitations, extension guidelines and regression strategy. Release notes state actual evidence and remaining limitations.
- [ ] Run full `npm test`, `npm run check`, `git diff --check`; self-review and commit explicit files. Controller completes final review, real browser smoke, GitHub push and original private Site deployment, then records exact results honestly.
