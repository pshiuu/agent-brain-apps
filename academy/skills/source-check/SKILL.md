---
name: source-check
description: Background checks on academic sources and integrity checks on an academy workspace, done by script - a source's dossier (registry facts with links, then pass/fail/unknown checks for existence, metadata match, retractions and corrections incl. Retraction Watch, venue, preprint status), whether a citation exists at all, whether a paper's own references resolve, statcheck and GRIM on reported statistics, and an audit of quotes, page numbers, close paraphrase and citations without notes, plus a random spot-check sample for the human. Use when ingesting a source into a brain academy workspace, rating it, or running brain academy check.
---

# Source check

A dossier is how a source earns its place in an academy workspace. It keeps three layers
apart, so the human never has to take the AI's word for anything:

1. **Facts** — fetched by `source_check.py` from Crossref, DataCite, OpenAlex and the
   Wayback Machine. Every line ends with the link it came from. You never write or edit
   this section; you re-run the script.
2. **Checks** — also the script's: `- <name>: pass|fail|unknown — why — link`. Unknown is
   an answer, never a guess to be filled in.
3. **Appraisal (AI — opinion)** — yours: what the reading shows. Every point quotes the
   source with its page, `"…" (p. N)`, or names a check above.

Then `## Rating` (yours) and `## Override` (the human's, which beats your rating).

`sources/<key>/dossier.md`:
```markdown
# Dossier — kawabata2004neural
Source: [@kawabata2004neural] · doi:10.1152/jn.00696.2003

## Facts
<!-- written by source_check.py on 2026-10-08 … -->
- Title (Crossref): Neural Correlates of Beauty — https://api.crossref.org/works/10.1152/jn.00696.2003
- Retraction 2010-2-6 (retraction-watch) — https://doi.org/…

## Checks
- exists: pass — the DOI resolves at Crossref — https://doi.org/…
- matches: pass — title 1.00 similar, year 2004 vs 2004, first author found — https://…
- standing: pass — no retraction, withdrawal or expression of concern … — https://…
- venue: pass — Journal of Neurophysiology is in the CWTS core list — https://openalex.org/S…
- critique: unknown — PubPeer has no open API … — https://pubpeer.com/search?q=…

## Appraisal (AI — opinion)
- Small sample: "ten normal subjects" (p. 1700). No correction for multiple comparisons is reported (Methods, pp. 1700–1701).
- Reverse inference: the authors read mOFC activity as beauty itself, "…" (p. 1704).

## Rating
C — Because: n = 10, no preregistration, reverse inference; the venue and the standing checks pass.

## Override
```

## Ratings

| | means |
|---|---|
| **A** | Strong: peer-reviewed, sound design for the question, adequate sample, preregistered or replicated, no failed check. |
| **B** | Solid with stated limits. |
| **C** | Usable with caution: small or unpowered, unreplicated, a preprint, a weak design, or a web source of unclear standing. Cite it, say its limits. |
| **D** | Do not rely on it: retracted, fabricated, metadata that does not match, gross statistical errors. Cite only to discuss it. |

A failed `exists`, `matches` or `standing` check caps the rating at D unless the human
overrides it. The lint enforces that, and that every fact has a link.

**The field's pitfalls** (neuroscience, neuroaesthetics, psychology) belong in the
appraisal when they apply: sample size and power, correction for multiple comparisons,
circular analysis ("double dipping"), reverse inference from activation to a mental state,
whether it was preregistered or replicated, reporting against COBIDAS (MRI) or the EEG
equivalents, and for aesthetic-judgement studies the stimulus selection and the rating
scales. Other fields: the profile's field and its usual checklist (CASP, GRADE, …).

**No AI-text detector**, ever. Report fabrication signals found or not found, never a
percentage.

## source_check.py

`python3 $BRAIN_SYSTEM/apps/academy/skills/source-check/source_check.py <command>`, run in the workspace.

| command | gives |
|---|---|
| `dossier <key>` / `dossier --all` | writes Facts and Checks of `sources/<key>/dossier.md` from the bib entry; keeps Appraisal, Rating, Override |
| `cite "<title>" [--author A] [--year Y]` | does a work with this title exist? `exists`, `close`, or `no registry record` |
| `refs <key>` | do the source's own references resolve? Unresolved journal articles are a fabrication signal |
| `statcheck sources/<key>/fulltext.txt` | every APA test result (t, F, r, χ², z) recomputed; GROSS when significance flips |
| `grim <mean> <n> [--items k]` | whether a mean is possible from n integer answers (k items each) |
| `audit` | quotes not on their page or not in the source, citations without a note or a page, 8+ words lifted unquoted (in `thesis/` and `drafts/`), failed dossiers |
| `spotcheck [--n 5]` | appends a random sample of AI statements to `spotcheck.md` for the human |

Scripts do every lookup and every test; you read and summarise their output. A script that
fails (a registry down) leaves the check `unknown` — say so; do not fill the gap from memory.
