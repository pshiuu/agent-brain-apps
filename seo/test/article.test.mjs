// The seo-content skill: its Webflow paste and its measured checks. The parser is read
// twice — by the editor check in the sandbox and by the cockpit's Article tab — so both
// halves are pinned here against one article. Run: node test/article.test.mjs
import assert from "node:assert/strict"
import { mkdtempSync, mkdirSync, writeFileSync, rmSync } from "node:fs"
import { join, dirname } from "node:path"
import { tmpdir } from "node:os"
import { fileURLToPath, pathToFileURL } from "node:url"
const APP = join(dirname(fileURLToPath(import.meta.url)), "..")
let n = 0
const it = (name, fn) => { fn(); console.log(`  ok  ${name}`); n++ }
const art = await import(pathToFileURL(join(APP, 'skills/seo-content/article.mjs')).href)
const ARTICLE = `---
title: Is a solar battery worth it?
slug: solar-battery-worth-it
meta_title: Is a solar battery worth it? Costs and payback
meta_description: ${'Who a home battery pays off for and what it costs. '.repeat(2).trim()}
author: Jane Doe, Installer
updated: 2026-10-01
---
A solar battery is worth it for homes that use most power in the evening <script>alert(1)</script>.

![A home battery on a garage wall](https://img.example/b.jpg "Photo: Jane Roe, CC BY 4.0, via Wikimedia Commons")

## What does a battery cost?
About €700 per kWh installed ([ISE](https://ise.example/p)). Prices fell 20% last year.

Read [our guide](/blog/a), [this](/blog/b), [that](/blog/c) and [nothing](javascript:alert(1)).

Half of buyers save 30% on their bill.

| Size | Price |
|---|---|
| 5 kWh | €3,500 |
Source: [ISE](https://ise.example/t)

## FAQ
### How long does it last?
Ten years or more.
### Does it need solar panels?
Usually.
### Is it loud?
No.
`
it('the Webflow paste escapes what an agent wrote and keeps only safe links', () => {
  const a = art.articleHtml(ARTICLE)
  assert.doesNotMatch(a.body, /<script|href="javascript/)
  assert.match(a.body, /&lt;script&gt;/)
  assert.match(a.body, /<a href="\/blog\/a">our guide<\/a>/)
  assert.doesNotMatch(a.body, /<h1/, 'the title is the Name field, not a body H1')
  assert.equal(a.tables.length, 1)
  assert.deepEqual(a.images.map(i => i.credit), ['Photo: Jane Roe, CC BY 4.0, via Wikimedia Commons'])
  assert.match(a.fields.summary, /^A solar battery is worth it/)
  const ld = JSON.parse(a.schema.replace(/^<script[^>]*>|<\/script>$/g, ''))
  assert.deepEqual(ld['@graph'][1].mainEntity.map(q => q.name), ['How long does it last?', 'Does it need solar panels?', 'Is it loud?'])
  assert.equal(art.articleHtml('---\ntitle: </script><b>x\n---\nHi.').schema.match(/<\/script>/g).length, 1, 'no field can close the JSON-LD script tag')
})
{
  const dir = mkdtempSync(join(tmpdir(), 'seo-check-'))
  mkdirSync(join(dir, 'content')); mkdirSync(join(dir, 'phases'))
  writeFileSync(join(dir, 'brief.md'), '# Brief\n\n## Primary keyword\n<!-- hint -->\n- solar battery worth it\n')
  writeFileSync(join(dir, 'phases/research.md'), 'Target length: 60–200 words\n')
  writeFileSync(join(dir, 'content/article.md'), ARTICLE)
  const byId = res => Object.fromEntries(res.map(r => [r.id, r.ok]))
  const first = byId(await art.check(dir, { online: false }))
  it('the measured checks pass what the format asks for and fail the unsourced number', () => {
    for (const id of ['keyword', 'meta-title', 'meta-description', 'slug', 'headings', 'length', 'internal-links', 'images', 'short-answer', 'question-answers', 'faq', 'author-date', 'open-questions']) assert.equal(first[id], true, id)
    assert.equal(first['stat-sources'], false, '"save 30%" has no link beside it')
    assert.equal('links-alive' in first, false, 'offline skips the network')
  })
  writeFileSync(join(dir, 'content/article.md'), ARTICLE.replace('Half of buyers save 30% on their bill.', 'Half of buyers save 30% ([Survey](https://s.example)).').replace('## FAQ', 'TODO(human): which installer?\n\n## FAQ'))
  const second = byId(await art.check(dir, { online: false }))
  const missing = await art.check(dir, { file: 'content/current.md', online: false })
  it('a sourced number passes, an open question warns, and a missing file fails', () => {
    assert.equal(second['stat-sources'], true)
    assert.equal(second['open-questions'], 'warn')
    assert.deepEqual(missing.map(r => [r.id, r.ok]), [['article', false]])
  })
  rmSync(dir, { recursive: true })
}
console.log(`\n${n} seo-content checks passed`)
