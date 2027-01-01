# Critical Cowboy • test-build

[Preview](https://ayalciobotaru.github.io/Ravenloft-test/) uses **ravenloft-test-ayal**.
[Production](https://mosborne1009.github.io/Ravenloft/) uses **dnd-app-58c89**.
Keep main and the live Firebase project outside preview development. Never merge
the test branch wholesale into production. The development server has sharing
disabled. Only the preview build generates test-config.js. No cold offline startup.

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
test/review.rules.json before loading database.rules.json. Playwright serves
the generated HTML locally, substitutes the locked Firebase modules and
connects to Authentication and Database emulators. Three independent Chromium
sessions test claiming, approval, sheet visibility, edits, reload, release
and reclaim. These checks do not exercise the external CDN or live accounts.

## Preview release

1. Push reviewed changes to test-build. [Source CI](https://github.com/Mosborne1009/Ravenloft/actions/workflows/test-build.yml)
   checks types, lint and formatting, runs the full suite and builds the static artifact.
2. The [preview workflow](https://github.com/AyalCiobotaru/Ravenloft-test/actions/workflows/preview.yml)
   checks the branch tip on dispatch, pushes to preview and a 15-minute
   schedule. GitHub can delay scheduled runs. It requires a successful push run for that exact
   revision, installs locked dependencies, rebuilds that commit and publishes
   only the generated site. Check version.txt on the preview for the source SHA.
3. If a check fails, inspect the failing run. Fix forward or revert the
   affected test-build change with a new commit. Run the checks again.
   For an urgent freeze disable the preview workflow and cancel queued runs.
   The preview repository's static files are the legacy snapshot. The workflow
   is authoritative. No workflow publishes Firebase rules or syncs campaigns.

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
Use **Run workflow** on `preview` if dispatch or scheduling is unavailable.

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

See [Security migration](SECURITY-MIGRATION.md) before any rules change.

## Combat baseline

Preserve the 2024 baseline with house rules. Natural 20 on a death save
grants two successes and natural 1 two failures. Graze counts as a miss.
Friendly fire is excluded from offensive totals.

[Combat tests](test/combat.spec.mjs) load an isolated Vite build with fresh
browser storage, intercepted requests, seeded randomness and a paused clock.
Run them alone with `npx playwright test test/combat.spec.mjs --workers=1`.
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
