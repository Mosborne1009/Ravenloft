# Ravenloft test-build logbook

[Branch history](https://github.com/Mosborne1009/Ravenloft/commits/test-build/) · [Publisher history](https://github.com/AyalCiobotaru/Ravenloft-test/commits/preview/) · [Release instructions](../README.md#preview-release) · [Handoff](HANDOFF.md)

## Starting point and scope

Mike’s [main at 686916f](https://github.com/Mosborne1009/Ravenloft/commit/686916fe15ebaae41e1b7cb9e388dbddb6efa7de) is the common ancestor, dated 2026-12-10. It already included player critical animations while typing and the enemy health bar colors. The first isolated build followed on 2027-01-01. [Compare the branch with that fixed baseline](https://github.com/Mosborne1009/Ravenloft/compare/686916fe15ebaae41e1b7cb9e388dbddb6efa7de...test-build).

This record covers the test branch, the separate preview publisher, reviews and database refreshes. Through the January 2 checkpoint, no production release, production rules deployment or production data write was part of this work.

## 2027-01-01 · Source changes

| Commit | Milestone | Change and reason |
| --- | --- | --- |
| 2d95188 | Phase 1 | Built an isolated, local-only artifact on pushes to `test-build` so the work could be tested away from the live game. |
| 1e3c0a7 | Test multiplayer | Connected the preview to the test Firebase project. Required DM approval before a claimant could access a private sheet. |
| 35df117 | Release checks | Consolidated test infrastructure and required database rules and multiplayer checks before producing the preview build. |
| 3d3f45c | CI runtime | Switched CI to Java 25 for the Firebase emulator. |
| f5e448c | Handoff | Documented setup across machines, the migration plan, security work and Phase 2 starting point. |
| 6b65399 | Editor setup | Added a VS Code profile, later removed on January 2. |
| 4340ec3 | Phase 2 | Captured existing combat behavior and competing DM saves in tests. Covered death saves, temporary HP, Graze, friendly fire, turn order, undo, snapshots and import/export. |
| 4a38121 | Test data | Added encrypted macOS backups and per-campaign Chrome launchers alongside Windows support. Recorded Phase 2 approval. |
| a122797 | Phase 3A | Extracted monsters, actions, conditions, spells and items into modules. Added coverage for aliases and campaign overrides. |
| c764c8b | Phase 3B | Separated health calculations, initiative, turn progression, statistics and player snapshots from UI code. |
| 627836c | Phase 3C | Introduced version 1 saves, legacy migration and validation. Protected browser storage, imports and DM synchronization from unreadable or unsupported saves. |
| d0783a2 | Phase 3D | Separated Firebase access, game subscriptions and DM synchronization. Covered switching characters, private sheet access, reconnects and initiative. |
| 5bd1f89 | Access and publication | Revoked stale approvals and shared excerpts when claims change. Added the separate job requesting publication after successful source checks. Client and rules must be reviewed together. |
| e2b9b22 | Test reliability | Closed multiplayer browser sessions before removing temporary preview assets. |
| 58a342d | Phases 4 and 5 | Added Vite, strict TypeScript for combat and view modules, Vitest, ESLint and Prettier. Retained native browser rendering, extracted reusable controls and tested the published bundle without the fixture bridge. |
| 7ca723e | Phase 6 | Replaced the 2,335-line `src/main.js` with a 39-line startup module and separate typed controllers, screens, state, services, schema and data modules. Split styles by feature and added tests for circular imports, dice and battle reconciliation. |

### Validation and review

- **Phase 1** established the separate preview and emulator checks. The [security record](SECURITY-MIGRATION.md) describes the production parent-read issue and the separate test policy. The January 1 comparison was a point-in-time check. Recheck both deployments before any rules release.
- **Phase 2** passed [source CI](https://github.com/Mosborne1009/Ravenloft/actions/runs/53175080150) with six rules results, twelve combat tests and two multiplayer tests. The preview matched `4340ec3` and the user approved it.
- **Phase 3** received preview approval for 3A at `a122797`, combat at `c764c8b` and the combined 3C/3D review at `d0783a2`. The subsequent claim-revocation work passed 22 Node checks and 24 browser tests locally.
- **Phases 4–6** preserved the browser UI and campaign format. Phase 6 passed type, lint, formatting and build checks plus 18 unit, eight rules and 25 browser tests. [Source CI passed](https://github.com/Mosborne1009/Ravenloft/actions/runs/53202329277). A deployed Chromium check used a synthetic legacy campaign with Firebase blocked and verified export, timestamps, all five DM tabs, death saves, undo and switching views. Final tabletop review remains open.

### Ayal’s publisher history

These commit IDs belong to [AyalCiobotaru/Ravenloft-test on preview](https://github.com/AyalCiobotaru/Ravenloft-test/tree/preview). The deployed version file records the source commit from Mike’s repository.

| Publisher commit | Change |
| --- | --- |
| 0491dd4 | Published the initial isolated snapshot based on Mike’s `686916f`. |
| 2161024 | Enabled test multiplayer and private sheets. |
| cf07a25 | Introduced Pages publishing from passing `test-build` revisions. |
| f8a3082 | Allowed time for the dispatching CI run to finish and checked the exact source revision. |
| 3c8aea4 | Installed the locked Node 24 build toolchain before rebuilding the verified revision. |
| 35cc95d | Triggered publication of Phase 6 after source CI passed. Verified `version.txt` reported `7ca723e`. |

### Data refreshes

All three authorized refreshes backed up the test database, created isolated copies with fresh IDs and DM keys, and verified the new records. Data counts are snapshots at import time. The launcher folders use UTC timestamps.

| UTC date | Verified copies | Battles | Separate sheets |
| --- | --- | --- | --- |
| 2027-01-01 Windows | Campaign 1, four characters | 10 | 3 |
| 2027-01-01 Windows | Campaign 2, one character | 1 | 0 |
| 2027-01-01 macOS | Two campaigns, five characters total | 11 total | 3 total |
| 2027-01-02 macOS | Campaign 1, four characters | 11 | 3 |
| 2027-01-02 macOS | Campaign 2, one character | 1 | 0 |

The January 2 refresh used folder `2027-01-02T03-22-59-167Z`. Both macOS launchers passed validation. Use the newest folder for current testing. Earlier launchers still open their own snapshots. See [private sheets and test data](../README.md#private-sheets-and-test-data).

## 2027-01-02 · Source and deployment checkpoint

- `849f131` removed the VS Code profile added in `6b65399`. At the documentation check, the source branch pointed to `849f131` and [the deployed version](https://ayalciobotaru.github.io/Ravenloft-test/version.txt) still reported `7ca723e`. The intervening change affected editor setup only.
- Added this logbook and documented the cross-repository release process in the README. Production rollout remains a separate decision.

### Repository organization

- Moved the handoff, security guide and logbook into `docs/` and added a [documentation index](README.md).
- Consolidated ten tool, Firebase and rules files under [config](../config/). Updated npm scripts, the preview builder, rules checks and instructions. The configuration move passed all 51 tests, static checks and the preview build. It did not deploy rules or change campaign data.

## 2027-01-02 · Phase 7A local implementation

- Based on test-build at 72dd3d5. Added an explicit production build alongside the default preview, with separate public web settings and storage checks. CI builds both but publishes no production artifact.
- Added environment mismatch checks and a production Pages subpath test for local and mirror recovery, player links and DM links with external requests blocked. Fixed Windows Vite fixture path comparison and standardized LF checkouts.
- All linked worktrees belong under Critical Cowboy/wt. See the [worktree guide](../README.md#worktree-location). No deployment, cloud changes or data sync.

## 2027-01-02 · Phase 7B release rehearsal

Phase 7A merged via PR #1 at bf742d6 and passed CI and live preview verification. Added read-only PR validation, protected production release checks and a [Pages recovery guide](PAGES-RELEASE.md). A disposable site verified baseline publication, candidate publication, rejection and rollback. Mike's Pages configuration and Firebase remain unchanged. Admin checks and production cutover are outstanding.

## 2027-01-02 · Phase 7B verification and 7C review

Mike approved and merged PR #2 at 610de2c. Both branches enforce ruleset 31108864. [CI passed](https://github.com/Mosborne1009/Ravenloft/actions/runs/53340852803). Missing PREVIEW_DISPATCH_TOKEN required [manual preview publication](https://github.com/AyalCiobotaru/Ravenloft-test/actions/runs/53353133956). Verified version.txt matched the merge. The ruleset bypass list and Actions policy require admin confirmation. Both branches still allow squash and rebase. Choose a merge commit for production.

Phase 7C compared both published rulesets and web configurations, added condition-source redaction and exercised cutover and recovery in emulators. See [compatibility and release gates](SECURITY-MIGRATION.md). Production remained on 686916f. No live rules, identities or campaign records changed.

## Keeping this record current

Append dated entries for source changes, publisher changes, approvals, refreshes and rollbacks. Record the repository and commit, what changed, checks performed, observed live source SHA and unresolved follow-up. Record refresh counts and UTC timestamps only. Keep credentials, DM links, player details and exports out of Git.

To find source commits since the last recorded checkpoint, replace the revision below with the latest recorded source commit. Check the publisher history separately. Database operations and manual approvals need their own entries.

```sh
git log --reverse --format='%as %h %s' 849f131..test-build
```
