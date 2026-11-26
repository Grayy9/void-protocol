# Progress — 2026-11-26

- Confirmed the prior v1.2.5 source is committed and the worktree is clean.
- Reviewed existing touch controls and mobile UI rules; found mobile movement pads are 45px/6px-gap and there is no sprint control.
- Selected a bounded touch-control update: add hold-to-sprint and normalize touch targets to 48px with 8px spacing and safe-area offsets.
- Added a regression test that reads the touch-key markup from the actual HTML; verified RED because the Shift button did not exist.
- Added a touch sprint button mapped to `ShiftLeft`, named the direction controls, and normalized mobile target dimensions/gaps with safe-area insets.
- Verified the new touch handlers in RED/GREEN: hold sets sprint, release and cancellation clear it.
- Fixed the menu footer release marker, which still displayed v1.2.5.
- `npm test`: 57/57 pass. All 12 `dist/*.js` files pass `node --check`; `git diff --check` passes.
- At 375×812, browser-computed styles confirm 48×48px targets, 8px gaps, 12px side insets, and 368px combined control width. The browser viewport did not emulate a coarse pointer, so visual appearance of the touch overlay itself was not asserted.
- Site workflow pushed commit `291182943df4c056ca0c2c8df779187703717c21` and packaged the static release archive.
- Private deployment returned `succeeded` at `https://void-protocol-gn202.tameden3.chatgpt.site`; owner-only audience was preserved.
