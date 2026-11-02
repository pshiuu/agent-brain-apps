#!/usr/bin/env node
// The article format of the SEO, AEO and GEO paths, parsed once for its two readers:
// `check` is the editor check's measured half (run by the editor in the sandbox, and again
// by the phase contract on PASS), `articleHtml` is what the cockpit copies into Webflow.
// No dependencies, so it runs in any sandbox and in the cockpit's container as it is.
//
//   node article.mjs check <project-memory-dir> [file]   ✓/!/✗ per check; exit 1 on any ✗
//                                    (file: default content/article.md, relative to the dir)
//   node article.mjs html <article.md>            the Webflow body, then the JSON-LD
import { readFileSync, existsSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { pathToFileURL } from 'node:url'

const read = f => (existsSync(f) ? readFileSync(f, 'utf8') : '')
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]))
// One level of balanced parentheses, for the Wikipedia-style URL.
const LINK = /\[([^\]]+)\]\(((?:[^()\s]|\([^()\s]*\))+)(?:\s+"[^"]*")?\)/g
const safeHref = u => (/^https?:\/\/[^\s"<>]+$/i.test(u) || /^\/(?!\/)[^\s"<>]*$/.test(u) ? u : null)
const fmt = s => esc(s)
  .replace(/`([^`]+)`/g, '<code>$1</code>')
  .replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
  .replace(/(^|[^*\w])\*(?!\s)(.+?)\*(?!\w)/g, '$1<em>$2</em>')

/** Inline markdown to HTML. Everything is escaped; a link that is not http(s) or a
 *  root-relative path is kept as its text, so nothing an agent writes becomes markup. */
export function inlineHtml (s) {
  const out = []; let last = 0
  for (const m of s.matchAll(LINK)) {
    out.push(fmt(s.slice(last, m.index)))
    const href = safeHref(m[2])
    out.push(href ? `<a href="${esc(href)}">${fmt(m[1])}</a>` : fmt(m[1]))
    last = m.index + m[0].length
  }
  return out.join('') + fmt(s.slice(last))
}

export const plain = s => String(s).replace(LINK, '$1').replace(/`([^`]+)`/g, '$1').replace(/\*+/g, '')
export const words = s => (plain(s).match(/[\p{L}\p{N}][\p{L}\p{N}'’-]*/gu) || []).length
const links = s => [...String(s).matchAll(LINK)].map(m => m[2])
const blockText = b => (b.type === 'list' ? b.items.join(' ') : b.type === 'table' ? [b.head || [], ...b.rows].flat().join(' ') : b.text || '')

/** Front matter (`key: value` lines between `---`) and the body as blocks: heading,
 *  paragraph, list, quote, table, image (a line that is only `![alt](url "credit")`). */
export function parseArticle (text) {
  const src = String(text || '').replace(/\r\n?/g, '\n')
  const fields = {}
  let body = src
  const fm = src.match(/^---\n([\s\S]*?)\n---[ \t]*(\n|$)/)
  if (fm) {
    body = src.slice(fm[0].length)
    for (const line of fm[1].split('\n')) {
      const m = line.match(/^([a-z_]+):\s*(.*)$/i)
      if (m) fields[m[1].toLowerCase()] = m[2].trim().replace(/^(['"])(.*)\1$/, '$2')
    }
  }
  const blocks = []
  let open = null
  const start = b => { blocks.push(b); open = b; return b }
  for (const line of body.split('\n')) {
    const t = line.trim(); let m
    if (!t) { open = null; continue }
    if ((m = t.match(/^(#{1,6})\s+(.*?)\s*#*$/))) { start({ type: 'heading', level: m[1].length, text: m[2] }); open = null; continue }
    if ((m = t.match(/^!\[([^\]]*)\]\((\S+?)(?:\s+"([^"]*)")?\)$/))) { start({ type: 'image', alt: m[1].trim(), url: m[2], credit: (m[3] || '').trim() }); open = null; continue }
    if (/^(-{3,}|\*{3,})$/.test(t)) { open = null; continue }
    if (t.startsWith('|')) {
      const cells = t.replace(/^\|/, '').replace(/\|$/, '').split('|').map(c => c.trim())
      const tb = open?.type === 'table' ? open : start({ type: 'table', head: null, rows: [] })
      // The |---|---| row promotes the row above it to the header.
      if (cells.every(c => /^:?-+:?$/.test(c))) tb.head = tb.rows.pop() || null
      else tb.rows.push(cells)
      continue
    }
    if ((m = t.match(/^>\s?(.*)$/))) {
      const q = open?.type === 'quote' ? open : start({ type: 'quote', text: '' })
      q.text += (q.text ? ' ' : '') + m[1]; continue
    }
    if ((m = t.match(/^([-*+]|\d+[.)])\s+(.*)$/))) {
      const ordered = /\d/.test(m[1])
      const l = open?.type === 'list' && open.ordered === ordered ? open : start({ type: 'list', ordered, items: [] })
      l.items.push(m[2]); continue
    }
    // A wrapped line belongs to whatever is open, as in markdown.
    if (open?.type === 'list') { open.items[open.items.length - 1] += ' ' + t; continue }
    if (open?.type === 'paragraph' || open?.type === 'quote') { open.text += ' ' + t; continue }
    start({ type: 'paragraph', text: t })
  }
  return { fields, blocks }
}

/** The `## FAQ…` section as question/answer pairs: each `###` and the text under it. */
export function faqPairs (blocks) {
  const at = blocks.findIndex(b => b.type === 'heading' && b.level === 2 && /^FAQ\b/i.test(plain(b.text)))
  if (at < 0) return null
  const out = []
  for (const b of blocks.slice(at + 1)) {
    if (b.type === 'heading' && b.level <= 2) break
    if (b.type === 'heading') out.push({ q: plain(b.text), a: '' })
    else if (out.length && b.type !== 'image') out.at(-1).a = `${out.at(-1).a} ${plain(blockText(b))}`.trim()
  }
  return out
}

function tableHtml (b) {
  const row = (cells, tag) => `<tr>${cells.map(c => `<${tag}>${inlineHtml(c)}</${tag}>`).join('')}</tr>`
  return `<table>${b.head ? `<thead>${row(b.head, 'th')}</thead>` : ''}<tbody>${b.rows.map(r => row(r, 'td')).join('')}</tbody></table>`
}

/** What a person pastes into Webflow: the CMS fields, the rich-text body (no H1 — the
 *  title is the Name field and the template renders it), the images to upload, the
 *  tables (rich text has none; each goes into an Embed) and the JSON-LD for the page. */
export function articleHtml (text) {
  const { fields: f, blocks } = parseArticle(text)
  const html = [], images = [], tables = []
  for (const b of blocks) {
    if (b.type === 'heading') { const l = Math.min(Math.max(b.level, 2), 6); html.push(`<h${l}>${inlineHtml(b.text)}</h${l}>`) }
    else if (b.type === 'paragraph') html.push(`<p>${inlineHtml(b.text)}</p>`)
    else if (b.type === 'quote') html.push(`<blockquote>${inlineHtml(b.text)}</blockquote>`)
    else if (b.type === 'list') { const t = b.ordered ? 'ol' : 'ul'; html.push(`<${t}>${b.items.map(i => `<li>${inlineHtml(i)}</li>`).join('')}</${t}>`) }
    else if (b.type === 'table') { const t = tableHtml(b); tables.push(t); html.push(t) }
    else if (b.type === 'image' && /^https:\/\/[^\s"<>]+$/i.test(b.url)) {
      images.push({ alt: b.alt, url: b.url, credit: b.credit })
      html.push(`<figure><img src="${esc(b.url)}" alt="${esc(b.alt)}">${b.credit ? `<figcaption>${esc(b.credit)}</figcaption>` : ''}</figure>`)
    }
  }
  const first = blocks.find(b => b.type === 'paragraph')
  const [author, ...role] = (f.author || '').split(',').map(s => s.trim())
  const graph = [{
    '@type': 'Article',
    headline: f.title || '',
    ...(f.meta_description ? { description: f.meta_description } : {}),
    ...(f.updated ? { dateModified: f.updated } : {}),
    ...(author ? { author: { '@type': 'Person', name: author, ...(role.length ? { jobTitle: role.join(', ') } : {}) } } : {}),
    ...(images[0] ? { image: images[0].url } : {})
  }]
  const faq = faqPairs(blocks)
  if (faq?.length) {
    graph.push({ '@type': 'FAQPage', mainEntity: faq.map(x => ({ '@type': 'Question', name: x.q, acceptedAnswer: { '@type': 'Answer', text: x.a } })) })
  }
  // `<` escaped inside the JSON so no string in it can close the script tag.
  const json = JSON.stringify({ '@context': 'https://schema.org', '@graph': graph }, null, 2).replace(/</g, '\\u003c')
  return {
    fields: {
      title: f.title || '', slug: f.slug || '', meta_title: f.meta_title || '', meta_description: f.meta_description || '',
      summary: f.summary || (first ? plain(first.text) : ''), author: f.author || '', updated: f.updated || ''
    },
    body: html.join('\n'), images, tables,
    schema: `<script type="application/ld+json">\n${json}\n</script>`
  }
}

// ---- the measured checks ------------------------------------------------------------

// English, German and French filler words: they are not what makes a title match.
const STOP = new Set(('a an and are as at be by can do does for from how i in is it its of on or the to vs was what when where which who why will with ' +
  'das der die ein eine einen mit und ' +
  'au aux avec ce combien comment dans de des du en est et la le les ou pour quel quelle quels qui sur un une').split(' '))
// ponytail: a crude stem (the word minus up to two letters, at least four kept) so
// "panels" counts for "panel" and "kostet" for "kosten". A real stemmer per language if
// this ever fails a title a person would accept.
const stems = kw => (kw.toLowerCase().match(/[\p{L}\p{N}]+/gu) || []).filter(w => w.length > 2 && !STOP.has(w)).map(w => w.slice(0, Math.max(4, w.length - 2)))
const hasAll = (text, st) => st.every(s => text.toLowerCase().includes(s))
const STAT = /\d[\d.,]*\s?(%|percent\b|per cent\b|prozent\b|pour cent\b)|[€$£]\s?\d|\d[\d.,]*\s?(€|£|eur\b|euros?\b|usd\b|dollars?\b|kwh\b|mwh\b|gwh\b|millions?\b|millionen\b|billions?\b|milliards?\b|milliarden\b|mrd\b|mio\b|bn\b)/i
// © is the client's own picture: a page being refreshed keeps the images it has.
const LICENCE = /\b(cc0|cc[ -]by(-sa)?|public domain|pdm|unsplash|pexels|pixabay)\b|©/i

/** The brief's answer under `## <heading>`: its first line that is not a comment. */
export function briefAnswer (brief, heading) {
  const sec = brief.split(/^## /m).find(s => s.split('\n')[0].trim().toLowerCase() === heading.toLowerCase())
  if (!sec) return ''
  return sec.replace(/<!--[\s\S]*?-->/g, '').split('\n').slice(1).map(l => l.replace(/^\s*[-*]\s*/, '').trim()).find(Boolean) || ''
}

async function alive (url) {
  const get = method => fetch(url, { method, redirect: 'follow', signal: AbortSignal.timeout(10000), headers: { 'user-agent': 'Mozilla/5.0 (compatible; brain-seo-check)' } })
  try {
    let r = await get('HEAD')
    if (r.status === 404 || r.status === 410 || r.status === 405) r = await get('GET')
    return r.status === 404 || r.status === 410 ? `${r.status}` : (r.ok ? '' : `?${r.status}`)
  } catch (e) {
    return e.cause?.code === 'ENOTFOUND' ? 'no such host' : `?${e.cause?.code || e.name}`
  }
}

/** Every measured check, in a fixed order with fixed ids — the editor uses `<id>` in its
 *  defect ids, so a finding keeps its name between rounds. `ok` is true, false or 'warn'. */
export async function check (dir, { file = 'content/article.md', online = true } = {}) {
  const out = []
  const add = (group, id, ok, note) => out.push({ group, id, ok, note })
  const text = read(join(dir, file))
  if (!text) { add('SEO', 'article', false, `no ${file}`); return out }
  const { fields: f, blocks } = parseArticle(text)
  const bodyText = blocks.map(blockText).join(' ')
  const first100 = plain(bodyText).split(/\s+/).slice(0, 100).join(' ')

  const kw = briefAnswer(read(join(dir, 'brief.md')), 'Primary keyword')
  const st = stems(kw)
  if (!st.length) add('SEO', 'keyword', false, 'no keyword under ## Primary keyword in brief.md')
  else {
    const miss = [!hasAll(f.title || '', st) && 'the title', !hasAll(first100, st) && 'the first 100 words'].filter(Boolean)
    add('SEO', 'keyword', !miss.length, miss.length ? `"${kw}" is not in ${miss.join(' or ')}` : `"${kw}" in the title and the first 100 words`)
  }
  const mt = f.meta_title || '', md = f.meta_description || ''
  add('SEO', 'meta-title', !!mt && mt.length <= 60, mt ? `meta_title is ${mt.length} characters (max 60)` : 'no meta_title')
  add('SEO', 'meta-description', !md ? false : md.length > 155 ? false : md.length < 70 ? 'warn' : true,
    md ? `meta_description is ${md.length} characters (70–155)` : 'no meta_description')
  add('SEO', 'slug', /^[a-z0-9]+(-[a-z0-9]+)*$/.test(f.slug || ''), f.slug ? `slug "${f.slug}"` : 'no slug')

  const heads = blocks.filter(b => b.type === 'heading')
  const h1 = heads.filter(h => h.level === 1).length
  let prev = 1; const skips = []
  for (const h of heads) { if (h.level > prev + 1) skips.push(`"${plain(h.text)}" (H${h.level} after H${prev})`); prev = h.level }
  add('SEO', 'headings', !h1 && !skips.length && !!f.title,
    !f.title ? 'no title — it is the page H1' : h1 ? `${h1} "# " heading(s) in the body — the title is the only H1` : skips.length ? `skipped level: ${skips.join(', ')}` : 'one H1 (the title), no skipped levels')

  const target = read(join(dir, 'phases/research.md')).match(/Target length:\s*([\d.,]+)\s*[–-]\s*([\d.,]+)/i)
  const n = words(bodyText)
  if (!target) add('SEO', 'length', 'warn', `${n} words; phases/research.md has no "Target length: <min>–<max> words" line`)
  else {
    const [lo, hi] = [target[1], target[2]].map(x => +x.replace(/\D/g, ''))
    add('SEO', 'length', n < lo * 0.8 || n > hi * 1.3 ? false : n < lo || n > hi ? 'warn' : true, `${n} words, target ${lo}–${hi}`)
  }

  const internal = links(bodyText).filter(u => /^\/(?!\/)/.test(u))
  add('SEO', 'internal-links', internal.length >= 3 ? true : 'warn', `${internal.length} internal link(s) (3+ wanted, as root-relative /paths)`)

  const imgs = blocks.filter(b => b.type === 'image')
  const badImg = imgs.filter(i => words(i.alt) < 3 || !LICENCE.test(i.credit) || !/^https:\/\//.test(i.url))
  add('SEO', 'images', !imgs.length ? 'warn' : !badImg.length,
    !imgs.length ? 'no images' : badImg.length ? `missing alt text, licence or https: ${badImg.map(i => i.url).join(', ')}` : `${imgs.length} image(s), each with alt text and a licence`)

  const lead = blocks[0]
  const leadN = lead?.type === 'paragraph' ? words(lead.text) : 0
  add('AEO', 'short-answer', lead?.type === 'paragraph' && leadN <= 50,
    lead?.type !== 'paragraph' ? 'the body does not open with a paragraph' : `the opening answer is ${leadN} words (max 50)`)

  const longQ = []
  blocks.forEach((b, i) => {
    if (b.type !== 'heading' || !/\?\s*$/.test(plain(b.text))) return
    const next = blocks[i + 1]
    const two = next?.type === 'paragraph' ? next.text.split(/(?<=[.!?])\s+/).slice(0, 2).join(' ') : ''
    if (!two || words(two) > 60) longQ.push(plain(b.text))
  })
  add('AEO', 'question-answers', !longQ.length, longQ.length ? `not answered in the first two sentences (a paragraph, 60 words max): ${longQ.map(q => `"${q}"`).join(', ')}` : 'every question heading answered straight away')

  const faq = faqPairs(blocks)
  const thin = (faq || []).filter(x => !x.q.endsWith('?') || !x.a)
  add('AEO', 'faq', !!faq && faq.length >= 3 && !thin.length,
    !faq ? 'no "## FAQ" section' : faq.length < 3 ? `${faq.length} FAQ question(s), 3+ wanted` : thin.length ? `FAQ items with no "?" or no answer: ${thin.map(x => `"${x.q}"`).join(', ')}` : `${faq.length} FAQ questions → FAQPage JSON-LD`)

  // A table cell cannot carry its source sentence, so a table may take it from the line
  // under it ("Source: [Agency](https://…)").
  const sourced = (b, i) => [b, b.type === 'table' && blocks[i + 1]].some(x => x && links(blockText(x)).some(u => /^https?:/.test(u)))
  const unsourced = blocks.filter((b, i) => b.type !== 'heading' && b.type !== 'image' && STAT.test(plain(blockText(b))) && !sourced(b, i))
  add('GEO', 'stat-sources', !unsourced.length,
    unsourced.length ? `statistics with no source link in the same paragraph: ${unsourced.map(b => `"${plain(blockText(b)).slice(0, 70)}…"`).join(' · ')}` : 'every statistic has a source link beside it')
  // A TODO is a legitimate handover to the human, so it stays a warning — but the Article
  // tab pastes it into Webflow as visible text, so name the lines it sits on.
  const todoLines = text.split('\n').map((l, i) => [i + 1, l]).filter(([, l]) => /TODO\(human\)/.test(l)).map(([n]) => n)
  add('GEO', 'open-questions', todoLines.length ? 'warn' : true, todoLines.length
    ? `${todoLines.length} TODO(human) question(s) for the final gate, on line ${todoLines.join(', ')} — pasted as visible text while they are there`
    : 'no TODO(human) left')
  const date = /^\d{4}-\d{2}-\d{2}$/.test(f.updated || '') && !isNaN(Date.parse(f.updated))
  add('GEO', 'author-date', !!f.author && date, `author: ${f.author || 'missing'} · updated: ${f.updated || 'missing'}${f.updated && !date ? ' (want YYYY-MM-DD)' : ''}`)

  if (online) {
    const urls = [...new Set([...links(bodyText).filter(u => /^https?:/.test(u)), ...imgs.map(i => i.url)])]
    // ponytail: all at once; an article has tens of links, not hundreds.
    const res = await Promise.all(urls.map(async u => [u, await alive(u)]))
    const dead = res.filter(([, r]) => r && !r.startsWith('?')), unsure = res.filter(([, r]) => r.startsWith('?'))
    add('SEO', 'links-alive', dead.length ? false : unsure.length ? 'warn' : true,
      dead.length ? `broken: ${dead.map(([u, r]) => `${u} (${r})`).join(', ')}` : unsure.length ? `${urls.length - unsure.length}/${urls.length} answered; could not confirm ${unsure.map(([u, r]) => `${u} (${r.slice(1)})`).join(', ')}` : `${urls.length} link(s) and image(s) answer`)
  }
  return out
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  const [cmd, arg, file] = process.argv.slice(2)
  if (cmd === 'check' && arg) {
    const res = await check(arg, file ? { file } : {})
    for (const r of res) console.log(`${r.ok === true ? '✓' : r.ok === false ? '✗' : '!'} ${r.group} ${r.id.padEnd(17)} ${r.note}`)
    const bad = res.filter(r => r.ok === false).length
    console.log(bad ? `\n${bad} measured check(s) failed` : '\nall measured checks pass')
    process.exit(bad ? 1 : 0)
  } else if (cmd === 'html' && arg) {
    const a = articleHtml(read(arg))
    console.log(a.body + '\n\n' + a.schema)
  } else {
    console.error('usage: article.mjs check <project-memory-dir> [file] | html <article.md>')
    process.exit(2)
  }
}
