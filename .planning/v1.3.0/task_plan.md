# v1.3.0 Task Plan

## Goal
Add a readable weakpoint opportunity to miniboss and boss attack windups: a precise shot at the exposed core deals bonus damage and interrupts the telegraphed attack. Verify the full game and publish to the existing owner-private Site.

## Phases
1. Confirm version, clean source checkout, and Site access — complete.
2. Write failing unit/runtime tests for weakpoint geometry, bonus damage, interruption, and ordinary-hit behavior — complete.
3. Implement the weakpoint state, feedback, and enemy visual cue — complete.
4. Run regression, syntax, diff, review, and desktop/narrow-screen browser checks — in progress.
5. Update version/docs, package, and deploy to the same private Site — pending.

## Decisions
- Only minibosses and bosses expose a core, and only while an attack is charging.
- The core is centered on the upper chest and scales with enemy size; normal body hits retain existing damage.
- A core hit multiplies the normal weapon damage (including existing critical/execute rules) by 1.5 and cancels the current attack, followed by a short recovery before the enemy can attack again.
- Rifle shots, rifle skill, Phase Blade slashes, and Phase Blade skill use the same core-hit rule.
- HUD target information, crosshair state, enemy core glow, and combat feedback identify the opportunity and successful interruption.
- Retain Canvas rendering, current wave balance outside the charge window, both roles, and the existing Site audience.

## Errors Encountered
| Issue | Resolution |
|---|---|
| Site helper initially inherited the unavailable global proxy at `127.0.0.1:1080` | Reissued same-site credentials and used process-local Git config environment overrides; persistent Git settings were untouched. |

## Verification
- TDD: confirm each new behavior test fails before implementation.
- Full `npm test`, JavaScript syntax checks, `git diff --check`.
- Browser check the exposed core cue at desktop and 390×844; verify weapon/UI remain usable.
- Confirm production deployment result from Sites.
