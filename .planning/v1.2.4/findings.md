# Findings

- Clean standalone repository, HEAD 79f5e43, package v1.2.3; source is the deployable dist directory. No project-specific AGENTS.md. Parent contest instructions apply only to APMCM.
- 36 baseline tests pass. Existing pointer-lock fallback, blur/visibility pause, details freeze, collision and routing work already exist.
- renderCombatInfo runs at 20 Hz; update currently calls sync every blade frame or whenever regen/shield is active.
- targetOnRay already respects cover height and tall bosses. Reuse it for target awareness rather than a separate approximate selector.
- Site project appgprj_6af008e5354c819184025c89623d3bec; user explicitly authorized private publication to the established void-protocol Site.
- First source helper attempt failed because global Git proxy points at unavailable 127.0.0.1:1080. Retrying with process-only Git proxy overrides, leaving user configuration unchanged.
- list_sites(role=owner) confirmed matching Site is active and current user owns it. Access policy revision 1 contains only the owner account, zero external visitors and no groups/editors. This supplies current owner-only audience evidence for private deployment despite get_site not being exposed by discovery.
