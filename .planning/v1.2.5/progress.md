# Progress — 2026-11-26

- Read current game source, upgrade data, collision helpers, previous release notes and tests.
- Baseline 47/47 passing; chose a focused progression update within ongoing iteration authorization.
- Announced four upgrades, concrete stat previews and once-per-wave free reroll.
- Opening existing hosted source with supported helper; private audience verified via list_sites.
- Source helper opened the existing checkout at baseline commit `cb163fe0a0a39179278abb963468026422c39c11`; owner-only access preserved.
- Added nine focused regression tests and observed the expected failures before wiring gameplay and UI.
- Implemented Q damage/cooldown scaling, bounded stack behavior, live-only parry recharge, capacity-aware reload/refill and weapon HUD capacity.
- Added a per-wave free reroll using a separate random stream, plus non-mutating card previews with layer rank/cap and details-panel values.
- Full test suite passes 56/56; all 12 `dist/*.js` files pass `node --check`; `git diff --check` passes.
- Browser preview verified desktop entry and combat HUD plus the 390×844 combat HUD. This session did not reach the wave-clear panel, so reroll/card interaction is covered by automated game-runtime tests rather than an in-browser interaction.
- A full suite run first caught a stale 18-upgrade detail-panel assertion; updated that assertion to the new 22-item design and reran the suite successfully.
- Documentation and package version now target v1.2.5. Next: package/push through the Sites helper, then private save-and-deploy and confirm the production URL.
