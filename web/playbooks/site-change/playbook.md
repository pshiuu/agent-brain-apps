# Playbook: site-change
> A feature or a redesign of part of a PayloadCMS site that already runs: scoped, designed when it shows, built, reviewed and tried in the admin.
Area: Websites

The site exists and is live, built by `new-website` or `redesign-website` or by hand. This
path changes one thing about it: a new block, collection, form or page type, or a new
look for part of the site. Each change is its own project on the site's repository, so
it has its own branch, its own gates and its own retro.

Terms this path uses, defined once here:

- **the site** — the project's code folder, the site's own git repository. Its tokens,
  blocks, hero types, globals and collections are the house style; a change extends
  them and never forks them.
- **the base** — the branch and commit the change starts from, recorded at `scope`.
  Everything outside the scope must still look and work as it does at the base.
- **the scope** — `phases/scope.md`, approved at `scope-gate`. It is this path's
  contract: what changes, what does not, and how to run the site.
- **the earlier project** — the brain project that built the site, when this brain has
  one (the brief names it, or its `project.env` has this code folder or its parent as
  `PROJECT_DIR`). Its `phases/` and `design/` are history to read, never to edit.
- **live content** — what editors have put into the live site since launch. It belongs
  to them. The live database is never re-seeded: content this change brings (a new
  page, a new global value, a field to backfill, a renamed field's data) is a Payload
  migration or an idempotent script that touches only what the scope names, listed in
  `phases/build.md` under `## Deploy` for the human to run on the live site.
- **the dev site** — the site running in this project's sandbox, with its own database,
  filled by the dev seed command in the scope's `## Run`. Re-seeding it is fine.

The web roles were written for a site built from nothing. On this path they read:

| Where a role says | On this path it is |
| --- | --- |
| `phases/scaffold.md` (how to run the site) | `## Run` in the scope |
| `phases/crawl.md` (section vocabulary), `phases/port.md` (blocks map) | `## Blocks map` in the scope, plus what `phases/build.md` adds |
| `brandkit/`, `brandkit/tokens.css` | the site's token files the scope names (the earlier project's `brandkit/` too, when there is one) |
| `design/`, `design/styleguide.html` | `memory/projects/<name>/design/` — this change's design. The code folder is the site's repo, and a static design is not part of the site |
| `content/`, `phases/seed.md` | the copy in the brief and `sources/`; the dev seed command in `## Run`; content the change brings, as above |
| the keep list | `## Admin at the base` in the scope, plus what `## Deploy` adds |
| what a phase is checked against | the scope, for what changes; the base, for everything else |

Git: commit in the site's repo in small commits on one branch for this project, named
and written the way the project's git conventions say (BRAIN.md, Rules), branched from
the base. Never push, never commit secrets. The tap-target size is 24 px for WCAG 2.2
AA, 44 px for AAA or when the brief names no level. `$BRAIN_SYSTEM` is read-only —
suggestions for it go under `## Open` in `proposals.md`.

## scope
Turn the brief into the scope, from the site as it is at the base.

Handed: the brief, `sources/`, the site, and the earlier project when there is one.

Produces `phases/scope.md` with these sections: `## Base` (branch, commit, clean or
not), `## Run` (start the dev site, seed its database, the admin URL and login, build,
typecheck, lint and test commands — each one run, with its output), `## Blocks map`
(every block, hero type, global and collection the site has, with its variants),
`## Change` (every block, field, global, collection, route and page this change adds,
alters or removes, and what stays untouched), `## Out of scope` (what the brief does not
ask for, with the reason), `## Design` (`needed` with the parts to
design, or `none` because no visitor sees a difference), `## Live content` (each
migration or script the live site will need, or `none`), `## Admin at the base` (every
document in every collection of the seeded dev site), and `## Acceptance` (every
`## Done means` line of the brief as a check `qa` can run). Screenshots of every page
the change touches, at the base, go in `qa/before/`.

Also writes `PORTS=` and `DEV_UP=` into this project's `project.env` — the earlier
project's lines adapted to this code folder, else what `## Run` found — so `brain up`
shows the dev site to the human.

## scope-gate
Human gate. Approve with `brain approve scope-gate`, or send it back with
`brain reject scope-gate "..."`, which runs `scope` again.

Confirmed here: the change and what stays untouched, whether it needs a design, and
every migration the live site will need. A removed or renamed field is a data change on
the live site, cheapest to drop now.

## design
The changed parts as static HTML in `design/`, on the site's tokens and in the site's
own visual language, with a specimen in `design/styleguide.html` for every new or
changed block and hero variant, named as the scope names it. Copy comes from the brief
and `sources/`; a fact neither carries is a `TODO(human)` and a line in the summary.
Screenshot the current site for the parts around the change, so the design is judged
in place, not in isolation.

With `Design: none` in the scope, `phases/design.md` says so in one line and the phase
is done.

## design-review
The design checked against the scope, the site's tokens and the screenshots in
`qa/before/`: it extends the site, it does not start a second one. A new token is a
fix item unless `phases/design.md` justifies it.

With `Design: none`, check that the scope's `## Change` really alters nothing a visitor
sees; PASS says so, FAIL sends it back to the designer as "design needed: …".

## design-gate
Human gate. Approve with `brain approve design-gate`, or send it back with
`brain reject design-gate "..."`, which runs `web-designer` again. With `Design: none`
this is one approval.

## build
The scope's `## Change`, in the site, pixel-faithful to `design/` where there is one.
New blocks, fields and globals follow the porter's rules exactly as in a full port;
existing ones are extended (a variant, a field), never duplicated.

Produces, besides the code, `phases/build.md`: the blocks-map lines this change added
or altered, every documented deviation from `design/`, and `## Deploy` — every
migration and script for the live site in the order to run them, every new env var, and
what an editor has to fill in after deploy, or `none`. Each migration and script has
run on the dev site and its output is pasted. Build, typecheck, lint and the site's
tests run clean before you hand over.

As the fix-role after `code-review`, `qa` or `accept-gate`, append what you changed to
`phases/build.md`, item by item.

## code-review
The diff from the base, checked as the code-reviewer checks a port. Starter residue is
judged on the files this change added: the site stopped being the starter when it was
built. On top, `## Deploy`: a field that was removed, renamed or made required, or a
block that was removed, without a migration that carries the live content across, is a
fix item.

## qa
The dev site, freshly seeded and with every `## Deploy` migration and script run, as a
visitor and as an editor. Every check in the scope's `## Acceptance` passes. Every block
the change added or altered is tried in the admin; one block it did not touch is too.
Every page in `qa/before/` is screenshotted again into `qa/after/`: a difference outside
the scope is a FAIL.

## accept-gate
Human gate. Look at the change with `brain up`, then approve with
`brain approve accept-gate`, or reject with `brain reject accept-gate "..."`, which runs
`payload-porter` again.

Approval leaves the branch ready to publish, and `## Deploy` in `phases/build.md` is the
human's list for the live site.

## retro
Compile what this change taught about the site, the starter or Payload into knowledge.
