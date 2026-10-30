/* The academy in the Studio: the workspace list, a workspace's pages, its graph and the
   integrity tab. The Studio loads this module and calls its default export with its kit
   (system/skills/app-format/SKILL.md). Everything here reads the workspace through
   kit.read — scoped on the server to this app's workspaces, read-only — and stages what it
   wants done through kit.request, which `brain watch` hands to cli.sh (academy_watch).

   The parsing at the top is pure: it takes a `read(paths)` that answers like the kit's,
   so test/ui.test.mjs runs it in node against a folder. */

// ---------- reading a workspace ----------------------------------------------

const slugOf = s => String(s || '').trim().toLowerCase().normalize('NFKD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '')
const firstHeading = text => ((text || '').match(/^#\s+(.+)$/m) || [])[1]?.trim() || ''
const fieldLine = (text, name) => ((text || '').match(new RegExp(`^${name}:\\s*(.+)$`, 'm')) || [])[1]?.trim() || ''
/** A profile section's own text, comments dropped: what the human wrote under `## name`. */
export const profileSection = (text, name) => {
  const m = (text || '').match(new RegExp(`^## ${name}[ \\t]*\\n([\\s\\S]*?)(?=^## |$(?![\\s\\S]))`, 'm'))
  return m ? m[1].replace(/<!--[\s\S]*?-->/g, '').trim() : ''
}

/** BibTeX as Crossref writes it, one entry per `@`. A field's value is matched by its
 *  braces, so a title like {The {fMRI} of beauty} stays whole. */
export function bibEntries (bib) {
  return (bib || '').split(/^(?=@)/m).map(e => e.trim()).filter(e => e.startsWith('@')).map(e => {
    const head = e.match(/^@(\w+)\s*\{\s*([^,\s]+)\s*,/)
    if (!head) return null
    const field = name => {
      const m = e.match(new RegExp(`[,{\\s]${name}\\s*=\\s*`, 'i'))
      if (!m) return ''
      let i = m.index + m[0].length, out = ''
      if (e[i] === '{') {
        let depth = 0
        for (; i < e.length; i++) {
          if (e[i] === '{') { if (depth++ === 0) continue } else if (e[i] === '}' && --depth === 0) break
          out += e[i]
        }
      } else if (e[i] === '"') out = e.slice(i + 1, e.indexOf('"', i + 1))
      else out = (e.slice(i).match(/^[^,}]+/) || [''])[0]
      return out.replace(/[{}]/g, '').replace(/\s+/g, ' ').trim()
    }
    return { key: head[2], type: head[1].toLowerCase(), title: field('title'), year: field('year'), author: field('author'), doi: field('doi'), url: field('url') }
  }).filter(Boolean)
}

/** A dossier's verdict: the human's override if there is one, else the AI's rating, and
 *  the script's checks that failed. Comments are not answers. */
export function dossierRating (text) {
  if (text === null || text === undefined) return null
  const section = name => ((text.match(new RegExp(`^## ${name}[^\n]*\n([\\s\\S]*?)(?=^## |$(?![\\s\\S]))`, 'm')) || [])[1] || '').replace(/<!--[\s\S]*?-->/g, '')
  const letter = s => (s.match(/^([ABCD])(?: |$)/m) || [])[1] || ''
  const over = letter(section('Override')), ai = letter(section('Rating'))
  return { letter: over || ai, overridden: !!over, failed: [...section('Checks').matchAll(/^- ([a-z-]+): fail —/gm)].map(m => m[1]) }
}

/** spotcheck.md as a list: what the AI said, and how the human marked it (' ', 'x' or '!'). */
export const spotChecks = text => [...(text || '').matchAll(/^- \[([ x!])\] (.+)$/gm)].map(m => ({ mark: m[1], text: m[2] }))

/** One entry per run in ai-log.md, newest first: the host's record of what the AI did. */
export const aiLog = text => [...(text || '').matchAll(/^## (\S+ \S+) · (\S+) · ([^\n]+)\n([\s\S]*?)(?=^## |$(?![\s\S]))/gm)]
  .map(m => ({ at: m[1], verb: m[2], status: m[3].trim(), asked: fieldLine(m[4].replace(/^- /gm, ''), 'Asked'), role: fieldLine(m[4].replace(/^- /gm, ''), 'Role'), body: m[4].trim() }))
  .reverse()

/** A chapter's or a draft's evidence, section by section: what a reader checks first. */
export function coverage (text, rated = {}) {
  const sections = [], keys = new Set()
  let cur = { heading: '(start)', paragraphs: 0, cited: 0 }, citations = 0, nopage = 0, gaps = 0, words = 0
  const weak = new Set()
  for (const para of (text || '').replace(/<!--[\s\S]*?-->/g, '').split(/\n\s*\n/)) {
    const p = para.trim()
    if (!p) continue
    const h = p.match(/^#{1,6}\s+(.+)/)
    if (h) { if (cur.paragraphs || cur.heading !== '(start)') sections.push(cur); cur = { heading: h[1].trim(), paragraphs: 0, cited: 0 }; continue }
    if (/^>/.test(p)) continue
    words += p.split(/\s+/).length
    gaps += (p.match(/\[GAP:/g) || []).length
    const cites = [...p.matchAll(/\[[^\]\n]*@[^\]\n]*\]/g)]
    cur.paragraphs++
    if (cites.length) cur.cited++
    for (const c of cites) {
      for (const part of c[0].slice(1, -1).split(';')) {
        const k = (part.match(/@([A-Za-z0-9_:-]+)/) || [])[1]
        if (!k) continue
        citations++; keys.add(k)
        if (!/\b(p|pp|§|sec)\.?\s*\d/.test(part)) nopage++
        if (rated[k] && (rated[k].letter === 'D' || rated[k].failed.includes('standing'))) weak.add(k)
      }
    }
  }
  if (cur.paragraphs || cur.heading !== '(start)') sections.push(cur)
  const paragraphs = sections.reduce((n, s) => n + s.paragraphs, 0), cited = sections.reduce((n, s) => n + s.cited, 0)
  return { words, paragraphs, cited, citations, sources: keys.size, nopage, gaps, weak: [...weak], sections }
}

/** wiki/argument.md as sections: `## title`, then `File:`, `Point:`, `Gap:` lines and the claims. */
export function argumentSections (text) {
  return [...(text || '').replace(/<!--[\s\S]*?-->/g, '').matchAll(/^## (.+)\n([\s\S]*?)(?=^## |$(?![\s\S]))/gm)].map(m => ({
    title: m[1].trim(),
    file: fieldLine(m[2], 'File'),
    slug: (fieldLine(m[2], 'File').match(/([^/]+)\.md$/) || [])[1] || slugOf(m[1].replace(/^[\d.]+\s*/, '')),
    point: fieldLine(m[2], 'Point'), gap: fieldLine(m[2], 'Gap'),
    claims: [...m[2].matchAll(/\[\[(claims\/[^\]]+)\]\]/g)].map(c => c[1])
  }))
}

const PAGE_DIRS = ['wiki/concepts', 'wiki/claims', 'wiki/questions', 'answers', 'sessions', 'checks', 'thesis', 'drafts', 'reviews', 'methods']
const TOP = ['profile.md', 'open.md', 'wiki/index.md', 'references.bib', 'spotcheck.md', 'ai-log.md', 'wiki/argument.md']
const mdIn = (files, dir) => (files[`${dir}/`]?.entries || []).filter(e => !e.dir && e.name.endsWith('.md')).map(e => e.name).sort()

/** What the workspace list shows of one workspace: its project line, counts and last run. */
export async function summary (read) {
  const f = await read(['profile.md', 'ai-log.md', 'sources/', 'notes/', 'wiki/claims/'])
  return {
    title: profileSection(f['profile.md']?.content, 'Project').split('\n')[0] || '',
    counts: { sources: (f['sources/']?.entries || []).filter(e => e.dir).length, notes: mdIn(f, 'notes').length, claims: mdIn(f, 'wiki/claims').length },
    lastRun: aiLog(f['ai-log.md']?.content)[0] || null
  }
}

/** Everything a workspace page shows, in two reads: the folders and top files, then every
 *  page they list and each source's note, dossier and folder. */
export async function workspace (read) {
  const f1 = await read([...PAGE_DIRS.map(d => `${d}/`), 'sources/', 'notes/', 'export/', 'inbox/', ...TOP])
  const sources0 = bibEntries(f1['references.bib']?.content)
  const want = [...PAGE_DIRS.flatMap(d => mdIn(f1, d).map(n => `${d}/${n}`)),
    ...sources0.flatMap(e => [`notes/${e.key}.md`, `sources/${e.key}/dossier.md`, `sources/${e.key}/`])]
  const f2 = want.length ? await read(want) : {}
  const text = p => (f2[p] ?? f1[p])?.content ?? null
  const pages = dir => mdIn(f1, dir).map(n => {
    const path = `${dir}/${n}`, t = text(path) || ''
    return { path, title: firstHeading(t) || n.replace(/\.md$/, ''), status: fieldLine(t, 'Status'), mtime: f2[path]?.mtime || 0 }
  })
  const sources = sources0.map(e => {
    const note = text(`notes/${e.key}.md`), has = (f2[`sources/${e.key}/`]?.entries || []).map(x => x.name)
    return {
      ...e, note: note !== null,
      // The note's own line: `Source: [@key] · doi:… · Read: full | abstract only | pages 1–6`.
      read: ((note || '').match(/Read:\s*([^·\n]+)/) || [])[1]?.trim() || '',
      rating: dossierRating(text(`sources/${e.key}/dossier.md`)),
      text: has.includes('fulltext.txt') || has.includes('page.md')
    }
  })
  const rated = Object.fromEntries(sources.map(s => [s.key, s.rating || { letter: '', failed: [] }]))
  const newest = list => list.sort((x, y) => y.path.localeCompare(x.path))
  const wiki = { concepts: pages('wiki/concepts'), claims: pages('wiki/claims'), questions: pages('wiki/questions') }
  const answers = newest(pages('answers')), sessions = newest(pages('sessions'))
  return {
    profile: text('profile.md') || '', open: text('open.md') || '', index: text('wiki/index.md') || '',
    title: profileSection(text('profile.md'), 'Project').split('\n')[0] || '',
    sources,
    inbox: (f1['inbox/']?.entries || []).filter(e => !e.dir).map(e => e.name),
    wiki, answers, sessions, checks: newest(pages('checks')),
    spotcheck: text('spotcheck.md'), spotchecks: spotChecks(text('spotcheck.md')),
    argument: argumentSections(text('wiki/argument.md')), argumentText: text('wiki/argument.md') || '',
    chapters: [['thesis', 'chapter'], ['drafts', 'draft']].flatMap(([dir, kind]) => pages(dir).map(p => ({
      path: p.path, kind, title: p.title, mtime: p.mtime, coverage: coverage(text(p.path), rated)
    }))),
    reviews: newest(pages('reviews')), methods: newest(pages('methods')),
    exports: (f1['export/']?.entries || []).filter(e => !e.dir).map(e => ({ name: e.name, mtime: e.mtime })),
    runs: aiLog(text('ai-log.md')),
    counts: {
      sources: (f1['sources/']?.entries || []).filter(e => e.dir).length, notes: mdIn(f1, 'notes').length,
      concepts: wiki.concepts.length, claims: wiki.claims.length, questions: wiki.questions.length, answers: answers.length, sessions: sessions.length
    }
  }
}

/* ---------- the workspace graph ----------
   Two layers. Trust: what the wiki says, file by file — typed links, [[links]] and [@key]
   citations, drawn solid. Discovery: graphify's graph.json, when a `graph` run made one,
   drawn dashed: suggestions, never evidence. One node per source (its note and dossier are
   its reading), per wiki page and per chapter or draft. */
const TYPED = /^(supports|contradicts|defines|extends|uses-method)::\s*(.*)$/
const linksIn = text => {
  const out = []
  for (const line of (text || '').replace(/<!--[\s\S]*?-->/g, '').split('\n')) {
    const typed = line.match(TYPED), rel = typed ? typed[1] : null
    for (const m of line.matchAll(/\[\[([^\]|#]+)[^\]]*\]\]/g)) out.push({ to: `wiki/${m[1].trim()}.md`, rel: rel || 'link' })
    for (const m of line.matchAll(/\[[^\]\n]*@[^\]\n]*\]/g)) for (const k of m[0].matchAll(/@([A-Za-z0-9_:-]+)/g)) out.push({ to: `source:${k[1]}`, rel: rel || 'cites' })
  }
  return out
}

function buildGraph (nodes, edges, flags) {
  const byId = new Map(nodes.map(n => [n.id, n])), seen = new Set(), out = []
  for (const e of edges) {
    if (!byId.has(e.source) || !byId.has(e.target) || e.source === e.target) continue
    const k = `${e.source}|${e.target}|${e.rel}`
    if (seen.has(k)) continue
    seen.add(k); out.push(e)
  }
  const deg = new Map()
  for (const e of out) for (const id of [e.source, e.target]) deg.set(id, (deg.get(id) || 0) + 1)
  for (const n of nodes) n.degree = deg.get(n.id) || 0
  for (const n of nodes) if (!n.degree && !n.discovery) flags.push({ kind: 'orphan', id: n.id, text: `${n.label} is connected to nothing` })
  return { nodes, edges: out, flags }
}

export async function graph (read) {
  const dirs = [['wiki/concepts', 'concept'], ['wiki/claims', 'claim'], ['wiki/questions', 'question'], ['thesis', 'chapter'], ['drafts', 'draft']]
  const f1 = await read(['references.bib', 'notes/', 'graphify-out/', ...dirs.map(([d]) => `${d}/`)])
  const bib = bibEntries(f1['references.bib']?.content), notes = mdIn(f1, 'notes')
  const f2 = await read([...dirs.flatMap(([d]) => mdIn(f1, d).map(n => `${d}/${n}`)), ...notes.map(n => `notes/${n}`),
    ...bib.map(e => `sources/${e.key}/dossier.md`), 'graphify-out/graph.json'])
  const text = p => f2[p]?.content ?? null
  const nodes = [], edges = [], flags = [], fileNode = {}, rated = {}
  for (const e of bib) {
    const r = dossierRating(text(`sources/${e.key}/dossier.md`))
    rated[e.key] = r || { letter: '', failed: [] }
    const id = `source:${e.key}`
    nodes.push({ id, type: 'source', label: e.key, title: e.title, rating: r?.letter || '', failed: r?.failed || [],
      path: notes.includes(`${e.key}.md`) ? `notes/${e.key}.md` : f2[`sources/${e.key}/dossier.md`] ? `sources/${e.key}/dossier.md` : '' })
    fileNode[`notes/${e.key}.md`] = id
  }
  const texts = {}
  for (const [dir, type] of dirs) {
    for (const n of mdIn(f1, dir)) {
      const path = `${dir}/${n}`, t = text(path) || ''
      texts[path] = t
      nodes.push({ id: path, type, label: firstHeading(t) || n.replace(/\.md$/, ''), status: fieldLine(t, 'Status'), path })
      fileNode[path] = path
    }
  }
  for (const n of notes) texts[`notes/${n}`] = text(`notes/${n}`) || ''
  for (const [path, t] of Object.entries(texts)) {
    const from = fileNode[path]
    if (!from) continue
    for (const l of linksIn(t)) edges.push({ source: from, target: l.to, rel: l.rel })
  }
  // What a reader of the graph should look at first.
  for (const n of nodes.filter(n => n.type === 'claim')) {
    const mine = edges.filter(e => e.target === n.id || e.source === n.id)
    const sup = new Set(mine.filter(e => e.rel === 'supports').map(e => (e.source === n.id ? e.target : e.source)).filter(id => id.startsWith('source:')))
    const contra = mine.some(e => e.rel === 'contradicts')
    if (sup.size === 1) flags.push({ kind: 'one-source', id: n.id, text: `${n.label} rests on one source` })
    if (contra && /^supported/i.test(n.status || '')) flags.push({ kind: 'contradiction', id: n.id, text: `${n.label} is marked supported, but evidence contradicts it` })
    for (const s of sup) if (rated[s.slice(7)]?.letter === 'D' || rated[s.slice(7)]?.failed.includes('standing')) flags.push({ kind: 'weak', id: n.id, text: `${n.label} is supported by ${s.slice(7)}, rated D or retracted` })
  }
  for (const n of nodes.filter(n => n.type === 'chapter' || n.type === 'draft')) {
    for (const s of coverage(texts[n.path], rated).sections) {
      if (s.paragraphs && !s.cited) flags.push({ kind: 'no-evidence', id: n.id, text: `${n.path} § ${s.heading}: no citation in ${s.paragraphs} paragraph${s.paragraphs > 1 ? 's' : ''}` })
    }
  }
  const trust = nodes.length
  // graphify's graph.json (networkx node-link): nodes with source_file, links with confidence.
  let discovery = false
  try {
    const g = JSON.parse(text('graphify-out/graph.json') || 'null')
    if (g && Array.isArray(g.nodes)) {
      discovery = true
      const keep = g.nodes.slice(0, 400), ids = new Set(keep.map(x => String(x.id)))
      for (const x of keep) {
        const id = `gf:${x.id}`
        nodes.push({ id, type: 'idea', label: String(x.label || x.id), discovery: true, community: x.community_name || x.community })
        const owner = fileNode[String(x.source_file || '').replace(/^\.\//, '')]
        if (owner) edges.push({ source: id, target: owner, rel: 'from', discovery: true })
      }
      for (const l of g.links || g.edges || []) {
        if (ids.has(String(l.source)) && ids.has(String(l.target))) edges.push({ source: `gf:${l.source}`, target: `gf:${l.target}`, rel: l.relation || 'related', discovery: true, inferred: (l.confidence || 'EXTRACTED') !== 'EXTRACTED' })
      }
    }
  } catch { /* an unreadable graph.json leaves the trust layer alone */ }
  return { ...buildGraph(nodes, edges, flags), discovery, rawHtml: (f1['graphify-out/']?.entries || []).some(e => e.name === 'graph.html'), trust }
}

// ---------- what the Studio stages -------------------------------------------

const VERBS = new Set(['find', 'ingest', 'ask', 'talk', 'check', 'method', 'outline', 'draft', 'review', 'graph', 'export', 'open'])
const EXPORTS = new Set(['docx', 'odt', 'html', 'tex', 'pdf'])
const LEVELS = new Set(['', 'coach', 'editor', 'co-writer'])
const STANCES = new Set(['brainstorm', 'critique', 'supervisor'])

/** A run request's file: verb, writing level, then the text — cli.sh's academy_queued
 *  reads it, so nothing typed here reaches a shell line. Throws what the human should fix. */
export function requestFile ({ verb, text = '', level = '', stance = '' }, staged = []) {
  if (!VERBS.has(verb)) throw new Error(`'${verb}' is not something a workspace does`)
  if (!LEVELS.has(level)) throw new Error('the writing level is coach, editor or co-writer')
  let body = String(text || '').replace(/\r/g, '').trim()
  if (verb === 'ingest') {
    const lines = body.split('\n').map(s => s.trim()).filter(Boolean)
    const bad = lines.find(s => /\s/.test(s) || s.startsWith('-'))
    if (bad) throw new Error(`'${bad}' is not a DOI or a web address — one per line`)
    if (!lines.length && !staged.length) throw new Error('add a file, a DOI or a web address first')
    body = lines.join('\n')
  } else if (verb === 'review') {
    if (stance && !['reviewer', 'supervisor'].includes(stance)) throw new Error('the review is by a reviewer or the supervisor')
    if (!body) throw new Error('say which section')
    body = `${body.replace(/\n+/g, ' ')}\n${stance}`
  } else if (verb === 'export') {
    if (!EXPORTS.has(body)) throw new Error('export as docx, odt, html, tex or pdf')
  } else if (verb === 'talk') {
    if (stance && !STANCES.has(stance)) throw new Error('the stance is brainstorm, critique or supervisor')
    body = `${stance || 'brainstorm'}\n${body.replace(/\n+/g, ' ')}`
  } else if (!['open', 'check', 'graph'].includes(verb)) {
    if (!body && verb !== 'outline') throw new Error({ find: 'say what to look for', draft: 'say which section', method: 'ask the method question' }[verb] || 'ask a question')
    body = body.replace(/\n+/g, ' ')
  }
  return `${verb}\n${level}\n${body}\n`
}

/** The profile's questions, from the template every new workspace starts with. */
export const profileForm = template => [...(template || '').matchAll(/^## (.+)\n([\s\S]*?)(?=^## |$(?![\s\S]))/gm)].map(m => ({
  heading: m[1].trim(),
  question: ((m[2].match(/<!--([\s\S]*?)-->/) || [])[1] || '').replace(/\s+/g, ' ').trim(),
  value: m[2].replace(/<!--[\s\S]*?-->/g, '').trim()
}))

/** The template with the form's answers in place; an unanswered section keeps its question. */
export function profileFrom (template, answers = {}) {
  let text = template || ''
  for (const { heading } of profileForm(template)) {
    const v = String(answers?.[heading] ?? '').trim()
    if (v) text = text.replace(new RegExp(`^(## ${heading}[ \\t]*\\n)[\\s\\S]*?(?=^## |$(?![\\s\\S]))`, 'm'), `$1${v}\n\n`)
  }
  return text.replace(/\n+$/, '\n')
}

/** An uploaded file's name as the inbox takes it. */
export const inboxName = name => String(name || '').replace(/^.*[\\/]/, '').replace(/[^A-Za-z0-9._ -]/g, '').trim().replace(/\s+/g, '-').replace(/^[.-]+/, '')

/** The run markers the state carries, as the pages use them. */
export function markers (p) {
  const r = p.running ? p.running.split(' ') : null, q = p.request ? p.request.split('\n') : null
  return {
    ...p,
    running: r ? { verb: r[1] || '', what: r.slice(2).join(' ') } : null,
    queued: q && q[0] ? { verb: q[0], what: q.slice(2).join(' ').trim() } : null,
    profilePending: (p.edits || []).includes('profile')
  }
}

// ---------- the pages ----------------------------------------------------------
// Bound from the kit when the Studio loads the module.
let K, frame, head, card, pad, table, td, rowLink, empty, toast, note, keep, link, withIcon, btn, tagOf, watchingNote, human, ago, $, icon, md, graphView, readB64

export default function academy (studio) {
  K = studio
  ;({ frame, head, card, pad, table, td, rowLink, empty, toast, note, keep, link, withIcon, btn, tagOf, watchingNote, human, ago, $, icon, md, graphView, readB64 } = studio)
  studio.route('academy', () => academyList(), () => 'academy')
  studio.route('academy-new', () => academyNew(), () => 'academy')
  studio.route('ac', (name, tab, path) => academyView(name, tab, path))
  studio.nav({
    label: 'Academy',
    items: () => [{ href: '#/academy', label: 'Workspaces', icon: 'graduation-cap', key: 'academy', n: workspaces().length },
      ...workspaces().slice(0, 8).map(a => ({ href: acHref(a.name), label: human(a.name), icon: a.running ? 'circle-notch' : 'book-open-text', key: `ac:${a.name}` }))]
  })
}

/** The workspaces, from the state the Studio keeps live: name, folder, run markers. */
const workspaces = () => (K.state.apps.find(x => x.name === K.app)?.projects || []).map(markers)
const io = name => paths => K.read(name, paths)
const template = () => K.read(null, ['skills/academy/workspace/profile.md'], 'app').then(f => f['skills/academy/workspace/profile.md']?.content || '')
async function readText (name, path) {
  if (!/\.(md|bib|txt)$/i.test(path)) throw new Error('only text files are shown here')
  const f = (await K.read(name, [path]))[path]
  if (!f || f.content == null) throw new Error(`no such file: ${path}`)
  return f.content
}
/** A workspace page's data: the folder, plus the host's lint from the project's memory. */
async function load (a) {
  const [d, mem] = await Promise.all([workspace(io(a.name)), K.read(a.name, ['academy-lint.txt'], 'memory')])
  return { ...a, ...d, lint: (mem['academy-lint.txt']?.content || '').split('\n').filter(Boolean) }
}

const acHref = (name, tab = '', path = '') => `#/ac/${encodeURIComponent(name)}${tab ? '/' + tab : ''}${path ? '/' + encodeURIComponent(path) : ''}`
const VERB = { find: 'Finding literature', ingest: 'Reading sources', ask: 'Answering', talk: 'In a session', check: 'Checking integrity', method: 'Weighing method options', outline: 'Outlining', draft: 'Drafting', review: 'Reviewing', graph: 'Building the discovery layer', export: 'Exporting', open: 'Open session' }
function acStatus (a) {
  if (a.running) return { key: 'work', label: `${VERB[a.running.verb] || a.running.verb}`, icon: 'circle-notch' }
  if (a.queued || a.launching) return { key: 'queued', label: 'Starting', icon: 'clock' }
  return { key: 'paused', label: 'Ready', icon: 'check' }
}
const acTitle = a => human(a.name)

function academyList () {
  const newBtn = withIcon(link('#/academy-new', 'btn primary'), 'plus', 'New workspace')
  const starting = K.state.pending.new.filter(n => n.playbook === 'academy')
  const rows = workspaces().map(a => {
    const r = $('tr'); rowLink(r, acHref(a.name))
    const title = td('hide-sm', ''), sources = td('', '…'), notes = td('hide-sm', ''), claims = td('hide-sm', ''), last = td('hide-sm', '')
    r.append(td('', $('b', '', acTitle(a))), title, sources, notes, claims, td('', tagOf(acStatus(a))), last)
    if (a.visible) {
      summary(io(a.name)).then(s => {
        title.textContent = s.title; sources.textContent = String(s.counts.sources); notes.textContent = String(s.counts.notes)
        claims.textContent = String(s.counts.claims); last.textContent = s.lastRun ? s.lastRun.at : '—'
      }).catch(e => { sources.textContent = '—'; last.textContent = e.message })
    } else { sources.textContent = '—'; last.textContent = `outside ${K.state.hostDev}` }
    return r
  })
  for (const n of starting) {
    const r = $('tr'); r.append(td('', $('b', '', human(n.slug))), td('hide-sm', ''), td('', ''), td('hide-sm', ''), td('hide-sm', ''),
      td('', n.error ? tagOf({ key: 'stuck', label: 'Could not create', icon: 'warning-circle' }) : tagOf({ key: 'queued', label: 'Being set up', icon: 'clock' })), td('hide-sm', n.error || ''))
    rows.push(r)
  }
  return frame([['Academy', '', 'graduation-cap']], [newBtn],
    head('Academy', 'Theses, papers and research. Each workspace is its own project with its own memory: sources, notes, a wiki of what is known, and a record of everything the AI did.'),
    watchingNote(),
    card('Workspaces', '', null, rows.length
      ? table([['Workspace', ''], ['Project', 'hide-sm'], ['Sources', ''], ['Notes', 'hide-sm'], ['Claims', 'hide-sm'], ['Status', ''], ['Last run', 'hide-sm']], rows, '')
      : empty('graduation-cap', 'No workspace yet', 'Start one for a thesis, a paper or a seminar. It asks a few questions about the project first.', newBtn)))
}

function academyNew () {
  const form = keep($('form', 'fields')), msg = $('p', 'muted')
  const name = keep(Object.assign(document.createElement('input'), { type: 'text', placeholder: 'thesis-neuroaesthetics', required: true }))
  const nf = $('div', 'field'), nl = $('label', '', 'Name'); nf.append(nl, name, $('p', 'muted', 'Becomes the folder ~/dev/<name> on the Mac.'))
  const qs = $('div', 'fields'), answers = {}
  qs.append($('div', 'skel'))
  template().then(t => profileForm(t)).then(form => {
    qs.textContent = ''
    for (const f of form) {
      const w = $('div', 'field'), l = $('label', '', f.heading)
      let ctl
      if (f.heading === 'Writing level') {
        ctl = $('select')
        for (const [v, t] of [['coach', 'Coach — researches and critiques, writes no thesis text'], ['editor', 'Editor — also edits text you wrote'], ['co-writer', 'Co-writer — also drafts sections from the wiki for you to rewrite']]) {
          ctl.append(Object.assign(document.createElement('option'), { value: v, textContent: t, selected: v === f.value }))
        }
      } else { ctl = document.createElement('textarea'); ctl.rows = 2; ctl.value = f.value }
      keep(ctl); answers[f.heading] = ctl
      w.append(l, $('p', 'muted', f.question), ctl); qs.append(w)
    }
  }).catch(e => { qs.textContent = ''; qs.append(note('err', 'warning-circle', e.message)) })
  const go = btn('primary', 'plus', 'Create workspace'); go.type = 'submit'
  form.onsubmit = async e => {
    e.preventDefault(); go.disabled = true
    try {
      const t = await template()
      const r = await K.create(name.value, { 'profile.md': profileFrom(t, Object.fromEntries(Object.entries(answers).map(([k, c]) => [k, c.value]))) })
      delete form.dataset.keep
      toast(`${human(r.project)} is being set up`)
      location.hash = '#/academy'; await K.refresh(); K.render()
    } catch (err) { msg.textContent = err.message; go.disabled = false }
  }
  form.append(nf, qs, pad(go, msg))
  return frame([['Academy', '#/academy', 'graduation-cap'], ['New workspace']], [], head('New workspace', 'You can change every answer later on the Profile tab.'), watchingNote(), card('The project', '', null, pad(form)))
}

/** Markdown from a workspace, with its citations and wiki links made clickable: `[@key, p. 3]`
 *  opens the reading note, `[[claims/x]]` the page. */
function acMd (name, text, tab) {
  const d = md(text)
  const walk = document.createTreeWalker(d, NodeFilter.SHOW_TEXT), hits = []
  for (let n; (n = walk.nextNode());) if (/\[@[^\]]+\]|\[\[[^\]]+\]\]/.test(n.data)) hits.push(n)
  for (const n of hits) {
    const parts = n.data.split(/(\[@[^\]]+\]|\[\[[^\]]+\]\])/)
    n.replaceWith(...parts.map(p => {
      const cite = p.match(/^\[@([A-Za-z0-9_:-]+)/), wiki = p.match(/^\[\[([^\]]+)\]\]$/)
      if (cite) return link(acHref(name, 'sources', `notes/${cite[1]}.md`), 'cite', p)
      if (wiki) return link(acHref(name, tab === 'sources' ? 'wiki' : tab || 'wiki', `wiki/${wiki[1]}.md`), 'cite', p)
      return document.createTextNode(p)
    }))
  }
  return d
}

function acReader (name, path, tab) {
  const c = card(path.replace(/^.*\//, '').replace(/\.md$/, ''), path, withIcon(link(acHref(name, tab), 'btn'), 'x', 'Close'))
  const body = pad($('div', 'skel'), $('div', 'skel'))
  c.append(body)
  readText(name, path)
    .then(content => { body.textContent = ''; body.append(path.endsWith('.md') ? acMd(name, content, tab) : $('pre', 'mono', content)) })
    .catch(e => { body.textContent = ''; body.append(note('err', 'warning-circle', e.message)) })
  return c
}

const acRun = async (name, body, label) => {
  const a = workspaces().find(x => x.name === name)
  const r = await K.request(name, '.academy-request', { content: requestFile(body, a?.staged || []) })
  toast(r.watching ? `${label}: starting in a Terminal window on the Mac` : `${label} is queued and starts when the helper runs`)
  await K.refresh(); K.render({ keepScroll: scrollY })
}
const levelSelect = () => {
  const s = $('select')
  for (const [v, t] of [['', 'Writing level: as the profile says'], ['coach', 'Coach — no thesis text'], ['editor', 'Editor — edits your text'], ['co-writer', 'Co-writer — may draft']]) s.append(Object.assign(document.createElement('option'), { value: v, textContent: t }))
  return s
}
const pageList = (name, tab, pages, none) => {
  const rows = pages.map(p => {
    const r = $('tr'); rowLink(r, acHref(name, tab, p.path))
    r.append(td('', p.title), td('hide-sm', p.status || ''), td('hide-sm', p.mtime ? ago(p.mtime) : ''))
    return r
  })
  return table([['Title', ''], ['Status', 'hide-sm'], ['Changed', 'hide-sm']], rows, none)
}

function academyView (name, tab = '', path = '') {
  const a = workspaces().find(x => x.name === name)
  const crumbs = [['Academy', '#/academy', 'graduation-cap'], [human(name)]]
  if (!a) return frame(crumbs, [], card('Not found', '', null, empty('magnifying-glass', 'No such workspace', `There is no workspace called ${name}.`, link('#/academy', 'btn', 'All workspaces'))))
  const tabs = [['overview', 'Overview', 'house'], ['sources', 'Sources', 'books'], ['ask', 'Ask', 'chat-circle-dots'], ['talk', 'Talk', 'lightbulb'],
    ['wiki', 'Wiki', 'brain'], ['chapters', 'Chapters', 'book-open-text'], ['graph', 'Graph', 'graph'], ['integrity', 'Integrity', 'shield-check'], ['profile', 'Profile', 'user-circle-gear'], ['activity', 'Activity', 'clock-counter-clockwise']]
  if (!tabs.some(t => t[0] === tab)) tab = 'overview'
  const st = acStatus(a), meta = $('div', 'meta')
  meta.append(tagOf(st))
  const h = head(acTitle(a), ''); h.firstChild.append(meta)
  const seg = $('nav', 'seg'); seg.setAttribute('aria-label', 'Workspace views')
  for (const [k, label, ico] of tabs) {
    const l = withIcon(link(acHref(name, k), ''), ico, label)
    if (k === tab) l.setAttribute('aria-current', 'page')
    seg.append(l)
  }
  const busy = a.running ? note('', 'circle-notch', `${VERB[a.running.verb] || a.running.verb}${a.running.what ? `: ${a.running.what}` : ''}. It runs in a Terminal window on the Mac; this page updates when it is done.`)
    : a.queued ? note('', 'clock', `Queued: ${a.queued.verb}${a.queued.what ? ` — ${a.queued.what}` : ''}. It starts in a moment.`) : null
  if (!a.visible) return frame(crumbs, [], h, note('err', 'warning-circle', `${a.hostDir} is outside ${K.state.hostDev}, so the Studio cannot read it. Move it into ${K.state.hostDev}.`))
  const body = $('div', 'fields'); body.append($('div', 'skel'), $('div', 'skel'))
  load(a).then(d => {
    body.textContent = ''
    if (d.title) h.firstChild.append($('p', '', d.title))
    meta.append(withIcon($('span', 'chip'), 'books', `${d.counts.sources} sources`), withIcon($('span', 'chip'), 'notebook', `${d.counts.notes} notes`),
      withIcon($('span', 'chip'), 'quotes', `${d.counts.claims} claims`))
    if (path) body.append(acReader(name, path, tab))
    body.append(...acTab(d, tab))
  }).catch(e => { body.textContent = ''; body.append(note('err', 'warning-circle', e.message)) })
  return frame(crumbs, [], h, watchingNote(), busy, seg, body)
}

/** A source's rating with its dossier one click away: the human's override wins, a failed
 *  existence, match or standing check is named next to the letter. */
function acRating (name, s) {
  if (!s.rating) return $('span', 'muted', 'no dossier')
  const l = link(acHref(name, 'sources', `sources/${s.key}/dossier.md`), 'cite', s.rating.letter ? `${s.rating.letter}${s.rating.overridden ? ' (yours)' : ''}` : 'not rated')
  l.onclick = e => e.stopPropagation()
  const hard = s.rating.failed.filter(f => ['exists', 'matches', 'standing'].includes(f))
  return hard.length ? pad(l, $('div', 'muted', `failed: ${hard.join(', ')}`)) : l
}

function acTab (d, tab) {
  const name = d.name
  if (tab === 'sources') {
    const topic = keep(Object.assign(document.createElement('input'), { type: 'text', placeholder: 'e.g. aesthetic emotion and the default mode network' }))
    const find = btn('primary', 'magnifying-glass', 'Find')
    find.onclick = async () => { find.disabled = true; try { await acRun(name, { verb: 'find', text: topic.value }, 'Finding literature') } catch (e) { toast(e.message); find.disabled = false } }
    const files = Object.assign(document.createElement('input'), { type: 'file', multiple: true, accept: '.pdf,.txt,.md,.html' })
    const ids = keep(document.createElement('textarea')); ids.rows = 3; ids.placeholder = 'DOIs or web addresses, one per line\n10.1016/j.tics.2014.03.003\nhttps://www.who.int/…'
    const add = btn('primary', 'upload-simple', 'Add and read'), msg = $('p', 'muted')
    add.onclick = async () => {
      add.disabled = true
      try {
        for (const f of files.files) { msg.textContent = `Uploading ${f.name}…`; const n = inboxName(f.name); if (!n) throw new Error(`${f.name}: the file needs a name`); await K.request(name, `inbox/${n}`, { data: await readB64(f) }) }
        msg.textContent = ''
        await acRun(name, { verb: 'ingest', text: ids.value }, 'Reading sources')
      } catch (e) { msg.textContent = e.message; add.disabled = false }
    }
    const waiting = [...d.staged.map(f => `${f} (on its way to the Mac)`), ...d.inbox.map(f => `${f} (in inbox/, read on the next run)`)]
    const rows = d.sources.map(s => {
      const r = $('tr'); rowLink(r, acHref(name, 'sources', `notes/${s.key}.md`))
      r.append(td('', $('b', '', s.title || s.key), $('div', 'muted mono', s.key)), td('hide-sm', s.year), td('hide-sm', s.type),
        td('', s.note ? (s.read || 'noted') : 'not read yet'), td('', acRating(name, s)), td('hide-sm', s.text ? 'yes' : '—'))
      return r
    })
    return [
      card('Find literature', 'Searches OpenAlex, PubMed and arXiv, follows citations, and searches the open web for theses, reports, preprints and datasets. The list lands in Open questions → To read.', null,
        pad(topic, $('div', 'gap'), find)),
      card('Add sources', 'PDFs, DOIs or web addresses. Each is checked against the registries, archived when it is a web page, read page by page, and gets a reading note.', null,
        pad(files, $('div', 'gap'), ids, waiting.length ? $('p', 'muted', `Waiting: ${waiting.join(', ')}`) : null, add, msg)),
      card('Library', `${d.sources.length} in references.bib. Open one to read its note.`, null,
        table([['Source', ''], ['Year', 'hide-sm'], ['Kind', 'hide-sm'], ['Read', ''], ['Rating', ''], ['Full text', 'hide-sm']], rows, 'Nothing yet. Find literature or add a source above.'))
    ]
  }
  if (tab === 'ask') {
    const q = keep(document.createElement('textarea')); q.rows = 3; q.placeholder = 'What does the literature in this workspace say about …?'
    const lvl = levelSelect(), go = btn('primary', 'chat-circle-dots', 'Ask')
    go.onclick = async () => { go.disabled = true; try { await acRun(name, { verb: 'ask', text: q.value, level: lvl.value }, 'Answering') } catch (e) { toast(e.message); go.disabled = false } }
    return [
      card('Ask the workspace', 'Answered only from the sources and notes in this workspace, every statement cited with its page. If they cannot answer it, it says what to read.', null, pad(q, $('div', 'gap'), lvl, $('div', 'gap'), go)),
      card('Answers', '', null, pageList(name, 'ask', d.answers, 'No answers yet.'))
    ]
  }
  if (tab === 'talk') {
    const stance = $('select')
    for (const [v, t] of [['brainstorm', 'Brainstorm — angles, questions, hypotheses, designs'], ['critique', 'Critique — attack an idea or a draft, like a sceptical reviewer'], ['supervisor', 'Supervisor — answers as your supervisor would, from the profile']]) stance.append(Object.assign(document.createElement('option'), { value: v, textContent: t }))
    const topic = keep(Object.assign(document.createElement('input'), { type: 'text', placeholder: 'What you want to think through (optional)' }))
    const lvl = levelSelect(), go = btn('primary', 'lightbulb', 'Start session'), free = btn('', 'terminal-window', 'Free session')
    go.onclick = async () => { go.disabled = true; try { await acRun(name, { verb: 'talk', stance: stance.value, text: topic.value, level: lvl.value }, 'Session') } catch (e) { toast(e.message); go.disabled = false } }
    free.onclick = async () => { free.disabled = true; try { await acRun(name, { verb: 'open' }, 'Free session') } catch (e) { toast(e.message); free.disabled = false } }
    return [
      card('Think it through', 'Opens a Terminal window on the Mac where you talk with it. When you say you are done, the session is written into the workspace: what survived, decisions, new questions.', null,
        pad(stance, $('div', 'gap'), topic, $('div', 'gap'), lvl, $('div', 'gap'), go, free)),
      card('Sessions', '', null, pageList(name, 'talk', d.sessions, 'No sessions yet.'))
    ]
  }
  if (tab === 'wiki') {
    return [
      card('Claims', 'What the project relies on, each with the evidence for and against it.', null, pageList(name, 'wiki', d.wiki.claims, 'No claims yet. Reading sources creates them.')),
      card('Concepts', 'Terms, and who defines them how.', null, pageList(name, 'wiki', d.wiki.concepts, 'No concepts yet.')),
      card('Research questions', '', null, pageList(name, 'wiki', d.wiki.questions, 'No questions yet.')),
      card('Index', 'wiki/index.md', null, pad(acMd(name, d.index, 'wiki')))
    ]
  }
  if (tab === 'chapters') {
    const lvl = levelSelect()
    // A section is a slug: the argument map's File: name, or one typed here.
    const sec = keep(Object.assign(document.createElement('input'), { type: 'text', placeholder: 'section, e.g. 2-1-beauty-and-reward' }))
    const list = document.createElement('datalist'); list.id = `sections-${name}`
    for (const s of d.argument) list.append(Object.assign(document.createElement('option'), { value: s.slug, textContent: s.title }))
    sec.setAttribute('list', list.id)
    const draft = btn('primary', 'pencil-simple-line', 'Draft'), review = btn('', 'seal-question', 'Review')
    const stance = $('select')
    for (const [v, t] of [['reviewer', 'by a sceptical reviewer'], ['supervisor', 'as your supervisor would']]) stance.append(Object.assign(document.createElement('option'), { value: v, textContent: t }))
    draft.onclick = async () => { draft.disabled = true; try { await acRun(name, { verb: 'draft', text: sec.value, level: lvl.value }, 'Drafting') } catch (e) { toast(e.message); draft.disabled = false } }
    review.onclick = async () => { review.disabled = true; try { await acRun(name, { verb: 'review', text: sec.value, stance: stance.value }, 'Reviewing') } catch (e) { toast(e.message); review.disabled = false } }
    const focus = keep(Object.assign(document.createElement('input'), { type: 'text', placeholder: 'Focus (optional), e.g. the chapter on method' }))
    const outline = btn(d.argument.length ? '' : 'primary', 'tree-structure', d.argument.length ? 'Update the argument map' : 'Build the argument map')
    outline.onclick = async () => { outline.disabled = true; try { await acRun(name, { verb: 'outline', text: focus.value }, 'Outlining') } catch (e) { toast(e.message); outline.disabled = false } }
    const has = new Set(d.chapters.map(c => c.path))
    const argRows = d.argument.map(s => {
      const r = $('tr'); rowLink(r, acHref(name, 'chapters', 'wiki/argument.md'))
      const state = has.has(`thesis/${s.slug}.md`) ? 'written' : has.has(`drafts/${s.slug}.md`) ? 'draft only' : 'not started'
      r.append(td('', $('b', '', s.title), $('div', 'muted', s.point)), td('hide-sm', String(s.claims.length)), td('hide-sm', s.gap || ''), td('', state))
      return r
    })
    const pct = c => c.coverage.paragraphs ? `${Math.round(c.coverage.cited / c.coverage.paragraphs * 100)}%` : '—'
    const chRows = d.chapters.map(c => {
      const r = $('tr'); rowLink(r, acHref(name, 'chapters', c.path))
      const cv = c.coverage, warn = [cv.nopage && `${cv.nopage} without a page`, cv.gaps && `${cv.gaps} gaps`, cv.weak.length && `leans on ${cv.weak.join(', ')} (D or retracted)`].filter(Boolean).join(' · ')
      r.append(td('', $('b', '', c.title), $('div', 'muted mono', c.path)), td('', c.kind === 'draft' ? 'AI draft' : 'yours'), td('hide-sm', String(cv.words)),
        td('', pct(c)), td('hide-sm', String(cv.sources)), td('hide-sm', warn))
      return r
    })
    const q = keep(Object.assign(document.createElement('input'), { type: 'text', placeholder: 'e.g. eye tracking or EEG for measuring aesthetic engagement?' }))
    const method = btn('primary', 'flask', 'Weigh the options')
    method.onclick = async () => { method.disabled = true; try { await acRun(name, { verb: 'method', text: q.value }, 'Weighing method options') } catch (e) { toast(e.message); method.disabled = false } }
    const fmt = $('select')
    for (const [v, t] of [['docx', 'Word (.docx)'], ['odt', 'OpenDocument (.odt)'], ['pdf', 'PDF (needs a TeX engine on the Mac)'], ['tex', 'LaTeX (.tex)'], ['html', 'Web page (.html)']]) fmt.append(Object.assign(document.createElement('option'), { value: v, textContent: t }))
    const exp = btn('', 'export', 'Export')
    exp.onclick = async () => { exp.disabled = true; try { await acRun(name, { verb: 'export', text: fmt.value }, 'Export') } catch (e) { toast(e.message); exp.disabled = false } }
    return [
      card('Argument map', 'wiki/argument.md — the thesis section by section: its point, the claims it rests on, its gaps. Edit it in the file; an update keeps your edits.', null,
        pad(argRows.length ? table([['Section', ''], ['Claims', 'hide-sm'], ['Gap', 'hide-sm'], ['Text', '']], argRows, '') : null, $('div', 'gap'), focus, $('div', 'gap'), outline)),
      card('Write a section', 'Coach: a writing plan with the evidence, no prose. Editor: suggested edits to the text you wrote. Co-writer: a draft from the wiki for you to rewrite. Drafts go to drafts/, never into your chapters. A review runs on the other AI engine.', null,
        pad(sec, list, $('div', 'gap'), lvl, $('div', 'gap'), draft, $('div', 'gap'), stance, review)),
      card('Chapters and drafts', 'Cited = paragraphs with at least one citation. Run an integrity check before anything from drafts/ goes into a chapter.', null,
        table([['File', ''], ['Whose', ''], ['Words', 'hide-sm'], ['Cited', ''], ['Sources', 'hide-sm'], ['To look at', 'hide-sm']], chRows, 'No chapters yet. Write into thesis/<section>.md, or draft a section above.')),
      card('Reviews', '', null, pageList(name, 'chapters', d.reviews, 'No reviews yet.')),
      card('Method', 'Options for a design question weighed against the workspace\'s literature, with the threats to validity. The decision stays yours.', null,
        pad(q, $('div', 'gap'), method, $('div', 'gap'), pageList(name, 'chapters', d.methods, 'No method notes yet.'))),
      card('Export', 'Your chapters (thesis/*.md) through Pandoc, with the bibliography in the profile\'s citation style. No AI involved.', null,
        pad(fmt, $('div', 'gap'), exp, ...d.exports.map(x => $('p', 'muted mono', `${d.hostDir}/export/${x.name} · ${ago(x.mtime)}`))))
    ]
  }
  if (tab === 'graph') {
    const box = $('div'); box.append($('div', 'skel'))
    const flags = $('div')
    const build = btn('', 'graph', 'Build the discovery layer')
    build.onclick = async () => { build.disabled = true; try { await acRun(name, { verb: 'graph' }, 'Building the discovery layer') } catch (e) { toast(e.message); build.disabled = false } }
    const reader = $('div')
    graph(io(name)).then(g => {
      box.textContent = ''
      // Open reads the file below the graph, so the graph keeps its selection and path.
      const gv = graphView(g, { open: n => { if (n.path) { reader.replaceChildren(acReader(name, n.path, 'graph')); reader.scrollIntoView({ behavior: 'smooth', block: 'start' }) } } })
      box.append(gv, reader)
      if (g.rawHtml) box.append($('p', 'muted', `graphify's own view: ${d.hostDir}/graphify-out/graph.html`))
      const pick = g.flags.filter(f => f.kind !== 'orphan').concat(g.flags.filter(f => f.kind === 'orphan'))
      flags.append(...(pick.length ? pick.slice(0, 60).map(f => {
        const n = g.nodes.find(x => x.id === f.id), p = $('p', '')
        p.append($('b', '', { 'one-source': 'One source', contradiction: 'Contradiction', weak: 'Weak evidence', 'no-evidence': 'No evidence', orphan: 'Unconnected' }[f.kind] + ' · '))
        const go = $('button', 'linkish', f.text); go.type = 'button'
        go.onclick = () => { gv.select(f.id); box.scrollIntoView({ behavior: 'smooth', block: 'start' }) }
        p.append(n ? go : document.createTextNode(f.text))
        return p
      }) : [$('p', 'muted', 'Nothing stands out.')]))
    }).catch(e => { box.textContent = ''; box.append(note('err', 'warning-circle', e.message)) })
    return [
      card('Graph', 'Sources, claims, concepts, questions and chapters, linked by what the wiki says: green supports, red contradicts, a red ring needs a look. Search for a node, click one to see its links and step from node to node (← goes back), drag nodes around, scroll to zoom. Double-click opens the file.', null, pad(box)),
      card('Needs a look', 'Claims on one source, contradictions marked as settled, claims carried by a D or retracted source, sections without a citation, and pages connected to nothing.', null, pad(flags)),
      card('Discovery layer', 'graphify reads the wiki and the notes and suggests connections nobody wrote down. They are drawn dashed and stay suggestions until a source backs them.', null, pad(build))
    ]
  }
  if (tab === 'integrity') {
    const go = btn('primary', 'shield-check', 'Run a check')
    go.onclick = async () => { go.disabled = true; try { await acRun(name, { verb: 'check' }, 'Checking integrity') } catch (e) { toast(e.message); go.disabled = false } }
    // A mark rewrites that one line of spotcheck.md and stages the file; prev guards against a newer copy on the Mac.
    const mark = async (i, m) => {
      let k = -1
      const content = d.spotcheck.replace(/^- \[[ x!]\] /gm, line => (++k === i ? `- [${m}] ` : line))
      try { await K.request(name, 'spotcheck.staged', { content, prev: d.spotcheck ?? '', against: 'spotcheck.md' }); toast('Saved. It reaches the workspace in a moment.'); await K.refresh(); K.render({ keepScroll: scrollY }) } catch (e) { toast(e.message) }
    }
    const items = d.spotchecks.map((s, i) => {
      const [file, ...rest] = s.text.split(': '), row = $('div', 'spot')
      const label = { ' ': 'To check', x: 'Correct', '!': 'Wrong' }[s.mark]
      const ok = btn(s.mark === 'x' ? 'primary' : '', 'check', 'Correct'), no = btn(s.mark === '!' ? 'primary' : '', 'x', 'Wrong')
      ok.onclick = () => mark(i, 'x'); no.onclick = () => mark(i, '!')
      row.append($('p', '', $('b', '', label + ' · '), link(acHref(name, 'integrity', file), 'cite', file)), acMd(name, rest.join(': '), 'integrity'), pad(ok, no))
      return row
    })
    const open = d.spotchecks.filter(s => s.mark === ' ').length
    return [
      card('Integrity check', 'Runs on the other AI engine than the one that read the sources. It re-checks every dossier against the registries (retractions come years later), checks every quote against the source page, flags citations without a note or a page and text too close to a source, reviews the ratings, and adds a few statements for you to check by hand.', null,
        pad(d.lint.some(l => l.startsWith('err')) ? note('err', 'warning-circle', 'The last lint found errors — see Health on the Overview.') : null, go)),
      card('Spot checks', `${open} waiting. A random sample of what the AI wrote — the AI does not choose which ones. Open the source at the page and mark each one. A wrong one stays on the Health list until it is fixed.`, null,
        items.length ? pad(...items) : empty('shield-check', 'Nothing to check yet', 'A check run adds a sample.')),
      card('Reports', 'One per check run.', null, pageList(name, 'integrity', d.checks, 'No check has run yet.'))
    ]
  }
  if (tab === 'profile') {
    const ed = keep(document.createElement('textarea')); ed.rows = 24; ed.value = d.profile; ed.className = 'mono'
    const save = btn('primary', 'check', 'Save profile'), msg = $('p', 'muted')
    save.onclick = async () => {
      save.disabled = true
      try { await K.request(name, 'profile.staged', { content: ed.value, prev: d.profile, against: 'profile.md' }); delete ed.dataset.keep; toast('Saved. It reaches the workspace in a moment.'); await K.refresh(); K.render() } catch (e) { msg.textContent = e.message; save.disabled = false }
    }
    return [card('Profile', 'Every run reads this first and follows it. Rules is yours: whatever you write there beats the AI\'s own instructions.', null,
      pad(d.profilePending ? note('', 'clock', 'A saved change is on its way to the Mac.') : null, ed, $('div', 'gap'), save, msg))]
  }
  if (tab === 'activity') {
    const rows = d.runs.map(r => {
      const tr = $('tr')
      tr.append(td('', r.at), td('', human(r.verb)), td('', r.status), td('hide-sm', r.asked || ''), td('hide-sm', r.role.replace(/ ·.*$/, '')))
      return tr
    })
    return [card('What the AI did', 'Written on the Mac after every run, not by the AI. Each run is also a commit in the workspace\'s git history: the record for an AI-use declaration.', null,
      table([['When', ''], ['What', ''], ['Result', ''], ['Asked', 'hide-sm'], ['Role and model', 'hide-sm']], rows, 'No runs yet.'))]
  }
  // overview
  const lint = d.lint.map(l => l.replace(/^err\s+/, '✗ ').replace(/^note\s+/, '· '))
  const topic = keep(Object.assign(document.createElement('input'), { type: 'text', placeholder: 'Find literature on…' }))
  const find = btn('primary', 'magnifying-glass', 'Find')
  find.onclick = async () => { find.disabled = true; try { await acRun(name, { verb: 'find', text: topic.value }, 'Finding literature') } catch (e) { toast(e.message); find.disabled = false } }
  const c = d.counts
  return [
    card('Start here', d.sources.length ? '' : 'An empty workspace. Find literature on your topic, or add the papers you already have on the Sources tab.', null, pad(topic, $('div', 'gap'), find)),
    card('Open questions', 'open.md — what is still to answer, to read, and the hints the AI left for you.', null, pad(acMd(name, d.open, 'overview'))),
    card('In this workspace', '', null, pad($('p', '', `${c.sources} sources, ${c.notes} reading notes, ${c.claims} claims, ${c.concepts} concepts, ${c.questions} research questions, ${c.answers} answers, ${c.sessions} sessions.`))),
    lint.length ? card('Health', 'The lint after the last run. ✗ is broken, · is work waiting.', null, pad(...lint.map(l => $('p', 'mono', l)))) : null
  ].filter(Boolean)
}

