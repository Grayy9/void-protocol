# Progress — 2026-11-26

- Inspected existing source, tests, release notes and manifest; no interrupted changes found.
- Baseline npm test: 36/36 passing.
- Chose a bounded combat-awareness update and HUD refresh optimization under the ongoing iteration request.
- Source repository opening in progress; publishing tools currently do not expose get_site through discovery, audience resolution remains to be completed before publication.

- Source helper opened successfully after process-only Git proxy overrides; verified original HEAD unchanged.
- Added failing behavior tests, implemented center-ray target awareness, incoming-hit compass and 20Hz HUD sampling.
- Reviewer found stale death overlay when details focus loss returns to pause. Added failing regression and fixed closeDetails to reuse pause initialization.
- Added real frame-loop test, demonstrated failure with old 60 writes/60 frames behavior, restored new cadence and passed.
- Full test suite 47/47 passes; all dist JavaScript syntax checks and git diff --check pass.
- Browser verified rifle sustained fire, blade stage III, details and pause; no console errors. IAB Pointer Lock unavailable; existing fallback runs.
- Local-only frozen scene fixture confirmed target cards, hit compass and exposed boss. Measured and fixed 390×844 boss/target overlap; rechecked y=217/h46 versus y=289/h67. Notifications moved clear of target cards. Viewport override reset.
- Updated README and docs/v1.2.4-release.md; preparing archive and publication.
- Follow-up review accepted pause and HUD fixes; identified short-height layout edge. Added compact layout and verified 1280×600 and 700×390 screenshots with separate boss/target/notification regions. Preview tab closed and viewport restored.
- Current owner-only access confirmed via list_sites returned policy revision 1; preserving it for private deployment. Renewed short-lived source credential for packaging (never stored on disk).
- Windows helper could not spawn npm directly; checks completed separately, then helper invoked with no remaining commands.
- Host Node v24.12.0 crashed with native exit 3221226505 during prepare-site-build.cjs file copying. Bundled application Node v24.22.3 prepared identical static output successfully. Reran supported source helper under bundled Node, preserving source and credentials flow.
- Source helper verified/pushed 4457e8775f1a8ba7dd8eff6eb9ba527ee9906909 and created void-protocol-deploy-v1.2.4.tar.gz. Save-and-deploy-private succeeded with deployment appgdep_6b079f98f62881918d0611e5df0b3f05 and original production URL https://void-protocol-gn202.tameden3.chatgpt.site.
- Deployment itself is verified by the successful native tool result. No native Pointer Lock validation was possible in IAB; this remains the stated verification limit.
