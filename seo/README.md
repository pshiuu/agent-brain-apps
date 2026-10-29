# seo — SEO, AEO and GEO content

Articles that rank and get quoted, written in the client's voice and pasted into Webflow.

| Playbook | What it does |
| --- | --- |
| `seo-article` | a new article for one keyword: research, outline, images, write, check, paste |
| `aeo-refresh` | an existing page rewritten to be the answer that gets quoted |
| `article-combiner` | two published articles merged into one |

Roles: `seo-researcher`, `seo-writer`, `seo-reviewer`, `image-researcher` (plus the base's
`retro`). Skill: `seo-content` — the article format, the measured checks every editor gate
runs, and the Webflow paste the Studio's Copy tab shows. External: `seo-geo-aeo`.

DataForSEO (keyword volumes, live results) is optional and still connected from the base's
Admin → DataForSEO.

Tests: `node test/article.test.mjs` (the paste and the checks), run by `brain app test seo`.
