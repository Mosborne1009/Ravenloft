import { execFileSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import assert from 'node:assert/strict'
import { validateApproval, validatePreview, validateSource } from './release-policy.mjs'

const { GITHUB_REPOSITORY: repo, GITHUB_SHA: sha, GITHUB_EVENT_PATH, GH_TOKEN } = process.env
const event = JSON.parse(readFileSync(GITHUB_EVENT_PATH, 'utf8'))
async function get(path) {
  const res = await fetch('https://api.github.com/repos/' + repo + '/' + path, {
    headers: { Authorization: 'Bearer ' + GH_TOKEN },
    redirect: 'error',
  })
  assert(res.ok, 'GitHub check failed: ' + path + ' ' + res.status)
  return res.json()
}

let pr = event.pull_request
let merge
if (!pr) {
  assert.equal(event.ref, 'refs/heads/main')
  const main = await get('branches/main')
  assert(main.protected && main.commit.sha === sha, 'Unprotected or stale main')
  merge = await get('commits/' + sha)
  const matches = (await get('commits/' + sha + '/pulls')).filter(
    (p) => p.base.ref === 'main' && p.merge_commit_sha === sha && p.merged_at,
  )
  assert.equal(matches.length, 1, 'Expected one merged main PR')
  pr = await get('pulls/' + matches[0].number)
  const reviews = await get('pulls/' + pr.number + '/reviews?per_page=100')
  assert(reviews.length < 100, 'Review history requires manual reconciliation')
  validateApproval(pr, reviews)
}
if (validateSource(pr, repo, merge) === 'promotion') {
  const head = pr.head.sha
  const tip = await get('commits/test-build')
  const runs = await get(
    'actions/workflows/test-build.yml/runs?event=push&branch=test-build&head_sha=' + head + '&per_page=1',
  )
  const version = await fetch('https://ayalciobotaru.github.io/Ravenloft-test/version.txt?sha=' + head, {
    redirect: 'error',
  })
  assert(version.ok, 'Preview version unavailable')
  const candidateTree = execFileSync('git', ['rev-parse', 'HEAD^{tree}'], { encoding: 'utf8' }).trim()
  validatePreview(
    pr,
    tip.sha,
    runs.workflow_runs[0],
    await version.text(),
    tip.commit.tree.sha,
    candidateTree,
  )
}
