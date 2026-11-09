# Playbook: redesign-website
> Crawl an existing site, give it a brandkit and a new design, rebuild it as a PayloadCMS site and seed the old content back in.
Area: Websites

An existing website is the input. Its content is worth keeping; its design is not.
This path takes the content off the old site, settles the brand, designs the new site
as static HTML with a specimen catalogue, and only then turns that HTML into a
PayloadCMS site where every section is a real content block, the nav and footer are
real globals, and the old content is seeded into the pages.

What every agent on this path should know before any phase runs:

- **The brief's `## Stack` decides the stack.** The default for this path is the Con
  Radius localized-website-starter (PayloadCMS + Next.js + Tailwind), which the
  `html-to-payload` skill is written against. If the brief names something else, the
  brief wins and the porter says in its summary where the skill's mapping diverged.
- **Localized or single-language is decided at `intake`, not assumed.** The answer is
  in `decisions.md` before `scaffold` runs, and it picks which of the two starters in
  `playbook.env` gets cloned. When the answer is "single language, but maybe more
  later", say so and take the localized one with one locale: adding a locale to the
  localized starter is configuration, while migrating the single-language starter to
  it means redefining every field.
- **The crawl output is the content contract.** `memory/projects/<name>/content/` is
  the old site's text, captured once in `crawl`. Design writes copy *from* it, `seed`
  loads it *into* Payload. Nobody re-crawls. Nobody invents page content the crawl did
  not find without saying so in their phase summary.
- **The approved HTML design is the spec.** After `design-gate`, `design/` is what the
  Payload site must look like. `port` translates it, it does not redesign it, and `qa`
  measures against it.
- **The section vocabulary is the spine of this path.** `crawl` names the recurring
  section types, `design` renders every one of them as a labelled specimen, `port`
  turns each specimen into a block or hero type, `code-review` checks none went
  missing. A section that loses its name between two phases becomes a block nobody
  can trace.
- **Nothing an editor should own may live in code.** This is what the whole path is
  for, and it is the one defect that builds clean, renders perfectly and is only
  discovered by the client months later. It has two faces and they are the same bug:
  a nav label, footer heading, legal line or phone number written into a global's
  definition or a component instead of read from Payload; and an internal link written
  as a URL string instead of the link field's **reference** to the page document. `port`
  builds the fields, `seed` fills them, `code-review` proves it from the admin — change
  a value there, reload, and the site changed. A value that does not move is not done.
- **Hand off through files.** Every phase writes
  `memory/projects/<name>/phases/<phase>.md` — what it did, where the outputs are, open
  questions, what the next role needs. Real decisions (palette, typeface, block naming,
  dropped content, locales) go in `decisions.md` as `YYYY-MM-DD — decision — reason`.
- **Review roles never edit.** `design-review`, `code-review` and `qa` write
  `RESULT: PASS` or `RESULT: FAIL` with a numbered fix list, append
  `YYYY-MM-DD PASS|FAIL` to `phases/<phase>.log`, and create `phases/<phase>.done` only
  on PASS. The fix-role named in `phases` does the editing.
- **Only the site is committed.** The project directory is a workspace, not a git
  repository: `crawl/`, `brandkit/`, `design/` and `graphify-out/` sit in it and
  are never committed. The one repository is the
  site's own folder, `site/`, which `scaffold` creates — that is what gets pushed, so
  it holds the PayloadCMS project and nothing else. Phases before `scaffold` commit
  nothing. From `scaffold` on, commit inside `site/` in small commits on the project's
  branch, named and written the way the project's git conventions say (BRAIN.md, Rules).
  Never push, never commit secrets. `$BRAIN_SYSTEM` is
  read-only — suggestions for it go under `## Open` in `proposals.md`.

## intake
Fill the holes in the brief before anyone spends a crawl, a brandkit or a design on a
guess.

Read `memory/projects/<name>/brief.md`. Then ask the human, in one round, for whatever
it does not already answer:

1. **The URL(s) of the existing site** — plus staging or other-language variants that
   also need crawling, and any part of the site that must not be crawled.
2. **Where the brand comes from.** Exactly one of three, and it decides the whole
   `brand` phase:
   - **extract** — derive the brandkit from the existing site's own colours, type and
     spacing, cleaned up;
   - **fresh** — create a new brand from scratch;
   - **existing guidelines** — a brand book, logo files, fonts or a Figma link already
     exist. Get the artefacts and have the human drop them into this project's own
     `memory/projects/<name>/sources/` — the Sources tab in the cockpit puts them
     there. A client's brand book is not brain-wide knowledge.
   If "fresh", also ask what the brand should feel like and which references they
   admire or want to avoid.
3. **Languages.** Which locales the new site ships with and which is the default, or
   single-language. This decides how `scaffold` configures the starter.
4. **Page scope**, as far as they know it: which pages carry over, which are dropped,
   which are new. If they do not know, say that `crawl` produces the full inventory and
   the keep/drop/merge call is theirs at `brand-gate`.
5. **What is out of scope and what "done" means** — anything still blank in the brief.

Write the answers back into the brief's own sections, and record the brand-source
answer and the locales in `decisions.md`; every later phase reads them. Your phase
summary states, in one line each: the crawl target URL(s), the locales and default, the
brand source, and the known page scope.

If the human is unreachable, do not guess the brand source or the locales. Write the
open question into your phase summary and stop.

## intake-gate
Human gate. The human reads `phases/intake.md` and the updated `brief.md` and approves
with `brain approve intake-gate`, or sends it back with
`brain reject intake-gate "..."`, which runs `intake` again.

What is being confirmed: the crawl target URLs, the locales and the default, the brand
source (extract / fresh / existing guidelines), and that anything named in
`## Out of scope` really is.

This gate is here because everything downstream is built on these four answers, and a
wrong locale or a wrong brand source is discovered otherwise only at `scaffold` or
`brand`, after the crawl and a design have been paid for.

## crawl
Get the old site's content and an honest read on its design.

Use the `web-crawl` skill (`brain-crawl`) against the URL(s) in `phases/intake.md`.
Crawl the whole site, not a sample.

Produce three things:

1. **`memory/projects/<name>/content/`** — one clean markdown file per page, named for
   its path (`index.md`, `about.md`, `services/consulting.md`). Keep the real copy:
   headings, body text, list items, CTA labels, form field labels, legal pages. Note
   image URLs and alt text inline. Do not rewrite or improve the copy here — capture
   it. Every file starts with a front-matter block carrying the source URL, the page
   title and the meta description, because `seed` reads it back.
2. **`memory/projects/<name>/phases/crawl.md`** — the inventory and the audit:
   - a table of every page found: URL, title, purpose, number of sections, and your
     keep / drop / merge recommendation (the human decides at `brand-gate`);
   - the **section vocabulary**: the recurring section types across the site (hero,
     feature grid, testimonial, logo wall, pricing table, FAQ, contact form, …), how
     often each appears and on which pages. This list is what `port` turns into Payload
     blocks — name them carefully and never collapse two genuinely different sections
     into one name;
   - what the header nav and footer contain, exactly. These become globals;
   - a **design audit** of the old site — what is generic, what is broken, what has
     equity worth keeping (a real logo, a colour, an illustration style). Use the
     `redesign-existing-projects` skill as the lens;
   - anything a static crawl cannot capture and a human must answer: gated content,
     forms that post somewhere, third-party embeds, a shop, a login.
3. **`memory/projects/<name>/design-source/`** — if `decisions.md` says the brand
   source is **extract**: the raw material the `brand` phase needs. The computed colours,
   font families, font sizes and spacing values actually used on the live site, with
   where each was found and how often. Skip this file entirely for the other two brand
   sources and say so in your summary.

Screenshot the old site's key pages with the `visual-qa` skill into
`memory/projects/<name>/qa/before/`, so `qa` and `retro` have a before-and-after.

## brand
Decide what the new site looks like in colour, type and space, before anything is laid
out. Read `decisions.md` for the brand source `intake` recorded and take that branch —
do not re-open the question.

**extract** — build the brandkit out of `design-source/` from the crawl: the real
palette and type of the existing site, rationalised into a system. Keep what has
equity, cut what is accidental (six near-identical greys become one ramp), and say for
every kept value where it came from. Fill the gaps a website needs — hover states, dark
surfaces, semantic colours, a full tint ramp — and mark clearly which values are new.

**fresh** — create the brand. Use the `brandkit` skill for the board and logo work, and
let the crawl's design audit tell you what to break with. A palette with primary,
secondary, neutrals, semantic states and a full tint/shade ramp, and a typeface pairing
with a real scale and a named licence source.

**existing guidelines** — do not invent a brand. Read the artefacts in
`memory/projects/<name>/sources/` and compile them, citing the source filename for
every value. Where
the guidelines are silent on something a website needs, extend them in their own logic
and mark those values as yours.

Output to `brandkit/` in the project directory, whichever branch you took:

- `brandkit/brand.md` — every colour with hex and role, the type scale, spacing scale,
  radii, elevation, WCAG contrast pairs that actually pass, and one paragraph on the
  direction and why it fits this client and audience. Say which branch you took and
  cite the source of every value that has one.
- `brandkit/tokens.css` — the same values as CSS custom properties, named **by role**
  (`--color-surface-raised`), never by appearance (`--color-grey-3`). This file is what
  `port` maps into the starter's Tailwind / `globals.css` token system, so the names
  are a contract, not a detail.
- the boards and logo artwork, for the **fresh** branch.

Record the palette and typeface decisions in `decisions.md` with the reason.

## brand-gate
Human gate. The human reviews `brandkit/` — board, palette, typography, tokens — and
approves with `brain approve brand-gate` or rejects with
`brain reject brand-gate "..."`, which runs `brand-designer` again.

Colour and type are cheap to change now and expensive to change after eight sections
are designed around them.

Settle here, in the same pass, what `crawl` flagged: the keep / drop / merge decision
on every page in the inventory, and what to do about anything the crawl could not
capture. `design` reads those answers out of `phases/brand-gate.md` or `decisions.md`,
so they have to be written down, not just said.

## design
Build the new website as static HTML, on the approved brandkit, with the real content.

Inputs: `brandkit/tokens.css` and `brandkit/brand.md` (approved), the page inventory,
section vocabulary and keep/drop decisions from `phases/crawl.md` and `brand-gate`, and
the real copy in `content/`.

Use the `gpt-taste` skill as the primary direction, with `design-taste-frontend` and
`high-end-visual-design` for craft standards, and `full-output-enforcement` so pages
ship complete rather than truncated. Build with real content from `content/` — never
lorem ipsum. Copy may be tightened and re-headlined; keep the meaning, and list every
page whose message you changed in your phase summary.

Output to `design/` in the project directory:

- `design/index.html` plus one HTML file per page marked "keep";
- **`design/styleguide.html` — the specimen catalogue.** Every section type from the
  crawl's section vocabulary, rendered in every variant the site uses (hero large /
  hero compact / hero with media, feature grid 2-up / 3-up, …), each labelled with its
  vocabulary name. This is the most important handoff on this path: `port` turns each
  specimen into a block or hero type, and a variant that is not in here never becomes
  an editable option in the admin;
- CSS built on `brandkit/tokens.css`. Every colour, size and space comes from a token —
  a hardcoded hex is a bug `port` will inherit;
- header and footer marked in the HTML as what they are: they become globals.

Run the `visual-qa` skill on your own output at mobile, tablet and desktop before
calling the phase done, and fix what it shows.

Your phase summary lists every page built, every specimen with its vocabulary name, and
every section from the crawl you deliberately did not carry over, with the reason.

## design-review
Review role — check and report, never edit. Fix-role: `web-designer`.

Judge `design/` against:

1. **The brandkit.** Every colour and type value traces to a token in
   `brandkit/tokens.css`. List the hardcoded ones by file and line.
2. **The content contract.** Every page marked "keep" exists and carries its real
   content from `content/`. Every section in the crawl's vocabulary either appears in
   `design/styleguide.html` or is accounted for in `phases/design.md`.
3. **Portability to Payload.** Each specimen is a self-contained section whose content
   can be described as fields an editor would fill in. A section that cannot be is one
   `port` cannot build — say so now, not after the translation. Header and footer are
   cleanly separable as globals.
4. **Craft.** Run the `visual-qa` skill yourself at mobile, tablet and desktop rather
   than trusting the design phase's word; check contrast, broken layouts, and the
   generic template patterns `redesign-existing-projects` flags.

Write `phases/design-review.md` with `RESULT: PASS` or `RESULT: FAIL`, and on FAIL a
numbered fix list, each item citing the file and the rule or brief line broken. Append
to `phases/design-review.log`. Write `phases/design-review.done` only on PASS.

## design-gate
Human gate. The human opens `design/index.html` and `design/styleguide.html` and
approves with `brain approve design-gate`, or rejects with
`brain reject design-gate "..."`, which runs `web-designer` again.

This is the last cheap moment. After this the design is the spec: `port` translates it
and `qa` measures against it, so a layout change from here costs a re-port, not a
re-style.

## scaffold
Stand up the PayloadCMS project the design will be ported into. Nothing else.

Clone the starter into `site/` in the project directory, delete the starter's `.git`
and `git init` a fresh repository there: `site/` is this project's only repository,
and nothing outside it is ever added. Which starter is not yours to pick: read
`$BRAIN_SYSTEM/apps/web/playbooks/redesign-website/playbook.env` and take `STARTER_LOCALIZED`
or `STARTER_SINGLE` according to the locale decision in `decisions.md`. A starter
named in the brief's `## Stack` overrides both — then say in your summary that the
path's own starter was not used. If the brief names none and `decisions.md` has no
locale line, stop and ask; do not guess which repo. Then:

- install dependencies, configure database and environment from the brief, and get
  Payload running locally with the admin reachable. **Every secret lives in the env
  file the starter gitignores** — `.env.local`, or `.env` where that is the one it
  ignores — and nowhere else: not in `docker-compose.yml`, not in a committed config
  or a seed script, not pasted into a phase summary. `.env.example` carries the key
  with an empty value, so the next person knows the variable exists without learning
  its value;
- configure the locales `intake` recorded, with the right default. A single-language
  project gets one locale on the same starter unless the brief names a different one;
- run build, typecheck and the starter's tests clean on the untouched starter, so any
  failure after this belongs to `port` or `seed`, and commit that tree in `site/` as the
  baseline every later phase diffs against;
- **then, in a second commit, make the repo this project's** — the project's name in
  `package.json` and in every Compose `name:` / `container_name` / network / volume, every brand asset the
  starter ships in `public/` replaced from `brandkit/` (favicon in every format and size,
  apple-touch icon, manifest icons, `site.webmanifest`, logos), every config placeholder
  filled. Nobody downstream owns this, so nobody downstream will do it;
- **write `PORTS=` and `DEV_UP=` into the project's `project.env`**, so `brain` publishes
  the dev server and database to the host on every run and `brain up` can bring the stack
  back between phases. A site the human cannot open is a site nobody checks;
- build a repo map with the `repo-map` skill (`graphify`) so `port`, `code-review`,
  `seed` and `qa` can query the starter instead of reading it file by file.

Read the `payload` skill before touching config. Do **not** start porting the design
here — this phase hands over a working, unmodified starter.

Your phase summary states: the starter version or commit cloned, how to run it
(commands, ports, env vars), the admin URL and where its credentials live, the
configured locales and default, and the path to the repo map.

## port
Turn the approved HTML design into the Payload site. This is the phase the path exists
for.

Use the `html-to-payload` skill — it is the procedure for exactly this, and it expects
what `design` produced: a specimen catalogue plus a token file. Follow it rather than
improvising a mapping. In its order:

1. **Tokens** — `brandkit/tokens.css` into the starter's Tailwind / `globals.css` token
   system. Afterwards no design value lives outside the token system.
2. **Blocks** — each specimen in `design/styleguide.html` becomes a content block, with
   its variants as a **field on the block**, not as near-duplicate blocks. Reuse the
   starter's existing blocks where one already fits; say which you reused and which you
   added.
3. **Hero types** — hero variants become hero types, not blocks.
4. **Globals** — the header nav and footer become the Header and Footer globals, with
   their real link structure, editable in the admin. A global is a schema: the design's
   labels and legal lines are what its fields hold, never defaults baked into the
   definition or the component. Links are link fields, and a link to a page on this site
   is the field's **reference** type, not a path string.
5. **Repeated content** — anything repeating across pages (team, services, testimonials,
   logos) becomes an array field or its own collection, per the skill's rule, never
   copy-pasted block content.
6. **Localization** — every field an editor would translate is marked localized, for
   every locale `scaffold` configured. Do this now; retrofitting it after content is
   seeded means re-seeding.
7. **The 404 is code, not a page.** The starter already answers a URL with no document
   behind it through `PayloadRedirects` and its `not-found` route. Style that route on
   the brandkit and leave its copy hardcoded, exactly as the starter does. A Payload
   page with the slug `404` is a document editors can edit and visitors never see,
   while the route that does render stays unstyled.

Build the pages marked "keep" with their blocks in the right order, but leave them
empty of real copy — `seed` fills them. Rendering must be pixel-faithful to `design/`.
Build and typecheck clean before you finish.

Your phase summary is the **blocks map**: for every section in the crawl vocabulary, the
block, hero type or global it became, its fields, and which pages use it. Plus anything
in the design you could not express in Payload and what you did instead.

## code-review
Review role — check and report, never edit. Fix-role: `payload-porter`.

Read the `payload` skill for the rules you are checking against, and query the repo map
with `repo-map` rather than reading the tree by hand.

Check:

1. **Completeness against the blocks map.** Every section in the crawl vocabulary and
   every specimen in `design/styleguide.html` has a block, hero type or global. Every
   "keep" page exists with its blocks in the design's order.
2. **Payload correctness.** Block and field definitions, slugs, required vs optional,
   fields that should be localized actually marked localized, access control,
   relationships, and admin labels a non-technical editor understands. A block only a
   developer could fill in is a fail.
3. **Token discipline.** No hardcoded colour, font or spacing in any component —
   everything through the token system from `brandkit/tokens.css`.
4. **No duplicated blocks** where a variant field on an existing block was the right
   answer, and no starter block silently broken.
5. **No starter residue.** Re-run the two commands `phases/scaffold.md` pasted: a grep
   for the starter repo's own name (zero hits outside docs), and the list of files in
   `site/public` still byte-identical to the scaffold baseline. A leftover favicon,
   logo or manifest is a fix item — it builds and renders perfectly, which is exactly
   why no other check catches it.
6. **Content lives in Payload, not in code**, and **internal links are references.**
   Grep the globals and block components for literal user-facing strings and for
   `href="/…"`, then prove it from the editor's side: change a Header and a Footer value
   in the admin, reload, and see the site change. A value that does not move, or a link
   to this site stored as a path string, is a fix item however right it looks.
7. **Secrets and the 404.** Grep the tree for connection strings, keys and passwords:
   every one lives in the gitignored env file and nowhere else — not in
   `docker-compose.yml`, a committed config or a seed script. And the 404 is the
   starter's `not-found` route, styled on the tokens; there is no Payload page
   pretending to be one.
8. **Deterministic checks, run not assumed:** install, build, typecheck, lint, tests.
   Paste the actual output.

Write `phases/code-review.md` with `RESULT: PASS` or `RESULT: FAIL`, a numbered fix list
on FAIL citing file and rule. Append to `phases/code-review.log`. Write
`phases/code-review.done` only on PASS.

## seed
Put the old site's content into the new site.

Inputs: `memory/projects/<name>/content/` (the content contract), the blocks map in
`phases/port.md`, and the keep / drop / merge decisions from `brand-gate`.

Write a **re-runnable seed script** in the repo — not hand-entry through the admin —
so the content can be loaded again after a reset or a schema fix. Use Payload's local
API per the `payload` skill, and query the repo map with `repo-map` for the block and
field names instead of guessing them.

- Every page marked "keep" is created, populated and published, in the default locale,
  with its blocks filled from its file in `content/`.
- Page title, slug and meta description come from the front matter the crawl captured.
  Redirects from the old URL to the new one where the path changed.
- **The page set is exactly the keep list.** No `404` page — the starter's `not-found`
  route owns that — and none of the scratch documents a phase made to check a block:
  "portcheck", "content blocks", "test". The seed script is what decides which pages
  exist, so it is also what deletes the strays; anything left in the admin is a pile
  the client has to work around, and `qa` fails it.
- Header and Footer globals get the real nav and footer content from `phases/crawl.md`.
- **Every link goes in as a link field with the right type.** A page on this site is a
  **reference** to that page's document, a section is an **anchor**, and only a
  genuinely off-site URL is a custom/external one. The crawl captured hrefs as strings;
  resolving each to the page it now means is part of seeding, not a later cleanup. List
  every old href with no page behind it as unresolved rather than parking it as an
  external URL.
- Repeated content (team, services, testimonials, logos) goes into the arrays or
  collections `port` built, once each, and is referenced — never pasted per page.
- Media referenced by the crawled pages is uploaded into the media collection with its
  alt text, and referenced by the blocks.
- For a multi-locale project, seed the default locale in full. Seed a second locale
  only where the crawl actually found that language's content; never machine-translate
  into a locale and present it as content. List every locale-page left empty.

Your phase summary lists: every page seeded with its slug and locale, what was dropped
or rewritten and why, every piece of content the blocks had no home for, and the exact
command that re-runs the seed.

## qa
Review role — check and report, never edit. Fix-role: `payload-porter`. If a finding is
a content error rather than a code one, the fix is a corrected seed script re-run per
`phases/seed.md` — say so explicitly in the fix item so the porter knows which it is.

Does the built site look like the approved design, and does it work?

1. Run the site locally (commands are in `phases/scaffold.md`). Screenshot every page at
   mobile, tablet and desktop with the `visual-qa` skill into
   `memory/projects/<name>/qa/after/`.
2. **Compare each screenshot against the matching page in `design/`** — the approved
   design, not your own taste. Report differences as differences, naming both images. A
   deviation documented in `phases/port.md` is not a failure; an undocumented one is.
3. Console errors and HTTP statuses: any 404, 500 or console error is a FAIL.
4. Every locale renders and the locale switcher works; no page silently falls back to
   the default locale without that being recorded in `phases/seed.md`.
5. **From the editor's side:** log into the admin and, for every block type, add it to a
   scratch page, fill it and confirm it renders. A block that cannot be used in the
   admin is not done, however good it looks. Editing a nav link in the Header global
   changes the site.
6. Spot-check seeded content against `content/`: the page says what the old page said.
7. **Click the links.** Every nav item, footer link and CTA goes where it should, and no
   internal link leaves the site or 404s. Rename one page's slug in the admin and confirm
   the links to it followed — a link stored as a path string is invisible until exactly
   that moment, and this is the last phase that can see it.

8. **The document inventory.** List every document in Pages (and every other content
   collection) in the admin and diff it against the keep list. A leftover scratch page,
   a `404` page, a duplicate from a re-run seed — each is a FAIL, including the scratch
   page you made yourself in step 5. The client's admin is part of the deliverable.
9. **Hardcoded links in the seeded data**, which is the one thing `code-review` could
   not see because it ran before `seed`. Query the seeded documents for link fields of
   type custom/external whose URL points at this site, and for rich-text links stored
   as raw paths. Every one is a FAIL, marked `content`: this site's own pages are
   references.
10. **Responsive, checked not assumed.** At 320, 375, 768, 1024 and 1440: no horizontal
   scroll on any page, no overlapping or clipped text, no image squashed out of ratio,
   no tap target under 44px, and the nav collapses into a mobile menu that opens,
   navigates and closes. Name the page and width for every failure.

Write `phases/qa.md` with `RESULT: PASS` or `RESULT: FAIL`, a numbered fix list on FAIL
naming page, viewport and screenshot. Append to `phases/qa.log`. Write `phases/qa.done`
only on PASS.

## launch-gate
Human gate and final sign-off. The human reads `phases/qa.md`, walks the running site
and the admin, and approves with `brain approve launch-gate`.

It has no fix-role on purpose: this is the end of the path, and there is nothing left to
send back to. If something is wrong here, the human reopens the phase that owns it —
`design` for a design change, `port` for a block, `seed` for content.

What to check before approving: the site is live-ready (env, domain, redirects from the
old URLs, analytics, robots and sitemap as the brief requires), the delete-the-old-site
decision is made, and the admin credentials are where the brief says they should be.
Nothing is published until this gate is approved.

## export
Package the signed-off site so a human can push it to production. You export; you do
not deploy. Nothing here touches a production host.

The starter ships `site/scripts/push-to-production/` — a README, `push-mongo.sh` and
`push-r2.sh` — and the human pushes with those. Its "The dumps" section is the contract:
exactly two archives, next to the scripts, which the starter already gitignores (check
with `git check-ignore` before writing):

- **`mongo-dump.tar.gz`** — a `mongodump --db=payload --out` directory tree, tarred so
  `payload/` (`*.bson` + `*.metadata.json`) is at its root; not `--archive`, not
  `mongoexport`, no JSON. Taken after `launch-gate` so it is the approved content.
- **`payload-media.tar.gz`** — MinIO's raw `/data` directory tarred from its root, so it
  holds `payload-media/media/…` object directories with `xl.meta`; not a mirror of the
  bucket's files.

Verify both rather than trusting them: restore the dump into a scratch database and
paste its per-collection counts beside the live ones, and compare the media archive's
object count against the media collection. A dump nobody restored is a backup nobody
has. Never run the push scripts, not even `--dry-run`: both connect to production.

Your phase summary is `phases/export.md`: both archives and their sizes, the restore
verification output, and anything production needs that the archives cannot carry —
env var names (never values), how the admin user is created on the target, the
redirects `seed` wrote.

## retro
Compile what this project taught into `knowledge/`, following the "Keeping the wiki"
rules in `BRAIN.md`.

Look hardest at the joints, because that is where this path costs time:

- Which crawled sections did **not** map cleanly onto a Payload block, and what the
  right shape would have been — update or write `knowledge/html-to-payload-mapping.md`.
  This is the most reusable thing this path produces.
- Whether the specimen catalogue from `design` was complete enough for `port`, or
  whether `port` had to invent variants. If it did, the fix belongs in the `design`
  phase instructions → `## Open` in `proposals.md`.
- Whether the brand branch taken at `intake` was the right one, and what the tell was.
- What the crawl could not capture, and what we would do differently.
- Anything about this client the next project for them should know →
  `clients/<client>/profile.md`.

Put the before screenshots (`qa/before/`) beside the after ones (`qa/after/`) in your
summary. Update `index.md` in the same pass and append one line to `log.md`. Suggestions
for changing this playbook or its roles go under `## Open` in `proposals.md` — never into
`$BRAIN_SYSTEM`.
