# Pause/report entry position — v1.5.3

## Reproduced problem

At 320×568, scroll a paused dialog down to the home action, return home, redeploy and pause again. The shared dialog retains scrollTop61; the pause title begins at y=-6 while the dialog begins at y=12. Focus remains on the background pause button. The same dialog is used for natural-death reports, so preserving an old reading position can hide the new title/report entry. Native v1.5.2 keyboard navigation now works; this is a separate panel-opening defect.

## Outcome and design

Every successful `pause(dead=false)` transition into paused/dead resets the shared dialog's scrollTop and scrollLeft to zero, then focuses the visible updated heading with `focus({preventScroll:true})`. Add `id="overlay-dialog"` to the existing `.dialog` and `tabindex="-1"` to existing `#overlay-title`; the title stays outside normal Tab order. Native Tab from it reaches the first settings control, and native arrows can scroll the report. Apply the operation only after the title/report/button/visibility updates. Calls rejected by pause's existing state guard must not reset an already open reader's position or focus.

Composition already owns this dialog and its transitions; keep this small operation in `pause()` rather than adding a general panel framework for one call site. Do not change upgrade/details/menu entry behavior, focus trapping, gameplay, keyboard policy, mouse/touch, input-source clearing or simulation. Returning from details to a previously paused run invokes the same pause transition and gets the same reading start. Do not focus a bottom action initially: that would scroll short dialogs away from the title again.

## Verification and constraints

Native JS/Canvas and Node >=20, no dependency/tutorial/backend/balance changes. Preserve all existing assertions and untracked sites/. Add runtime RED tests on the old code for pause/death retained-scroll and missing heading focus before production edits; include repeated rejected pause calls and details→paused. VM nodes may gain normal focus(options) semantics that record document.activeElement, without broadening named-import injection. Keep existing keyboard/mixed-source/freeze tests.

Controller native QA covers 320×568,844×390,1280×800: scroll→home→redeploy→pause entry starts at0 with full heading visible and focused; natural death also starts at0; Tab moves to settings, arrows scroll, restart/home remain reachable. No game-state injection. Test full npm test/check/diff and independent task/final reviews, then exact-head GitHub CI and existing private Site publication. Update version/docs to v1.5.3 and append actual v1.5.2 publication evidence supplied by controller; never infer new remote/browser success from a previous version.
