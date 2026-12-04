# Overlay Entry Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Open each pause/death dialog at its title with predictable keyboard focus.

**Architecture:** Keep the existing composition-owned transition and add one bounded scroll/focus operation after its UI updates. The title gains programmatic focusability; no general dialog framework or input-policy change.

**Tech Stack:** Native JavaScript ESM/Canvas/HTML, Node >=20,node:test.

**Spec:** `docs/superpowers/specs/2026-12-04-overlay-entry-design.md`

## Global Constraints

- Native JS/Canvas and Node >=20,no dependencies/tutorial/backend/balance changes.
- Preserve all existing assertions and untracked sites/.
- Only pause/death entry behavior changes; no upgrade/details/menu entry redesign,focus trap,keyboard policy,mouse/touch,input-source clearing or simulation edits.
- Keep the operation local to composition-owned pause(),after its successful guard and updated UI.
- Version/docs v1.5.3 with honest browser/remote gates and supplied historical v1.5.2 publication evidence.

## Review Focus

- Long death reports after a previously scrolled pause must start at their updated heading.
- Focus must not scroll back down to bottom actions on short screens.
- A repeated/invalid pause call must not disrupt someone reading an existing dialog.
- Details returning to paused uses the same correct entry without resuming battle.
- Programmatically focused title stays out of Tab order while range/button navigation and frozen combat remain intact.

---

### Task 1: Reset and focus pause/report entry

**Files:**
- Modify: `dist/game.js`,`dist/index.html`,`tests/game-runtime.js`,`package.json`,`README.md`,`docs/architecture.md`,`docs/v1.5.2-release.md`
- Create: `tests/overlay-entry.test.js`,`docs/v1.5.3-release.md`

**Interfaces:**
- Existing pause(dead=false) remains the only transition owner; add no public factory.
- HTML adds overlay-dialog ID and overlay-title tabindex=-1; fixture focus(options) updates activeElement using normal node semantics.

- [ ] Write failing runtime tests on old source for both pause/death with seeded nonzero scroll; expect zero scroll,activeElement=overlay-title,preventScroll=true after entry. Test rejected repeated calls preserve reading position/focus; details-return paused resets reading start and remains paused; home/redeploy/new pause does likewise. Observe expected RED before production edits.
- [ ] Add bounded markup identifiers/focusability and normal fixture focus behavior. At end of successful pause UI update,set dialog scrollTop/scrollLeft=0 then heading.focus({preventScroll:true}). No action/state/input rules change. Test keyboard navigation/freeze using existing regressions; do not replace previous assertions.
- [ ] Run focused overlay-entry/settings-keyboard/input-interruptions/mixed-input tests,full npm test,npm run check,git diff --check. Record exact RED→GREEN and outputs;controller owns actual browser QA.
- [ ] Update package/footer/README and architecture DOM ownership note to v1.5.3;release note explains scoped correction,pending gates,limits. Append supplied historical v1.5.2 exact remote results without claiming new gates. No unrelated formatting.
- [ ] Self-review,commit only assigned files,and write task-1-report.md with commits/evidence/concerns/pending controller QA.

Controller verifies entry/title/focus at three viewports and natural death,nativeTab/arrows and console;records QA,performs task+whole-change review,then syncs GitHub main and owner-private Site with exact remote results.
