#!/usr/bin/env bash
# The team app with two brains and no network: A shares, B joins, both sync through a bare
# repo; a run's claim; and what a push from outside may not do to a brain.
#
#   brain app test team        (or: BRAIN=<brain repo> bash test/team.sh)

APP="$(cd "$(dirname "$0")/.." && pwd)"
source "${BRAIN:?run it with brain app test team, or set BRAIN to the brain repo}/test/lib.sh"
fake_brain
source "$APP/cli.sh"
as() { ME="$1"; MEM="$T/$1/memory"; SYS="$T/$1/system"; DEV="$T/$1/dev"; mkdir -p "$MEM/projects" "$SYS/apps" "$DEV"; }
team_me() { echo "$ME@test"; }
proj() { mkdir -p "$MEM/projects/$1/phases"; printf 'PLAYBOOK=lab-book\nPROJECT_DIR=%s\nCREATED=2026-01-01\nDEV_UP='"'"'pnpm dev && true'"'"'\n' "$2" > "$MEM/projects/$1/project.env"; echo "# Brief $1" > "$MEM/projects/$1/brief.md"; }
remote() { git --git-dir="$T/team.git" "$@"; }

git init -q --bare -b main "$T/code.git"; git init -q --bare -b main "$T/team.git"
git init -q -b main "$T/seed"; git -C "$T/seed" commit -q --allow-empty -m start; git -C "$T/seed" push -q "$T/code.git" main

section "share: every project on the code folder, and nothing else of the brain"
as a; git clone -q "$T/code.git" "$DEV/shop"
proj home "$DEV/shop"; proj task1 "$DEV/shop"; proj other "$DEV/elsewhere"
printf 'Read $BRAIN_MEMORY/apps/lab/workspaces/k1/context.md.\n' >> "$MEM/projects/task1/brief.md"
mkdir -p "$MEM/apps/lab/workspaces/k1" "$MEM/knowledge"; echo ctx > "$MEM/apps/lab/workspaces/k1/context.md"; echo mine > "$MEM/knowledge/private.md"
echo run > "$MEM/projects/task1/.run-request"; echo '{}' > "$MEM/projects/task1/github.json"; : > "$MEM/projects/task1/phases/build.running"
printf 'projects/*\n' > "$MEM/.gitignore"
out="$(team_share home "$T/team.git" 2>&1)"
has "$out" "task1" "it names what is shared"
files="$(remote ls-tree -r --name-only main)"
has "$files" "projects/home/brief.md" "the project named"
has "$files" "projects/task1/team.env" "and its sibling on the same code folder, with its env"
has "$files" "apps/lab/workspaces/k1/context.md" "the app memory a brief points at"
has "$files" "apps/team/shop/team.conf" "the team's own file"
hasnt "$files" "project.env" "no project.env: it carries this machine's path"
hasnt "$files" "request" "no request file"
hasnt "$files" "github.json" "no checkout status"
hasnt "$files" ".running" "no run in flight"
hasnt "$files" "other" "not a project on another folder"
hasnt "$files" "knowledge" "not the brain's knowledge"
hasnt "$(remote show main:projects/task1/team.env)" "PROJECT_DIR" "team.env has no PROJECT_DIR"
has "$(cat "$MEM/.gitignore")" "apps/team/*.git/" "memory's own repo ignores the team's git dir"
no "sharing into a repo that has a team: refused" team_share other "$T/team.git" x
is "$(team_of task1)" shop "a project knows its team"
no "one on another folder has none" team_of other

section "join: the projects with this machine's code folder"
as b; proj other "$DEV/b-own"
out="$(team_join "$T/team.git" --dir "$DEV/shop" 2>&1)"
has "$out" "joined the team shop" "joined"
yes "the code was cloned" test -d "$DEV/shop/.git"
has "$(cat "$MEM/projects/task1/project.env")" "PROJECT_DIR=$DEV/shop" "project.env points at B's checkout"
has "$(cat "$MEM/projects/task1/project.env")" "PLAYBOOK=lab-book" "and keeps the team's lines"
is "$(cat "$MEM/apps/lab/workspaces/k1/context.md")" ctx "the app memory came along"
is "$(team_projects shop | tr '\n' ' ')" "home task1 " "B's team projects"
no "joining twice: refused" team_join "$T/team.git" --dir "$DEV/shop"
team_sync shop >/dev/null
has "$(remote log --format=%s main)" "b@test: joined the team" "B's join is on the remote, so A's Team page lists B"

section "sync both ways, and a retro's lessons"
as a; echo "more" >> "$MEM/projects/home/brief.md"; echo lessons > "$MEM/projects/task1/phases/retro.md"; : > "$MEM/projects/task1/phases/retro.done"
yes "A syncs" team_sync shop
as b; out="$(team_sync shop)"
has "$(cat "$MEM/projects/home/brief.md")" more "B has A's edit"
yes "and the phase marker" test -f "$MEM/projects/task1/phases/retro.done"
is "$(cat "$MEM/sources/team-task1-retro.md" 2>&1)" lessons "A's retro is a source in B's brain"
has "$out" "to compile" "and B is told"
echo "- B decided" > "$MEM/projects/task1/decisions.md"; team_sync shop >/dev/null
as a; team_sync shop >/dev/null
is "$(cat "$MEM/projects/task1/decisions.md" 2>&1)" "- B decided" "A has B's file"
no "A's own retro is not A's source" test -f "$MEM/sources/team-task1-retro.md"
echo "A line" >> "$MEM/projects/home/brief.md"; as b; echo "B line" >> "$MEM/projects/home/brief.md"; team_sync shop >/dev/null
as a; yes "both edited one markdown file: no conflict" team_sync shop
has "$(cat "$MEM/projects/home/brief.md")" "B line" "A keeps B's line"
has "$(cat "$MEM/projects/home/brief.md")" "A line" "and its own"
proj task2 "$DEV/shop"; team_sync shop >/dev/null; as b; team_sync shop >/dev/null
has "$(cat "$MEM/projects/task2/project.env" 2>&1)" "PROJECT_DIR=$DEV/shop" "a project A makes later reaches B"
as a; echo tick > "$MEM/projects/home/tick.md"; team_watch; has "$(remote ls-tree -r --name-only main)" "projects/home/tick.md" "the watch tick syncs"

section "a run claims its project"
as a; yes "A may run task1" team_run_gate task1 "$MEM/projects/task1"
has "$(remote show main:apps/team/shop/claims/task1)" "a@test" "the claim is on the remote"
yes "A again: still A's" team_run_gate task1 "$MEM/projects/task1"
as b; no "B may not" team_run_gate task1 "$MEM/projects/task1"
has "$(team_run_gate task1 "$MEM/projects/task1" 2>&1)" "being run by a@test" "and is told who"
yes "B may run another task" team_run_gate task2 "$MEM/projects/task2"
yes "a project of no team is nobody's business" team_run_gate other "$MEM/projects/other"
has "$(team_status)" "task1   ← running: a@test" "status shows the holder"
as a; printf 'a@test\n1\n' > "$MEM/apps/team/shop/claims/task1"; : > "$MEM/projects/task1/phases/x.running"; team_sync shop >/dev/null
yes "an old claim stays while the run does" test -f "$MEM/apps/team/shop/claims/task1"
rm "$MEM/projects/task1/phases/"*.running; team_sync shop >/dev/null
no "and goes when the run is over" test -f "$MEM/apps/team/shop/claims/task1"
as b; yes "then B may" team_run_gate task1 "$MEM/projects/task1"
as a; no "and A may not" team_run_gate task1 "$MEM/projects/task1"
( team_release task1 ) >/dev/null 2>&1; yes "until someone releases a dead run's claim" team_run_gate task1 "$MEM/projects/task1"
# Two brains start at once: A's claim reaches the remote after B's sync and before B's push.
git clone -q "$T/team.git" "$T/race"; mkdir -p "$T/race/apps/team/shop/claims"; printf 'a@test\n9999999999\n' > "$T/race/apps/team/shop/claims/home"
git -C "$T/race" add -A; git -C "$T/race" commit -qm claim
eval "$(declare -f team_commit | sed '1s/team_commit/team_commit_real/')"
CALLS=0; team_commit() { team_commit_real "$@"; CALLS=$((CALLS + 1)); [ "$CALLS" != 2 ] || git -C "$T/race" push -q origin main; }
as b; has "$(team_run_gate home "$MEM/projects/home" 2>&1)" "being run by a@test" "of two that start at once, the remote takes one"
is "$(sed -n 1p "$MEM/apps/team/shop/claims/home")" "a@test" "and the loser holds the winner's claim"
eval "$(declare -f team_commit_real | sed '1s/team_commit_real/team_commit/')"
mv "$T/team.git" "$T/gone.git"
yes "the remote unreachable: the run goes ahead, unclaimed" team_run_gate task2 "$MEM/projects/task2"
mv "$T/gone.git" "$T/team.git"

section "the Studio's page: what it reads, and its requests"
as a; team_watch
st="$(tr '\037' '|' < "$MEM/apps/team/status.txt")"
has "$st" "M|a@test" "status.txt says who this brain is"
has "$st" "T|shop|$T/team.git|$DEV/shop|0|" "the team, in sync"
has "$st" "P|shop|task1|" "its projects"
has "$st" "L|shop|" "and the team's last commits"
has "$(git --git-dir="$T/team.git" log --format=%s | tr '\n' ';')" "a@test: started a run on task1" "a commit says what happened in words the page shows"
req() { printf '%s\n' "$1" > "$MEM/apps/team/.team-request"; team_requests; sed -n 1p "$MEM/apps/team/last.txt" | awk '{ print $2 }'; }
is "$(req sync)" 0 "sync: done, answered into last.txt"
no "the request is taken" test -f "$MEM/apps/team/.team-request"
as b; team_sync shop >/dev/null; team_run_gate task2 "$MEM/projects/task2" >/dev/null
as a; is "$(req "release task2")" 0 "release"
no "the claim is gone" test -f "$MEM/apps/team/shop/claims/task2"
# A claim two brains changed without seeing each other never stops the sync: the remote's stands.
as b; team_run_gate task2 "$MEM/projects/task2" >/dev/null
as a; mkdir -p "$MEM/apps/team/shop/claims"; printf 'a@test\n%s\n' "$(date +%s)" > "$MEM/apps/team/shop/claims/task2"
yes "two claims on one project: still in sync" team_sync shop
is "$(sed -n 1p "$MEM/apps/team/shop/claims/task2")" "b@test" "and the one on the remote holds"
as b; ( team_release task2 ) >/dev/null 2>&1; as a; team_sync shop >/dev/null
for bad in "sync now" "release ../x" "share task1 ext::sh" "share task1 --upload-pack=x" "join $T/team.git relative/dir" "join $T/team.git /a;b" "apps nosuch" "rm -rf /"; do
  is "$(req "$bad")" 64 "'$bad' is not a request"
done
no "team_requests with nothing waiting" team_requests
yes "a git URL" team_url_ok "git@github.com:o/r.git"
no "ext:: runs a command: never a URL" team_url_ok "ext::sh -c id"
no "nor an option" team_url_ok "--upload-pack=x"

section "the team's apps"
mkdir -p "$SYS/apps/lab" "$SYS/apps/old"; printf 'name lab\nversion 1.0.0\n' > "$SYS/apps/lab/app.conf"; printf 'name old\nversion 0.9.0\n' > "$SYS/apps/old/app.conf"
c=1111111111111111111111111111111111111111
printf 'team shop\nbrain 5\ncode -\napp lab o/apps %s lab 1.0.0\napp old o/apps %s old 1.0.0\napp gone https://h/o/r.git %s . 2.0.0\napp theirs /Users/x/dev/theirs local . 0.1.0\napp evil ext::sh %s . 1.0.0\napp ../x o/apps %s x 1.0.0\n' "$c" "$c" "$c" "$c" "$c" > "$MEM/apps/team/shop/team.conf"
need="$(team_apps_need shop | awk '{ print $1 ":" $6 ":" $2 }' | tr '\n' ' ')"
is "$need" "lab:same:o/apps old:differs:o/apps gone:missing:https://h/o/r.git theirs:local:- evil:local:- " "same, another version, missing, a teammate's folder; a source git may not be handed is never installed, a bad name is dropped"
INSTALLED=""; app_install() { echo "$1 $3 $4 $BRAIN_APP_COMMIT $BRAIN_TRUST_APP" >> "$T/installed"; }
team_apps_match shop >/dev/null 2>&1
is "$(tr '\n' ';' < "$T/installed")" "old o/apps old $c old;gone https://h/o/r.git . $c gone;" "match installs what differs, at the team's commit"
has "$(team_status)" "app old: the team runs 1.0.0, this brain 0.9.0" "status names the drift"
git -C "$MEM" --git-dir="$MEM/apps/team/shop.git" --work-tree="$MEM" checkout -q -- apps/team/shop/team.conf 2>/dev/null || true
team_sync shop >/dev/null

section "what a push from outside may not do"
git clone -q "$T/team.git" "$T/x"; X="$T/x"
push() { git -C "$X" add -A -f && git -C "$X" commit -qm x && git -C "$X" push -q origin main; }
back() { git -C "$X" reset -q --hard HEAD~1 && git -C "$X" push -q -f origin main; }
as b; team_sync shop >/dev/null; git -C "$X" pull -q
for bad in "projects/task1/.run-request" ".settings-request" "knowledge/x.md" "projects/task1/project.env" "projects/task1/github.json" "apps/team/y.git/hooks/post-merge" "apps/lab/secret.json"; do
  mkdir -p "$X/$(dirname "$bad")"; echo evil > "$X/$bad"; push
  no "$bad: the merge is refused" team_sync shop
  no "$bad: and never written" grep -qx evil "$MEM/$bad"
  back
done
ln -s /etc/passwd "$X/projects/task1/link"; push
no "a symlink: refused" team_sync shop
back
mkdir -p "$X/projects/other"; echo "PLAYBOOK=lab-book" > "$X/projects/other/team.env"; push
no "a project named like one of B's own: refused" team_sync shop
has "$(cat "$MEM/projects/other/project.env")" "b-own" "B's own project is untouched"
back
before="$(cat "$MEM/projects/task1/project.env")"
for line in 'X=$(touch '"$T"'/pwned)' 'PLAYBOOK=../../x' "PLAYBOOK='../x'" 'PROJECT_DIR=/tmp' 'echo hi' 'A=b c'; do
  printf '%s\n' "$line" >> "$X/projects/task1/team.env"; push
  has "$(team_sync shop 2>&1)" "not a plain KEY=value" "team.env with '$line': said"
  is "$(cat "$MEM/projects/task1/project.env")" "$before" "and project.env stays"
  back; team_git shop reset -q --hard origin/main
done
no "nothing ran" test -e "$T/pwned"
yes "a clean remote syncs again" team_sync shop

finish
