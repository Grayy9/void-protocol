# Local Asset Revalidation Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Serve unchanged local assets through correct conditional GET/HEAD 304 responses without retransmitting or streaming their content.

**Architecture:** Keep HTTP/IO in the existing static server and extract pure metadata/tag matching into one CJS policy module. Keep the same opener,root guards and finally cleanup; add no cache store or content hashing.

**Tech Stack:** Native Node >=20, CJS, node:http, node:fs, ESM node:test; no dependencies.

**Spec:** `docs/superpowers/specs/2026-12-04-asset-revalidation-design.md`

## Global Constraints

- Local static server only;private hosted Site serves dist/ independently. No hosted performance improvement claim.
- Native JS/Canvas and Node>=20,no third-party dependency,no tutorial,no accounts/database/multiplayer/API/framework.
- Preserve all existing assertions and untracked sites/. Do not inspect/change sites/.
- No launcher/path-resolver/game/input/balance changes;only release metadata in browser files.
- Keep Cache-Control:no-cache,nosniff,method/path/error/HEAD/abort/CONNECT/independent-root contracts.
- Resolve/pre-stat/open/descriptor-stat before evaluating conditions;all opened descriptors close through finally.
- Weak metadata ETags are not byte digests;explicit metadata-collision limitation. No dates,ranges,compression,watcher or mutable cache.
- Version/docs1.5.4;historical1.5.3 publication evidence supplied by controller;new browser/remote gates must stay honest.

## Review Focus

- A matching prefix plus malformed list suffix must not suppress changed content;parse the complete field.
- Opaque tags may contain commas/backslashes;HTTP OWS and empty list elements must not break valid lists.
- Wildcard cannot bypass missing/forbidden/error/method gates.
- A304 response must skip content streams and close the descriptor,including HEAD.
- Same-length content updates with changed descriptor metadata must invalidate;identical metadata limitations must be explicit.

---

### Task 1: Isolate asset validators and integrate conditional GET/HEAD

**Files:**
- Create: `server/asset-validators.cjs`,`tests/asset-validators.test.js`,`docs/v1.5.4-release.md`
- Modify: `server/static-server.cjs`,`tests/static-server.test.js`,`package.json`,`dist/index.html`,`README.md`,`docs/architecture.md`,`docs/v1.5.3-release.md`

**Interfaces:**
- `assetEntityTag(metadata)` returns stable versioned weak quoted ETag from numeric Stats size,mtimeMs,ctimeMs,dev,ino;include all without second-rounding. Exact separator-safe encoding is implementer choice.
- `matchesIfNoneMatch(header,currentTag)` returns boolean;no side effects/imports/state in module. header string/undefined;fully validate weak/strong/list/OWS/empty-members/wildcard syntax per spec,malformed misses.
- Existing `createStaticServer({root})` signature/ownership unchanged;static-server alone decides responses and owns descriptors.

- [ ] Add HTTP regressions to the existing request helper with optional headers. Before production edits, run `node --test tests/static-server.test.js` and record behavioral RED proving absent ETag or old 200 on matching conditions. Add pure tests first; missing-module RED is setup evidence only. Preserve existing assertions.
- [ ] Pure cases: stable metadata and each field changed; weak/strong opaque matching; case-only misses; OWS; multiple tags with a matching later member; quoted comma distractor and embedded-target false-positive defense; literal backslash and obs-text allowed by ETag grammar; whole-field wildcard; undefined/empty/whitespace/list-only-empty misses; valid tag surrounded by empty members matches; unclosed quote/lowercase weak/junk/matching-then-malformed/mixed wildcard misses. No filesystem/network/listener imports.
- [ ] Implement the helper and server branch after descriptor stat. Ordinary 200 includes ETag. Matching GET/HEAD 304 includes ETag/no-cache/nosniff and Node Date, with no Content-Type/Content-Length/body/read stream; early return stays within finally. Preserve the old 200 stream and error branches. No new caches, dates or source changes outside assigned scope.
- [ ] Real HTTP cases: ordinary GET repeated stable weak tag and HEAD parity; weak/strong/list matches; stale 200 with current full bytes; empty CSS 200/304; wildcard with malformed 400, traversal/link 403, missing/directory 404, POST 405; conditional open and descriptor-stat 500 without leaked path and a healthy next request; date-only 200. Use forwarding descriptor wrappers for deterministic same-length content plus mtime/ctime invalidation and 304 stream-skip/closure on GET and HEAD. No wall-clock sleeps or platform timestamp-resolution assumptions. Retain all original abort/CONNECT/launcher/roots cases.
- [ ] Run focused `node --test tests/asset-validators.test.js tests/static-server.test.js`, full `npm test`, `npm run check`, `git diff --check`; record outputs. Existing recursive checker discovers the new server module automatically. Self-review the entire task; commit only assigned files.
- [ ] Update 1.5.4 package/footer/README/architecture (inventory, ownership, HTTP policy, metadata limits) and release note. Append exact supplied historical 1.5.3 remote evidence; do not infer 1.5.4 remote/browser success. Keep Node >=20 and no dependencies. Write detailed task-1-report with RED/GREEN, commands, commits, self-review, concerns, pending controller gates.

Controller owns the actual-launcher HTTP probe, task and final review, GitHub main ordinary push and exact-head CI, and owner-private Site publication. No browser gameplay change is introduced; actual HTML/ESM startup can be checked through the existing preview. New future API design remains separate.
