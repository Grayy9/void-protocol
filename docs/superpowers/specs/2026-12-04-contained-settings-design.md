# Contained pause settings — v1.5.1

## Problem and evidence

After v1.5.0 publication, native browser QA at 390×844 reproduced horizontal clipping in the pause dialog: clientWidth 349, scrollWidth 420, setting card width 330, range right edge 382.5. `.dialog` uses a viewport-relative outer width and 45px padding, while `.look-control` independently uses `min(330px,90vw)` instead of its parent's available width. The death dialog shares these controls. Vertical scrolling is intentional on short displays.

## Required outcome

Settings cards and ranges fit their actual parent content width. Preserve the desktop 330px card cap, established appearance and control values. Pause/death dialogs have no horizontal content overflow at 320×568, 375×667, 390×844, 844×390 and 1280×800. All pause buttons fit at the narrowest width. Short dialogs retain accessible vertical scrolling. Settings still synchronize between menu and pause, keyboard range adjustment still works, and focus outlines stay visible. Menu controls fit the menu content box as well.

## Constraints

- Native CSS/JavaScript/Canvas and Node >=20; no new dependencies.
- No input, combat, gameplay, storage-key or backend changes; no tutorial.
- Fix sizing at its source; do not conceal overflow with `overflow-x:hidden` or clipping.
- Keep untracked `sites/` untouched; use the existing isolated branch and publication destinations.
- This reversible CSS correction uses recorded rendered RED→GREEN checks; do not add tests that assert CSS text or duplicate implementation.
- Update package/footer/README to v1.5.1 and create an honest release note. Include actual v1.5.0 GitHub CI and private deployment evidence in its release note. Do not claim v1.5.1 remote gates before they happen.

## Validation and release

Controller measures native rendered dialog/content/range bounds in the five viewports, exercises range endpoints and paired-menu synchronization, observes focus at narrow width and short-height vertical navigation, and checks death/menu/pause. No game state injection. Run `npm test`, `npm run check`, and `git diff --check`. Independent task and whole-change reviews precede ordinary GitHub main push, exact-head Linux/Node20 CI and existing owner-private Site publication. Phone hardware, native Pointer Lock and long-session combat are outside this CSS verification.
