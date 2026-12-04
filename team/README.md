# Team

Work on the same projects with other people's brains. A team shares one code repo, and
every project on it — brief, decisions, phase results, status — is kept in sync through a
private git repo of the team's. Each person runs agents on their own machine and sign-in;
what the runs produce is what travels.

## Start one

Make an empty private repo your team can push to, then:

```bash
brain team share <project> <git-url>
```

Every project whose code folder is that project's is shared from then on — a Frappe app's
home and all its tasks, and tasks made later — with the app memory their briefs point at
(`memory/apps/<app>/workspaces/<id>/`). Nothing else of your memory leaves: not your
knowledge, clients, preferences or other projects.

## Join one

```bash
brain team join <git-url> --dir <your checkout of the code>
```

It brings the projects, clones the code when `--dir` is not there yet (a Frappe app: get it
into your bench first and name that folder) and refuses when your base is older than the
team's. Then it names the apps the team runs that you have not, or have at another
version, and installs them at the team's exact commits once you say yes — an app's
commands run on your Mac, so it never does that unasked.

## Day to day

`brain watch` syncs every 20 seconds (`BRAIN_TEAM_EVERY`): commit, merge, push. A run
claims its project first; while a teammate's run holds one, yours is refused and names
them. The claim goes when the run ends.

```bash
brain team status            # teams, projects, who is running what, apps that drifted
brain team sync              # now
brain team release <project> # a claim left by a run that died
brain team apps              # install the team's apps at the team's commits
brain team share <project>   # make this brain's app versions the team's
```

- **Lessons.** A retro a teammate ran arrives as `memory/sources/team-<project>-retro.md`;
  your brain compiles it into its own knowledge like any source (`brain open`).
- **Two edits to one file.** Markdown keeps both, line by line. Anything else stops the
  sync and names the files and the git command to settle it.
- **Archive or delete** a shared project and it goes for the whole team; the team's repo
  keeps its history.
- **Leave:** delete `memory/apps/team/<team>.git`. The projects stay as your own.

## What a teammate's push cannot do

Everything that arrives is checked before it is merged. It lands only under
`projects/<name>/` and the shared app memory; never as a dot file (the Studio's request
files), a `project.env`, a symlink, or over a file of yours the team does not track. Your
`project.env` is rebuilt from the shared `team.env`, accepted only when every line is a
plain `KEY=value`. Agents still run a teammate's brief and code — in the sandbox, as always.

## In the Studio

The Team page shows each team: who is on it and what they are running, every shared
project with its status and holder, whether this brain is in sync, apps that differ from
the team's, and what changed lately. Start a team, join one, sync, release a dead run's
claim and install the team's app versions from there. On a Frappe app's page, a panel says
who is on which task.

## Limits

- Each person stores their own secrets and keys.
- A Frappe app's memory follows the repo, not the folder (frappe 0.7.1 or newer on every brain).
