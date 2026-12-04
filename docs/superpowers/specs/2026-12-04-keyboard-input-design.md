# Keyboard input ownership and overlay navigation — v1.5.2

## Intent and current evidence

Continue v1.5.0's architecture separation by moving keyboard event policy into a platform module. Composition still owns gameplay actions and the independent keyboard/touch hold sets. Fix a real navigation defect rather than only relocating the one-line handler.

Current `game.js` lets native Tab through only on menu/paused. On death/upgrade it prevents Tab and calls `openDetails`, which cannot open in those states. The existing VM reproduces tabPrevented=true on dead/upgrade and false on menu/paused. In a natural-death native browser at 320×568, Tab on restart leaves focus on restart instead of reaching home. Movement-arrow prevention is also global, preventing ordinary overlay scrolling when no form control has focus.

## Required behavior

- Tab/Shift+Tab stay native on menu, paused, dead and upgrade. In playing/details, keep the existing Tab details toggle; repeated Tab never toggles repeatedly.
- Escape still closes details, pauses playing or resumes paused, including from a settings input; repeats do nothing. Dead/upgrade Escape must not resume a finished/frozen run.
- Focused input/select/textarea keep non-Escape keys; focused buttons keep Space/Enter native activation. Modifier-key behavior is otherwise unchanged.
- Digit1/2/3 choose the corresponding upgrade only during upgrade; invalid indexes are harmless. Selection returns before any combat key hold is recorded.
- In playing, preserve WASD/Space/arrows default prevention, Space dodge, Q skill, E overdrive, F tactical and R reload, single activation on initial press, and held keys for movement/Shift. Unknown keys retain prior hold semantics while playing.
- Outside playing, movement keys and unhandled keys stay native for scrolling/navigation and cannot record combat holds or invoke combat actions. Details Tab/Escape remain explicit shortcuts.
- Keyup always releases the keyboard source, even after state changes or when a form owns focus. It must not cancel an independent touch hold. Re-read current state after an action before adding a hold.

## Module boundary

Add `dist/platform/keyboard.js` exporting `createKeyboardInput({getState,actions,hold,release})`, returning `{keydown,keyup}` handlers. `actions` has `details()`, `escape()`, `upgrade(index)`, `dodge()`, `skill()`, `overdrive()`, `tactical()`, `reload()`. All dependencies are supplied; the module imports no DOM, browser global, storage, rule or presentation dependency and does not install listeners at import or construction. It owns routing/default-prevention policy, not game state or held-source storage.

`game.js` imports the factory, supplies existing action closures and hold/release callbacks, and installs the two listeners. Existing blur/visibility/pointer-lock, mouse, touch, movement, frame and combat logic remain in place. The shared VM node may gain normal `click()` activation so upgrade-digit integration can exercise actual onclick behavior; no dependency injection broadening or assertion removal.

## Constraints and verification

Native JS/Canvas and Node >=20, no third-party dependencies, tutorial, new network service or gameplay balance changes. Preserve untracked sites/. Keep both roles/six sectors and all existing regression assertions. Update package/footer/README and architecture ownership/inventory to v1.5.2; record v1.5.1 actual remote results only after controller supplies them. New release records pending gates honestly.

Add failing integration tests on the old handler for dead/upgrade Tab and noncombat arrow default behavior before extraction. Add isolated adapter tests for native form/button input, repeats, command ordering, dynamic state and unconditional release. Preserve existing settings-keyboard, input-interruptions, mixed-input, dodge, tactical and precision-reload regression tests. Run full npm test/check/diff check; native browser exercises natural-death restart→home Tab, short-dialog arrow scrolling, menu/pause range adjustments and playing/details Tab/Escape. Upgrade behavior is covered deterministically by runtime tests; do not claim a natural wave clear unless performed.

Controller handles independent task/final reviews, ordinary GitHub main sync, exact-head Node20/Linux CI, existing owner-private Site publication and actual verification records.
