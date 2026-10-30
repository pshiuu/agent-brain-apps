# academy — theses, papers, research

Playbooks run a project through phases to "done". A thesis is not that: it runs for
months, in many short tasks in no fixed order, and what matters is what it comes to know.
`brain academy` is that second way of working. Playbooks are untouched by it.

```bash
brain academy new thesis-neuroaesthetics     # ~/dev/thesis-neuroaesthetics, its own git repo
cd ~/dev/thesis-neuroaesthetics
brain academy find "aesthetic emotion fMRI"  # OpenAlex, PubMed, arXiv + citation snowballing -> open.md
brain academy ingest ~/Downloads/paper.pdf 10.1016/j.tics.2014.03.003
brain academy ask "what do we know about the default mode network in aesthetic experience?"
brain academy talk critique "my research question"
brain academy outline                        # the argument map, wiki/argument.md
brain academy method "eye tracking or EEG?"  # options and threats to validity -> methods/
brain academy draft 2-1-beauty --level co-writer   # -> drafts/2-1-beauty.md, never thesis/
brain academy review 2-1-beauty supervisor   # -> reviews/<date>-2-1-beauty.md
brain academy graph                          # graphify's discovery layer over wiki/ and notes/
brain academy export docx                    # thesis/*.md through Pandoc + citeproc -> export/
brain academy check                          # integrity review on the other engine -> checks/<date>.md
brain academy open                           # a free session with the workspace loaded
brain academy lint                           # wiki, bibliography and notes agree?
```

- **The workspace is the memory.** `profile.md` (yours: topic, languages, your own rules
  for the AI, writing level, citation style, people, optionally `## Data`), `open.md`,
  `references.bib`, `sources/<citekey>/` (the document, its text page by page, registry
  facts), `notes/<citekey>.md` and a typed wiki — concepts, claims with
  `supports::`/`contradicts::` evidence, questions, decisions, the argument. The format is
  the `academy` skill (`skills/academy/`). The topic never reaches the brain's
  `knowledge/`; only lessons about doing research do, from the runs' `## Lessons`.
- **Nothing is cited from memory.** Papers come from the registries through
  `academy.py`, quotes carry a page from the extracted text, and the lint flags a citation
  that is not in the bibliography and a claim that rests on one source.
- **Every source has a dossier** (`sources/<citekey>/dossier.md`, the `source-check`
  skill): **Facts** fetched by `source_check.py` from Crossref, DataCite, OpenAlex and the
  Wayback Machine, each with its link; **Checks** the script decides — `exists`,
  `matches` (title, year, first author against the bib entry), `standing` (retractions,
  withdrawals, expressions of concern, incl. Retraction Watch), `venue` (preprint, CWTS
  core, DOAJ), `critique` (PubPeer, by hand) — each `pass`, `fail` or `unknown`; the AI's
  **Appraisal**, every point with a page; a **Rating** A–D; and your **Override**, which
  wins. The lint refuses a fact without a link, a free-form check, an appraisal point
  without a page, and a rating above D after a failed existence, match or standing check
  that you have not overridden. The script also has `cite` (does a title exist at all?),
  `refs` (do a paper's own references resolve?), `statcheck`, `grim`, `audit` (quotes on
  their page, citations with a note and a page, eight or more words lifted unquoted) and
  `spotcheck`.
- **Each verb is one role in the project's sandbox**: `research-librarian` (find, ingest),
  `research-analyst` (ask), `sparring-partner` (talk: brainstorm, critique or supervisor),
  `integrity-reviewer` (check — on Codex, the other engine: re-checks every dossier, verifies
  the audit's findings against the source text, reviews the ratings, writes
  `checks/<date>.md` and adds a random sample of AI statements to `spotcheck.md` for you to
  mark correct or wrong), `methodologist` (method), `research-analyst` again (outline,
  graph), `co-writer` (draft) and `academic-reviewer` (review — on Codex, like the checker).
- **Writing stays yours.** `draft` writes to `drafts/<section>.md` at the run's writing
  level: coach a plan with the evidence and no prose, editor suggested edits to your own
  `thesis/<section>.md`, co-writer a draft from the wiki for you to rewrite. A missing
  piece of evidence is a `[GAP: …]`, never filled in. `audit` and `check` read `drafts/`
  like `thesis/`. The level a run really had (the flag, else the profile's) is in its
  prompt and in `ai-log.md`.
- **Export needs nothing installed**: Pandoc from PATH, else through `uv` (the
  `pypandoc_binary` wheel), the citation style from the profile (APA, Harvard, Vancouver,
  IEEE, DIN 1505, Chicago, MLA — fetched once from the Zotero style repository) or your own
  `thesis/style.csl`, and `thesis/metadata.yaml` when you have one. PDF needs a TeX engine
  (`brew install tectonic`); otherwise export docx.
  The session closes itself when the role writes its done file.
- **The host keeps the record.** After every run `brain academy` appends to `ai-log.md`
  (verb, role, model, writing level, what changed) and commits the workspace, so
  `git log` shows what each run did — the material for an AI-use declaration.
- `--level coach|editor|co-writer` overrides the profile's writing level for one run.

**In the Studio**: Academy in the sidebar lists the workspaces; New workspace asks the
profile questions. A workspace page has Overview (open questions, health), Sources (find
literature, add PDFs/DOIs/URLs, the library with each source's note and rating — its
dossier one click away), Ask, Talk, Wiki, Chapters (the argument map, draft and review a
section, each chapter's and draft's citation coverage, method notes, export), Graph
(sources, claims, concepts, questions and chapters drawn from the wiki's links — green
supports, red contradicts, colour by kind or rating — with a list of what needs a look:
claims on one source, contradictions marked as settled, claims carried by a D or retracted
source, sections without a citation, unconnected pages; graphify's suggestions as a
dashed layer you switch on), Integrity (run a check, mark the spot checks,
read the reports), Profile (edit it) and Activity (the ai-log). Citations and `[[links]]` in anything shown
open the note or page. The cockpit cannot write to `~/dev`, so every button stages its
request in `memory/projects/<name>/` (`.academy-request`, `inbox/`, `profile.staged`,
`spotcheck.staged`) and
`brain watch` (academy_watch) moves files in and opens `brain academy queued` in a
Terminal window. The text you typed is read from the request file, never put on a
command line. One run per workspace at a time; academy runs count towards
`BRAIN_MAX_PARALLEL`.

Still to come: data analysis (EEG, eye tracking, fMRI, behavioural ratings).

## In the app

| Path | What |
| --- | --- |
| `cli.sh` | `brain academy <verb>`, `academy_watch` (each `brain watch` tick), `academy_studio_new` (the Studio's New workspace) |
| `roles/`, `roles.conf` | research-librarian, research-analyst, sparring-partner, integrity-reviewer, methodologist, co-writer, academic-reviewer |
| `skills/academy/` | the workspace format, `academy.py` (registries), the workspace template |
| `skills/source-check/` | dossiers and `source_check.py` |
| `ui/main.js` | the Studio's Academy pages: the list, a workspace's tabs, the graph, the integrity tab, New workspace — loaded by the Studio, reading through `/api/app-read` and staging through `/api/app-request` (installing asks for trust) |
| `test/academy.sh` | the workspace, its lint, the Studio's requests — `brain app test academy` |
| `test/ui.test.mjs` | `ui/main.js`'s parsing, read through the cockpit's real `appRead` |

A workspace's `project.env` says `KIND=academy`; this app owns that kind (`kind academy` in
`app.conf`), so the playbook commands refuse it and point here.
