# Findings — v1.2.6

- The touch overlay contains movement keys, reload/hook, and fire/slash controls but no sprint control; keyboard sprint is `ShiftLeft`.
- Touch input already uses pointer capture and clears held keys on pointer-up and pointer-cancel.
- Existing movement pad uses 45px buttons with 6px gaps; action buttons are 60px with 12px gaps. Three 48px action buttons plus 8px gaps fit at 375px.
- UI search guidance supports touch targets at least 48px and 8px gaps, plus safe-area-aware fixed controls.
- Baseline v1.2.5 is clean at commit `5db812027b4a9687b5bb4b9b4f9aa200a9b6b5dd`.
- First local browser snapshot still displayed v1.2.5 in the menu footer; update this visible release marker to v1.2.6 before publication.
- At a 375×812 browser viewport, computed CSS reports 48×48px buttons, 8px gaps, 12px side insets, and a 368px combined width for the movement pad and three-button action row. The viewport control does not emulate `pointer:coarse`, so the touch overlay did not render in the screenshot.
- After reload the local menu footer showed v1.2.6.
