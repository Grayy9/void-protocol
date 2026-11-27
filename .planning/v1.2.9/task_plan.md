# v1.2.9 Task Plan

## Goal
Add periodic Rift Alert combat waves with readable telegraphs, dodgeable blasts, and splash damage to nearby enemies, then verify and publish v1.2.9 to the existing private Site.

## Phases
1. Confirm baseline and current Site source checkout — complete.
2. Add failing rule and runtime tests for wave cadence, timing, blast radius, damage, and escape feedback — complete.
3. Implement Rift scheduling, ground warning, persistent HUD status, damage, and cleanup — complete.
4. Run full regression, syntax/diff checks, code review, and browser QA at desktop and 390×844 — in progress.
5. Update release notes/version, package, and publish to the existing private Site — pending.

## Decisions
- Rift Alerts begin on wave 4 and recur every fourth wave; the first warning appears after 5 seconds and later warnings appear 10 seconds after the previous blast.
- A single warning snapshots the player's current ground position, shows for 1.4 seconds, then explodes in a 2.8-meter radius.
- The blast deals 24 base damage to the player and 38 splash damage to each living enemy in radius. Player armor, shield, and dodge continue to apply.
- An on-screen warning changes from an escape instruction to a safe-state message as the player leaves the radius; the existing ground ring stays visible.
- Rift damage counts toward enemy damage/kills, drops, and kill healing, but does not activate weapon lifesteal.
- Pause and upgrade states freeze timers; death stops enemy updates immediately; entering the menu clears warnings and combat effects.
- Implement the small rule set in existing `dist/expansion.js`; integrate in `dist/game.js` and retain the current Canvas architecture.

## Errors
| Issue | Resolution |
|---|---|
| Initial source-helper attempt used a malformed remote path and encountered the configured unavailable local Git proxy | Reissued credentials and opened the checkout with a process-local Git proxy override; user Git configuration remains untouched |
| Code review found menu effects persisted and the ground warning could project off-screen | Added a persistent HUD instruction, menu cleanup, and a lethal-frame guard; added regression tests |
