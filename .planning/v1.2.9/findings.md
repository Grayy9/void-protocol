# v1.2.9 Findings

## User-approved scope
- Add a Rift Alert wave: a ground location is telegraphed, then explodes; players can dodge and nearby enemies can also be hit, making movement tactical.
- Preserve the existing two characters, centered crosshair, wave combat, upgrade loop, and current private Site audience.

## Baseline
- Source version: 1.2.8; source commit: daa1b68ce36792c9dcf9ce2859b07dab5a3d6b06.
- Baseline tests: `npm test`, 71 passed, 0 failed.
- No source changes existed at task start.
- The Site source checkout resolves to this worktree and the same baseline commit.

## Implementation facts
- `dist/expansion.js` owns the pure wave cadence, warning snapshot, timer, and radial target rules.
- `dist/game.js` uses the current update state to freeze timing on pause/upgrades, applies player damage through `takeDamage`, and enemy damage through the standard kill/drop flow.
- Existing `drawWarning` renders the ground marker; a separate fixed HUD status makes the dodge instruction readable at normal view angles and changes after the player leaves the blast radius.
- Rift enemy damage is credited for kills/drops/kill healing while excluding weapon lifesteal.
- Returning to menu clears warnings and active effect arrays; a lethal Rift hit exits the update before enemies can move again.
- New unit/runtime tests use real functions and game state through `tests/game-runtime.js`.
