# Brief

## Goal
<!-- What should exist when this is done? One paragraph.
     For this path it is usually: the site at <old URL>, rebuilt as a PayloadCMS site
     with a new design and its existing content, editable by <who> without a developer. -->

## Context
<!-- Client, audience, the existing site and who owns it, and anything that explains
     why it is being redesigned. Links. -->

### The existing site
<!-- URL(s) to crawl, including staging or other-language variants.
     Anything that must NOT be crawled (member area, shop, admin). -->
- URL:
- Also crawl:
- Do not crawl:

### Brand source
<!-- Exactly one. This decides the whole `brand` phase; `intake` will ask if it is blank.
     extract              — build the brandkit from the existing site's own colours and type
     fresh                — create a new brand from scratch
     existing guidelines  — a brand book / logos / fonts exist; drop them into this
                            project's Sources tab (memory/projects/<name>/sources/)
     If "fresh": what should it feel like, and which references do you admire or reject? -->
- 

### Languages
<!-- Which locales the new site ships with, and which is the default.
     "Single language: de" is a valid answer. This decides how `scaffold` configures
     the starter and whether `seed` fills a second locale. -->
- 

## Stack
<!-- This project's languages, frameworks, package manager, database, hosting,
     and the versions to pin. The stack belongs to the project, not to the brain:
     whatever is written here beats the defaults in memory/preferences.md.
     Leave Starter blank and this path uses its own: the two Con Radius starters in
     the playbook's playbook.env (PayloadCMS + Next.js + Tailwind), localized or
     single-language, picked from the Languages answer above. The `html-to-payload`
     skill is written against the localized one. Name a different starter here and
     the brief wins.
     Working in an existing repo? Write "as in the repo" and the agent reads it. -->
- Starter:
- Database:
- Hosting:
- Package manager:

## Requirements
<!-- Pages that must exist, features the old site has that must survive (forms, search,
     newsletter, shop), SEO obligations (redirects from old URLs, sitemap), and anything
     legally required (imprint, privacy, cookie banner, accessibility level). -->
- 

## Out of scope
<!-- What is explicitly not being rebuilt: a shop, a member area, a blog backlog,
     the mobile app. Name it, or the crawl will find it and someone will build it. -->
- 

## Constraints
<!-- Deadlines, budget, languages, compliance, brand rules that cannot be broken,
     anything not negotiable. -->
- 

## Done means
<!-- How we know it's finished. Concrete and checkable. For example:
     every page marked "keep" is live with its content, every block is fillable in the
     admin, all locales render, old URLs redirect, qa passes, launch-gate approved. -->
- 
