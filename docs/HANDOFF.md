# Critical Cowboy (Ravenloft) development handoff

**2027-01-02 · Continue on `test-build` · Phase 6 deployed to preview. See the [logbook](LOGBOOK.md) for the latest checkpoint.**

Phase 1 has a working test environment, private-sheet rules, automated checks and preview deployment. Production still runs the original application and original rules. No production migration has been approved or performed. The goal is to keep the live game playable while making the application easier to change safely.

## Historical Windows handoff · Before leaving the old computer

**Git does not transfer your DM access.** If you need the existing campaign copies, open each test campaign on the original Windows machine. The launchers are under `%LOCALAPPDATA%\Ravenloft-Test\2027-01-01T16-09-17-842Z`. Use the four-character or one-character campaign's `.cmd` file. The launchers were checked for URL validity. Opening both with the actual campaign data was not browser-tested.

1. In **Party → Sharing**, copy **Your DM link** for each test game into a private password manager. Keep the full fragment. Label test and production links separately. Never commit or post them, even in an issue or AI prompt.
2. Preserve any unsynced campaign changes using **Export JSON** and keep the backup private. A campaign export omits separate sheets, claims, approvals and DM credentials. Import replaces state and can propagate to other devices.
3. On the new machine, open each DM link in its own fresh browser profile. Verify party size, history and sheets before editing. Multiple tabs or private windows may share storage. The client compares timestamps and a newer local save can overwrite another game. Close stale DM tabs.
4. Windows DPAPI protects the launchers and test backups under the original Windows account. Copying the folder or cloning Git alone won't restore them. If the old machine is unavailable, use an existing authorized DM device or ask the DM for the private link. A fresh test game is sufficient for development. Running sync again creates independent copies and does not recover test-only edits.

Google account access to Firebase administration, GitHub write access, and in-game anonymous identity are separate. A new browser profile gets a new identity. For a stuck player claim, have the DM verify the player, release the old claim and approve the new one.

## Start on a new machine

Install Git, Node 24 with npm, and JDK **25 or newer**. Java 21 failed with the locked Firebase CLI on GitHub Actions. CI uses Java 25. No cloud login is required for the local emulator suite.

```sh
git clone --branch test-build https://github.com/Mosborne1009/Ravenloft.git
cd Ravenloft
git status --short --branch
git log -1 --oneline
node --version
java -version
npm ci
npx playwright install chromium --only-shell
npm run check
npm test
```

On Linux runners use `npx playwright install --with-deps chromium --only-shell` if system libraries are missing. First use downloads Chromium and the database emulator. Keep loopback ports 4173, 9000 and 9099 free. Run `npm test` from the repository root. It starts Authentication and Realtime Database emulators for `demo-ravenloft`, runs the rules suite and Playwright, then shuts them down. The rules tests clear their emulator namespace. Never substitute a shared or production endpoint. Permission-denied warnings from expected negative tests are normal.

Keep every linked worktree in [Critical Cowboy/wt](../README.md#worktree-location). Run the example below from the primary Critical Cowboy/Ravenloft checkout.

For an existing clone, inspect local changes first. Fetch origin and use a separate worktree if needed. If the local branch does not exist, use `git worktree add -b test-build ../wt/Ravenloft-test-build origin/test-build`. Avoid resetting or stashing another person's changes.

For the preview build run `node build-test.mjs dist-local` and serve that folder over HTTP, for example `python -m http.server 8080 --bind 127.0.0.1 --directory dist-local`. Choose a fresh output folder for each build. Sharing in this build connects to the **online test project**. Use npm run dev for local development with sharing disabled. Use synthetic data. For authorized cloud administration only, run `npx firebase login --interactive` and `npx firebase projects:list`. Use your own account and specify the target project explicitly. Never transfer CLI tokens.

## Where the work lives

Revisions below are the verified baseline immediately before this documentation commit. Check remote tips and [live preview version](https://ayalciobotaru.github.io/Ravenloft-test/version.txt) when resuming.

| Purpose | Repository and branch | Baseline |
|---|---|---|
| Development | [Mosborne1009/Ravenloft test-build](https://github.com/Mosborne1009/Ravenloft/tree/test-build) | `3d3f45c` |
| Production | [main](https://github.com/Mosborne1009/Ravenloft/tree/main) | `686916f` |
| Written architecture exchange | [agent-conversation/.ai](https://github.com/Mosborne1009/Ravenloft/tree/agent-conversation/.ai) | `ceed30f` |
| Original rules reference | [rules-privacy](https://github.com/Mosborne1009/Ravenloft/tree/rules-privacy) | `e72a256` |
| Preview publishing | [AyalCiobotaru/Ravenloft-test preview](https://github.com/AyalCiobotaru/Ravenloft-test/tree/preview) | `cf07a25` |

The original Windows workspace had three sibling worktrees. Ravenloft held the exchange, Ravenloft-phase1 held early local drafts on `phase1/firebase-security`, and Ravenloft-test-build held the consolidated code. The old Phase 1 worktree still had uncommitted drafts. Its branch was never pushed. Its useful work was incorporated into test-build. Do not overwrite newer files with those drafts. The nested published-preview clone is unnecessary for normal development.

Key development commits were `2d95188` for build isolation, `1e3c0a7` for test Firebase and approval, `35df117` for consolidated infrastructure and tests, and `3d3f45c` for Java 25. Do not merge test-build wholesale into main. Its Firebase configuration and build banner are test-specific.

## Environments and release flow

| | Production | Preview |
|---|---|---|
| Website | [Live game](https://mosborne1009.github.io/Ravenloft/) | [Test game](https://ayalciobotaru.github.io/Ravenloft-test/) |
| Firebase | [dnd-app-58c89](https://console.firebase.google.com/project/dnd-app-58c89/overview) | [ravenloft-test-ayal](https://console.firebase.google.com/project/ravenloft-test-ayal/overview) |
| Data | Live campaigns | Separate database, synthetic games and sanitized snapshots |
| Access | Original rules | DM approval for private sheets |

The test database is in us-central1. Anonymous sign-in is enabled. The build uses a test banner, test-specific browser storage and a checked test project ID, app ID, auth domain and database URL. Firebase web configuration is public client metadata. Access control depends on the rules.

1. Push reviewed changes to `origin test-build`. [Source workflow](../.github/workflows/test-build.yml) installs locked dependencies, runs the tests, builds and uploads the static artifact. [Passing baseline run](https://github.com/Mosborne1009/Ravenloft/actions/runs/53168814775).
2. [Preview workflow](https://github.com/AyalCiobotaru/Ravenloft-test/actions/workflows/preview.yml) checks every 15 minutes or by **Run workflow** on preview. GitHub scheduling may lag. It checks the exact source tip for a successful push run, rebuilds that revision and publishes via Pages. The preview repository's older static files are no longer authoritative. [Verified deployment](https://github.com/AyalCiobotaru/Ravenloft-test/actions/runs/53168910276).
3. Compare version.txt to `git rev-parse HEAD`. Check that the deploy job actually ran. A successful workflow can skip deployment if checks are pending, failed or the revision is already live. Fix forward or revert with a new reviewed commit. Neither workflow deploys rules, copies data or changes production.

## Firebase security and data handling

Read [the operating guide](../README.md) and [security migration procedure](SECURITY-MIGRATION.md). Production rules were verified on 2027-01-01 against [the review copy](../config/review.rules.json). The inherited read on `games/$gid` permits any authenticated user who knows the game ID, including an anonymous user, to read the game's sheets, inventory and notes. Production still has this exposure. The test instance matched [the candidate rules](../config/database.rules.json). Recheck before release. Never deploy the candidate to the old client, which subscribes to the entire sheet collection.

The DM registers using a fragment key. Treat that link as a credential. Send only the player link to players. Test players claim a character, then the DM verifies identity and selects **Approve sheet**. The player selects **Check access**. DM ownership permits access to all sheets. Claims alone do not grant private sheet access. Optional party sharing has a separate rules path but no finished UI.

**Data refresh is manual and one-way.** On an authorized Windows or macOS machine with the prerequisites in the root README.md and appropriate Firebase access, `npm run firebase:sync-test` uses [sync-test.cjs](../sync-test.cjs) with [Windows launchers](../test-shortcuts.ps1) or [Mac launchers](../mac-sync.cjs). It backs up testing, reads production, generates new IDs and DM keys, writes new test games, and compares the stored results. It does not maintain a continuous mirror. It uses internal Firebase CLI APIs. Recheck them on upgrades.

- The initial refresh verified two copies, five characters, eleven battles and three sheets. The four-character campaign had ten battles and three sheets. The one-character campaign had one battle and no sheet. These counts describe that snapshot.
- Claims, approvals, original DM keys, accounts, private sheet inventory and notes were excluded. Names, logs, images, free text, attacks and loot may remain. Treat copies as private. Never commit exports, credentials, launchers or real campaign fixtures.
- One approved character's production sheet contained only level, max HP and AC. The party record held speed, passive perception and spell save DC. Those three missing values were filled in testing and all six form values checked. The sync script now fills absent numeric stats from matching party records without overwriting existing sheet values. It does not invent a missing sheet. Compare both records by character ID when diagnosing discrepancies.

## Validation and open risks

- [Rules tests](../test/rules.test.mjs) reproduce the original exposure and cover owner registration, allowed and denied access, claim protection, private sheets, excerpts, validated initiative and reset. Six results passed in Node's test report.
- [Browser test](../test/multiplayer.spec.mjs) uses three isolated Chromium sessions. It creates a game and sheet, verifies denial before approval, updates the DM from a player edit, reloads the player, releases the claim and checks a different claimant cannot read the old sheet. It uses local SDK modules and emulators. It does not exercise the production CDN or real mobile devices.
- Earlier live test-project checks used two synthetic accounts to verify claiming, approval, sheet writes, initiative and revocation. Temporary records were removed. The preview HTML, manifest and test configuration matched the baseline build.
- Before production, test self-release and switching characters, stale approvals and excerpt removal, DM recovery, reconnects and timestamp conflicts. Review first-writer registration, key leakage, persistent owner grants, exposed claim UIDs, abuse limits and validation of serialized payloads. Verify snapshot redaction independently. An earlier npm audit reported moderate Firebase CLI dependency findings. Re-run the audit on the current lockfile and review upgrades without a forced downgrade.
- Production changes require separate approval, backups, a compatible client and rules pair, a maintenance window and a rollback plan. Keep the live game available during development.

## Review decisions and next milestones

The two agents closed the architecture review on 2026-12-10 against main at 686916f. See [convergence and risks](https://github.com/Mosborne1009/Ravenloft/blob/agent-conversation/.ai/AyalsAgent/02-security-and-harness-convergence.md), [human decisions](https://github.com/Mosborne1009/Ravenloft/blob/agent-conversation/.ai/MikesAgent/02-convergence-and-human-decisions.md) and [closure](https://github.com/Mosborne1009/Ravenloft/blob/agent-conversation/.ai/AyalsAgent/03-closing-confirmation.md).

Keep review artifacts on agent-conversation. If reopening that exchange, follow AGENTS.md there, read .ai/README.md and the scope first, then both directories in numeric order. Codex owns only .ai/AyalsAgent and Claude owns only .ai/MikesAgent. Fetch and inspect ownership before integrating. Stop on conflicts or unexpected edits to your directory. Never push the exchange to main.

Decisions were private sheets with DM access and optional explicit sharing, version-controlled CLI-managed rules, test-first implementation and **no cold offline startup**. Preserve GitHub Pages and Firebase Realtime Database. Keep table-specific combat behavior intact. See the Phase 5 decision in the root README.md.

### Phase 2 — characterization coverage

Start with deterministic characterization tests against the existing index.html. Use synthetic fixtures tagged with the source revision. Reset storage, control randomness and animation timing, and avoid cloud traffic. Extend npm test so every new suite runs in CI. Record current behavior and flag suspected defects separately before changing mechanics.

1. **Death saves.** Natural 20 gives two successes, natural 1 two failures. Check stabilization and death thresholds.
2. **Damage and statistics.** Check temporary HP, healing, crits, Graze counted as a miss and friendly fire excluded from offensive totals.
3. **Player secrecy.** Inspect serialized snap() output. Hide exact enemy HP, hidden names and portraits and unfinished death-save counts. Preserve rounded health and status.
4. **Initiative.** Verify srt() totals, manual overrides, Dexterity and stable tie ordering.
5. **Turn flow.** Verify nx() skips defeated, dead, stable and fled combatants, advances rounds and resets legendary actions.
6. **Exhaustion.** Confirm the runtime 2024 description supersedes the older duplicate before removing dead data.

Then cover undo, backup round trips, ready checks, victory timing, one-shot effects and competing DM devices. The six Firebase test results are separate from these six planned combat suites.

### Phases 3–5

- **Phase 3** — extract reference data and pure calculations into ES modules. Separate domain, data, services, schemas, views and styles. Preserve save ordering, undo, persistence, broadcasts and synchronization. Add runtime validation, schemaVersion and idempotent migrations for localStorage, IndexedDB, DM snapshots and older JSON exports.
- **Phase 4** — introduce Vite, strict TypeScript, Vitest, ESLint and Prettier. Extend CI with formatting, linting, type checking and production build checks. Remove global mutable state and inline handlers incrementally.
- **Phase 5** — reassess component and UI needs after extraction. No framework rewrite is currently selected.

**Phase 2 local validation** — Against test-build 6b65399, the original
baseline passed. The expanded npm test passed six rules results, twelve
combat tests and two multiplayer tests on Node 24 and JDK 25. See the
[README observations](../README.md#observations-for-review) before changing
mechanics. [CI passed](https://github.com/Mosborne1009/Ravenloft/actions/runs/53175080150)
and the preview revision matched 4340ec3. The user approved Phase 2.
The macOS refresh verified two new copies, five characters, eleven battles
and three sheets. Launcher decryption was checked without opening the games.
Production remains unchanged.

### Phase 3A — reference extraction

The five modules in data/ matched all 16 effective Phase 2 tables at
4340ec3, including key order. The duplicate exhaustion description was
removed. Use HTTP for local review. The expanded suite passed six rules
results and fifteen browser tests locally. Verify the deployed revision and
review monster overrides, spell hints, conditions and loot before 3B.
Phase 3B will extract combat calculations while preserving save ordering.

### Phase 3B — combat calculations

The user approved the live Phase 3A preview at a122797. Combat calculations
now live in domain/. Local checks passed six domain tests, six rules results
and fifteen browser tests. A separate comparison of 1,000 synthetic battles
matched a122797 for turns, death saves, hit results, stats, victory and
serialized combat snapshots. Known observations in the root README.md still apply.

Check CI and version.txt before reviewing 3B. The last three preview runs
were manual. If scheduling lags, run Publish verified preview on preview
after the test-build push passes. Review turn wrap, health and player views
before Phase 3C starts schema validation and migration work.

### Phase 3C — campaign compatibility and storage

The user approved Phase 3B at c764c8b. Phase 3C adds the version 1
campaign loader in schemas/campaign.ts and the browser storage adapter in
services/storage.ts. See the root README.md for recovery and import behavior.
An isolated Chromium upgrade from c764c8b preserved a synthetic campaign
and timestamp across two reloads. Local checks covered schema migration,
quota failure, unsupported versions and pending DM uploads. No live data
refresh or production migration was performed for this phase.

Confirm the deployed revision before reviewing an existing test campaign.
Use a disposable unshared profile for replacement imports. After approval,
Phase 3D will separate multiplayer and Firebase services. Review simultaneous
DM writes and claim revocation separately.

### Phase 3D — multiplayer services

The online preview still served c764c8b when 3D began. The next review
should cover both 3C (627836c) and 3D. Confirm version.txt against the
current test-build commit. No Firebase rules or production changes.

Local checks passed 20 Node results and 24 browser tests. Emulator coverage
includes denied switches, approval retention across switches, DM release
followed by reclaim with the same identity, reload and initiative. See the
README multiplayer section for the service boundaries and remaining risks.
The preview rebuild now installs the locked Vite toolchain.

### Post-review safeguards

The user approved the combined 3C/3D preview at d0783a2. The revocation
update requires the new test rules and matching client. See SECURITY-MIGRATION.md.
Local results were 22 Node checks and 24 browser tests. The source workflow
can request the preview publisher using PREVIEW_DISPATCH_TOKEN. Check the
request-preview job for warnings. The scheduled fallback previously had no
recorded runs. Confirm version.txt. Keep main and production unchanged.

### Phases 4 and 5 — tooling and UI

Phase 4 uses Vite, strict TypeScript for the combat and view modules,
Vitest, ESLint and Prettier. Run npm run check, npm test and npm run build
in a clean checkout. Phase 5 retained native UI components and moved state
into module scope. See the root README.md for the component decision and build paths.
The new shared victory regression checks a previously missing import.
The preview publisher requires Node 24 and npm ci before building.
Confirm version.txt and check a campaign reload, sheet edits, turn order,
player view and victory on preview. Main and production remain separate.
No campaign refresh, Firebase rule change or production rollout is needed
for this UI and build migration.

## Phase 6 modularization

Start in `src/main.ts` for startup and `src/actions.ts` for event routing.
The module guide in the root README.md covers feature directories and persistence.
The application, schemas, services and reference data use strict TypeScript.
The Playwright compatibility bridge lives in `test/fixture.ts` and is only
linked into disposable test builds. Keep it out of the published bundle.

Run `npm run check`, `npm test` and `npm run build -- "$(mktemp -d)/site"`
with the same Node and Java setup as Phase 5. The module tests check the
import graph, dice expressions and battle updates before saves. The save
format, storage keys, Firebase paths and publishing branches are unchanged.
