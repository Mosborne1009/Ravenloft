# Firebase security migration

## Phase 7C · Client and rules compatibility — 2027-01-02

**Review required before production.** Proposed Firebase operator: Ayal. Proposed cutover and rollback approver: Mike. Confirm both roles and a maintenance window on the release PR. No live changes are authorized by this guide.

[PR #2](https://github.com/Mosborne1009/Ravenloft/pull/2) merged at `610de2c`. A fresh read-only comparison matched both published rulesets to their respective files and the seven public Firebase web fields to their projects. The legacy production client is `686916f`. Repeat these checks immediately before release. Never attach raw exports to a PR.

| Client | Legacy production rules | Candidate rules |
| --- | --- | --- |
| Legacy single file | Functions, but a signed-in game-link holder can read all sheets | Collection listener denied. Direct release of a character with an approval fails. Some unrelated writes remain possible. |
| Migrated client | Unsafe reads remain. The multi-path claim operation is denied. | Intended pairing. Claim alone cannot read a sheet. DM approval must match the claimant. |
| Either during a full client freeze | Replace the active policy temporarily with deny-all under separate authorization. | Both reads and writes denied to application clients. Privileged admin operations remain possible. |

### Audit and access decisions

The audit counted paths without exporting sheet contents, owner keys, player identities or game links. Existing production claims have no matching approvals. Reconfirm the person at the table before the DM grants each approval. Keep sheets intact. Preview has one stale grant. It cannot authorize access on its own. Identify the affected record privately and review with the DM before any cleanup. No shared excerpts were present in either project. No access records were changed.

- A first writer can register a new game. Register the DM before distributing the player URL. A fragment link grants access to another DM device and owner records persist. Inventory devices privately and reconcile unknown grants before release. Removing a single owner cannot contain a leaked key. Stop sharing and arrange a reviewed replacement game or key rotation if exposed.
- Treat player URLs as bearer links. Anonymous game-link holders can read party, live state and claim UIDs. Those UIDs are not proof of the person's identity. Strip DM fragments from support material and keep credentials out of logs. Do not grant access based on a display name alone.
- The rule limit for sheets is fewer than 20,000 characters. Initiative accepts integer values from -10 to 60 and numeric timestamps. Serialized payloads lack full field validation. Rules do not rate-limit new games or enforce a roster for every claim. Review payload growth, quota alerts and abuse controls with the operator before production.
- Keep optional excerpt publishing out of the UI. The candidate still permits explicitly authorized writes to shared. Review any entries before reopening. Claims must change together with revocation of grants and excerpts. The emulator covers both DM and player release, switching, stale grants, denial on reclaim and preservation of the underlying sheet.
- Hidden condition sources now use the current encounter alias. Raw concentration links and private action details are omitted. Custom text and manually entered effect captions may still disclose information. Inspect the serialized live view during tabletop acceptance.

### Cutover and recovery rehearsal

Run `npm test` against the isolated demo project. The final rules test preserves synthetic records through legacy → paused → candidate → paused → legacy → paused → candidate. It demonstrates the unsafe legacy read on rollback. It does not change deployed rules or prove live clients have disconnected.

1. **Before the window** verify the tested SHA, production project and instance, protected backups, restore evidence, app archive, DM session inventory and operator confirmation. Prepare a reviewed temporary policy denying all client reads and writes. Keep the production policy release separate from website CI.
2. **Quiesce** by stopping play, reconciling device saves and waiting for pending uploads. Close all old sessions, including offline devices. After explicit authorization apply the temporary policy and verify denied reads and writes with disposable users. Recheck the final snapshot. During the freeze inspect previously published live payloads for stale disclosures. Resolve any findings under a separate approved data change before reopening.
3. **Switch** the client under the [Pages procedure](PAGES-RELEASE.md). Verify the production SHA and asset identity before enabling the compatible rules. Compare the published policy to the reviewed file. Enabling the rules restores client access. Use a synthetic game for positive and negative tests before resuming play.
4. **Reopen** one updated DM browser first, verify saves, republish sanitized live state and require full reloads before players reconnect. Verify claims, DM approval, initiative, switching, release and reconnect on separate physical devices. The rules do not enforce a minimum client version. If any stale device cannot be accounted for, keep the freeze or design a versioned access boundary before cutover.
5. **On failure** stop writes again, preserve all intervening edits and restore a verified compatible pair with approval. The emulator rollback is evidence of the old privacy exposure, not authorization to restore legacy reads. Keep access closed when a safe pair is unavailable. No test-to-production data copy.

## Historical baseline verified 2027-01-01

Read-only comparison of the published Realtime Database rules showed
dnd-app-58c89-default-rtdb matched config/review.rules.json and
ravenloft-test-ayal-default-rtdb matched config/database.rules.json at d0783a2. Recheck
before any release. Use the Rules tab, never the Data tab, to save the
production rules as strict JSON in deployed.local.json. Run
`node compare-rules.mjs` and stop on drift. Save a dated private rollback
copy outside the repository. Record the application and rules revisions.

The production parent read lets any authenticated client knowing the game
ID read all descendants, including notes. Anonymous login qualifies.
The test policy permits game-link access to live, party, claim UIDs and
explicit shared excerpts. Only the DM reads whole sheet and initiative
collections. Sheet access requires the current claim and matching DM
approval, or DM ownership. A player may submit their own initiative.

## Gates before production

- Obtain explicit release approval. Coordinate client and rules in a
  maintenance window. Never promote test credentials, test IDs or test data.
- Review first-writer registration, URL leakage, retained owner access,
  claim UID visibility, payload limits and abuse controls. Review any
  trusted HTML or free text before exposing real campaigns. Rules cannot
  inspect contents of serialized JSON. Test the live snapshot for leaks.
- Test revocation on self-release and when changing characters. The old
  policy allowed approval to survive self-release. The optional shared path has no
  publishing UI yet. Keep it unused until revocation and excerpt removal
  are tested. Do not automatically grant approval to old claimants.
- Run npm test. Test the real preview with synthetic users on two devices,
  including an existing campaign, approval, release, reconnect, initiative
  and DM recovery. Validate restore using a disposable isolated instance.
- Back up deployed rules, database including sheets and ownership records,
  the last known good static build and each DM device's campaign state.
  Protect exports as secrets. Close stale tabs and pause writes before cutover.

## Release procedure for an authorized maintainer

1. Check the project ID, default instance and logged-in account against the
   approved change record. For test only, run
   `npx firebase deploy --only database --project ravenloft-test-ayal --config config/firebase.test.json`.
   Production requires a separately reviewed configuration and compatible
   client. The original production client reads the entire sheets collection
   and cannot handle the tighter rules.
2. Publish the compatible client with sharing paused. Publish the reviewed
   rules to the approved database only. Compare exported rules to the
   intended file. Force clients to reload before reopening access.
3. Use synthetic accounts to check the approval flow and denied parent
   reads. Confirm no unexpected writes, hidden information or cross-game
   access. Reopen one DM device first. Verify the campaign, then reconnect
   players. Record results and time.

## Failure and recovery

If a client fails or data is wrong, pause access and preserve the current
state before troubleshooting. Roll back to a verified compatible client
and rules pair only with release approval. The old broad read is a known
privacy exposure. Prefer keeping access closed over silently restoring it.
Restore data only after verifying a backup separately and reconciling any
intervening edits. Never overwrite production from the test database.

## Phase 3D emulator finding

The same player identity regained access to an approved sheet after
switching away and reclaiming the original character. A DM release cleared
the claim and approval together and denied access on reclaim, including
after reload. The d0783a2 rules did not allow player self-release to remove approval.

## Revocation update for testing

The updated client changes claims, approvals and shared excerpts in one
multi-path update. Rules check the resulting sibling paths, including on
deletion. Only the DM may grant approval and it must match the current
claim. Unclaimed legacy grants cannot be reused to reclaim a sheet.
A claimant can clear their grant without a connected DM. Existing active
claims remain unchanged until release. No private sheet is deleted.

Deploy rules and client together. Older clients can fail to release and
new clients cannot claim under the previous rules. Reload test tabs after
rollout. Before production, review legacy grants already attached to active
claims, check for orphaned excerpts and verify on two real devices.
Emulator coverage now checks excerpt removal on release and stale reclaim. Physical device checks remain open.
