# Playbook: article-combiner
> Two published articles into one: crawl and compare them, plan the merge and get it approved, find royalty-free images under 100 KB, write the combined article, check it for SEO, AEO and GEO until it passes, then paste it into Webflow.
Area: Content

Two articles already exist and overlap. This path makes one article that covers both and
outranks either, in the format of the `seo-content` skill — every phase on this path
invokes it.

Terms this path uses, defined once here:

- **the sources** — the URLs under `## Article A` and `## Article B` in the brief, written
  once at `research` into `content/source-a.md` and `content/source-b.md` as they are
  published today. Every later phase quotes these files, not the live pages.
- **the comparison** — the subtopic-by-subtopic read of the two sources in
  `phases/research.md`: what both cover, where they contradict each other, what only one
  has.
- **the plan** — the merge plan in `phases/research.md`, approved at `plan-gate`: per
  subtopic in the comparison, keep, merge or cut.
- **the keyword** — `## Primary keyword` in the brief. The check reads that heading, so if
  the human left it empty, `research` fills it in.
- **the article** — `content/article.md` in this project's memory. The cockpit's Article
  tab builds the Webflow paste from it, so it is the only deliverable.
- **the check** — the `seo-content` skill's measured checks. The writer runs it before
  every handover, the reviewer runs it, and `editor-check`'s contract runs it again.
- **the client** — `memory/clients/<client>/profile.md`: the website, the market, the
  author, the tone of voice, the competitors, and the texts in their voice in
  `clients/<client>/sources/`. Entered once per client; every phase reads it.

## research
Crawl both URLs into `content/source-a.md` and `content/source-b.md` in the skill's
article format: front matter from each page's own title tag, meta description and URL
slug, then its headings, text, lists, tables, links and images as they are published.
Capture, do not improve — a sentence rewritten here loses the wording the plan may want
to keep, and a link dropped here loses the source behind a number.

Write the comparison: one row per subtopic across both sources — which article covers it,
which covers it better and why, and the rows where the two give different figures, dates
or advice for the same thing, with both figures, both sources and which is current.

If the brief's `## Primary keyword` is empty, derive it from what the two sources target
and from the live results, write it into this project's `brief.md` under that heading, and
say in your summary what you rejected and why. Then research that keyword as for a new
article: the intent, the `Target length:` line, the SERP read, the questions, the gaps,
the sources and the internal links.

Then the plan: for every row of the comparison, keep (from which source, and whose wording
survives), merge (what the merged section says, drawn from which parts of both) or cut
(why, and what the loss is); the section order; the opening answer; the FAQ questions; the
slug; the internal links; and 2–5 image slots — one under the opening answer, the others
only where a picture explains what text cannot — each with one line on what it must show.
Every row of the comparison has a plan line, and the slug is one of the two sources' slugs
or a new one, said out loud either way.

A number either source states without a source you can trace to a primary one is an open
question in the plan, not a sentence to carry over.

The comparison, the research and the plan are `phases/research.md`; the sources are the
two files in `content/`.

## plan-gate
The human approves the plan or sends it back with comments. What gets cut and which of two
contradicting figures survives are the decisions that are expensive to undo once the
combined article is written.

## images
Find an image for every slot the approved plan names, into `content/images.md`.

On this path each image's file must also be **under 100 KB as served**. Record per slot
the byte size you measured for the exact URL you hand over and the width at that size. The
100 KB limit outranks the skill's 1200 px minimum: take the widest rendition of the image
that fits under 100 KB — Wikimedia's `.../<width>px-<file>` thumbnails are renditions of
the same file under the same licence — and note the width you landed on. A slot with no
image that is both licensed and under 100 KB stays empty and is named in your summary.

## combine
Write the article into `content/article.md` from the approved plan and the two sources.
What the plan keeps keeps its wording, with the source link that came with it. Each image
line from `content/images.md` goes in its slot; an empty slot is left out. A figure the
plan left open becomes `TODO(human): <the question>` in its place.

## editor-check
Check the article. The plan as approved at `plan-gate` is the structure, and the research's
sources and target length are the yardstick. Beyond the skill's lists: every subtopic the
plan keeps or merges is in the article, every subtopic the plan cuts is gone, and every
sentence carried over from a source file still carries a link that backs it — a number
whose link survived the merge but no longer matches the sentence is a fix item.

## final-gate
The human reads the article in the cockpit's Article tab and either sends it back with
comments or pastes it into Webflow and approves. Approved means it is in Webflow.
Redirecting or unpublishing the two source pages is the human's own step after this gate.

## retro
Look hardest at these joints:

- **What the human cut, restored or re-decided at `plan-gate`.** A plan line they
  overturned is something the comparison should have told the plan — a proposal against
  `research`'s section if it repeats, with the row that shows it.
- **The contradictions between the two sources and how each was resolved.** Which figure
  was current, and how you could tell, goes into the `knowledge/` page for the topic: the
  next combine in that field starts from a resolved number.
- **Which image slots came back empty, and at what width the ones that filled landed.** If
  100 KB is what emptied them, say so with the sizes — that is the evidence for changing
  the limit or for telling the client what to shoot.
- **What `editor-check` sent back, by check id, across rounds**, and which of those the
  plan should have named.
- **What the human said at the two gates** about tone or wording that holds beyond this
  article goes under `## Learned from reviews` in the client profile, citing the gate.
