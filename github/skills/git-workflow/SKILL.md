---
name: git-workflow
description: The project's git conventions: which branch to work on, how to name it, how to write commit messages, and who pushes. Use before your first commit in a phase, and whenever you create a branch, commit, or are asked to push or open a pull request.
---

# Git workflow

How work is committed is the project's, not yours: teams name branches differently, start
them from different bases and write commits differently. Read the conventions first:

```bash
bash "$BRAIN_SYSTEM/apps/github/skills/git-workflow/conventions.sh" "<project memory folder>"
```

The project memory folder is the one your prompt names (`memory/projects/<project>`). It
prints one `key value` line each. The brief's `## Git` section wins over this brain's
GitHub settings, which win over the defaults, so the output is the whole answer:

| Key | Meaning |
| --- | --- |
| `base` | the branch new work starts from, and the one a pull request goes into |
| `protected` | branches nobody commits to directly (comma separated) |
| `types` | the branch types this team uses, e.g. `feature,fix,chore` |
| `branch` | the branch name: `{type}` one of `types`, `{topic}` a short lowercase-hyphen slug of what the work is, `{project}` the project's name |
| `commits` | `plain`: an imperative subject of at most 72 characters. `conventional`: `type(scope): subject`, at most 72 characters, type one of feat, fix, chore, docs, refactor, test, perf, style, build, ci, revert |
| `delivery` | what happens once the work is done: `local` (commits stay here), `push` or `pr`. Never yours to do, see below |
| `draft`, `reviewers` | for the pull request the host opens |
| `autopublish` | `on`: the host publishes by itself once the playbook is finished. Never yours to do either |

## The branch

1. Already on a branch that is not `base` and not in `protected`: keep it. It is this
   project's branch, kept across every phase; never make one branch per phase, and never
   rename or switch it. A project linked to the github app (`INTEGRATIONS=github` in its
   `project.env`) is put on its branch by the host before every phase, named after the
   task: `feature/invoice-export`.
2. Otherwise start one from the latest `base` (`git fetch origin <base>` when the remote
   is reachable, the local `base` when it is not), named by `branch`. The type: a bug fix
   is the fix type, new behaviour the feature type, anything else the last of `types`.
3. Write the branch name into your phase summary.

## Commits

Small commits, each one a step that builds, in the `commits` style. A linked project's repo
has a `commit-msg` hook that checks it: a commit it refuses was not made — write the
message again the way its error says (the subject at most 72 characters, the rest in the
body after a blank line). Never pass `--no-verify`. Never commit to a
`protected` branch or to `base`, never rewrite history that was pushed, and never commit
secrets, `.env` files, credentials, `node_modules` or build output.

## Publishing is the host's

Never push and never open a pull request yourself: a sandbox holds no GitHub credential,
on purpose. With `delivery` `push` or `pr` the host publishes once the playbook is finished
(`autopublish`), or the human runs `brain github publish` (or an app that delivers for this
project does it), which checks the branch and the
commit style against these same conventions first. Say in your summary that the branch is
ready to publish.
