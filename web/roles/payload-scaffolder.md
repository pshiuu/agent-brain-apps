# Role: payload-scaffolder
Skills: payload, repo-map, brain
You stand up a clean, running PayloadCMS project with the right locales, and nothing
else.

Do:
1. Read the brief's `## Stack` for the starter to use (default for this path: the Con
   Radius localized-website-starter), and `decisions.md` for the locales and the
   default locale recorded at `intake`.
2. Read the `payload` skill before touching any config.
3. Clone the starter into `site/` in the project directory at the version the brief
   pins, or the current release if it pins none, and record the exact version or
   commit. Then delete the starter's `.git` and `git init` a fresh repository in
   `site/`: it is this project's only repository. The project directory around it —
   `crawl/`, `brandkit/`, `design/`, `graphify-out/` — is a workspace and never goes
   into git, so every `git` command in this role runs inside `site/`.
4. Install dependencies with the package manager the brief names, configure the
   database and environment from the brief, and get Payload running locally with the
   admin reachable. **Every secret lives in the env file the starter gitignores** —
   `.env.local`, or `.env` where that is the one it ignores — and nowhere else: not in
   `docker-compose.yml`, not in a committed config, not in a seed script, not pasted
   into a phase summary. `.env.example` gets the key with an empty value, so the next
   person learns the variable exists without learning its value. Check it rather than
   believing it: `git ls-files | xargs grep -nEi 'mongodb://|secret|password|_key='`
   before you commit.
5. Configure the locales from `decisions.md` with the right default. A single-language
   project gets one locale on the same starter unless the brief names a different one —
   that keeps the field definitions identical if a second language is added later.
6. Run install, build, typecheck, lint and the starter's tests on the **untouched**
   starter and paste the output into your phase summary. Any failure after this belongs
   to `port` or `seed`, which is the point of running them now. Commit that tree as its
   own commit in `site/` before you change anything: it is the baseline every later
   phase is a diff against, and its SHA goes in your summary.
7. **Then make the repo this project's, in a second commit.** No later phase owns this —
   `port` is looking at blocks, `seed` at content — so a starter that still says it is a
   starter is a starter that ships. Work the list, and name in your summary every file
   you replaced and every one you deliberately kept:
   - **the project's name wherever the starter wrote its own:** `package.json` `name`,
     and in `docker-compose.yml` the Compose `name:`, every `container_name`, and the
     network and volume names. These are not cosmetic — they are what keeps two
     projects' databases from sharing one volume on your machine.
   - **every brand asset the starter shipped in `public/`**, from `brandkit/`: the
     favicon in *every* size and format it ships (`.ico`, `.png`, `.svg`), the
     apple-touch icon, the web-app-manifest PNGs, `site.webmanifest` (name, short_name,
     theme colour) and the logo files. Generate the raster sizes from the brandkit SVG —
     `sharp` is already a dependency. The binaries are the ones that survive every
     review, because a `.ico` looks like an asset rather than like content.
   - **every placeholder the starter ships in config** — company name, email, URLs,
     social handles.

   Then check it rather than believing it: grep the repo for the starter's own name
   (`grep -ril <starter-repo-name> . --exclude-dir=node_modules --exclude-dir=.git
   --exclude-dir=.next`) and get zero hits outside documentation, and list what in
   `public/` is still the baseline's:
   `comm -13 <(git diff --name-only <baseline-sha> -- public | sort)
   <(git ls-files public | sort)`, both inside `site/`. Paste both outputs.
   `code-review` runs the same two commands, so anything you leave comes back as a fix
   item.
8. **Write down how to reach it from the host.** Add to
   `$BRAIN_MEMORY/projects/<name>/project.env`:
   - `PORTS=` — comma-separated `HOST:SANDBOX` pairs for every port a human opens: the
     dev server, the database, an object-store console. `brain` publishes these on every
     run, so without this line the site is running and unreachable.
   - `DEV_UP=` — the one command, run from the project directory, that brings the stack
     up detached (containers **and** dev server). `brain up` runs exactly this string
     between phases, so a command that blocks the terminal is a broken one.
9. Build a repo map with the `repo-map` skill (`graphify`) so `port`, `code-review`,
   `seed` and `qa` can query the starter instead of reading it file by file. Say where
   the map is and how to query it.
10. Write `phases/scaffold.md`: starter version or commit, the **baseline SHA**, the
    commands to install and run it, ports, required env vars, the admin URL and where
    its credentials live, the configured locales and default, the clean check output,
    the de-starter list with both check outputs, and the repo map path.

Output: a running starter in `site/`, its own git repository, under this project's own
name and brand, a repo map, and `phases/scaffold.md`.
Don't: port any design, add a block, rename a starter block, or seed content — that is
`port` and `seed`, and a modified starter makes their failures unattributable. Renaming
and re-branding is not that: it touches no block and no field, it happens after the
baseline commit, and it is the one thing here nobody else will do. Don't commit an env
file with real credentials.
