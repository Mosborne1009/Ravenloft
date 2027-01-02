# Firebase security migration

## Baseline verified 2027-01-01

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
The optional shared excerpt path still needs separate revocation checks.
