# GitHub

How the agents work in git, set once for your team: where work starts, how branches are
named, how commits are written, and whether finished work is pushed or opened as a pull
request. Teams do this differently; this app makes it a setting instead of a rule baked
into every role.

## What it changes

- **Agents** get the `git-workflow` skill. Before they commit they read the project's
  conventions, keep one branch for the whole project (never one per phase), name it your
  way, write commits your way, and never commit to a protected branch.
- **Nothing is pushed by an agent.** A sandbox holds no GitHub credential. Publishing runs on
  your Mac with your own `git` and `gh` login:

  ```bash
  brain github conventions [project]   # what that project's agents follow
  brain github publish [project]       # check, push the branch, open or update its pull request
  ```

  `publish` refuses a protected branch, uncommitted changes, a branch with nothing beyond
  its base, and (with Conventional Commits) any commit that is not one. It never merges.

## The task's branch

A project linked to this app gets its branch from your Mac, not from an agent: before each
phase it is put on the branch the `branch` setting names, with the project's name for
`{topic}` and `{project}`, so the branch is called after the task (`feature/invoice-export`,
`fix/login-crash`). It is made from the latest base, a `brain/<phase>` branch from before
is renamed to it with its commits, and a branch you made by hand is left alone. Link a
project with `INTEGRATIONS=github` in its `project.env`; a playbook links all of its
projects with the same line in its `playbook.env` (the frappe playbooks do).

## Commits that always publish

A linked project's repo gets a `commit-msg` hook (in `.git/hooks`, never over a hook of its
own or a team's `core.hooksPath`): a commit whose subject is over 72 characters, or not a
Conventional Commit when that is the style, is refused when it is made, with the reason,
so the agent writes it again. Commits that got past it anyway (made before the hook, or
with `--no-verify`) are put right by `publish` before it pushes: the subject shortened at a
word with the rest in the body, `chore:` added where a type is missing. Only commits not
pushed yet are ever rewritten.

A project whose name does not say what the task is can name its branch with `TOPIC=` in
its project.env (`TOPIC=deesa-partner-tax` → `feature/deesa-partner-tax`).

## Where the work is

`brain github status [project]` says what `brain watch` keeps current for every project, at
most once a minute each: the branch, its commits beyond the base, whether it is pushed (and
what is not yet), and its pull request with its state, open, draft, merged or closed. It is
written to `memory/projects/<project>/github.json`, so any app's Studio page can show it:
the frappe app has a Git card on each project and a Git column in its overview.
It is the task's own branch, the one its phases ran on (kept in `github.branch`), not
whatever the checkout is on: several tasks can share one repo, and switching to another
task never changes what a finished one shows. `publish` only ever pushes that branch, and a
phase that finds the checkout on another task's branch goes to its own. A merged pull request
still shows as merged after GitHub deletes its branch and a fetch prunes it here. Read from
this Mac's git refs and `gh`; nothing is fetched on a tick.
GitHub is asked only about a branch that was pushed, an open pull request at most every 5
minutes, and a merged or closed one never again unless new commits land on its branch: a
finished task costs nothing.

## Settings

Admin → Apps → GitHub writes them to `system/config/github.conf`, for every project:

| Setting | Default | |
| --- | --- | --- |
| `base` | `main` | where new branches start and pull requests go |
| `protected` | `main` | branches nobody commits to directly, e.g. `main,dev` |
| `types` | `feature,fix,chore` | the branch types you use |
| `branch` | `{type}/{topic}` | the name: `{type}`, `{topic}` (a short slug of the work), `{project}` |
| `commits` | `plain` | `plain`, or `conventional` (`feat(scope): subject`) |
| `delivery` | `local` | `local` (commits stay on the Mac), `push`, or `pr` |
| `draft` | `on` | open pull requests as drafts |
| `reviewers` | `-` | GitHub logins to ask for review, comma separated |

One project that works differently (another client's repo, another base branch) says so
in its brief, which wins over the settings, key by key:

```markdown
## Git
base: develop
branch: {type}/{project}-{topic}
commits: plain
```

A team on `dev` with Conventional Commits and pull requests:
`base dev`, `protected main,dev`, `commits conventional`, `delivery pr`.

## For other apps

An app whose host code creates branches or opens pull requests itself (a task tracker
that delivers its tasks, say) puts `requires github` in its `app.conf` and asks the same
script instead of hardcoding a branch:

```bash
BRAIN_SYSTEM="$SYS" bash "$SYS/apps/github/skills/git-workflow/conventions.sh" "$MEM/projects/<project>"
```

One `key value` line each, with the brief, the settings and the defaults already applied.
