# v1.2.9 Progress

## 2026-11-27

### Discovery and baseline
- **Status:** complete
- Confirmed clean v1.2.8 worktree at the Site source baseline.
- Ran `npm test`: 71/71 pass.
- Confirmed the current Site remains owner-private and opened its source checkout.

### Implementation
- **Status:** complete
- Added rule tests first and verified the expected missing-feature failures.
- Implemented alert cadence, fixed-location telegraph, damage rules, and screen-readable escape status.
- Fixed menu effect cleanup and stopped enemy movement on the lethal Rift frame.
- Defined Rift kill rewards: credited kills retain drops and kill healing, while weapon lifesteal does not trigger.
- Updated README, release notes, package version, and in-game version label to 1.2.9.

### Verification and release
- **Status:** in progress
- `npm test`: 82/82 pass.
- JavaScript syntax: 13 files pass.
- `git diff --check`: pass.
- Desktop and 390×844 menu previews reviewed; final HUD warning screenshot/review pending.
- Second code review approved after fixing one redundant alert notice; Site packaging/publication pending.

### Errors
- Initial source-helper attempt used a malformed remote path; the configured local Git proxy was also unavailable. Reissued the same-site source credential and succeeded with process-local proxy overrides, leaving persistent Git configuration unchanged.
- Review identified persistent combat effects in the menu and a warning marker projecting below the viewport; fixed both and added runtime coverage.

### Test results
| Check | Result |
|---|---|
| Baseline `npm test` | 71 passed, 0 failed |
| Rift-specific unit/runtime tests | 11 passed, 0 failed |
| Full `npm test` | 82 passed, 0 failed |
| JavaScript syntax | 13 files passed |
| `git diff --check` | passed |
