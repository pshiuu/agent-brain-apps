// The Team page's pure half: status.txt into teams, people and the feed.   node test/ui.test.mjs
import assert from 'node:assert/strict'
import { parseStatus, parseLast, syncState, people, sentence, since, initials, nameOf, attention, URL_OK, DIR_OK } from '../ui/main.js'

const U = '\x1f', rec = (...f) => f.join(U)
const s = parseStatus([
  rec('M', 'Nik@studio'),
  rec('T', 'shop', 'git@github.com:o/team.git', '/dev/shop', '0', '1000', ''),
  rec('P', 'shop', 'home', '', ''), rec('P', 'shop', 'task1', 'Anna Weber@mbp', '900'), rec('P', 'ghost', 'x', 'y', '1'),
  rec('A', 'shop', 'frappe', 'differs', '0.7.1', '0.7.0', 'o/frappe'), rec('A', 'shop', 'github', 'same', '1.4.0', '1.4.0', 'o/apps'), rec('A', 'shop', 'lab', 'missing', '1.0.0', '-', '-'),
  rec('L', 'shop', '950', 'Anna Weber@mbp: task1, app memory'), rec('L', 'shop', '900', 'Anna Weber@mbp: started a run on task1'),
  rec('L', 'shop', '500', 'Nik@studio: home: with a colon'), rec('L', 'shop', '100', 'no author here'),
  rec('X', 'shop', 'evil')
].join('\n'))
assert.equal(s.me, 'Nik@studio'); assert.equal(s.teams.length, 1, 'a record of a team that is not there is dropped')
const t = s.teams[0]
assert.deepEqual(t.projects, [{ name: 'home', holder: '', since: 0 }, { name: 'task1', holder: 'Anna Weber@mbp', since: 900 }])
assert.deepEqual(t.apps[2], { name: 'lab', state: 'missing', theirs: '1.0.0', here: '', source: '' })
assert.deepEqual(t.log[2], { at: 500, who: 'Nik@studio', what: 'home: with a colon' })
assert.equal(t.log[3].who, '', 'a subject without an author is nobody\'s')
assert.deepEqual(parseStatus(''), { me: '', teams: [] })

assert.equal(syncState(t, 1010).label, 'In sync'); assert.equal(syncState(t, 5000).key, 'paused', 'a sync long ago is not "in sync"')
assert.equal(syncState({ ...t, rc: 2 }).label, 'Needs you'); assert.equal(syncState({ ...t, rc: 1 }).label, 'Offline')
assert.equal(attention(s), 1, 'apps that differ ask for attention'); assert.equal(attention({ teams: [{ ...t, rc: 2 }] }), 2)

const ps = people(t, s.me)
assert.deepEqual(ps.map(p => p.who), ['Nik@studio', 'Anna Weber@mbp'], 'you first')
assert.deepEqual(ps[1].running, ['task1']); assert.equal(ps[1].at, 950, 'last seen is the newest commit or claim')
assert.equal(nameOf('Anna Weber@mbp'), 'Anna Weber'); assert.equal(initials('Anna Weber@mbp'), 'AW'); assert.equal(initials(''), '?')

const title = n => ({ task1: 'Masters' })[n] || n
assert.equal(sentence('task1, app memory', title), 'changed Masters, updated the app\'s memory')
assert.equal(sentence('started a run on task1', title), 'started a run on Masters')
assert.equal(sentence('the team apps'), 'updated the team\'s apps'); assert.equal(sentence('joined the team'), 'joined the team'); assert.equal(sentence(''), 'synced')
assert.equal(since(990, 1000), 'just now'); assert.equal(since(0, 7200), '2 h ago')

assert.deepEqual(parseLast('1700 1 join\nno team at x\nline two'), { at: 1700, exit: 1, verb: 'join', said: 'no team at x\nline two' })
assert.equal(parseLast('rm -rf'), null)

for (const ok of ['git@github.com:o/r.git', 'https://github.com/o/r', 'ssh://git@host/o/r.git', '/srv/git/team.git']) assert.ok(URL_OK.test(ok), ok)
for (const bad of ['ext::sh -c id', '--upload-pack=x', 'https://x/y z', 'o/r', '']) assert.ok(!URL_OK.test(bad), bad)
assert.ok(DIR_OK.test('/Users/a/frappe/apps/x')); assert.ok(!DIR_OK.test('~/x')); assert.ok(!DIR_OK.test('/a b'))
console.log('✓ team ui')
