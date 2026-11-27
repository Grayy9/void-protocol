# v1.3.0 Findings

## Baseline
- Project: dependency-free Canvas FPS; current source version is v1.2.9.
- Site project ID: `appgprj_6af008e5354c819184025c89623d3bec`.
- Site audience: owner-only custom allowlist; preserve it.
- Baseline Git commit: `42647348d9aba7d78774cdd4b22638651c6e8a1e`.
- Baseline working tree was clean.
- Current `planAttack` records the active windup as `enemy.attack`; `game.js` resolves center-screen rifle/skill rays and Phase Blade slashes before the enemy update loop.
- Miniboss/boss procedural models already have a chest/core visual; the HUD target panel and crosshair expose a `data-state` for dynamic feedback.
- `strikeEnemy` applies critical and execute multipliers, so the weakpoint multiplier should be applied to its base damage to preserve those rules.

## Intended behavior
- While a miniboss or boss has `enemy.attack`, a narrow scale-relative upper-chest core is vulnerable.
- A hit in that region during the windup deals 1.5× base damage and cancels the current enemy attack. A short cooldown prevents immediate reattack.
- Any hit outside the core, or any hit during non-windup time, uses existing damage and attack behavior.
- Rifle, rifle skill, Phase Blade slash, and Phase Blade skill use the same geometric rule.
- HUD, feedback text, and model glow explain both the opportunity and the successful interruption.

## Verification baseline
- Site access is owner-private and current user role is owner.
- Site source helper now resolves to this checkout at the baseline commit.
- `npm test` baseline still needs a fresh run during this task.
