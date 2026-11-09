#!/usr/bin/env bash
# The github app without GitHub: which conventions a project gets, and what publish
# refuses before anything leaves the machine. A bare repo stands in for origin; the
# pull-request step needs gh and is not run here.
#
#   brain app test github        (or: BRAIN=<brain repo> bash test/github.sh)

APP="$(cd "$(dirname "$0")/.." && pwd)"
source "${BRAIN:?run it with brain app test github, or set BRAIN to the brain repo}/test/lib.sh"
fake_brain
mkdir -p "$SYS/apps"; ln -s "$APP" "$SYS/apps/github"
source "$APP/cli.sh"
PROJECT_DIR_OF() { echo "PROJECT_DIR=$2" > "$MEM/projects/$1/project.env"; }
mkdir -p "$MEM/projects/p1"; PROJECT_DIR_OF p1 "$T/work"
conv() { github_conventions p1 2>/dev/null | awk -v k="$1" '$1 == k { print $2 }'; }

section "conventions: the brief's ## Git, then the brain's settings, then the defaults"
is "$(conv base)" main "no settings: main"
is "$(conv branch)" "{type}/{topic}" "the default branch pattern"
is "$(conv delivery)" local "nothing leaves the machine by default"
mkdir -p "$SYS/config"; printf 'base dev\nprotected main,dev\ncommits conventional\n' > "$SYS/config/github.conf"
is "$(conv base)" dev "the brain's setting"
is "$(conv commits)" conventional "and another"
printf '# Brief\n\n## Goal\nbase: nope\n\n## Git\n- base: release\nbranch: {type}/{project}-{topic}\ndelivery: rocket\n\n## Stack\n' > "$MEM/projects/p1/brief.md"
is "$(conv base)" release "the brief wins, and only its ## Git section counts"
is "$(conv branch)" "{type}/{project}-{topic}" "a pattern from the brief"
is "$(conv delivery)" local "a value of the wrong shape falls through to the next source"
has "$(github_conventions p1 2>&1 >/dev/null)" "ignoring delivery 'rocket'" "and says so"
is "$(conv protected)" "main,dev" "keys the brief leaves out still come from the settings"
printf 'branch main\n' >> "$SYS/config/github.conf"
is "$(conv branch)" "{type}/{project}-{topic}" "a pattern without {topic} or {project} is refused"

section "publish: what it refuses, and the push"
printf '# Brief\n' > "$MEM/projects/p1/brief.md"
printf 'base main\nprotected main\ncommits conventional\ndelivery local\n' > "$SYS/config/github.conf"
git init -q --bare "$T/origin.git"
git init -q -b main "$T/work"; git -C "$T/work" remote add origin "$T/origin.git"
git -C "$T/work" commit -q --allow-empty -m "chore: start"; git -C "$T/work" push -q origin main
no "delivery local: nothing is pushed" github_publish p1
sed -i.x 's/^delivery local/delivery push/' "$SYS/config/github.conf"
no "on a protected branch: refused" github_publish p1
has "$( (github_publish p1) 2>&1)" "nobody commits to directly" "and says why"
git -C "$T/work" switch -q -c feature/thing
no "a branch with nothing beyond its base: refused" github_publish p1
git -C "$T/work" commit -q --allow-empty -m "Added the thing"
has "$( (github_publish p1) 2>&1)" "Added the thing" "a commit that is not a Conventional Commit is named"
git -C "$T/work" commit -q --amend --allow-empty -m "feat(thing): add the thing"
touch "$T/work/loose"
no "uncommitted changes: refused" github_publish p1
rm "$T/work/loose"
yes "a clean branch of conventional commits is pushed" github_publish p1
is "$(git -C "$T/origin.git" log -1 --format=%s feature/thing)" "feat(thing): add the thing" "and is on origin"

section "status: what the Studio shows, refreshed by the watcher"
jq_() { node -e 'const j=JSON.parse(require("fs").readFileSync(0,"utf8"));console.log(String(eval("j."+process.argv[1])))' "$1"; }
gh() { echo '{"number":7,"url":"https://github.com/o/r/pull/7","state":"MERGED","isDraft":false,"mergedAt":"2026-11-09T15:00:00Z","baseRefName":"main"}'; }
S="$(github_status "$MEM/projects/p1")"
is "$(jq_ branch <<<"$S")" feature/thing "the branch"
is "$(jq_ commits <<<"$S")" 1 "its commits beyond the base"
is "$(jq_ pushed <<<"$S")" true "pushed"
is "$(jq_ unpushed <<<"$S")" 0 "with nothing left to push"
is "$(jq_ pr.state <<<"$S")" MERGED "and the pull request gh reports"
git -C "$T/work" commit -q --allow-empty -m "feat(thing): more"
is "$(jq_ unpushed <<<"$(github_status "$MEM/projects/p1")")" 1 "a new commit is not pushed yet"
git -C "$T/work" switch -q -c fix/local
S="$(github_status "$MEM/projects/p1")"
is "$(jq_ pushed <<<"$S")" false "a branch never pushed"
is "$(jq_ pr <<<"$S")" null "has no pull request to ask about"
git -C "$T/work" switch -q main
is "$(jq_ own_branch <<<"$(github_status "$MEM/projects/p1")")" false "work on a protected branch is flagged"
mkdir -p "$MEM/projects/p2"; echo "PROJECT_DIR=$T/nowhere" > "$MEM/projects/p2/project.env"
is "$(jq_ git <<<"$(github_status "$MEM/projects/p2")")" false "a project without a repo says so"
rm -f "$MEM/projects"/*/github.json
github_watch; github_watch
yes "the watcher writes one project per tick" test -f "$MEM/projects/p1/github.json" -a -f "$MEM/projects/p2/github.json"
before="$(github_mtime "$MEM/projects/p1/github.json")"; sleep 1; github_watch
is "$(github_mtime "$MEM/projects/p1/github.json")" "$before" "and none again within a minute"
finish
