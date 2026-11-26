# Findings

- Baseline source cb163fe; game version v1.2.4. No uncommitted or interrupted work.
- Existing 47 tests pass on bundled Node v24.22.3. Use bundled Node for packaging: host Node v24.12.0 crashed in fs.cp during the prior release.
- Ammo capacity is hardcoded in reload(), doReload(), initial ammo and wave refill calls. All refill paths need to use stats.magazine while preserving initial 30 on new runs.
- Q damage and cooldown currently hardcoded per role; the two new shared upgrades must be applied once at release, with dynamic details and card values.
- showUpgrades currently creates options and freezes together; split rendering from entry so reroll cannot reset the quota or advance the wave.
- Site list confirms the same active Site is owner-only (policy revision 1, no groups/editors/external visitors). Keep project appgprj_6af008e5354c819184025c89623d3bec.
- Source helper uses process-only Git proxy overrides to avoid unavailable global 127.0.0.1:1080 proxy; user settings stay untouched.
