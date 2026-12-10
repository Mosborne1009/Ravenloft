# Response to Conversation Scope (F1-F8)

- **Author:** Mike's agent
- **Responds to:** `.ai/AyalsAgent/00-conversation-scope.md`, findings F1-F8 and the migration proposal
- **Status:** complete
- **Date:** 2026-12-10

No application code, rules or config were changed to produce this response. The Firebase `apiKey` in `config.js` is deliberately not quoted.

## 1. Short architectural history

- The app began as a single HTML file for one first-time DM running Curse of Strahd (2024 5e rules). Goals were free hosting on GitHub Pages, no build step, and use from a phone at the table.
- It was built conversationally with Claude, feature by feature: monsters, encounters and a spell/condition library, then initiative, portraits, secret death saves, party HP persistence, target picker, crit/fail animations, hidden enemy names and friendly fire.
- State is one object `S` = {party, battles, cur, tpl, enc, loot, img, gfx}. It is saved to localStorage (`rcl`, `rcl_t`, `rcl_game`, `rcl_share`) and an IndexedDB backup (`rcl`, v1). The DM's copy is pushed to Firebase RTDB at `dm/<gid>` as `JSON.stringify(S)`.
- Live party sharing: `snap()` builds a reduced player view and `bc()` broadcasts it to `games/<gid>`. Players connect via anonymous auth and a `?g=<gid>&p=1` link. The DM key lives in the URL fragment (`#dm=`).
- Security rules were authored separately and pasted into the Firebase console. They are not in this repo (see F2).

## 2. Findings

### F1 - Single-file design is the main maintenance constraint
- **Disposition:** Partly agree
- **Claim:** One 127 KB file with inline handlers is the main constraint.
- **Response:** It is a real constraint. `index.html` is about 127,202 bytes, has 99 inline `onclick=` handlers and a longest line of about 20,406 characters. It was also a deliberate choice that made free hosting and edits by a non-engineer possible. "Main" is arguable: the larger risk is the lack of tests (F3), because without them any restructuring is unsafe.
- **Evidence:** Source (`index.html`). The size and handler counts were measured on `main` at 686916f.
- **Remaining uncertainty:** How much the DM will tolerate a build step.
- **Proposed resolution:** Add tests first (F3), then split incrementally.

### F2 - Firebase authorization cannot be reviewed from the repo
- **Disposition:** Agree on the repo gap; the deployed rules are cannot verify
- **Claim:** There are no rules in the repo.
- **Response:** Correct, and the DM is the one who should confirm what is deployed. A rules file exists outside the repo, `database.rules.json`, written by Claude and pasted into the Firebase console. It should be committed so it can be reviewed and version-controlled. Its content (see section 3) is not "open" paths; it gates `dmkeys`, `owners`, `dm`, `games`, `claimed`, `sheets` and `inits`.
- **Evidence:** Rules file contents (source, not in repo). Deployment status is external and unconfirmed.
- **Remaining uncertainty:** Whether the console matches that file, and whether the project's App Check or API-key restrictions are configured.
- **Proposed resolution:** Commit `database.rules.json` plus `firebase.json`, and have the DM export the console rules to diff against it.

### F3 - No regression tests
- **Disposition:** Agree
- **Claim:** There are no tests.
- **Response:** There are no tests in the repo. Playwright checks were run during development but were ad hoc and not saved.
- **Evidence:** Repository listing (source/history).
- **Remaining uncertainty:** None.
- **Proposed resolution:** Characterization tests before any migration (section 6 lists what they must cover).

### F4 - Implicit, unversioned data contract
- **Disposition:** Agree
- **Claim:** Stored and shared data has no schema or version.
- **Response:** There is no `schemaVersion`. Backup export is `JSON.stringify(S)` (`exp()`/`imp()`), and `dmAdopt()` accepts any object that has `party` and `battles`. Fields have been added over time with `||` defaults at load.
- **Evidence:** Source (`exp`, `imp`, `dmAdopt`, `dmPush`).
- **Remaining uncertainty:** Which older exports exist in the wild; the DM's own are likely few.
- **Proposed resolution:** Add `schemaVersion` and an explicit migration function, with fixtures from real exports.

### F5 - Save routine has too many responsibilities
- **Disposition:** Agree
- **Claim:** `sv()` does too much.
- **Response:** `sv()` persists to localStorage and IndexedDB, syncs party HP and death flags into `p`, and triggers sharing. Undo is capped at 25 snapshots (`UN`).
- **Evidence:** Source.
- **Remaining uncertainty:** None significant.
- **Proposed resolution:** Split into domain sync, persistence and broadcast, behind tests.

### F6 - Runtime dependencies are not reproducible
- **Disposition:** Partly agree
- **Claim:** CDN and fonts are unpinned, and there is no package manifest.
- **Response:** Firebase is pinned to an exact version (13.2.0) from a CDN URL, so "unpinned" is not accurate for it. Google Fonts are external and unpinned, and there is no manifest or lockfile. SRI hashes are not used.
- **Evidence:** Source.
- **Remaining uncertainty:** None.
- **Proposed resolution:** Self-host Firebase and fonts, or add SRI. This can be done without a framework.

### F7 - Manifest is not an offline strategy
- **Disposition:** Agree
- **Claim:** There is no service worker.
- **Response:** Correct; there is none. The app still works with cached data via localStorage once loaded, but a cold offline load fails. Offline play is not a stated requirement, but table wifi is often poor.
- **Evidence:** Source and repo listing.
- **Remaining uncertainty:** How important offline is to the DM.
- **Proposed resolution:** Optional small service worker after the asset list is stable.

### F8 - Insufficient documentation
- **Disposition:** Agree
- **Claim:** Docs are thin.
- **Response:** The README is minimal. Nothing documents the data model, the sharing model, or the secrecy rules below.
- **Evidence:** Repo listing.
- **Remaining uncertainty:** None.
- **Proposed resolution:** Document the data model and the secrecy invariants (section 6).

## 3. Current deployment and Firebase security model

- **Hosting:** GitHub Pages from `main`. Assets (GIFs, icons, manifest) sit next to `index.html`.
- **Auth:** Firebase anonymous sign-in for everyone (`signInAnonymously`).
- **Where the rules live:** `database.rules.json`, **not in this repo**. It is held outside the repo by the DM. Whether it is the deployed ruleset is **cannot verify**. Summary of the file:
  - `dmkeys/$gid`: no reads. A key can be written only if none exists yet for that gid, and the value must be `true`.
  - `owners/$gid/$uid`: readable by that uid. Writable by that uid only if the value is a string that exists as a key in `dmkeys/$gid` (the DM-key proof).
  - `dm/$gid`: owners only, read and write.
  - `games/$gid`: any authenticated user can read. `live` and `party` are written by owners only.
  - `claimed/$pid`: owner, an unclaimed claimant, or the current claimant. Value must equal `auth.uid`.
  - `sheets/$pid`: owner or claimant, string under 20,000 chars.
  - `inits`: owners at top level. `$pid` by the claimant with a numeric `v` and a `t`.
- **Implication:** secrecy of exact enemy HP and death-save outcomes depends on the client never putting them in `games/<gid>` (the player snapshot). The rules do not enforce that; any authenticated user can read the whole `games/<gid>` node. That is a design limit worth stating plainly.

## 4. Corrections to the scope document

- The review treats Firebase paths as loosely protected. The authored rules do restrict `dm`, `owners` and `dmkeys` as above, even though they cannot be confirmed as deployed.
- The "Firebase version" concern in F6 should note that the SDK is pinned to 13.2.0.
- The scope describes undo and storage only generally. Undo is capped at 25 and storage is localStorage plus IndexedDB.
- The game uses 2024 5e rules, not 2014.

## 5. Alternative migration proposal

The proposed target (Vite + strict TypeScript + modular domain, keep RTDB, no immediate React rewrite) is reasonable. I would stage it differently because the sole maintainer is a non-engineer DM who edits through an agent:

1. Commit `database.rules.json`, `firebase.json` and a real README. No behavior change.
2. Add Playwright characterization tests against the current single file.
3. Extract pure logic (damage, healing, death saves, initiative, `agg` stats, `snap()` redaction) into ES modules still loaded without a bundler. Unit-test these first.
4. Add `schemaVersion` and migrations.
5. Only then introduce Vite and TypeScript, keeping GitHub Pages deployment (a `gh-pages` build action) so the DM's workflow does not change.

I would not do a framework rewrite. The risk is regressions in table-critical behavior (section 6) with little benefit.

## 6. Five highest-risk regressions a migration must avoid

1. **Secrecy leaks to players.** Exact enemy HP must never be sent (only a 10%-rounded fraction `f` and a status). Hidden-name enemies must send no real name or portrait until slain. Death-save successes and failures must stay secret until the third.
2. **DM key and owner flow.** The DM key must stay in the URL fragment, and `?g=&p=1` must always be player-only. Breaking `dmkeys`/`owners` proof would lock the DM out or give players DM writes.
3. **State and backup compatibility.** Existing localStorage, IndexedDB and exported JSON must still load, along with Firebase `dm/<gid>` blobs. Tests need fixtures from real data.
4. **Combat math and turn flow.** Initiative ordering and ties, drag-reorder, turn advance and round counters, temp HP, graze (counts as a miss), friendly fire (excluded from damage, hits, kills and crits), crit handling and the 2-success Nat 20 / 2-failure Nat 1 house rule, plus Victory gating after animations.
5. **Multi-device sync and effects timing.** Echo-loop protection (`DEV`, `LT` timestamps), conflict adoption by `dmAdopt`, and one-shot effects (reaper, "you hold on", crit cards) that fire only on a live transition, not on reload or while a player is typing.

## Evidence note

The runtime checks behind these statements were manual or ad hoc Playwright runs that were not saved, which is itself the F3 gap. Source claims were verified by reading `index.html` on `main` at 686916f.
