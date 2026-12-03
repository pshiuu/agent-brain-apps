// The GitHub page's pure half: github-repo.txt into branches and commits, and which
// buttons a task's state allows.   node test/ui.test.mjs
import assert from 'node:assert/strict'
import { parseRepo, branches, commitsOf, subjectParts, lastResult, gitState, actions, fileState, since } from '../ui/main.js'

const U = '\x1f', rec = (...f) => f.join(U)
// main: a ← b (pushed). feature/x: b ← c (pushed) ← d (local only). origin/other: b ← e.
const text = [
  rec('H', 'current', 'feature/x'), rec('H', 'remote', 'origin'), rec('H', 'task', 'feature/x'), rec('H', 'evil', 'x'),
  rec('B', 'refs/heads/main', 'b', '200', 'chore: b'), rec('B', 'refs/remotes/origin/main', 'b', '200', 'chore: b'),
  rec('B', 'refs/remotes/origin/HEAD', 'b', '200', 'chore: b'),
  rec('B', 'refs/heads/feature/x', 'd', '400', 'feat(job): d'), rec('B', 'refs/remotes/origin/feature/x', 'c', '300', 'feat: c'),
  rec('B', 'refs/remotes/origin/other', 'e', '250', 'fix: e'),
  rec('C', 'd', 'c', 'Ann', '400', 'feat(job): d'), rec('C', 'c', 'b', 'Ann', '300', 'feat: c'),
  rec('C', 'e', 'b', 'Bo', '250', 'fix: e'), rec('C', 'b', 'a', 'Ann', '200', 'chore: b'), rec('C', 'a', '', 'Ann', '100', 'start'),
  rec('F', '??', 'new file.txt'), rec('F', ' M', 'a.py')
].join('\n')
const repo = parseRepo(text)
assert.equal(repo.current, 'feature/x'); assert.equal(repo.evil, undefined, 'only the known header keys are read')
assert.deepEqual(repo.files, [{ xy: '??', path: 'new file.txt' }, { xy: ' M', path: 'a.py' }])

const bs = branches(repo, 'main'), by = n => bs.find(b => b.name === n)
assert.deepEqual(bs.map(b => b.name), ['feature/x', 'main', 'other'], "the task's branch first, the base next, no origin/HEAD")
assert.deepEqual([by('feature/x').ahead, by('feature/x').behind, by('feature/x').toPush, by('feature/x').sync], [2, 0, 1, 'push'])
assert.equal(by('main').sync, 'synced'); assert.equal(by('other').sync, 'remote'); assert.equal(by('other').ahead, 1)
assert.equal(branches(repo, 'dev')[0].ahead, null, 'a base that is nowhere measures nothing')

const cs = commitsOf(repo, 'feature/x', 'main')
assert.deepEqual(cs.map(c => c.sha), ['d', 'c', 'b', 'a'], 'only what the branch reaches, newest first')
assert.deepEqual(cs.map(c => c.pushed), [false, true, true, true]); assert.deepEqual(cs.map(c => c.inBase), [false, false, true, true])
assert.deepEqual(cs[0].heads, ['feature/x']); assert.deepEqual(cs[1].heads, ['origin/feature/x'])
assert.deepEqual(commitsOf(repo, 'gone', 'main'), [])

assert.deepEqual(subjectParts('feat(job)!: add lines'), { type: 'feat', scope: 'job', text: 'add lines' })
assert.deepEqual(subjectParts('Add lines: now'), { type: '', scope: '', text: 'Add lines: now' })
assert.equal(fileState('??'), 'New'); assert.equal(fileState(' M'), 'Changed'); assert.equal(fileState('D '), 'Deleted')
assert.deepEqual(lastResult('commit push 1 1796282973\nCommitted abc\nbrain: no'), { verbs: ['commit', 'push'], exit: 1, at: 1796282973000, said: 'Committed abc\nbrain: no' })
assert.equal(lastResult(''), null)
assert.equal(since(1000, 1000 * 1000 + 30e3), 'just now'); assert.equal(since(0, 7200e3), '2 h ago')

const g = { git: true, branch: 'feature/x', base: 'main', base_found: true, delivery: 'pr', own_branch: true, commits: 2, uncommitted: 2, pushed: true, unpushed: 1, pr: null }
assert.equal(gitState(g).label, '2 files not committed')
assert.equal(gitState({ ...g, uncommitted: 0 }).label, '1 commit to push')
assert.equal(gitState({ ...g, uncommitted: 0, base_found: false }).key, 'stuck')
let a = actions(g, repo)
assert.equal(a.commit.label, 'Commit'); assert.equal(a.push.label, 'Push and open pull request'); assert.equal(a.push.after, 'commit', 'push waits for the commit')
a = actions({ ...g, base_found: false }, repo); assert.match(a.push.why, /does not exist/)
a = actions(g, { ...repo, current: 'main' }); assert.match(a.commit.why, /checkout is on main/); assert.match(a.push.why, /Switch back/)
a = actions({ ...g, unpushed: 0, pr: { state: 'OPEN' } }, { ...repo, files: [] }); assert.match(a.push.why, /Everything/); assert.match(a.commit.why, /Nothing/)
assert.equal(actions({ ...g, delivery: 'local', pushed: false }, { ...repo, files: [] }).push.label, 'Push', 'with delivery local the button still pushes')
console.log('✓ github ui: parsing and button rules')
