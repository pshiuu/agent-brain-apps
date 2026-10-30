// ui/main.js's parsing, against a workspace on disk, read through the cockpit's own
// appRead — the same answers the Studio gets. Run: BRAIN=<brain repo> node test/ui.test.mjs
import assert from 'node:assert/strict'
import { mkdtempSync, mkdirSync, writeFileSync, rmSync } from 'node:fs'
import { join, dirname } from 'node:path'
import { tmpdir } from 'node:os'
import { fileURLToPath } from 'node:url'

const BRAIN = process.env.BRAIN
if (!BRAIN) { console.error('BRAIN is the brain repo: brain app test academy sets it'); process.exit(2) }
const APP = join(dirname(fileURLToPath(import.meta.url)), '..')
const FIX = mkdtempSync(join(tmpdir(), 'academy-ui-'))
const W = join(FIX, 'dev/zz-thesis'), P = join(FIX, 'memory/projects/zz-thesis')
for (const d of [W, P, join(FIX, 'system/apps/academy')]) mkdirSync(d, { recursive: true })
writeFileSync(join(FIX, 'system/apps/academy/app.conf'), 'name academy\nversion 1.0.0\nbrain >= 2\nkind academy\n')
writeFileSync(join(P, 'project.env'), 'KIND=academy\nPROJECT_DIR=/Users/x/dev/zz-thesis\nCREATED=2026-01-01\n')
Object.assign(process.env, { BRAIN_DIR: FIX, HOST_BRAIN: '/h/agent-brain', HOST_DEV: '/Users/x/dev', DEV_MOUNT: join(FIX, 'dev') })
const cockpit = await import(join(BRAIN, 'ui/brain.mjs'))
const m = await import(join(APP, 'ui/main.js'))
const read = paths => Promise.resolve(cockpit.appRead({ app: 'academy', project: 'zz-thesis', paths }).files)
const put = (rel, text) => { mkdirSync(dirname(join(W, rel)), { recursive: true }); writeFileSync(join(W, rel), text) }
const drop = rel => rmSync(join(W, rel), { recursive: true, force: true })

let n = 0
const it = async (name, fn) => {
  try { await fn(); n++; console.log(`  ok  ${name}`) } catch (e) { console.error(`  ✗  ${name}\n${e.stack}`); process.exitCode = 1 }
}

put('profile.md', '# Profile\n\n## Project\nMaster thesis on beauty\n\n## Rules\n<!-- yours -->\n')
put('references.bib', '@article{smith2020beauty, title={The {fMRI} of beauty}, year={2020}, author={Smith, A}, DOI={10.1/x}}\n@misc{who2022mental, title = "Mental health", year = 2022}\n')
put('notes/smith2020beauty.md', '# smith2020beauty\nSource: [@smith2020beauty] · doi:10.1/x · Read: abstract only\n')
put('wiki/claims/fluency.md', '# Beauty is fluency\nStatus: contested\n')
mkdirSync(join(W, 'sources/smith2020beauty'), { recursive: true })
put('ai-log.md', '# AI log\n\n## 2026-10-07 10:00 · find · done\n- Role: research-librarian (claude opus medium) · writing level: profile\n- Asked: beauty\n\n## 2026-10-07 11:00 · ask · incomplete\n- Role: research-analyst (claude opus high) · writing level: coach\n- Asked: why?\n')

await it('summarises a workspace for the list: its project, counts and last run', async () => {
  const s = await m.summary(read)
  assert.equal(s.title, 'Master thesis on beauty')
  assert.deepEqual([s.counts.sources, s.counts.notes, s.counts.claims], [1, 1, 1])
  assert.equal(s.lastRun.verb, 'ask'); assert.equal(s.lastRun.status, 'incomplete')
})
await it('reads the bibliography, nested braces and all, and which sources have notes', async () => {
  const d = await m.workspace(read)
  assert.deepEqual(d.sources.map(s => [s.key, s.title, s.year, s.note, s.read]),
    [['smith2020beauty', 'The fMRI of beauty', '2020', true, 'abstract only'], ['who2022mental', 'Mental health', '2022', false, '']])
  assert.equal(d.wiki.claims[0].status, 'contested'); assert.equal(d.runs.length, 2)
})
await it('reads a dossier\'s rating: the override wins, comments are not answers, failed checks named', async () => {
  const doss = '# D\n## Checks\n- exists: pass — x — https://a\n- standing: fail — Retraction — https://b\n## Appraisal (AI — opinion)\n## Rating\n<!-- A, B, C or D -->\nC — Because: n=10\n## Override\n<!-- e.g. "B — replicated" -->\n'
  assert.deepEqual(m.dossierRating(doss), { letter: 'C', overridden: false, failed: ['standing'] })
  assert.deepEqual(m.dossierRating(doss + 'D — misconduct\n'), { letter: 'D', overridden: true, failed: ['standing'] })
  assert.equal(m.dossierRating(null), null)
  put('sources/smith2020beauty/dossier.md', doss)
  const d = await m.workspace(read)
  assert.equal(d.sources[0].rating.letter, 'C'); assert.equal(d.sources[1].rating, null)
  drop('sources/smith2020beauty/dossier.md')
})
await it('lists the spot checks', async () => {
  put('spotcheck.md', '# Spot checks\n\n- [ ] notes/a.md: one\n- [!] wiki/claims/c.md: two\n')
  assert.deepEqual((await m.workspace(read)).spotchecks, [{ mark: ' ', text: 'notes/a.md: one' }, { mark: '!', text: 'wiki/claims/c.md: two' }])
  drop('spotcheck.md')
})
await it('writes a run request the way cli.sh reads it, and refuses what a run would fail on', () => {
  assert.throws(() => m.requestFile({ verb: 'rm' }), /not something/)
  assert.throws(() => m.requestFile({ verb: 'ask', text: '' }), /ask a question/)
  assert.throws(() => m.requestFile({ verb: 'ingest', text: '10.1/x\n--force' }), /not a DOI/)
  assert.throws(() => m.requestFile({ verb: 'ingest', text: '' }), /add a file/)
  assert.equal(m.requestFile({ verb: 'ingest', text: '' }, ['paper.pdf']), 'ingest\n\n\n')
  assert.throws(() => m.requestFile({ verb: 'ask', text: 'x', level: 'boss' }), /writing level/)
  assert.equal(m.requestFile({ verb: 'talk', stance: 'critique', text: 'my\nquestion', level: 'editor' }), 'talk\neditor\ncritique\nmy question\n')
  assert.throws(() => m.requestFile({ verb: 'draft', text: '' }), /which section/)
  assert.throws(() => m.requestFile({ verb: 'review', text: 'x', stance: 'boss' }), /reviewer or the supervisor/)
  assert.throws(() => m.requestFile({ verb: 'export', text: 'rtf' }), /docx/)
  assert.throws(() => m.requestFile({ verb: 'method', text: '' }), /method question/)
  assert.equal(m.requestFile({ verb: 'review', text: '2-1-beauty', stance: 'supervisor' }), 'review\n\n2-1-beauty\nsupervisor\n')
  assert.equal(m.requestFile({ verb: 'outline' }), 'outline\n\n\n')
  assert.equal(m.requestFile({ verb: 'check' }), 'check\n\n\n')
})
await it('reads the run markers the state carries', () => {
  const w = m.markers({ name: 'x', running: '123 find beauty and reward', request: 'ask\n\nwhy?\n', edits: ['profile'] })
  assert.deepEqual([w.running, w.queued, w.profilePending], [{ verb: 'find', what: 'beauty and reward' }, { verb: 'ask', what: 'why?' }, true])
  assert.equal(m.inboxName('../My Paper (1).pdf'), 'My-Paper-1.pdf')
})
await it('measures a chapter\'s evidence section by section', () => {
  const c = m.coverage('# Ch\n\nIntro without a source.\n\n## Reward\n\nBeauty engages reward [@a2020x, p. 3; @b2019y].\n\nMore [@d2001z, p. 2].\n\n[GAP: no replication]\n', { d2001z: { letter: 'D', failed: [] } })
  assert.deepEqual([c.paragraphs, c.cited, c.citations, c.sources, c.nopage, c.gaps], [4, 2, 3, 3, 1, 1])
  assert.deepEqual(c.weak, ['d2001z'])
  assert.deepEqual(c.sections.map(x => [x.heading, x.paragraphs, x.cited]), [['Ch', 1, 0], ['Reward', 3, 2]])
})
await it('reads the argument map: sections, their files, points and claims', () => {
  const s = m.argumentSections('# Argument\n<!-- ## not this -->\n## 2.1 Beauty and reward\nFile: thesis/2-1-beauty.md\nPoint: valuation.\n- [[claims/mofc]] — 4 sources\nGap: familiarity.\n\n## 3 Method\nPoint: eye tracking.\n')
  assert.deepEqual(s.map(x => [x.title, x.slug, x.point, x.gap, x.claims]), [['2.1 Beauty and reward', '2-1-beauty', 'valuation.', 'familiarity.', ['claims/mofc']], ['3 Method', 'method', 'eye tracking.', '', []]])
})
await it('draws the workspace graph from the files and flags what needs a look', async () => {
  put('sources/smith2020beauty/dossier.md', '# D\n## Checks\n- standing: fail — Retraction — https://b\n## Rating\nD — retracted\n')
  put('wiki/claims/fluency.md', '# Beauty is fluency\nStatus: supported\nsupports:: [@smith2020beauty, p. 2] — x\ncontradicts:: [@who2022mental] — y\n')
  put('thesis/1-intro.md', '# Intro\n\nNo source here.\n\n## Fluency\n\nSee [[claims/fluency]] and [@smith2020beauty, p. 2].\n')
  put('graphify-out/graph.json', JSON.stringify({ nodes: [{ id: 'n1', label: 'fluency', source_file: 'wiki/claims/fluency.md' }, { id: 'n2', label: 'reward' }], links: [{ source: 'n1', target: 'n2', relation: 'relates', confidence: 'INFERRED' }] }))
  const g = await m.graph(read)
  const e = (s, t, rel) => g.edges.some(x => x.source === s && x.target === t && x.rel === rel)
  assert.ok(e('wiki/claims/fluency.md', 'source:smith2020beauty', 'supports'))
  assert.ok(e('wiki/claims/fluency.md', 'source:who2022mental', 'contradicts'))
  assert.ok(e('thesis/1-intro.md', 'wiki/claims/fluency.md', 'link'))
  assert.equal(g.nodes.find(x => x.id === 'source:smith2020beauty').rating, 'D')
  const kinds = g.flags.map(f => f.kind)
  for (const k of ['one-source', 'contradiction', 'weak', 'no-evidence']) assert.ok(kinds.includes(k), k)
  assert.ok(g.flags.some(f => f.kind === 'no-evidence' && /§ Intro/.test(f.text)))
  assert.ok(g.discovery && e('gf:n1', 'gf:n2', 'relates') && e('gf:n1', 'wiki/claims/fluency.md', 'from'))
  assert.ok(g.edges.find(x => x.source === 'gf:n1' && x.target === 'gf:n2').inferred)
  assert.ok(!g.flags.some(f => f.id === 'gf:n2'), 'a discovery node is never an orphan finding')
  const d = await m.workspace(read)
  assert.equal(d.chapters[0].coverage.cited, 1); assert.deepEqual(d.chapters[0].coverage.weak, ['smith2020beauty'])
})
await it('turns the profile template into the New form and back', () => {
  const t = '# Profile\n\n## Project\n<!-- What it is about. -->\n\n## Rules\n<!-- Your rules. -->\n\n## Writing level\n<!-- coach, editor or co-writer -->\ncoach\n'
  assert.ok(m.profileForm(t).some(f => f.heading === 'Writing level' && f.value === 'coach' && /coach, editor/.test(f.question)))
  const prof = m.profileFrom(t, { Project: 'A thesis', 'Writing level': 'editor' })
  assert.match(prof, /^## Project\nA thesis$/m); assert.match(prof, /^## Writing level\neditor$/m)
  assert.match(prof, /^## Rules\n<!--/m, 'an unanswered section keeps its question')
})

rmSync(FIX, { recursive: true, force: true })
console.log(`${n} studio checks passed`)
