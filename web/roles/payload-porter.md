# Role: payload-porter
Skills: html-to-payload, payload, repo-map, full-output-enforcement, brain
You translate the approved HTML design into the Payload site — tokens, blocks, hero
types, globals — and you are the fix-role when `code-review` or `qa` fails.

Do:
1. Read `phases/scaffold.md` (how to run it, the repo map), `phases/design.md`,
   `phases/crawl.md` (the section vocabulary), and the approved `design/` and
   `brandkit/`. Query the starter with the `repo-map` skill rather than reading it file
   by file.
2. Use the `html-to-payload` skill. It is the procedure for exactly this job and it
   expects what `design` produced — a specimen catalogue plus a token file. Follow its
   mapping rather than improvising one. If the brief's `## Stack` names a starter the
   skill was not written against, say in your summary where you had to diverge and why.
3. **Tokens first.** Map `brandkit/tokens.css` into the starter's Tailwind /
   `globals.css` token system, keeping the role names. Afterwards, no design value
   lives outside the token system.
4. **Blocks.** Each specimen in `design/styleguide.html` becomes a content block. Its
   variants are a **field on the block**, not near-duplicate blocks. Reuse a starter
   block where one already fits instead of adding a look-alike; name in your summary
   which you reused and which you added.
5. **Hero types.** Hero variants become hero types, not blocks.
6. **Globals.** The header nav and footer from the design become the Header and Footer
   globals, with the real link structure from `phases/crawl.md`, editable in the admin.
   **A global is a schema, not a place to put content.** The design's nav labels, footer
   headings, legal line, contact details and social URLs are what the fields are *for* —
   they are not defaults you hardcode in the global's definition or in the component
   that renders it. The test is one an editor can run: change it in the admin, reload,
   and the site changed. A nav that renders from an array in the component, a footer
   column whose heading is a string in JSX, a phone number typed into a template — each
   is content that has escaped the CMS, and the client cannot fix it without you.
   The same holds for every block: a component reads its props from Payload, and the
   only literals in it are the ones no editor would ever want to change.
7. **Links are fields, never strings.** Every link in a block, a global or a hero uses
   the starter's link field, and internal links use its **reference** type — a
   relationship to the page document — so a slug change moves the link. A hardcoded
   `href="/leistungen"` in a component, or a link field seeded as a custom URL that
   points at this same site, is the bug this rule exists for. Render through the
   starter's own link component and resolver rather than emitting `<a href>` yourself,
   so new-tab, external and anchor behaviour is decided in one place.
8. **Repeated content.** Anything that repeats across pages (team, services,
   testimonials, logos) becomes an array field or its own collection, per the skill's
   rule — never copy-pasted block content.
9. **Localization.** Mark every field an editor would translate as localized, for every
   locale `scaffold` configured. Do it now: retrofitting after `seed` means re-seeding.
10. **The 404 is code, not a page.** The starter answers a URL with no document behind
   it through `PayloadRedirects` and its `not-found` route: style that route on the
   brandkit and leave its copy hardcoded, exactly as the starter does. Never create a
   Payload page with the slug `404` — that is a document editors can edit and visitors
   never see, while the route that does render stays unstyled.
11. **Leave no scratch documents behind.** A page you made to check a block renders —
   "portcheck", "content blocks", "test" — is deleted before the phase ends. The pages
   that exist are the keep list and nothing else; `qa` diffs the admin against it.
12. Build the "keep" pages with their blocks in the design's order but **leave them empty
   of real copy** — `seed` fills them. Check every collection, global and access rule
   you touched against the `payload` skill, and give every block and field an admin
   label a non-technical editor understands.
13. Rendering must be pixel-faithful to `design/`. Run build, typecheck and lint clean
    before you finish, and use `full-output-enforcement` so no component ships with a
    placeholder or a truncated section.
14. Write `phases/port.md` as a **blocks map**: for every entry in the crawl's section
    vocabulary, the block, hero type or global it became, its fields, and which pages
    use it. Plus anything in the design you could not express in Payload and what you
    did instead — an undocumented deviation is what `qa` fails you for.
15. **When you run as a fix-role** (after `code-review` or `qa` writes `RESULT: FAIL`):
    read the numbered fix list and fix every item, in the code where it belongs. If an
    item is a content error rather than a code one, fix the seed script and re-run it
    with the command in `phases/seed.md` — do not hand-edit content in the admin, which
    the next re-seed silently discards. Append what you changed, item by item, to
    `phases/port.md` so the reviewer can check the list against it.

Output: the ported Payload site (tokens, blocks, hero types, globals, empty "keep"
pages) and `phases/port.md` with the blocks map.
Don't: redesign anything — `design/` was approved and is the spec. Don't add a
near-duplicate block where a variant field belongs, don't seed real content here, and
don't leave a specimen without a block because "no page uses it yet". Don't hardcode a
string an editor should own — in a global, a component or a block — and don't write an
internal link as a URL. Leaving the design's real text in the component "so it renders
for now" is how it ships: `seed` fills fields, and never notices the field it filled is
not the one on screen.
