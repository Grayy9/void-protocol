# v1.3.0 Progress

## 2026-11-27

### Discovery and setup
- Confirmed clean source worktree at v1.2.9 (`4264734`).
- Verified Site remains active and owner-only; earlier explicit user authorization to publish game updates remains in effect.
- Opened source helper against the existing Site.
- First helper attempts inherited the unavailable configured proxy. Resolved with process-local `GIT_CONFIG_COUNT` overrides; did not edit persistent Git config.
- Selected a focused boss-fight improvement: exposed-core attack interruptions.

### Implementation
- Added shared front-face core geometry to `combat.js`, matching the model's visible chest diamond at close and long range.
- Integrated core damage and attack interruption for rifle, rifle skill, Phase Blade slash, and Phase Blade skill; chain damage uses the original base value.
- Preserved the original three-beam target ordering and added a center-ray core prepass so ordinary coverage is unchanged while exposed cores remain interruptible.
- Added weakpoint HUD states, distance-aware blade messaging, and stronger charged-core visuals.
- Added four regression tests for rendered geometry, multi-target blade skills, chain damage, and distant blade HUD state.

### Verification and release
- Focused weakpoint/regression tests: 21/21 pass.
- Full regression: 93/93 pass; all 13 release JavaScript files pass syntax checks; `git diff --check` passes.
- Desktop and 390×844 local browser checks confirm the live combat HUD, centered crosshair, weapon readout, and narrow pause report layout.
- Final code review and Site packaging/publication remain.
