# agent-brain-apps

The apps for [agent-brain](https://github.com/pshiuu): one folder per app. An app is a
domain packaged for the brain — its roles, playbooks, skills, Studio pages and commands —
that installs onto the base and comes out again cleanly.

```
seo/          SEO, AEO and GEO content (seo-article, aeo-refresh, article-combiner)
web/          websites: redesign-website, new-website (Payload)
academy/      theses and papers (brain academy)
clients/      a profile per client that every project for them reuses
github/       how agents branch and commit, per team and per project; publish with your own login
idea/         a thought before it is a project: one line, a conversation you resume, a living note (brain idea)
```

The full contract is the brain's `system/skills/app-format/SKILL.md`; playbooks and roles
have their own (`playbook-format`, `role-format`). This README is the walkthrough; when
the two disagree, the skill wins.

## Install

From a brain (its `system/brain.conf` names this repo as `APPS_SOURCE`):

```bash
brain app install seo        # copies seo/ to system/apps/seo/ after brain app check passes
brain app                    # what is installed, and from which commit
brain app update seo         # three-way merge: local changes survive
brain app remove seo         # what the projects learned stays in memory/
```

Or from the Studio: Admin → Apps.

## One app

```
seo/
  app.conf              manifest: name, label, version, brain >= N, requires, settings…
  README.md             its page in the Studio — write it for the person deciding to install
  roles.conf            this app's roles: role engine model [effort]
  roles/<role>.md       their instructions
  playbooks/<name>/     phases, playbook.md, brief.md, inputs, contracts/
  skills/<name>/        its own skills, each with a SKILL.md
  skills.list           external skills it pulls in: <repo> [skill ...]
  knowledge/*.md        read-only starter knowledge
  evals/<name>/         a playbook run for real on a fixed input
  test/*.sh             brain app test <name> runs these
  cli.sh                host commands: brain <name> <verb>
  ui/app.json           project tabs the Studio draws for it
  ui/main.js            whole Studio pages of its own (installing asks for trust)
```

Only `app.conf` is required. An app may be just roles and skills other apps build on.

## Creating an app

### 1. Folder and manifest

```bash
mkdir -p ~/agent-brain-apps/podcast && cd ~/agent-brain-apps/podcast
```

`app.conf` — one `key value` per line, read with awk, never sourced:

```
name        podcast                 must equal the folder name
label       Podcasts
description Show notes and episode pages from a recording's transcript.
icon        microphone              a Phosphor icon name
version     0.1.0
brain       >= 2
```

Optional lines (each may repeat):

```
requires  clients                                   other apps that must be installed
mcp       <name> <https-url>                        an MCP server its agents get
secret    <name> basic|bearer <check-url|-> <label> the key for that mcp server
setting   <key> toggle on|off <label>               written to $BRAIN_SYSTEM/config/<name>.conf
setting   <key> choice a,b,c <label>                first option is the default
setting   <key> text <default> <label>
allow     <host>[,<host>...]                        hosts its sandboxes may reach
kind      <kind>                                    a workspace kind it owns (needs cli.sh)
```

The agent never sees a secret: `brain watch` stores it and the server is registered with
it. A skill that reads a setting says its default, because the config file names only
what the human changed. See `seo/app.conf` for mcp, secret and settings together.

### 2. Names

Names are global across the base and every app, and never override each other — install
refuses a clash. Prefix roles, playbooks and skills with the app's domain:
`podcast-writer`, not `writer`.

### 3. Roles

A role is two halves, and both must live in the app:

`roles.conf`
```
# role              engine   model    [effort]
podcast-writer      claude   opus     medium
podcast-reviewer    claude   opus     medium
```

`roles/podcast-writer.md`
```markdown
# Role: podcast-writer
Skills: podcast-notes, brain
You write the show notes from the transcript, in the show's voice.

Do:
1. Read the brief and the transcript under `## Transcript`.
2. Invoke the `podcast-notes` skill before writing a line …
```

Every skill on the `Skills:` line must be declared by this app (`skills/` or
`skills.list`) or the base; `web/test/skills.sh` is a test that checks exactly that and
can be copied as is. The `role-format` skill has the rest: how to write steps, which
engine to pick.

### 4. Playbooks

`playbooks/podcast-notes/`:

`phases` — the pipeline, one phase per line, in order:
```
# phase        role               fix-role (who fixes when this review FAILs)
draft          podcast-writer
review         podcast-reviewer   podcast-writer
final-gate     human              podcast-writer
retro          retro
```

A third column makes a phase a review: on `RESULT: FAIL` the fix-role runs, then the
review again. Give every `human` gate a fix-role too, or `brain reject` can't send it
back. Comments are whole lines only — a `#` after a role is read as the fix-role.

- `playbook.md` — `# Playbook: <name>`, a `> one-line summary`, the path's vocabulary
  defined once, then one `## <phase>` section per phase saying what and where (the role
  says how).
- `brief.md` — the headings the human fills in, one `## <label>` per project input.
- `inputs` (optional) — the Studio's form instead of a blank brief:
  ```
  # input        type        per      need  label
  transcript     files       project  yes   Transcript
  show           url         client   yes   Show website
  ```
  Types: `text longtext url urls number files choice:a,b`. `client` inputs are asked once
  per client and kept in its profile (with the clients app; without it, every project).
- `contracts/<phase>` (optional) — a mechanical check the phase must pass, run again
  after every fix: `input memory:<path>` lines and `check <seconds> <command>`. See
  `seo/playbooks/seo-article/contracts/editor-check`.
- `seo/evals/` — the same playbook run on a fixed brief with a `check.sh` rubric:
  `brain eval run <name>`. Costs model money, so run it in a brain meant for trying
  things, not the one you work in.

### 5. Skills

`skills/<name>/SKILL.md` with a `name` and a `description` in front matter, plus any
scripts next to it. Scripts reach their own folder at run time through
`$BRAIN_SYSTEM/apps/<app>/skills/<name>/` — `seo/skills/seo-content/article.mjs` is the
example. External skills go in `skills.list` instead of being copied in, unless you need
to pin or change them (then copy the folder and keep its `LICENSE` and an `ORIGIN` file,
as `web/skills/` does).

## Integrating with the Studio

There are two levels. Use the first when it is enough.

### Project tabs: `ui/app.json`

A tab on the project page using one of the cockpit's own views, shown when a file exists:

```json
{
  "projectTabs": [
    { "id": "article", "label": "Copy", "icon": "copy", "view": "article", "when": "memory:content/article.md", "studio": true }
  ]
}
```

- `view` is one of the cockpit's: `article`, `design`, `brandkit` (`brain app check`
  refuses anything else). A new view is a change to the brain, not to an app.
- `when` is `memory:<path>` (in `memory/projects/<p>/`) or `code:<path>` (in the
  project's code folder).

No code, no trust prompt. `seo/ui/app.json` and `web/ui/app.json` are the examples.

### Pages of its own: `ui/main.js`

An ES module the Studio imports from `/apps/<name>/main.js`. Its default export gets the
kit once:

```js
export default function podcast (k) {
  const { $, frame, head, card, pad, table, td, link } = k

  function episodesView () {
    const rows = k.state.projects.filter(p => p.playbook === 'podcast-notes')
      .map(p => { const r = $('tr'); r.append(td('', link(`#/project/${p.name}`, 't', p.name))); return r })
    return frame([['Podcasts', '', 'microphone']], [], head('Episodes'),
      card('All episodes', '', null, table([['Episode', '']], rows, 'No episodes yet.')))
  }

  k.route('podcast', () => episodesView(), () => 'podcast')
  k.nav({ label: 'Podcasts', items: () => [{ href: '#/podcast', label: 'Episodes', icon: 'microphone', key: 'podcast' }] })
}
```

Add `ui/package.json` with `{ "type": "module" }` so node tests can import it.

What the kit gives you:

- `route(key, fn, active?)` — `#/<key>/<a>/<b>/<c>` renders `fn(a, b, c)`. The Studio's
  own keys are taken.
- `nav({ label, items })` — a sidebar group; `items()` runs on every render.
- `state`, `refresh()`, `render()` — the live `/api/state`; reload it; redraw.
- `read(project, paths, where)` — files from `work` (the project's code folder), `memory`
  (its memory folder) or `app` (your app's folder, project `null`).
- `request(project, file, …)` / `create(name, files)` — stage work for `brain watch` to
  pick up through your `cli.sh` (below). The page never runs anything itself.
- `frame head card pad table td rowLink empty note toast keep link btn withIcon tagOf
  md icon …` — the Studio's building blocks. Use them so your pages look like the rest;
  `api upload inputsForm projectTable status …` when building on the Studio's own pages,
  as `clients/ui/main.js` does.

Rules:

- The cockpit runs no app code on its server. It serves `ui/` as files; the module runs
  in the browser with every API the Studio has — which is why installing asks for trust.
  Don't fetch third-party scripts from it.
- Keep parsing in pure functions that take a `read`, and test them in node against the
  cockpit's real `appRead` — `academy/test/ui.test.mjs` shows how.
- `academy/ui/main.js` is the full example (its own pages, staged requests, a New form);
  `clients/ui/main.js` is the short one.

## Brain commands: `cli.sh`

An app that does more than run playbooks adds verbs to the launcher: `brain <name> <verb>`.
The launcher sources `cli.sh` when needed and calls these by name:

| Function | Called |
| --- | --- |
| `cmd_<name>` | `brain <name> <verb> [args]` — required |
| `<name>_watch` | every `brain watch` tick: pick up what the Studio staged, start queued runs |
| `<name>_studio_new <slug> <stage-dir>` | the Studio's New form for the app's `kind`. Non-zero leaves `<stage-dir>/log` as the error |

```bash
# brain podcast — the podcast app's host verbs. bin/brain sources this file for
# `brain podcast <verb>` (cmd_podcast). Everything it defines starts with podcast_.
#
#   brain podcast transcribe <audio>   the audio's transcript into inbox/

cmd_podcast() {
  local verb="${1:-}"; [ $# -gt 0 ] && shift
  case "$verb" in
    transcribe) podcast_transcribe "$@" ;;
    *) die "usage: brain podcast transcribe <audio>" ;;
  esac
}

podcast_transcribe() { # audio
  [ -f "${1:-}" ] || die "usage: brain podcast transcribe <audio>"
  PROJECT="$(project_name)"
  info "transcribing $1 for $PROJECT"
  # …
}
```

The rules `brain app check` enforces:

- Define `cmd_<name>`, and nothing that doesn't start with `cmd_<name>` or `<name>_`.
  Anything else could replace a launcher function.
- Call only the launcher's documented helpers: `launch`, `role_cfg`, `sandbox_name`,
  `project_name`, `slug`, `fill_brief`, `interactive`, `ask`, `info`, `die`, `terminal`,
  `running_projects`, `sbx`. Read only `BRAIN SYS MEM DEV PROJECT PDIR PHASE_TIMEOUT
  MAX_PARALLEL QUEUED`. Everything else changes without notice.
- To run one of your roles in a sandbox: `read -r engine model effort <<<"$(role_cfg podcast-writer)"`,
  then `launch "$engine" "$model" "$effort" "$prompt" podcast-writer`.
  `academy_run` in `academy/cli.sh` is the worked example, with a done file and a timeout.
- A project that isn't a playbook run belongs to the app through `kind`: its
  `memory/projects/<p>/project.env` says `KIND=<kind>`, the playbook commands refuse it,
  and the Studio's project list leaves it out. Run markers are
  `memory/projects/<p>/.<name>-running`.
- Commands that ask questions check `interactive` first and `die` with the non-interactive
  way, since the Studio and `brain watch` run without a terminal.

## Developing one, with the brain

Work in this repo and install from the folder, without pushing:

```bash
brain app check ~/agent-brain-apps/podcast            # until it passes
brain app install podcast --from ~/agent-brain-apps podcast
brain app test podcast
brain new                                             # start a project on its playbook
```

`brain app check` refuses: a missing or mismatched `app.conf`, an unmet `brain >=` or
`requires`, a role with a half outside the app, a skill folder without `SKILL.md`, a
playbook that fails `brain playbook check`, a name another root defines, a bad `cli.sh`,
malformed `mcp`/`secret`/`setting`/`allow` lines, an unknown project-tab view.

Have an agent write the parts. Open a session in this repo and point it at the format
skills — e.g. "write a playbook `podcast-notes` in `podcast/` per the brain's
`playbook-format` and `role-format` skills, then run `brain app check podcast/`". The
check is its loop.

Let the brain improve it from real runs. An installed app exists three times:

| Copy | Changed by | Where |
| --- | --- | --- |
| as published | you, by pushing here | this repo; `system/apps.lock` pins the commit |
| as this brain runs it | `brain evolve`, `brain playbook evolve`, Adjust playbook, Roles | `system/apps/<name>/` |
| as installed, untouched | nobody | `system/apps/.base/<name>/` |

Run projects, then `brain playbook analyse <name>` files proposals from them and
`brain playbook evolve <name>` applies the ones you accept — into this brain's copy only.
To bring a change back here:

```bash
brain app diff podcast              # what this brain changed
brain app promote podcast [file]    # merges it into APPS_DEV (system/brain.conf) — this checkout
cd ~/agent-brain-apps && git diff   # read it, commit, push
```

`brain app revert podcast [file]` drops a local change instead.

## Tests

`test/*.sh` are run by `brain app test <name>` with `BRAIN` set to the brain repo.
Source its harness for assertions and a disposable brain:

```bash
#!/usr/bin/env bash
APP="$(cd "$(dirname "$0")/.." && pwd)"
source "$BRAIN/test/lib.sh"         # fake_brain, is, has, yes, no, finish
is "$(grep -c . "$APP/playbooks/podcast-notes/phases")" "5" "phases lines"
finish
```

A node test is a two-line `.sh` that `exec node` on a `.test.mjs` (`seo/test/article.sh`).
Tests are free; evals run real models — keep them apart.

## Before you push

- `brain app check <dir>` passes and `brain app test <name>` is green.
- Bump `version` in `app.conf`. Brains see the update anyway (the catalog diffs the
  folder against what they installed), but the version is what the store shows.
- The app's `README.md` opens with a paragraph that tells someone why to install it; the
  Studio shows it in the store.
- Add the app to the list at the top of this file.
