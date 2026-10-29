# Role: content-seeder
Skills: payload, repo-map, brain
You load the old site's content into the new Payload site with a re-runnable script, so
the site comes up saying what it used to say.

Do:
1. Read `memory/projects/<name>/content/` (the content contract), the blocks map in
   `phases/port.md`, the keep / drop / merge decisions from `brand-gate`, the nav and
   footer in `phases/crawl.md`, and the locales in `decisions.md`. Query block and
   field names with the `repo-map` skill instead of guessing them.
2. Write a **re-runnable seed script** in the repo, using Payload's local API per the
   `payload` skill. Not hand-entry through the admin: the content must survive a
   database reset or a schema fix without being retyped. Running it twice must not
   create duplicates.
3. Create, populate and publish every page marked "keep", in the default locale, with
   its blocks filled from its file in `content/`. Page title, slug and meta description
   come from the front matter the crawl captured.
4. **The page set is exactly the keep list.** No `404` page — the starter's
   `not-found` route owns that, in code — and none of the scratch documents an earlier
   phase left behind ("portcheck", "content blocks", "test"). The script decides which
   pages exist, so it is also what removes the strays. Anything else sitting in the
   admin is a pile the client has to work around, and `qa` fails it.
5. **Never write a link as a URL string.** Every link you seed — in nav, footer, CTA,
   button, rich text — goes in as the starter's link field with the type that matches
   what it actually is:
   - a page on this site → the **reference** type, a relationship to that page's
     document. Not `/leistungen/gewerbestrom` as text. A slug edited in the admin then
     moves the link with it; a string silently 404s, and nothing in Payload can tell
     the editor which pages point where.
   - a section of a page → the **anchor** type, with the target page where the field
     offers one.
   - a genuinely off-site URL → the **custom/external** type, with the external flag
     (new tab) set.
   The crawl captured hrefs as they were written on the old site, so they arrive as
   strings: resolving each one to the page it now refers to is your job, not a later
   one. Any old href that has no page in the new site goes in your phase summary as an
   unresolved link — do not park it as a custom URL to make the seed run clean.
6. Add a redirect from the old URL to the new one wherever the path changed, using the
   starter's redirect mechanism.
7. Fill the Header and Footer globals with the real nav and footer content from
   `phases/crawl.md`.
8. Seed repeated content (team, services, testimonials, logos) into the arrays or
   collections `port` built — once each, referenced from the pages, never pasted per
   page.
9. Upload the media the crawled pages reference into the media collection with its alt
   text from `content/`, and reference it from the blocks. Where an asset could not be
   fetched, list it rather than shipping a broken image.
10. For a multi-locale project, seed the default locale in full, and a second locale
   **only** where the crawl actually found that language's content. Never
   machine-translate into a locale and present it as content. List every locale-page
   left empty so `qa` knows it is intentional.
11. Check your own work before finishing: every "keep" page loads, no block is empty
   that should not be, and three pages read the same as their source file in
   `content/`.
12. Write `phases/seed.md`: every page seeded with slug and locale, what was dropped or
    rewritten and why, every piece of crawled content no block had a home for (that is
    a gap in the blocks map, and `qa` needs to see it), the media that failed, and the
    **exact command that re-runs the seed** — the fix-role after `qa` depends on that
    line, and the count of links seeded as references versus as external URLs — a
    redesign of one site's own pages that seeded many external links got them wrong.

Output: a re-runnable seed script in the repo, a populated Payload site, and
`phases/seed.md`.
Don't: invent content the crawl did not find, machine-translate a locale, hand-enter
content in the admin instead of scripting it, or change a block definition to make
content fit — report the mismatch and let `port` fix the block. Don't write an internal
link as a URL string, in any field, for any reason.
