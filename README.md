# Critical Cowboy • test-build

[Preview](https://ayalciobotaru.github.io/Ravenloft-test/) uses **ravenloft-test-ayal**.
[Production](https://mosborne1009.github.io/Ravenloft/) uses **dnd-app-58c89**.
Keep main and the live Firebase project outside preview development. Never merge
the test branch wholesale into production. The development server has sharing
disabled. Only the preview build generates test-config.js. No cold offline startup.

[Documentation](docs/README.md) · [Migration logbook](docs/LOGBOOK.md) · [Preview release](#preview-release) · [Operational handoff](docs/HANDOFF.md)

## Worktree location

Put **all linked worktrees under `Critical Cowboy/wt/`**. Keep the primary
checkout in `Critical Cowboy/Ravenloft/`. Run these commands from that primary
checkout, with an unused directory and branch name.

```sh
git fetch origin test-build
git worktree add --no-track -b feature/example ../wt/Ravenloft-example origin/test-build
git worktree list
```

Use `git worktree move` when relocating an existing checkout. If the folders
were already moved manually, use `git worktree repair` from the primary checkout
with the new paths. Verify each checkout before pruning any metadata.

## Development and checks

Use Node 24, npm and Java 25+. From this branch run

```sh
npm ci
npx playwright install chromium --only-shell
npm run check
npm test
node build-test.mjs dist-local
```

Use `npm run dev` for local development on loopback. Open the URL Vite
prints. TypeScript source requires Vite. For shared testing, serve dist-local
with `python3 -m http.server 8080 --bind 127.0.0.1 --directory dist-local`. Use a **new**
output folder per build. The builder refuses existing folders to avoid stale
production files. Manual sharing connects to test Firebase. Use synthetic data.

Automated checks use demo-ravenloft on loopback. Keep ports 4173, 9000 and
9099 free. The first run downloads the emulator. Never connect a shared
emulator because the rules suite clears its namespace. Expected denied
operations log warnings. The rules suite reproduces the broad read in
config/review.rules.json before loading config/database.rules.json. Playwright serves
the generated HTML locally, substitutes the locked Firebase modules and
connects to Authentication and Database emulators. Three independent Chromium
sessions test claiming, approval, sheet visibility, edits, reload, release
and reclaim. These checks do not exercise the external CDN or live accounts.

## Configuration

Run the npm scripts from the repository root. They select the files in
[`config/`](config/) explicitly. Direct tool invocations and editor integrations
may need the paths below.

| Purpose | Files under `config/` |
| --- | --- |
| Type checking, lint and formatting | `tsconfig.json`, `eslint.config.mjs`, `.prettierrc.json`, `.prettierignore` |
| Unit and browser tests | `vitest.config.mjs`, `playwright.config.mjs` |
| Firebase emulator and test rules | `firebase.test.json`, `database.rules.json` |
| Historical rules baseline for comparisons | `review.rules.json` |
| Preview Firebase client settings used by the builder | `test-firebase.json` |

Keep the npm manifest and lockfile, Git ignore file and GitHub Actions
workflows in their standard locations. Keep private exports, credentials
and local overrides outside the tracked configuration.

## Preview release

Mike’s repository holds the application. Ayal’s repository controls the
testing site. The publisher checks out a verified commit directly from
Mike’s repository on each release. There is no second application branch
to keep in sync by copying files.

| Location | Role |
| --- | --- |
| [Mike’s main](https://github.com/Mosborne1009/Ravenloft/tree/main) | Production application and [live site](https://mosborne1009.github.io/Ravenloft/) using `dnd-app-58c89`. |
| [Mike’s test-build](https://github.com/Mosborne1009/Ravenloft/tree/test-build) | Source for preview development, tests and the [build workflow](.github/workflows/test-build.yml). |
| [Ayal’s preview branch](https://github.com/AyalCiobotaru/Ravenloft-test/tree/preview) | Hosts the [publisher workflow](https://github.com/AyalCiobotaru/Ravenloft-test/blob/preview/.github/workflows/preview.yml). Its checked-in static files are a legacy snapshot. |
| [Ayal’s GitHub Pages site](https://ayalciobotaru.github.io/Ravenloft-test/) | Serves the generated preview with test Firebase `ravenloft-test-ayal` and the `test-rcl` browser storage namespace. |

### What happens after a push

1. A push to `test-build` starts [source CI](https://github.com/Mosborne1009/Ravenloft/actions/workflows/test-build.yml).
   It installs locked dependencies with Node 24, sets up Java 25 and Chromium,
   runs `npm run check`, `npm test` and `npm run build`, then retains
   `dist/` as the `critical-cowboy-test` artifact for 14 days.
2. The separate `request-preview` job attempts to dispatch
   [Publish verified preview](https://github.com/AyalCiobotaru/Ravenloft-test/actions/workflows/preview.yml)
   on Ayal’s `preview` branch. A push to that branch, a manual run or the
   scheduled check at minutes 08, 23, 38 and 53 UTC can also start it.
   Scheduled runs can be delayed.
3. The publisher reads the current `test-build` SHA, skips it if already
   live and requires a successful source push run for that exact SHA.
   It rechecks the branch tip before checkout. If checks fail, remain
   pending past the wait or the tip moves during verification, the
   existing site stays live.
4. Ayal’s workflow checks out that SHA from Mike’s repository, runs
   `npm ci --ignore-scripts --no-audit --no-fund` and `node build-test.mjs`,
   and writes the source SHA into `dist/version.txt`. It publishes only
   this rebuilt `dist/` through GitHub Pages. The source CI artifact is
   retained for inspection.

Pushes to Mike’s `main` do not trigger this pipeline or update `test-build`.
Review and integrate relevant upstream changes into `test-build` explicitly,
then run the same checks. Publishing a preview never promotes code to
production, deploys database rules or refreshes campaigns. See
[manual data refresh](#private-sheets-and-test-data) and the
[security migration](docs/SECURITY-MIGRATION.md) for those separate procedures.

### Automatic publishing

After successful tests and artifact upload, a separate job with no checkout
requests the preview workflow. Configure `PREVIEW_DISPATCH_TOKEN` in the
source repository's Actions secrets with a fine-grained token restricted
to Ravenloft-test, Actions read/write. Only grant this if you trust the source
repository's workflow maintainers. Rotate it before expiry. Never put a
token in Git, logs or chat. If absent or rejected, the job warns and leaves
manual and scheduled publishing available. Check the job log and version.txt
because a green build alone does not prove deployment.

The publisher waits up to 90 seconds for the dispatching run to finish.
It skips obsolete revisions and requires successful CI before rebuilding.
### Verify or recover a release

Compare the full source SHA with [version.txt](https://ayalciobotaru.github.io/Ravenloft-test/version.txt).
The publisher repository has its own commit IDs.

```sh
git fetch origin test-build
git rev-parse origin/test-build
curl -fsSL "https://ayalciobotaru.github.io/Ravenloft-test/version.txt?check=$(date +%s)"
```

If the values differ, check the source push run and the `request-preview`
job warnings. Once source CI passes, open [Ayal’s publisher](https://github.com/AyalCiobotaru/Ravenloft-test/actions/workflows/preview.yml),
select **Run workflow**, choose **preview** and run it. Inspect the gate and
deploy jobs. A successful run can skip deployment. Compare the SHAs again
and smoke-test the site. No source edits or campaign refresh are required
to retry publication.

For a failed build, fix or revert the affected change on `test-build` and
push again. For an urgent freeze, disable the publisher and cancel queued
runs. Record the result in the [logbook](docs/LOGBOOK.md).

## Private sheets and test data

Create a shared game in Party. Send only the player URL. Verify the claimant
out of band before selecting **Approve sheet**. The player selects **Check
access**. To transfer, release the claim, review or archive existing contents
and verify the new player before granting access. A DM link grants ongoing
access. Treat its fragment and the browser profile as secrets.

The DM state and individual sheets are separate. Never use the same browser
profile for different DM campaigns. The application compares timestamps and
can overwrite another campaign with newer local state.

For an explicitly authorized one-way refresh, sign in with the appropriate
Firebase CLI account and run `npm run firebase:sync-test`.
It reads production, backs up test and creates new test campaigns. It never
updates previous copies. Keep each timestamped folder private and intact.
Use each campaign’s launcher to isolate browser storage.

- Windows requires PowerShell 7 and Edge. Open the `.cmd` file under
  `%LOCALAPPDATA%/Ravenloft-Test/<timestamp>`. DPAPI protects the backup
  and DM links under that Windows account.
- macOS requires Google Chrome in Applications. Open the `.command` file
  under `~/Library/Application Support/Ravenloft-Test/<timestamp>`.
  The launcher uses the Node executable that ran the sync. Keep the folder
  name and the corresponding Ravenloft-Test Keychain entry to decrypt
  `before.sealed` and the DM links. Browser profiles also contain private data.

Never commit these files. The command uses firebase-tools internals,
so check compatibility before upgrading. It does not run in CI.

The import excludes sheet inventory and notes, resets identities and claims,
and fills missing numeric combat stats from the party record. It retains
character names, combat logs, images, attacks, resistances and encounter loot.
This is **not anonymized**. Review free text before granting access.
A backup made through the app contains campaign state only. It omits DM keys,
claims, approvals and separate sheets. Import replaces state and may sync.

See [Security migration](docs/SECURITY-MIGRATION.md) before any rules change.

## Combat baseline

Preserve the 2024 baseline with house rules. Natural 20 on a death save
grants two successes and natural 1 two failures. Graze counts as a miss.
Friendly fire is excluded from offensive totals.

[Combat tests](test/combat.spec.mjs) load an isolated Vite build with fresh
browser storage, intercepted requests, seeded randomness and a paused clock.
Run them alone with `npx playwright test --config config/playwright.config.mjs test/combat.spec.mjs --workers=1`.
The full `npm test` also checks competing DM timestamps in two browser
contexts against the emulators.

### Observations for review

- Statistics count the full entered heal and damage even when HP caps at
  maximum or zero. Confirm whether the table wants effective amounts.
- The snapshot test checks direct enemy fields and pending saves. Conditions
  are forwarded intact. A condition's source can contain a hidden caster's
  name. Review this separately before treating snapshots as fully redacted.
- During ongoing DM sync, equal timestamps are ignored. The tests do not
  establish conflict resolution for concurrent offline edits.

## Phase 7A build targets

Both builds use the same Vite entry point and relative asset paths. Run from
the checkout root with fresh output directories. Neither command publishes.

| Command | Output | Firebase | Storage and presentation |
| --- | --- | --- | --- |
| `npm run build` | dist | test-config.js, ravenloft-test-ayal | test-rcl, test banner and manifest |
| `npm run build:production` | dist-production | config.js, dnd-app-58c89 | rcl, original title and manifest |

For a second production build use `npm run build:production -- <fresh-directory>`.
The production configuration contains the existing public web metadata from
main at 686916f. Never put admin credentials in either configuration. Treat
the production output as live-capable. Use the network-isolated browser
test for verification. The test-build workflow checks both builds and
retains only the preview artifact. Production deployment is a separate step.

## Build and UI architecture

- `npm run check` runs strict TypeScript checks on the typed combat and view
  modules, ESLint and Prettier. Use `npm run format` to apply formatting.
- `npm run test:unit` runs Vitest without cloud access or Java. The full
  `npm test` adds Firebase rule tests and Playwright. Browser fixtures expose
  selected bindings for characterization only. The release smoke test uses
  the uninstrumented bundle at a Pages-style subpath.
- `npm run build` makes an optimized preview in a fresh dist directory.
  Use `npm run build -- path/to/new-folder` for additional builds. The
  release wrapper verifies Firebase project metadata, browser storage
  isolation and the absence of the test bridge. Do not publish raw Vite
  output or place private files in public/. Static assets are copied as-is.
- `src/main.ts` registers actions and drag events, restores the campaign and
  starts rendering and networking. `src/state.ts` owns the session state.
- `src/actions.ts` routes delegated events to `src/combat/`, `src/campaign/`
  and `src/multiplayer/`. Changes go through `src/persistence.ts` for undo,
  browser storage and publication. Use `refresh()` for UI-only changes.
- `src/render.ts` assembles screens from `src/screens/` and reusable components
  in `views/`. `src/style.css` imports feature styles in cascade order.
  Keep inputs escaped and pass values as data, never inline JavaScript.

The Phase 5 review retained native browser rendering. The interface has
five DM tabs, player views and shared forms, all using one campaign state.
Small reusable views address the duplication while preserving the focus
and timing rules for multiplayer updates. Consider a framework again if
independent screens need their own state or frequent full redraws begin
disrupting input. Phase 6 moved the application, reference tables, Firebase adapters and
runtime validation to strict TypeScript.

## Reference data

The files in `data/`:

- `monsters.ts` holds default templates, features, encounters and initiative.
- `actions.ts` holds damage types, attacks, weapons, masteries and hints.
- `conditions.ts` holds resolved descriptions and quick picks.
- `spells.ts` holds spell records, aliases and condition presets.
- `items.ts` holds items and derives scroll choices from actions.

Vite bundles the reference tables imported by src/main.ts. Custom templates
and encounters stay in the campaign.

## Combat calculations

The modules in `domain/` accept combat data and return results without
writing storage, rendering or calling Firebase. Run their unit tests with
`npm run test:unit -- test/domain.test.mjs`. The full `npm test` includes these tests.

- `health.ts` calculates damage, healing, death saves and health status.
- `turns.ts` orders actors and advances turns, conditions and rounds.
- `statistics.ts` aggregates logs and builds victory summaries.
- `snapshot.ts` prepares the player combat snapshot and portrait keys.

The handlers in src/combat/ apply changes, append log entries and
call the existing save routine. The shared view includes lifetime stats,
portraits, victory data and ready checks alongside the combat snapshot.

## Campaign format and recovery

Campaign JSON now carries `schemaVersion: 1`. The loader in
`schemas/campaign.ts` accepts unversioned or version 0 campaigns with
party and battle arrays, fills missing library and combat defaults and
preserves extra fields. It checks supported structures on startup, import
and DM sync. Only import trusted files. Structural checks do not sanitize
HTML or verify the identity of the sender.

- Browser startup reads localStorage and IndexedDB before enabling edits
  or DM sync. The preview retains its test-specific keys. IndexedDB stores
  the JSON and its timestamp in one transaction. A newer IndexedDB copy
  can recover changes after a localStorage write fails. Migration keeps the
  original timestamp. It does not resolve conflicting edits between devices.
- If a browser copy fails validation, startup stops before campaign writes
  or sync. Download both available copies and keep them private. Check for
  a newer app version before attempting recovery. Inspect a trusted backup
  in a separate, unshared browser profile. Keep the original profile intact.
- An incompatible shared campaign pauses DM sync and cancels pending DM
  uploads. Export local changes privately and check the shared version
  before reloading. Close stale tabs. Older clients lack this safeguard.
- A confirmed campaign import replaces the current campaign and clears
  its undo history. Imports on shared DM devices can propagate. Campaign
  JSON still excludes separate character sheets, claims and DM credentials.

Run `npm run test:unit -- test/campaign.test.mjs` for schema tests. The full
`npm test` also checks browser recovery, import and emulator sync.

## Multiplayer services

- `services/firebase.ts` loads the SDK for shared games, signs in
  anonymously and verifies DM registration.
- `services/game.ts` scopes subscriptions, claims, sheets, initiative and
  publications to one game. Players subscribe only to their own sheet.
  The DM's Release action removes approval and claim in one database update.
- `services/sync.ts` checks the initial DM save before publishing or
  subscribing to game updates. A newer remote save cancels a pending local
  upload. Invalid snapshots and DM read or write failures pause DM sync.
  Export local changes before reloading. Simultaneous offline edits are
  still subject to device timestamps.
- `domain/snapshot.ts` builds the shared view, including the leaderboard,
  visible portraits and ready check.

**Switch character** and DM **Release** clear the old claim, sheet approval
and optional shared excerpt together. Reclaiming requires fresh DM approval.
Private sheet contents remain intact. A failed switch leaves the old claim
in place. Refresh older tabs before changing characters. The updated rules
reject a release that would leave an approval or excerpt behind.

Run `npm run test:unit -- test/services.test.mjs` for the isolated service checks.
The full `npm test` exercises the browser and Firebase emulators together.
