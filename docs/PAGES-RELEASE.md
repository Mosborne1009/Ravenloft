# Phase 7B · Pages release and recovery

**Prepared on 2027-01-02. No production switch yet.** The Phase 7A [integration PR](https://github.com/Mosborne1009/Ravenloft/pull/1) merged at `bf742d6`. [CI](https://github.com/Mosborne1009/Ravenloft/actions/runs/53329371132) passed and [preview deployment](https://github.com/AyalCiobotaru/Ravenloft-test/actions/runs/53329536859) served that exact SHA. A clean Chromium profile saved a synthetic character and reloaded it on the live preview with external requests blocked. It used test Firebase configuration and test storage. This check did not exercise real multiplayer.

## What is live today

- Mike's production Pages site publishes from the root of main in legacy mode, with no custom domain. Live HTML matched `686916fe15ebaae41e1b7cb9e388dbddb6efa7de` after line-ending normalization.
- Main reported **unprotected**. The github-pages environment has a deployment branch policy for main. The current collaborator has push access but lacks admin access. Reading repository Actions permissions returned HTTP 403.
- Ayal's preview publisher remains independent. The source preview workflow still dispatches only after successful test-build CI. Nothing here changes Firebase rules or production data.

## Required before enabling production

1. Mike or an admin must review Actions permissions, restrict changes to workflows and release scripts, and protect both long-lived branches. Require reviewed PRs, fresh approvals after pushes and the `review` job once available. Disallow direct pushes, force pushes, deletions and bypasses. Keep merge commits enabled. Use trusted reviewers on main. Confirm the github-pages environment allows only main and configure deployment approval for the cutover.
2. Confirm the new review workflow runs for PRs into test-build and main. The shared validation action uses Node 24, Java 25, Chromium and both environment builds. Pull requests receive read permissions only. The production job additionally checks for a protected current main SHA, an associated merged PR, its exact second parent and a current human approval. Normal promotions require the tested tree, live preview SHA and successful test-build push run to agree. An approved same-repository hotfix/* PR can bypass preview only. Bring hotfixes back into test-build immediately.
3. Reconcile the separate migration and workflow plans. Complete Firebase and tabletop gates in [Security migration](SECURITY-MIGRATION.md). Before the first production PR, recheck the live baseline, protect backups and rehearse the maintenance window. Do not enable Pages Actions in Mike's repository during 7B.
4. At **7E**, switch Mike's Pages publishing source to GitHub Actions **before** merging the approved test-build PR. Keep integration frozen through deployment. Use a merge commit. Watch the actual deploy job, not just overall workflow status. A skipped job never counts as a release.

## Release mechanics

[Production workflow](../.github/workflows/production.yml) reruns validation at the immutable main commit, selects dist-production, stamps version.txt, rejects preview configuration files and packages a tar plus SHA-256 checksum retained for 30 days. The Pages action packages the same selected directory. The deployment job rechecks the main tip and has Pages and OIDC permissions. It does not check out source or run npm. Only the most recent eligible main revision should deploy. Never rerun an old main job as a shortcut to rollback.

After deployment verify version.txt, asset paths, production project, legacy links and save compatibility. Verify the separately approved rules and access checks before reopening sharing. Archive the successful build and checksum outside Actions retention. Record the release, reviewer, backup locations and outcome privately.

## Rehearsal evidence

The separate [synthetic workflow](https://github.com/AyalCiobotaru/Ravenloft-pages-rehearsal/blob/main/.github/workflows/rehearse.yml) exercised the packaging, deployment and stale-main check on the disposable site. It uses synthetic files, not live credentials or campaigns.

| Run | Observed result |
| --- | --- |
| [Baseline](https://github.com/AyalCiobotaru/Ravenloft-pages-rehearsal/actions/runs/53329645763) | Served baseline |
| [Candidate](https://github.com/AyalCiobotaru/Ravenloft-pages-rehearsal/actions/runs/53329705784) | Served candidate at the same path |
| [Intentional failure](https://github.com/AyalCiobotaru/Ravenloft-pages-rehearsal/actions/runs/53329800095) | Acceptance failed, deploy skipped, candidate stayed live |
| [Rollback](https://github.com/AyalCiobotaru/Ravenloft-pages-rehearsal/actions/runs/53329835924) | Downloaded baseline artifact, verified checksum and served baseline again |

The rehearsal does not validate Mike's admin settings or a real protected production merge. Repeat it with fresh artifacts if the prior run has expired.

## First-release fallback independent of the new workflow

Before cutover, prepare a static fallback branch in Mike's repository from the verified live SHA with admin approval. Keep it unpublished and protected. Verify the static files and lack of active workflows. No fallback branch was pushed during 7B. Recreate the locally verified archive from the repository root with

```sh
git -c core.autocrlf=false archive --format=zip -o ../legacy-686916f-lf.zip 686916fe15ebaae41e1b7cb9e388dbddb6efa7de -- index.html config.js manifest.json '*.png' '*.gif' '*.webp'
```

The Windows recovery copy is under %LOCALAPPDATA%/Ravenloft-Recovery/legacy-686916f-lf.zip. SHA-256 was `B9C62EAF40F4B108AF68B5AED51375EB678F1E2B5832958106684C8FAF07D409`. All 16 extracted files matched their Git blobs. Archive bytes may depend on the Git implementation. Store a verified copy separately and update it if main moves.

If the workflow cannot start, pause writes and cancel pending releases. After explicit recovery approval, the admin can restore branch-based publishing at the root of the prepared fallback branch and temporarily authorize that branch in the Pages environment. Keep the original URL. Do not rewrite main. Verify restored assets and storage with sharing paused. The old client cannot use tightened rules. Never silently restore the old broad database read. Keep access closed until a compatible client and rule set are verified. Preserve current data separately. Remove temporary deployment permissions after recovery and record the incident.
