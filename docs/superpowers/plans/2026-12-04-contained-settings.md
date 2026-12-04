# Contained Settings Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Remove reproduced pause/death settings clipping by sizing controls to parent content width.

**Architecture:** Correct shared CSS sizing without modifying the modular runtime or gameplay. Keep existing vertical dialog scrolling and cap settings cards at their established desktop size.

**Tech Stack:** Native CSS, JavaScript ESM/Canvas, Node >=20.

**Spec:** `docs/superpowers/specs/2026-12-04-contained-settings-design.md`

## Global Constraints

- Native CSS/JavaScript/Canvas and Node >=20; no new dependencies.
- No input, combat, gameplay, storage-key or backend changes; no tutorial.
- Fix sizing at its source; do not conceal overflow with `overflow-x:hidden` or clipping.
- Keep untracked `sites/` untouched; use the existing isolated branch and publication destinations.
- This reversible CSS correction uses recorded rendered RED→GREEN checks; do not add tests that assert CSS text or duplicate implementation.
- Update package/footer/README to v1.5.1 and create an honest release note. Include actual v1.5.0 GitHub CI and private deployment evidence in its release note. Do not claim v1.5.1 remote gates before they happen.

## Review Focus

- 320px pause primary button minimum width must fit after dialog padding.
- Long death report shares settings and requires both horizontal fit and vertical reachability.
- Short landscape viewports keep vertical scrolling; do not clip focus outlines.
- Shared settings CSS still caps desktop menu cards at 330px and fits their narrow parent.
- Keyboard-adjusted slider values and paired controls keep their original synchronization.

---

### Task 1: Contain shared settings and narrow dialog actions

**Files:**
- Modify: `dist/style.css`, `dist/index.html`, `package.json`, `README.md`, `docs/v1.5.0-release.md`
- Create: `docs/v1.5.1-release.md`

**Interfaces:**
- Consumes existing `.look-control`, `.dialog`, `.primary`, `.secondary` selectors; no DOM or JS contract changes.
- Produces parent-contained card/range/action sizing with existing desktop cap and functioning vertical overflow.

- [ ] Read CSS selector precedence and recorded RED evidence in the spec. Controller has native browser pause clientWidth349/scrollWidth420 at 390×844; treat this as the failing rendered check. Examine the primary minimum width at 320px too.
- [ ] Apply the smallest shared sizing correction: make `.look-control` respect parent width while retaining its 330px cap; ensure dialog action minimum widths cannot force overflow at 320px. Preserve style and focus behavior. No overflow hiding, unrelated formatting, gameplay edits or new tests that match CSS text.
- [ ] Update package/footer/README to v1.5.1 with a brief description. Add v1.5.1 release notes describing correction and pending controller browser/remote checks. Append v1.5.0 actual publication evidence: main e8431a98e80b6e6d32cc1349da49f6e09ca6eb91; GitHub Actions run47275797070 completed success; Site source0841529a50e29394e858af6682a9c5909936ef24; deployment appgdep_6b1254f05b388191bcc7d8113904eceb succeeded; URL https://void-protocol-gn202.tameden3.chatgpt.site. Preserve historical verification limits and identify superseded pending notes.
- [ ] Run `npm test`, `npm run check`, `git diff --check`; include exact outcomes in report. The controller owns browser GREEN checks and publication, so do not invent those results or control a browser.
- [ ] Self-review, commit only listed implementation/release files (controller will commit plan/spec separately), and write report with changes, test evidence, concerns and browser verification still required.

Controller then checks the required viewports, death/pause/menu, range keyboard endpoints and focus/vertical reachability; records actual evidence; dispatches independent task and final review; pushes and publishes through existing authorized destinations. No extra implementation task is implied.
