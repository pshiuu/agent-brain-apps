# Playbook: aeo-refresh
> Make an existing page the answer that gets quoted: read it and what people ask around its keyword, plan the changes, rewrite it with an opening answer, question headings, an FAQ and sourced numbers, check it, then paste it back into Webflow.
Area: Content

The page is live and has history — its URL, its rankings, the links pointing at it. This
path changes what an answer engine needs and keeps what already works, in the format of
the `seo-content` skill, which every phase on this path invokes.

Terms this path uses, defined once here:

- **the page** — the URL under the brief's `## Page to refresh`, as it is live today,
  written once at `research` into `content/current.md` in the skill's article format.
- **the plan** — the refresh plan in `phases/research.md`, approved at `plan-gate`: for
  every section of the page, keep, rewrite, add or cut, with the reason from the research.
- **the article** — `content/article.md`, the page as it will be. The cockpit's Article
  tab builds the Webflow paste from it.
- **the check** — the `seo-content` skill's measured checks. The writer runs it before
  every handover, the reviewer runs it, and `editor-check`'s contract runs it again.
- **the client** — `memory/clients/<client>/profile.md`: the website, the market, the
  author, the tone of voice, the competitors, and the texts in their voice in
  `clients/<client>/sources/`. Entered once per client; every phase reads it.

## research
Crawl the page and write it to `content/current.md` as the skill's article format has it:
front matter from the page's own title tag, meta description and URL slug, then its
headings, text, links and images as they are live — the client's own images credited `©`
and the client's name. Run the check on it (`check <project dir> content/current.md`) and
keep the output: it is the before picture.

Then research the brief's `## Primary keyword` as for a new article, and write the plan:
per section of the page, keep, rewrite, add or cut and why; the opening answer it lacks;
the questions to answer and which go into the FAQ; every number on the page that is out
of date, with its new primary source; the internal links to add. The slug never changes.
`## What must stay` in the brief is kept word for word. The research and the plan are
`phases/research.md`.

## plan-gate
The human approves the plan or sends it back. What gets cut matters most: the page ranks
for what it has today.

## rewrite
Rewrite the page into `content/article.md` from `content/current.md` and the approved
plan. What the plan keeps keeps its wording; the slug and the page's images stay.

## editor-check
Check the article. The approved plan is the structure, the research's sources and target
length are the yardstick, and nothing the plan kept or the brief's `## What must stay`
names may be missing.

## final-gate
The human reads the article in the cockpit's Article tab and either sends it back with
comments or pastes it over the page's body and SEO fields in Webflow and approves.
Approved means the new version is in Webflow.

## retro
Put the check output of `content/current.md` beside the final one in your summary — that
pair is what this refresh changed. Then look hardest at these joints:

- **Which plan items the human cut or added at `plan-gate`**, and what in the research
  should have told the plan so — a proposal against this section if it repeats.
- **What `editor-check` sent back, by check id**, and which of those the plan should have
  named.
- **What the human said at the two gates** about tone or wording that holds beyond this
  page goes under `## Learned from reviews` in the client profile, citing the gate.
- **Which sources replaced which stale numbers** go into the `knowledge/` page for the
  topic, with the date they were current.
