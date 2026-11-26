# v1.2.6 — Mobile sprint controls

## Goal
Give touch players a reliable sprint action and more comfortable, safe-area-aware combat buttons.

## Scope
- Add a hold-to-sprint touch control using the existing Shift movement behavior.
- Make mobile movement/action targets at least 48px with 8px spacing, keeping controls within safe-area insets.
- Preserve the existing rifle reload / blade hook and fire / slash actions.

## Phases
1. Inspect touch input and record exact UI behavior — complete.
2. Add regression coverage for sprint pointer down/up/cancel — complete (test observed failing before HTML control was added).
3. Implement the control and mobile spacing — complete.
4. Run full checks and inspect a narrow viewport — complete (57 automated tests, 12 JS syntax checks, diff check, 375×812 computed styles).
5. Package and publish v1.2.6 to the existing private Site — complete (deployment succeeded at the existing owner-only URL).

## Decisions
- Reuse the existing `data-key` pointer-capture path with `ShiftLeft`; this ensures sprint is released on pointer-up and pointer-cancel without duplicating movement logic.
- Fit three 48px action buttons with 8px gaps on 375px screens alongside the existing directional pad.
- Preserve existing Site project and owner-private audience.

## Errors
- None.
