# Playbook: new-website
> Write a new site's content, give it a brandkit, design it as static HTML with a specimen catalogue, and build it as a PayloadCMS site.
Area: Websites

There is no existing site. The brief and the human are the only sources of truth for
what this site says, so the path writes the content first and has it approved before
anything is drawn, then settles the brand, then proves the design on one page and the
whole catalogue before the remaining pages are built on it.

Terms this path uses, defined once here:

- **the blueprint** — `phases/blueprint.md`: the sitemap, the section vocabulary, the
  nav and footer, the image plan and the reference read. Where a role's instructions
  send you to `phases/crawl.md` for a page inventory or a section vocabulary, the
  blueprint is that file. Nothing is crawled on this path except the reference sites.
- **the section vocabulary** — the named section types the site is built from, each
  with its variants and the fields an editor fills. `blueprint` names them, `concept`
  renders one specimen of each, `port` turns each specimen into a block or a hero type,
  `code-review` checks none went missing. A section that loses its name between two
  phases becomes a block nobody can trace, so the name is spelled the same everywhere.
- **the content contract** — `memory/projects/<name>/content/`, one markdown file per
  page, written at `blueprint` and approved at `blueprint-gate`. `concept` and `design`
  lay it out, `seed` loads it into Payload. Copy may be tightened and re-headlined; new
  pages and new facts come from the human.
- **the specimen catalogue** — `design/styleguide.html`, one rendered specimen per
  vocabulary entry in every variant the blueprint lists. Started at `concept`, extended
  only where `design` says so, and it is what `port` builds blocks from.
- **the stack** is the brief's `## Stack`. Its default is the Con Radius
  localized-website-starter (PayloadCMS + Next.js + Tailwind), which the
  `html-to-payload` skill is written against. If the brief names another, the brief
  wins and `port` says in its summary where the skill's mapping diverged.
- **imagery**: no phase here shoots, buys or generates photography. Every image slot
  the blueprint names is filled from `memory/projects/<name>/sources/` or from the
  brandkit's own artwork, and a slot with neither is an open question for the human at
  the next gate.

## intake
The answers the rest of the path is built on, asked in one round.

Two of the questions mean something different here, because there is nothing to crawl
or extract from:

- **Crawl targets** are the reference sites: what the human admires, what their
  competitors do, what they want to be nothing like. `blueprint` reads them and `brand`
  uses them to decide what to break with. "None" is an answer.
- **Brand source** is `fresh` or `existing guidelines`.

Ask as well what the site is *for* — the audience, what a visitor should do, the rough
page list, and who supplies the facts the copy will need (company details, numbers,
client names, prices, certifications, legal text). `blueprint` writes the sitemap and
every page's copy out of those answers, and nothing later recovers what was never
asked.

## intake-gate
Human gate. Approve with `brain approve intake-gate`, or send it back with
`brain reject intake-gate "..."`, which runs `intake` again.

Confirmed here: the locales and the default, the brand source, the reference sites, who
supplies the facts, and that what the brief calls out of scope really is. The next
phase writes the whole site's copy, so a wrong scope or a wrong locale is cheapest to
catch now.

## blueprint
Everything the site will say, and the structure it says it in, before a pixel exists.

Handed: the brief, `phases/intake.md`, `decisions.md`, and whatever the human put in
`memory/projects/<name>/sources/`.

Produces the blueprint and the content contract.

Done means: every page in the sitemap has a copy file, every section the sitemap gives
a page has its copy in that file, every vocabulary entry is used by at least one page,
and every fact the brief and `sources/` do not carry is a `TODO(human)` in the copy and
a line in the summary — not plausible text.

## blueprint-gate
Human gate. Approve with `brain approve blueprint-gate`, or reject with
`brain reject blueprint-gate "..."`, which runs `content-strategist` again.

Read the sitemap and read the copy — this is the text that ships. Answer every
`TODO(human)` the blueprint left, and drop the assets the image plan is missing into
`memory/projects/<name>/sources/`. Approving with a `TODO(human)` unanswered approves
it into the design and into the database.

## brand
Colour, type and space, settled before anything is laid out.

The brand source in `decisions.md` is `fresh` or `existing guidelines`. There is no
`design-source/` and no crawl on this path: the reference read in the blueprint is what
tells you what to break with, and the audience and register in the approved copy are
what the direction has to fit.

## brand-gate
Human gate. Approve with `brain approve brand-gate`, or reject with
`brain reject brand-gate "..."`, which runs `brand-designer` again.

Colour and type are cheap to change now and expensive to change once sections are
designed around them.

## concept
One page and the whole vocabulary, so the direction can be judged before nine more
pages are built on it.

Handed: the approved `brandkit/`, the blueprint, and the copy in `content/`.

Produces:

- `design/index.html` — the homepage, complete, with its real copy from
  `content/index.md`;
- `design/styleguide.html` — the specimen catalogue, complete: every vocabulary entry,
  including the ones the homepage does not use. `design` lays the remaining pages out
  of this file.

The remaining pages belong to `design`. This phase is done when the homepage and the
catalogue are.

## concept-review
Review role. Fix-role: `web-designer`.

Completeness here is the section vocabulary, not the sitemap: every entry appears in
`design/styleguide.html` in every variant the blueprint lists, or is accounted for in
`phases/concept.md`. The other pages do not exist yet and their absence is not a
finding.

The portability check is what this phase exists for. A specimen whose content you
cannot write down as the fields an editor would fill is one `port` cannot build, and
it costs a restyle now against a re-port after nine pages use it. Check each specimen's
fields against the ones the blueprint's vocabulary entry named, and report the
differences.

## concept-gate
Human gate. Open `design/index.html` and `design/styleguide.html` and approve with
`brain approve concept-gate`, or reject with `brain reject concept-gate "..."`, which
runs `web-designer` again.

This is the direction call, and the last place it is cheap. After this the catalogue is
the system every remaining page is assembled from.

## design
Every remaining page, laid out of the approved catalogue.

Handed: the approved `design/index.html` and `design/styleguide.html`, the blueprint's
sitemap, and the copy in `content/`.

Produces one HTML file per remaining sitemap page, named for its slug, assembled from
specimens that already exist. A page that genuinely needs a section the catalogue lacks
gets that specimen added to the catalogue and named as new in `phases/design.md`: a
page section with no specimen never becomes an editable block.

Done means every page in the sitemap has a file in `design/` and `phases/design.md`
accounts for each one. The direction, the palette and the type were approved at
`concept-gate`.

## design-review
Review role. Fix-role: `web-designer`.

Completeness is now the whole sitemap: every page in the blueprint has a file in
`design/` carrying its copy from `content/`, and every specimen added since
`concept-gate` is named as new in `phases/design.md` and is as portable as the ones
approved there.

No human gate follows this one. `scaffold`, `port` and `qa` all build on this PASS.

## scaffold
A running starter under this project's own name, with the locales from `decisions.md`,
and nothing of the design in it.

Hands `port` a reachable admin, the baseline commit and its SHA, the `PORTS` and
`DEV_UP` lines in `project.env`, and a repo map.

## port
The approved design translated into the Payload site: tokens, blocks, hero types,
globals, and the sitemap's pages built with their blocks in the design's order and
empty of copy.

The section vocabulary is in the blueprint, and the nav and footer link structures are
there too. The blocks map in `phases/port.md` is read against the blueprint's
vocabulary, entry by entry, at `code-review`.

## code-review
Review role. Fix-role: `payload-porter`.

Completeness is measured against the blueprint's vocabulary and the specimen catalogue,
and the page set against the sitemap. The site is deliberately unseeded here; content
is `qa`'s after `seed`.

## seed
The approved copy loaded into the site by a re-runnable script, so it survives a reset
or a schema fix.

The content contract was written at `blueprint`, not crawled. There are no old URLs, so
redirects exist only where the brief names paths a predecessor must keep serving. The
media is the blueprint's image plan: the assets in `memory/projects/<name>/sources/`,
with the alt text from the copy files. The nav and footer come from the blueprint's
link structures.

The page set is exactly the sitemap.

## qa
Review role. Fix-role: `payload-porter`.

The reference is the approved `design/`, and the keep list is the blueprint's sitemap.

## launch-gate
Human gate. Walk the running site and the admin, then approve with
`brain approve launch-gate` or reject with `brain reject launch-gate "..."`, which
sends it to `payload-porter`.

Before approving: the site is live-ready as the brief requires (env, domain, analytics,
robots, sitemap), every `TODO(human)` from the blueprint is resolved in the seeded
content, no image slot is still a placeholder, and the admin credentials are where the
brief says. `export` packages exactly the state approved here.

## export
The database and media approved at `launch-gate`, packaged next to the starter's push
scripts so the human can push to production. The human pushes; this phase exports.

## retro
There is no `qa/before/` on this path; the `qa/after/` screenshots stand alone. Look
hardest at the joints this path adds:

- **Did the blueprint's section vocabulary survive to blocks?** Every entry that had to
  be renamed, split or merged between `blueprint`, `concept` and `port` is a naming
  rule worth writing down — update `knowledge/html-to-payload-mapping.md`.
- **Was the catalogue complete at `concept-gate`**, or did `design` and `port` add
  specimens after it? The count of specimens added later is the measure of whether the
  concept split paid for itself, and it is evidence for `proposals.md` either way.
- **How much of the copy came back as `TODO(human)`**, and what the brief should have
  asked so it did not.
