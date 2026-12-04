# Keyboard Input Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Isolate keyboard routing and restore native overlay navigation without changing combat or mixed-source input ownership.

**Architecture:** A dependency-injected platform factory returns keydown/keyup handlers. Composition supplies current state, existing actions and keyboard hold/release callbacks and keeps listener/lifecycle ownership.

**Tech Stack:** Native JavaScript ESM/Canvas, Node >=20, node:test.

**Spec:** `docs/superpowers/specs/2026-12-04-keyboard-input-design.md`

## Global Constraints

- Native JS/Canvas and Node >=20, no third-party dependencies, tutorial, new network service or gameplay balance changes.
- Preserve untracked sites/ and all existing test assertions.
- Keep mouse/touch/blur/visibility/pointer-lock, simulation, frame and action implementations unchanged; composition retains mutable holds and state.
- Platform module imports no browser globals, rule/presentation dependencies or storage and installs no listeners.
- Version/package/footer/README/architecture identify v1.5.2; release records distinguish performed and pending verification.

## Review Focus

- Native Tab/Shift+Tab and movement arrows on every noncombat overlay, without changing playing/details Tab shortcut.
- Focused inputs/selects/textareas and Space/Enter buttons retain native behavior, with Escape still active.
- Repeated shortcut events cannot toggle pause/details or spend resources repeatedly.
- Upgrade selection returns before hold recording even when its callback returns to playing.
- Keyup after state/form changes releases keyboard while retaining independent touch sources; state-changing callbacks cannot add stale holds.

---

### Task 1: Keyboard platform adapter and navigation correction

**Files:**
- Create: `dist/platform/keyboard.js`, `tests/keyboard-input.test.js`, `docs/v1.5.2-release.md`
- Modify: `dist/game.js`, `tests/settings-keyboard.test.js`, `tests/game-runtime.js`, `docs/architecture.md`, `package.json`, `dist/index.html`, `README.md`, `docs/v1.5.1-release.md`

**Interfaces:**
- Consumes existing composition actions and keyboardHolds/syncMovementKey; existing VM fixture loads only requested named imports.
- Produces `createKeyboardInput({getState,actions,hold,release}) -> {keydown,keyup}`; exact actions and routing behavior are in the spec.

- [ ] Read spec and current handler plus existing input tests. Add integration regressions before production edits: dead and upgrade Tab/Shift+Tab not prevented and state unchanged; ArrowDown outside playing native/no hold and playing still prevented/held. Watch the old handler fail these assertions. Add no weakened/deleted existing assertions.
- [ ] Add isolated adapter tests for spec's eight action callbacks, command repeat handling, native targets, late state reads, unconditional releases and independent factory behavior; importing module in Node must require no browser. Watch module tests fail before creating the module.
- [ ] Implement factory and replace only the existing keydown/keyup listener bodies with explicit injected action and hold/release callbacks. Preserve state-sensitive callback ordering. Add ordinary node `click()` semantics to VM fixture only if required for actual upgrade digit integration, and test selection once with real runtime state/next-wave assertions; do not broaden injected imports.
- [ ] Verify focused tests including settings-keyboard, keyboard-input, input-interruptions, mixed-input, dodge-runtime, tactical-runtime and precision-reload. Then run full `npm test`, `npm run check`, `git diff --check`. Report exact results and RED→GREEN evidence.
- [ ] Update version to v1.5.2, concise README/release note, architecture diagram/ownership/full production inventory for keyboard policy module. Append controller-supplied v1.5.1 remote evidence when available; leave new remote/browser gates pending. No unrelated formatting or gameplay edits.
- [ ] Self-review and commit only assigned files; full report to task-1-report.md. Controller owns native browser checks, independent task/final reviews and publication.

Controller verifies native natural-death restart→home Tab and ArrowDown scroll on a short overlay, pause/menu settings, playing/details Tab/Escape and no new console error. Controller records actual QA, resolves task review, performs whole-change review, then syncs main and private Site and records final remote evidence.
