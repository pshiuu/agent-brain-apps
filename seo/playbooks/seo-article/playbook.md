# Playbook: seo-article
> A new article for one keyword: research what ranks, outline it, find royalty-free images, write it in the client's voice, check it until it passes, then paste it into Webflow.
Area: Content

One article, one primary keyword, one market. It is written to rank, to be the answer an
AI engine quotes and to be cited as a source, in the format of the `seo-content` skill —
every phase on this path invokes it.

Terms this path uses, defined once here:

- **the research** — `phases/research.md`: the intent, the target length, the read of the
  ranking pages, the questions, the gaps, the sources and the internal links. Every
  number in the article comes from its sources.
- **the outline** — `phases/outline.md`, approved at `outline-gate`. A section the human
  did not approve is a question for them, not something to draft.
- **the article** — `content/article.md` in this project's memory. The cockpit's Article
  tab builds the Webflow paste from it, so it is the only deliverable.
- **the check** — the `seo-content` skill's measured checks. The writer runs it before
  every handover, the reviewer runs it, and `editor-check`'s contract runs it again.
- **the client** — `memory/clients/<client>/profile.md`: the website, the market, the
  author, the tone of voice, the competitors, and the texts in their voice in
  `clients/<client>/sources/`. Entered once per client; every phase reads it.

## research
Research the brief's `## Primary keyword` in the client's market and language. The pages
under `## Pages to beat` are read whether they rank or not. `## Angle and must-haves` is
the human's steer: test it against what ranks and say plainly where the results disagree.
The research is `phases/research.md` and nothing else.

## outline
Outline the article from the research and the brief into `phases/outline.md`. Plan 2–5
image slots — one under the opening answer, the others only where a picture explains what
text cannot (a part, a place, a comparison); `images` searches for exactly these. This is
the version the human approves, so every choice is visible, including each question left
out and why.

## outline-gate
The human approves the outline or sends it back with comments — the angle, the sections
and the FAQ, before the expensive part is written.

## images
Find an image for every slot in the outline, into `content/images.md`. A slot with no
fitting royalty-free image stays empty and is named in the summary.

## draft
Write the article into `content/article.md` from the approved outline, with each image
line from `content/images.md` in its slot; an empty slot is left out.

## editor-check
Check the article. The research's sources and target length are the yardstick; the
outline as approved at `outline-gate` is the structure.

## final-gate
The human reads the article in the cockpit's Article tab and either sends it back with
comments or pastes it into Webflow and approves. Approved means it is in Webflow.

Before the paste, `grep -n 'TODO(human)' content/article.md` must print nothing — the
Article tab pastes those lines as visible text. The editor's summary lists them with
their line numbers; each one is either answered by `brain reject final-gate "<the
answer>"`, which `seo-writer` writes in, or cut on the same round.

## retro
Look hardest at these joints:

- **What `editor-check` sent back, by check id, across rounds.** A check that fails in
  the first round of most articles is an instruction missing from `draft`'s section or
  the writer's role — a proposal, with the rounds that show it.
- **What the human said at the two gates.** A comment about tone or wording that applies
  beyond this article becomes a rule a writer can follow ("never promise savings — say
  who it pays off for"), under `## Learned from reviews` in the client profile, citing
  the gate it came from. The human's own `## Tone of voice` stays as they wrote it.
- **Which sources held up.** Primary sources that served, and links the reviewer found
  did not back their sentence, go into the `knowledge/` page for the topic, so the next
  research in that field starts from sources already checked.
- **What ranks for this kind of keyword** — the intent, the length range, the answer
  formats — on the same topic page, for the next article in the cluster.
