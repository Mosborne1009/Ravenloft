import assert from 'node:assert/strict'

export function validateSource(pr, repo, merge) {
  assert.equal(pr.base.ref, 'main')
  assert.equal(pr.head.repo?.full_name, repo, 'A promotion must come from this repository')
  if (merge) {
    assert.equal(pr.merged, true)
    assert.equal(pr.merge_commit_sha, merge.sha)
    assert.equal(merge.parents.length, 2, 'Use a merge commit for production')
    assert.equal(merge.parents[1].sha, pr.head.sha)
  }
  if (/^hotfix\/.+/.test(pr.head.ref)) return 'hotfix'
  assert.equal(pr.head.ref, 'test-build', 'Regular changes must go through test-build')
  return 'promotion'
}

export function validatePreview(pr, tip, run, live, tree, candidateTree) {
  const sha = pr.head.sha
  assert.equal(sha, tip, 'Preview branch moved')
  assert.equal(run?.head_sha, sha)
  assert.equal(run?.conclusion, 'success')
  assert.equal(live.trim(), sha, 'Preview is stale')
  assert.equal(tree, candidateTree, 'Merge changes the tested tree. Reconcile main into test-build first.')
}

export function validateApproval(pr, reviews) {
  const decisions = new Map()
  for (const review of reviews) {
    if (['APPROVED', 'CHANGES_REQUESTED', 'DISMISSED'].includes(review.state))
      decisions.set(review.user.login, review)
  }
  const latest = [...decisions.values()]
  assert(!latest.some((r) => r.state === 'CHANGES_REQUESTED'), 'Outstanding changes requested')
  assert(
    latest.some(
      (r) =>
        r.user.type === 'User' &&
        r.user.login !== pr.user.login &&
        r.state === 'APPROVED' &&
        r.commit_id === pr.head.sha,
    ),
    'Missing human approval of the current head',
  )
}
