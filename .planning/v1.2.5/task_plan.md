# v1.2.5 — Upgrade choices and skill builds

Continue the user's ongoing game iteration. Keep the existing Canvas implementation, controls, wave loop and owner-only Site.

## Bounded changes

- Add four upgrades: skill power (+20 percentage points, 5 stacks), skill recharge (12% shorter base Q cooldown per stack, 5 stacks), rifle magazine (+6 rounds, 5 stacks), blade parry recharge (each parry reduces remaining Q cooldown by .2 seconds per stack, 3 stacks).
- Show each card's actual before/after value, upcoming Roman rank and stack cap. Previews never mutate the run; values match role-specific attacks and limits. Details and left-side tiles include the new upgrades.
- One free reroll per cleared wave. Remain frozen and keep all combat state; avoid the displayed options when at least three other eligible options exist, otherwise fill from the remaining eligible pool. No duplicate cards or capped/incompatible upgrades. Reset allowance only on the next wave-clear panel.
- Expanded magazine must work for manual reload, automatic reload and wave preparation, with no reserve creation. Skill modifiers must affect only Q and preserve pause/reset behavior. Parry recharge only counts actual live projectile destruction.

## Phases

1. Inspect baseline/source and choose scope — complete (47 tests pass, clean v1.2.4 repository).
2. Write failing regression/feature tests — complete (9 new tests observed failing before implementation).
3. Implement upgrade data, gameplay and selection UI — complete.
4. Full verification, review and browser QA — complete (56 tests, 12 JS syntax checks, diff check, desktop and 390×844 HUD preview; wave-clear screen not reached in the browser session).
5. Document, package and publish existing private Site — in progress.
