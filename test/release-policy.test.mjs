import { test, expect } from 'vitest'
import { validateSource, validatePreview, validateApproval } from '../scripts/release-policy.mjs'
const repo = 'owner/project'
const pr = {
  user: { login: 'author' },
  base: { ref: 'main' },
  head: { ref: 'test-build', sha: 'tested', repo: { full_name: repo } },
  merged: true,
  merge_commit_sha: 'released',
}
const merge = { sha: 'released', parents: [{ sha: 'prior' }, { sha: 'tested' }] }
const approval = { user: { login: 'reviewer', type: 'User' }, state: 'APPROVED', commit_id: 'tested' }

test('only same-repository promotions and emergency fixes qualify', () => {
  expect(validateSource(pr, repo, merge)).toBe('promotion')
  expect(validateSource({ ...pr, head: { ...pr.head, ref: 'hotfix/restore' } }, repo, merge)).toBe('hotfix')
  expect(() => validateSource({ ...pr, head: { ...pr.head, ref: 'feature/skip' } }, repo)).toThrow()
  expect(() => validateSource(pr, 'fork/project')).toThrow()
  expect(() => validateSource(pr, repo, { ...merge, parents: [] })).toThrow()
  expect(() => validateSource(pr, repo, { ...merge, sha: 'different' })).toThrow()
})
test('approval must cover the exact head and remain valid', () => {
  validateApproval(pr, [approval])
  for (const reviews of [
    [],
    [{ ...approval, commit_id: 'old' }],
    [approval, { ...approval, state: 'DISMISSED' }],
    [approval, { ...approval, state: 'CHANGES_REQUESTED' }],
    [{ ...approval, user: pr.user }],
  ]) {
    expect(() => validateApproval(pr, reviews)).toThrow()
  }
})
test('a green source run, live version and merge tree must agree', () => {
  const ok = [pr, 'tested', { head_sha: 'tested', conclusion: 'success' }, 'tested\n', 'tree', 'tree']
  validatePreview(...ok)
  for (const [index, value] of [
    [1, 'other'],
    [2, null],
    [2, { head_sha: 'tested', conclusion: 'failure' }],
    [3, 'old'],
    [5, 'changed'],
  ]) {
    expect(() => validatePreview(...ok.with(index, value))).toThrow()
  }
})
