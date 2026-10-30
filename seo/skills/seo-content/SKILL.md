---
name: seo-content
description: The article format of the SEO, AEO and GEO paths (front matter, the markdown it may use, the FAQ, images with licences, linked statistics), the measured checks and the script that runs them, where keyword and SERP data come from (DataForSEO when connected, the web when not), and how to find royalty-free images with their licence. Use whenever you research, outline, write, check or illustrate an article or a page refresh on one of these paths.
---

# SEO content

Every SEO, AEO and GEO path hands one file down the line:
`$BRAIN_MEMORY/projects/<name>/content/article.md`. The cockpit turns it into what a
person pastes into Webflow, so its shape is fixed — the script below parses it, and a
line it cannot parse does not reach the page.

## The article file

```markdown
---
title: Is a solar battery worth it in 2026?
slug: solar-battery-worth-it
meta_title: Is a solar battery worth it? Costs and payback in 2026
meta_description: Who a home battery pays off for, what it costs per kWh, and how to check your own numbers first.
author: Jane Doe, Head of Installation
updated: 2026-10-01
summary: optional; the opening answer is used when it is missing
---
For homes that use most of their solar power in the evening, a battery usually pays for
itself within its warranty. If you export most of your power, the case is thinner.

![A wall-mounted home battery beside an inverter](https://upload.wikimedia.org/… "Photo: Jane Roe, CC BY 4.0, via Wikimedia Commons")

## How much does a home battery cost?
Installed prices fell to €600–€900 per kWh in 2026 ([Fraunhofer ISE](https://…)). …

## FAQ
### How long does a home battery last?
Most carry a 10-year warranty and …
```

- `title` is the page's H1 and Webflow's Name field. The body has **no `# ` heading**;
  it starts at `##` and never skips a level.
- **The opening answer**: the body starts with one paragraph of 50 words or fewer that
  answers the keyword's question outright. It is what an answer engine quotes.
- A heading that is a question is answered in the **first two sentences** under it, in a
  paragraph (60 words at most for both), before any detail, list or image.
- **`## FAQ`** — a heading starting with `FAQ` — with 3 or more `###` questions, each
  ending in `?` with its answer under it. It becomes the page's FAQPage JSON-LD.
- **Every statistic** — a percentage, a price, a currency amount, kWh, millions — has
  a link to its source **in the same paragraph or list item**. A table takes its source
  from a `Source: [Name](https://…)` line directly under it.
- **Internal links** are root-relative paths to the client's own pages: `[heat pumps](/blog/heat-pumps)`.
  External links are full `https://` URLs. Nothing else becomes a link.
- **Images** are a line of their own: `![alt text](https://… "credit with the licence")`.
  Alt text says what the image shows in 3+ words. The credit names the creator, the
  licence and the source, and the licence is one of those under *Images* below.
- Markdown you may use: `##`–`####`, paragraphs, `-` and `1.` lists, `>` quotes,
  `**bold**`, `*italic*`, links, images, pipe tables. Webflow's rich text has no tables:
  each one becomes an Embed by hand, so use one only where the search results show one.

## The measured checks

```bash
node "$BRAIN_SYSTEM/apps/seo/skills/seo-content/article.mjs" check "$BRAIN_MEMORY/projects/<name>"
```

It reads `content/article.md`, `brief.md` (`## Primary keyword`) and
`phases/research.md` (the `Target length: <min>–<max> words` line), prints one line per
check — `✓` pass, `!` warning, `✗` fail — and exits 1 on any `✗`. Checks that follow
links need the network; a site that refuses a robot is a `!`, a 404 is a `✗`.

| Group | Id | Measures |
|---|---|---|
| SEO | `keyword` | the primary keyword (crude stems) in the title and the first 100 words |
| SEO | `meta-title`, `meta-description` | present; ≤ 60 and 70–155 characters |
| SEO | `slug`, `headings` | lowercase-dash slug; one H1 (the title), no skipped levels |
| SEO | `length` | words inside the research's target range (✗ beyond −20 % / +30 %) |
| SEO | `internal-links` | 3+ root-relative links (`!` only) |
| SEO | `images` | alt text and a licence on every image |
| SEO | `links-alive` | every link and image URL answers |
| AEO | `short-answer`, `question-answers`, `faq` | the three AEO rules above |
| GEO | `stat-sources`, `author-date` | every statistic linked; a named author and an `updated` date |

What a script cannot measure is judged, and a judged finding names the rule it breaks:

- **SEO** — covers the subtopics the top results share (from the research); the
  search intent the research named is the one the article serves.
- **AEO** — the People-also-ask questions in the research are answered or deliberately
  left out; a list or a table where the results show one.
- **GEO** — the brand is named with one line on what it is; definitions read correctly
  when quoted alone; something only this brand can say (its own data, a quote, an
  experience); no claim the brief, the sources or a linked page cannot back.
- **Voice** — the client profile's `## Tone of voice` and the texts under
  `## Texts in their voice`; its "never say" words never appear.

## Keyword and search data

**DataForSEO is optional.** When it is connected, its tools are in your tool list with
`dataforseo` in their names. Use them for what only they know: search volume and
difficulty (keywords data / labs), the live Google results for the keyword and market
with People-also-ask and the AI Overview (SERP, live advanced), and what AI engines
answer (AI optimization). Each call costs money: one SERP per keyword and market, not
one per question.

**Only what `$BRAIN_SYSTEM/config/seo.conf` switches on.** It has one line per use —
`keywords` (volume and difficulty), `serp` (the live results), `ai` (AI optimization) —
each `on` or `off`; a use the file does not name (or no file) is `on`. For a use that is `off`, do not call those tools: get that data as if
DataForSEO were not connected, and say in the research that it was switched off.

Without it, use web search and `brain-crawl` (the `web-crawl` skill) on the pages that
rank. Search volume and difficulty are then **unknown** — write `unknown`, never an
estimate. Say in the research which source each number came from.

Whatever the source, the research names a target length as one line the check reads:
`Target length: 1,800–2,600 words` — the range of the ranking pages you read, trimmed of
outliers.

## Images

Royalty-free from the open web, found through two keyless APIs. Each answer carries the
licence, the creator and the source page:

```bash
curl -s 'https://api.openverse.org/v1/images/?q=heat+pump+garden&license=cc0,pdm,by,by-sa&page_size=20' \
  | jq '.results[] | {title, url, foreign_landing_url, creator, license, license_version, width, height}'
curl -s -H 'user-agent: brain-image-research' 'https://commons.wikimedia.org/w/api.php?action=query&generator=search&gsrsearch=heat%20pump&gsrnamespace=6&gsrlimit=20&prop=imageinfo&iiprop=url|size|extmetadata&format=json' \
  | jq '.query.pages[] | {title, url: .imageinfo[0].url, w: .imageinfo[0].width, licence: .imageinfo[0].extmetadata.LicenseShortName.value, artist: .imageinfo[0].extmetadata.Artist.value}'
```

- **Licences that are fine**: CC0 and Public Domain (no credit needed, give one anyway),
  CC BY and CC BY-SA (credit required, used unaltered). **Never** NC (the client is a
  business), ND (cropping is a change) or an image with no stated licence.
- 1200 px wide or more; no visible brand logos, no recognisable faces without a model
  release on the source page, no watermark.
- Never download the file into memory — memory is a git repository. Record the file URL
  and the source page; the person uploads the file to Webflow.

## Webflow

Nothing on these paths signs in to Webflow. The cockpit's **Article** tab builds from
`content/article.md`: one Copy button per field (Name, Slug, meta title and description,
summary), the body as rich text, the images to upload with their alt text and credit,
the tables as Embeds and the JSON-LD (Article and FAQPage) for the page's custom code. A
better article is a better paste — there is no export step to run.
