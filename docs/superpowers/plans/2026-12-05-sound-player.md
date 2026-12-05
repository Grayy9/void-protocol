# Sound Player Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Make mute silence current output immediately, expose its semantic state, and move Web Audio and cue definitions out of combat composition.

**Architecture:** One injected platform factory owns enabled/context/output and individual voice envelopes. game.js retains the original action timing and selects private named cues through play; its native button synchronizes text and aria-pressed from the applied enabled value.

**Tech Stack:** Native JS/Canvas/ESM, Node>=20, node:test/VM, zero dependencies.

**Spec:** `docs/superpowers/specs/2026-12-05-sound-player-design.md`

## Global Constraints

- 保持原生JS/Canvas、Node>=20、无第三方依赖、两角色六战区、无新手训练，后端静态服务和视角/战斗时序保持现状。
- 版本1.5.6，既有GitHub和owner-private Site按原流程交付。不读取、改动或发布无关未跟踪 `sites/`。
- 不增加音乐、音量滑块、持久化音效偏好、事件总线或应用服务。
- 保留现有22组声学参数、叠加和触发位置；声音同步调度，不等待resume Promise，不建立重放队列。
- 创建播放器或纯切换开关不建设备。静音断开旧输出，重开不重连旧音尾；设备异常不阻断战斗。
- 入口保留动作成功判定、cue变体、按钮注册和作战状态。无浏览器全局的模块原生import成功。
- 默认本页开启；重开、暂停、恢复、死亡、回菜单保留选择。所有自动化、浏览器及远程证据据实记录。

## Review Focus

- Mute20ms after deploy, then enable while its400ms voice is alive: old output cannot reconnect; prove graph isolation and next voice uses a new output.
- Suspended context with rejecting resume and repeated toggles: no unhandled rejection or deferred replay; retry next play and preserve enabled state.
- Missing/throwing/closed context and synchronous voice construction failure: no gameplay exception, later valid playback possible, no cross-context output reuse.
- Original conditional cues and concurrent rifle shot/hit retain exact parameters and action order; table test all22 and runtime route both roles.
- Native sound button conveys initial and changed pressed state with pointer/Enter/Space, and page lifecycle does not reset choice; runtime plus actual browser checks.

---

### Task 1: Extract sound ownership and fix immediate mute

**Files:**
- Create: `dist/platform/audio.js`, `tests/audio.test.js`, `tests/sound-controls.test.js`, optional shared `tests/audio-runtime.js` for recording Web Audio, `docs/v1.5.6-release.md`.
- Modify: `dist/game.js`, `dist/index.html`, `tests/game-runtime.js`, `package.json`, `README.md`, `docs/architecture.md`, `docs/v1.5.5-release.md`.

**Interfaces:**
- `createSoundPlayer({createContext})` returns `play(cue)`, `setEnabled(value)` returning Boolean applied value, read-only `enabled` getter. Module private cue table uses exact22 rows in binding spec; do not export table, browser globals, mutable device/debug state or generic tone APIs.
- game.js uses lazy browser context factory; original cue calls stay in place. Remove old sound/audio variables and tone. Button sets text and aria-pressed from returned applied value.
- VM may accept optional `AudioContext` before source evaluation in its existing options object. Remove only `sound=false` fixture dependency; default absent device remains silent and all existing behavior assertions retained.

- [ ] Read binding spec and audit. Add recording context support sufficient to capture gain/oscillator scheduling and connectivity; shared fixture if useful, no wall sleeps. Add actual-entry regressions before product changes: context currentTime2,normal start schedules deploy until2.4,button click at2.02 must disconnect output; initial and toggled aria-pressed true/false. Run `node --test tests/sound-controls.test.js` against old production and record expected assertion failures separately from setup errors. A rejecting-resume regression must handle observation safely without leaving suite unhandled errors; use a child process or rejection-aware recording promise as appropriate.
- [ ] Add native `tests/audio.test.js` before module with missing-import RED recorded separately. Verify22 exact cue envelopes, master gain1, frequency endpoint max20, starts/stops from current time, overlap, lazy/no-op unknown+disabled+switch, context reuse, instances and read-only enabled. Verify20ms disconnect/re-enable/new output, idempotence, no deferred replay after resume resolves, voice onended cleanup, factory/sync failures and subsequent retry, closed replacement and rejection handling.
- [ ] Implement module per spec: output per enabled epoch, no device on toggle, no old output reconnect. Create/retain output only when connected successfully; on context replacement discard prior output. Isolate synchronous failures and handle resume rejection immediately. Clean partial voice nodes if construction/scheduling fails where references exist, while preserving other voices. Onended cleanup independent of current master output.
- [ ] Integrate all20 original tone sites/22variants through names in original positions. Keep combat decisions, RNG, damage, frame ordering and lock code unchanged. HTML initial aria-pressed true; click updates visible/semantic state; pure toggles do not play new sounds. No new listeners or storage. Strengthen runtime coverage for deploy/rifle fire+hit/blade routes, mute preventing new nodes, page lifecycle preserving choice and button consistency.
- [ ] Run `node --test tests/audio.test.js tests/sound-controls.test.js tests/game.test.js tests/input-interruptions.test.js tests/mixed-input.test.js tests/keyboard-input.test.js`; then full `npm test`, `npm run check`, `git diff --check`. Existing checker discovers module automatically, no checker edits. Read staged diff for complete cue mapping and unchanged combat order. Commit only scoped files.
- [ ] Update1.5.6 version/footer/README and architecture diagram, module inventory, ownership, error/mute contracts and regressions. Record meaningful RED/GREEN and tests in release; distinguish recorded audio graph from actual hearing. Append controller-supplied actual v1.5.5 remote record from `.planning/look-input-2026-12-04/remote-results.md`. Leave v1.5.6 QA/review/remote gates pending. Write detailed task-1-report at assigned SDD directory with files, commands, exact results, baseline reproduction, self-review and concerns; return compact status/commits/tests.

Controller owns independent reviews, fresh verification, actual browser QA, ordinary main push/exact-head CI and owner-private Site publishing. No worker helpers/subagents or network publication.
