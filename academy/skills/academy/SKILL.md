---
name: academy
description: The academy workspace format (profile, open questions, bibliography, sources, reading notes, the typed wiki of concepts, claims, questions and decisions) how to search the open web and crawl pages beyond the scholarly registries, and the academy.py tool that searches OpenAlex, PubMed and arXiv, snowballs citations, fetches BibTeX, extracts PDF text page by page and archives web pages. Use for any brain academy run - ingesting a source, finding literature, answering from the workspace, brainstorming or writing in a thesis or other academic project.
---

# Academy workspace

A `brain academy` workspace is one academic project — a thesis, a paper, a course — and
its directory is the project's own git repo. It is the memory of that project, kept by
the same rules as the brain's wiki (`$BRAIN_SYSTEM/BRAIN.md`, "Keeping the wiki"), but
scoped to it: nothing about the topic goes into `$BRAIN_MEMORY/knowledge/`. What you
learn about *doing research* that would help any project goes into `ai-log.md`'s run
entry as a lesson, for the brain's retro to compile.

## Layout

```
profile.md                 the human's: topic, languages, rules, writing level, style, people, data
open.md                    open questions, next steps, hints waiting for the human
ai-log.md                  written by the host after every run — never edit it
references.bib             every source, keyed by citekey
sources/<key>/             one folder per source, immutable once written:
  paper.pdf | page.md        the document itself: the PDF, or the crawled page (brain-crawl)
  fulltext.txt               its text, "=== page N ===" before each page (academy.py pdf)
  meta.md                    registry facts (academy.py meta), verbatim, with the date fetched;
                             for a web source: URL, date crawled, archive snapshot, publisher
  dossier.md                 the background check and rating (the source-check skill)
notes/<key>.md             the reading note
wiki/index.md              the catalog; read first, every session
wiki/concepts/<slug>.md    a term, and who defines it how
wiki/claims/<slug>.md      one statement and the evidence for and against it
wiki/questions/<slug>.md   a research question: open, answered or dropped
wiki/decisions.md          YYYY-MM-DD — decision — reason (append only)
wiki/argument.md           the argument map: sections in order, their points and claims (`outline`)
answers/<date>-<slug>.md   answers to `ask`, kept
checks/<date>.md           integrity reports from `check`
methods/<date>-<slug>.md   method options weighed (`method`)
drafts/<section>.md        what `draft` wrote, at its writing level — the human's to rewrite
reviews/<date>-<section>.md  reviews of a section (`review`)
graphify-out/              the discovery layer (`graph`); suggestions, never evidence
export/                    the thesis as docx/odt/html/tex/pdf (`brain academy export`, gitignored)
spotcheck.md               a random sample of AI statements, marked by the human
sessions/<date>-<slug>.md  what a talk session produced
thesis/                    the human's text (Markdown + Pandoc unless profile.md says otherwise)
data/ analysis/ results/   only when profile.md's ## Data says what the project records
```

## Rules every run follows

1. Start with `profile.md`, `open.md` and `wiki/index.md`; open only the pages you need.
2. **Obey `profile.md`.** `## Rules` is the human's and beats everything here; empty means
   no extra limits. `## Writing level` (coach, editor, co-writer) says how much thesis
   text you may write; a command may name a level for one run.
3. **Nothing is cited from memory.** A citation is `[@key]` or `[@key, p. 12]`, the key is
   in `references.bib`, and the claim traces to `notes/<key>.md`. If you know of a paper
   but it is not in the workspace, it goes into `open.md` as one to ingest — never into
   the text.
4. **Quotes are verbatim and carry a page** from `fulltext.txt`. No full text means the
   note says `Read: abstract only`, and nothing from it may be quoted beyond the abstract.
5. **Say what kind of knowing it is.** A finding the source reports, the source's own
   interpretation, and your synthesis are three different things; label your synthesis.
6. **Contradictions are kept, not resolved quietly.** A source that disagrees with a
   claim gets a `contradicts::` line on that claim and a line in `open.md`.
7. **Weigh a source by its dossier.** A source rated D, or whose `standing` check failed,
   never carries a claim on its own; say its rating when you lean on a C.
8. Update `wiki/index.md` in the same pass as any page you add. One topic per page;
   update the page that exists before creating a new one.

## Beyond the registries: the open web

The registries hold the published literature, not everything a project needs. Search the
web too, with your web search tool, and read what you find with `brain-crawl` (the
`web-crawl` skill) — never from a search snippet.

- **What the web adds**: theses and dissertations (university repositories), reports and
  guidelines (WHO, national institutes, learned societies), preprints on servers the
  registries index late (bioRxiv, PsyArXiv, OSF), preregistrations and datasets (OSF,
  OpenNeuro, Zenodo), lab and author pages (in-press papers, materials, code), conference
  abstracts and talks, and for an empirical project the tools (PsychoPy, MNE, fMRIPrep
  docs). News, blogs and Wikipedia are **leads only**: follow them to the primary source
  and cite that.
- **A scholarly work found on the web is still a registry record.** Resolve it to its DOI
  and ingest it through `academy.py meta` and `bib`, as any paper. Only a source with no
  registry record (a report, a web page, a dataset without a DOI) is ingested as a web
  source.
- **Ingesting a web source**: `brain-crawl <url>`, move the file into
  `sources/<key>/page.md`, run `academy.py archive <url>` and write `meta.md` with the URL,
  the date, the snapshot, the publisher and what kind of source it is. Its BibTeX is
  `@misc` (or `@techreport`, `@phdthesis`, `@dataset`) with `url`, `urldate` and
  `note = {Archived at <snapshot>}`. Quotes from a page carry a section heading instead
  of a page number.
- **Say what kind of source it is** in the note's first line — peer-reviewed article,
  preprint, thesis, report, dataset, web page — and never let a preprint or a web page
  stand in for a peer-reviewed finding without saying so.
- Google Scholar and paywalled publisher pages do not crawl; get the paper through its
  DOI, an open-access copy (`meta` gives the link) or the human.

## Citekeys

`<first author's surname or the organisation><year><first significant title word>`, lowercase ASCII:
`chatterjee2014neuroaesthetics`. A clash gets `a`, `b`. The key is the folder name under
`sources/`, the note's filename and the BibTeX key.

## Typed links

A line `relation:: target — why` on a claim, concept or note page. Targets are wiki pages
`[[claims/beauty-is-processing-fluency]]` or sources `[@key, p. 4]`.

| relation | means |
|---|---|
| `supports::` | evidence for this claim |
| `contradicts::` | evidence against it |
| `defines::` | this source's definition of the concept |
| `extends::` | builds on that work |
| `uses-method::` | uses that method (a concept page) |

Plain `[[page]]` links are for "see also". The graph view and `brain academy lint` read both.

## Page shapes

Claim (`wiki/claims/<slug>.md`):
```markdown
# Beauty judgements engage the medial orbitofrontal cortex
Status: supported | contested | weak | open
One sentence on what is claimed, and in which population and paradigm.

## Evidence
supports:: [@kawabata2004neural, p. 1702] — fMRI, n=10, mOFC scales with rated beauty
contradicts:: [@foo2020bar, p. 4] — no mOFC effect with matched familiarity

## Open
- Does it survive controlling for reward value?
```

Reading note (`notes/<key>.md`):
```markdown
# kawabata2004neural — Neural correlates of beauty
Source: [@kawabata2004neural] · doi:10.1152/jn.00696.2003 · Read: full | abstract only | pages 1–6
## What it is
Design, sample, stimuli, method — three lines.
## Findings
- What it reports, with the page. (Their interpretation is marked as theirs.)
## Quotes
- "…" (p. 1702)
## Limitations
- Stated by the authors (p. N). / Ours: …
## Links
supports:: [[claims/…]] — why
## Questions it raises
```

Argument map (`wiki/argument.md`) — one `##` per section of the thesis, in order:
```markdown
# Argument
Question: the research question, as the profile states it.

## 2.1 Beauty and the reward system
File: thesis/2-1-beauty-and-reward.md
Point: aesthetic judgement recruits the brain's general valuation system.
- [[claims/beauty-engages-mofc]] — 4 sources (B, B, C, C), contested by [@foo2020bar]
- [[claims/reward-value-confound]] — 1 source (C): weak
Gap: no study separating beauty from familiarity.
```
`File:` names the chapter file the human writes (and `drafts/<same name>` for a draft);
the Studio's Chapters tab and graph read it.

Concept: `# Term`, one-line working definition (ours, marked), then `defines::` lines,
one per source, quoting each definition. Question: `# Question?`, `Status:`, why it
matters, what would answer it, `[[links]]`.

## Graph

Two layers. The **trust layer** is the wiki itself — typed links, `[[links]]` and
`[@key]` citations, each backed by a note — and the Studio draws it from the files. The
**discovery layer** is graphify (`repo-map` skill) over `wiki/` and `notes/`:
`brain-graphify-setup`, a `.graphifyignore` that ignores everything else
(`/*` then `!wiki/` and `!notes/`), then `/graphify .` (`$graphify .` in Codex). Its
`INFERRED` edges are suggestions: one becomes a typed link only when a role finds the note
and page that back it. Commit `graphify-out/graph.json` and `GRAPH_REPORT.md`; the setup
keeps the cache out of git.

## academy.py

`python3 $BRAIN_SYSTEM/apps/academy/skills/academy/academy.py <command>` — results come from the
registries, so a title, DOI or page it prints exists. Use it instead of recalling
papers. `--json` gives the raw rows.

| command | gives |
|---|---|
| `search "<query>" [--sources openalex,pubmed,arxiv,s2] [--since 2015] [--limit 10]` | one table across registries, merged by DOI, retractions flagged |
| `meta <doi>` | the registry record: venue, type, year, citations, open-access link, retracted |
| `refs <doi>` / `cites <doi>` | backward / forward snowballing (most-cited first) |
| `bib <doi> <citekey>` | BibTeX from Crossref/DataCite, keyed as we key it |
| `pdf <file.pdf> <out.txt>` | page-by-page text; reports pages with no text (scanned: say so in the note) |
| `archive <url>` | a Wayback Machine snapshot URL, saved now (or the latest existing one) |

`s2` (Semantic Scholar) is rate-limited without a key; a failed registry prints a note
and the others still answer. For neuroscience, psychology and medicine search
`pubmed` as well as `openalex`; preprints (`arxiv`, and bioRxiv/PsyArXiv through
OpenAlex) are labelled as such and never stand in for a published version.
