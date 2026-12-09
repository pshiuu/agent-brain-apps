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
git init -q -b main "$T/work"; git -C "$T/work" remote add origin https://github.com/o/r.git
git -C "$T/work" config "url.$T/origin.git.insteadOf" https://github.com/o/r.git   # a GitHub URL, served from the bare repo
git -C "$T/work" commit -q --allow-empty -m "chore: start"; git -C "$T/work" push -q origin main
no "delivery local: nothing is pushed" github_publish p1
sed -i.x 's/^delivery local/delivery push/' "$SYS/config/github.conf"
no "on a protected branch: refused" github_publish p1
has "$( (github_publish p1) 2>&1)" "nobody commits to directly" "and says why"
git -C "$T/work" switch -q -c feature/thing
no "a branch with nothing beyond its base: refused" github_publish p1
yes "the first publish put the commit-msg hook in" test -x "$T/work/.git/hooks/commit-msg"
no "so a commit outside the style is refused when it is made" git -C "$T/work" commit -q --allow-empty -m "Added the thing"
has "$(git -C "$T/work" commit -q --allow-empty -m "feat: $(printf 'x%.0s' {1..70})" 2>&1)" "at most 72" "and says why"
git -C "$T/work" commit -q --allow-empty -m "feat(thing): add the thing"
touch "$T/work/loose"
no "uncommitted changes: refused" github_publish p1
has "$( (github_publish p1) 2>&1)" "uncommitted changes (loose)" "and the files are named"
rm "$T/work/loose"
yes "a clean branch of conventional commits is pushed" github_publish p1
is "$(git -C "$T/origin.git" log -1 --format=%s feature/thing)" "feat(thing): add the thing" "and is on origin"
git -C "$T/work" commit -q --no-verify --allow-empty -m "feat: separate partner tax fields and snapshot commission invoice tax details"
git -C "$T/work" commit -q --no-verify --allow-empty -m "Fixed the export"
has "$( (github_publish p1) 2>&1)" "reworded 2 commit subject" "commits made past the hook are put right before the push"
is "$(git -C "$T/origin.git" log -2 --format=%s feature/thing | tr '\n' '|')" "chore: Fixed the export|feat: separate partner tax fields and snapshot commission invoice tax|" "shortened at a word, a type added"
is "$(git -C "$T/origin.git" log -1 --skip=1 --format=%b feature/thing | head -1)" "…details" "the rest of the subject is in the body"
is "$(git -C "$T/origin.git" log -1 --skip=2 --format=%s feature/thing)" "feat(thing): add the thing" "and what was already pushed is untouched"

section "status: what the Studio shows, refreshed by the watcher"
jq_() { node -e 'const j=JSON.parse(require("fs").readFileSync(0,"utf8"));console.log(String(eval("j."+process.argv[1])))' "$1"; }
PRSTATE=OPEN; : > "$T/gh.calls"
gh() { echo x >> "$T/gh.calls"; case " $* " in *" --head feature/thing "*) echo "{\"number\":7,\"url\":\"https://github.com/o/r/pull/7\",\"state\":\"$PRSTATE\",\"isDraft\":false,\"mergedAt\":\"2026-11-09T15:00:00Z\",\"baseRefName\":\"main\",\"headRefOid\":\"$(git -C "$T/origin.git" rev-parse feature/thing)\"}" ;; esac; }
calls() { wc -l < "$T/gh.calls" | tr -d ' '; }
st() { github_status "$MEM/projects/p1" > "$T/st.json"; mv "$T/st.json" "$MEM/projects/p1/github.json"; cat "$MEM/projects/p1/github.json"; }   # as the watcher does
S="$(st)"
is "$(jq_ branch <<<"$S")" feature/thing "the branch"
is "$(jq_ commits <<<"$S")" 3 "its commits beyond the base"
is "$(jq_ pushed <<<"$S")" true "pushed"
is "$(jq_ unpushed <<<"$S")" 0 "with nothing left to push"
is "$(jq_ pr.state <<<"$S")" OPEN "and the pull request gh reports"
cat "$MEM/projects/p1/github.json" >&2
is "$(jq_ pr.state <<<"$(st)")" OPEN "an open pull request, checked again within 5 minutes"
is "$(calls)" 1 "is not asked about again"
sed -i.x 's/"pr_at":[0-9]*/"pr_at":0/' "$MEM/projects/p1/github.json"; PRSTATE=MERGED
is "$(jq_ pr.state <<<"$(st)")" MERGED "after 5 minutes it is, and now it is merged"
st >/dev/null; st >/dev/null
is "$(calls)" 2 "merged is final: GitHub is not asked again"
git -C "$T/work" commit -q --allow-empty -m "feat(thing): more"
is "$(jq_ unpushed <<<"$(st)")" 1 "a new commit is not pushed yet"
is "$(calls)" 3 "and it is asked again, since the branch moved"
git -C "$T/work" update-ref -d refs/remotes/origin/feature/thing
S="$(st)"
is "$(jq_ pr.state <<<"$S")" MERGED "merged, its branch deleted on GitHub and pruned here: still merged"
is "$(jq_ pushed <<<"$S")" true "and pushed"
is "$(jq_ unpushed <<<"$S")" 1 "with only the commit made after the pull request not pushed"
rm "$MEM/projects/p1/github.json"
is "$(jq_ pr <<<"$(st)")" null "with no status from before, a branch not here was never pushed as far as it knows"
git -C "$T/work" switch -q -c fix/local
S="$(st)"
is "$(jq_ pushed <<<"$S")" false "a branch never pushed"
is "$(jq_ pr <<<"$S")" null "has no pull request"
is "$(calls)" 3 "and GitHub is not asked about it"
git -C "$T/work" switch -q main
is "$(jq_ own_branch <<<"$(github_status "$MEM/projects/p1")")" false "work on a protected branch is flagged"
mkdir -p "$MEM/projects/p2"; echo "PROJECT_DIR=$T/nowhere" > "$MEM/projects/p2/project.env"
is "$(jq_ git <<<"$(github_status "$MEM/projects/p2")")" false "a project without a repo says so"
rm -f "$MEM/projects"/*/github.json
github_watch; github_watch
yes "the watcher writes one project per tick" test -f "$MEM/projects/p1/github.json" -a -f "$MEM/projects/p2/github.json"
before="$(github_mtime "$MEM/projects/p1/github.json")"; sleep 1; github_watch
is "$(github_mtime "$MEM/projects/p1/github.json")" "$before" "and none again within a minute"
is "$(jq_ delivery <<<"$(github_status "$MEM/projects/p1")")" push "the status says how work is delivered, for the publish button"

section "the task's branch, from the host, before every phase"
printf 'base dev\nprotected main,dev\ntypes feature,fix,chore\nbranch {type}/{topic}\n' > "$SYS/config/github.conf"
git init -q --bare "$T/o3.git"; git init -q -b main "$T/w3"; git -C "$T/w3" remote add origin "$T/o3.git"
git -C "$T/w3" commit -q --allow-empty -m start; git -C "$T/w3" push -q origin main
git -C "$T/w3" switch -q -c dev; git -C "$T/w3" commit -q --allow-empty -m "on dev"; git -C "$T/w3" push -q origin dev
mk() { mkdir -p "$MEM/projects/$1"; printf 'PLAYBOOK=%s\nPROJECT_DIR=%s\n' "$2" "$3" > "$MEM/projects/$1/project.env"; }
mk invoice-export frappe-change "$T/w3"
branch3() { git -C "$T/w3" branch --show-current; }
yes "on the base: the check passes" github_project_check invoice-export
is "$(branch3)" feature/invoice-export "and the work is on the task's branch, named after the task"
is "$(git -C "$T/w3" log -1 --format=%s)" "on dev" "made from the latest base"
yes "again: nothing to do" github_project_check invoice-export
git -C "$T/w3" switch -q dev
github_project_check invoice-export >/dev/null
is "$(branch3)" feature/invoice-export "left on the base, it goes back to the task's branch"
mk login-crash frappe-fix "$T/w3"; git -C "$T/w3" switch -q dev; echo wip > "$T/w3/wip.txt"
github_project_check login-crash >/dev/null
is "$(branch3)" fix/login-crash "a bug fix gets the fix type"
yes "and uncommitted work comes with it" test -f "$T/w3/wip.txt"
rm "$T/w3/wip.txt"
mk legacy frappe-change "$T/w3"; git -C "$T/w3" switch -q -c brain/change dev; git -C "$T/w3" commit -q --allow-empty -m "agent work"
github_project_check legacy >/dev/null
is "$(branch3)" feature/legacy "a brain/<phase> branch from before is renamed to the task's"
is "$(git -C "$T/w3" log -1 --format=%s)" "agent work" "with its commits"
git -C "$T/w3" switch -q -c feature/by-hand dev
has "$(github_project_check legacy 2>&1)" "working on 'feature/by-hand'" "another branch of its own is left alone, and said"
is "$(branch3)" feature/by-hand "and not switched"

section "tasks sharing one checkout: each shows its own branch"
git -C "$T/w3" switch -q fix/login-crash; git -C "$T/w3" commit -q --allow-empty -m "fix the crash"
git -C "$T/w3" switch -q feature/invoice-export; echo wip > "$T/w3/wip.txt"
S="$(github_status "$MEM/projects/login-crash")"
is "$(jq_ branch <<<"$S")" fix/login-crash "a task not checked out still shows its own branch"
is "$(jq_ commits <<<"$S")" 1 "and its own commits"
is "$(jq_ uncommitted <<<"$S")" 0 "not the files changed on another task's branch"
is "$(jq_ uncommitted <<<"$(github_status "$MEM/projects/invoice-export")")" 1 "which the checked-out task shows"
echo "delivery push" >> "$SYS/config/github.conf"
has "$( (github_publish login-crash) 2>&1)" "not this task's 'fix/login-crash'" "publish never pushes another task's branch"
has "$(github_project_check login-crash 2>&1)" "uncommitted changes (wip.txt)" "another task's branch with files in the way: refused, naming them"
is "$(branch3)" feature/invoice-export "and left where it is"
rm "$T/w3/wip.txt"
github_project_check login-crash >/dev/null
is "$(branch3)" fix/login-crash "a phase on another task's branch goes to its own"
mk research frappe-investigate "$T/w3"
is "$(github_task_branch "$MEM/projects/research")" chore/research "an investigation is a chore"
echo "TOPIC=Deesa-Partner-Tax" >> "$MEM/projects/research/project.env"
is "$(github_task_branch "$MEM/projects/research")" chore/deesa-partner-tax "TOPIC in project.env names the branch instead"

section "publish: a repo whose only remote is not origin, on a brain/<phase> branch"
printf 'base dev\nprotected main,dev\nbranch {type}/{topic}\ncommits conventional\ndelivery push\n' > "$SYS/config/github.conf"
git init -q --bare "$T/up.git"; git init -q -b main "$T/w4"; git -C "$T/w4" remote add upstream "$T/up.git"
git -C "$T/w4" commit -q --allow-empty -m start; git -C "$T/w4" push -q upstream main
git -C "$T/w4" switch -q -c dev; git -C "$T/w4" push -q upstream dev
git -C "$T/w4" switch -q -c brain/change; git -C "$T/w4" commit -q --allow-empty -m "feat(tax): split partner tax fields"
mk deesa-tax frappe-change "$T/w4"
has "$( (github_publish deesa-tax) 2>&1)" "pushed 'feature/deesa-tax' to upstream" "pushed to the only remote, under the task's name"
is "$(git -C "$T/up.git" log -1 --format=%s feature/deesa-tax)" "feat(tax): split partner tax fields" "the commits are there"
is "$(git -C "$T/w4" branch --show-current)" feature/deesa-tax "and the checkout is on the renamed branch"
is "$(jq_ pushed <<<"$(github_status "$MEM/projects/deesa-tax")")" true "the status reads that remote too"
git -C "$T/w4" remote add other "$T/up.git"; git -C "$T/w4" commit -q --allow-empty -m "feat(tax): more"
has "$( (github_publish deesa-tax) 2>&1)" "none called origin" "two remotes and no origin: it asks which, nothing is guessed"
section "the Studio's page: the repo as text, and commit, push and pull from a request"
printf 'base main\nprotected main\nbranch {type}/{topic}\ncommits conventional\ndelivery local\n' > "$SYS/config/github.conf"
git init -q --bare "$T/o5.git"; git init -q -b main "$T/w5"; git -C "$T/w5" remote add origin "$T/o5.git"
git -C "$T/w5" commit -q --allow-empty -m "chore: start"; git -C "$T/w5" push -q origin main
mk page frappe-feature "$T/w5"; P5="$MEM/projects/page"
github_project_check page >/dev/null
echo one > "$T/w5/a.txt"
askp() { printf '%s\n' "$@" > "$P5/.github-request"; github_requests; }
last() { cat "$P5/github-last.txt"; }
askp commit "feat: add a"
has "$(last)" "Committed" "a commit request commits what is uncommitted"
is "$(head -1 "$P5/github-last.txt" | cut -d' ' -f1-2)" "commit 0" "and its answer says which verb and how it went"
is "$(git -C "$T/w5" log -1 --format=%s)" "feat: add a" "with the message as written"
no "the request is gone once answered" test -e "$P5/.github-request.taken"
R="$(cat "$P5/github-repo.txt")"
has "$R" "$(printf 'H\037task\037feature/page')" "the repo text names the task's branch"
has "$R" "$(printf 'B\037refs/heads/feature/page\037')" "its branches"
has "$R" "$(printf '\037feat: add a')" "and its commits"
is "$(jq_ base_found <<<"$(cat "$P5/github.json")")" true "the status says the base is there"
echo two > "$T/w5/b.txt"; askp commit "added b"
has "$(last)" "Nothing was committed" "a message that breaks the commit style is refused by the hook, and said"
has "$(cat "$P5/github-repo.txt")" "$(printf 'F\037A \037b.txt')" "what is uncommitted is listed"
askp "commit push" "feat: add b"
has "$(last)" "pushed 'feature/page'" "commit and push in one request, and the Push button pushes with delivery local too"
is "$(git -C "$T/o5.git" log -1 --format=%s feature/page)" "feat: add b" "the remote has it"
askp "rm -rf"
has "$(last)" "not something the GitHub page can ask for" "only its four verbs are ever run"
git clone -q "$T/o5.git" "$T/c5" 2>/dev/null; git -C "$T/c5" switch -q feature/page; echo x > "$T/c5/c.txt"
git -C "$T/c5" add -A; git -C "$T/c5" commit -q -m "feat: from elsewhere"; git -C "$T/c5" push -q origin feature/page
askp pull
has "$(last)" "'feature/page': 1 new commit(s)" "pull fast-forwards the checked-out branch"
is "$(git -C "$T/w5" log -1 --format=%s)" "feat: from elsewhere" "and the commit is here"
mkdir -p "$P5/phases"; : > "$P5/phases/build.running"; echo z > "$T/w5/z.txt"; askp commit "feat: z"
has "$(last)" "A phase is running" "nothing is touched while a phase runs in that folder"
rm "$P5/phases/build.running" "$T/w5/z.txt"
printf 'base dev\nprotected main,dev\ndelivery pr\n' > "$SYS/config/github.conf"
is "$(jq_ base_found <<<"$(github_status "$P5")")" false "a base this repo never had is said, not counted as no commits"

section "a finished task publishes itself"
mkdir -p "$SYS/playbooks/book"; printf 'build  dev\nretro  retro\n' > "$SYS/playbooks/book/phases"
printf 'base main\nprotected main\ndelivery push\n' > "$SYS/config/github.conf"
git init -q --bare "$T/o6.git"; git init -q -b main "$T/w6"; git -C "$T/w6" remote add origin "$T/o6.git"
git -C "$T/w6" commit -q --allow-empty -m start; git -C "$T/w6" push -q origin main
mk ap book "$T/w6"; P6="$MEM/projects/ap"; echo "INTEGRATIONS=github" >> "$P6/project.env"; mkdir -p "$P6/phases"
github_project_check ap >/dev/null; git -C "$T/w6" commit -q --allow-empty -m "add a"
no "a playbook not finished: nothing is published" github_autopublish "$P6"
touch "$P6/phases/build.done" "$P6/phases/retro.done"
yes "finished: it publishes" github_autopublish "$P6"
is "$(git -C "$T/o6.git" log -1 --format=%s feature/ap 2>/dev/null)" "add a" "the branch is on GitHub"
is "$(head -1 "$P6/github-last.txt" | cut -d' ' -f1-2)" "publish 0" "and the GitHub page says what it did"
no "GitHub has it all: not again" github_autopublish "$P6"
git -C "$T/w6" commit -q --allow-empty -m "add b"; echo x > "$T/w6/loose"
yes "a new commit after the task finished: it tries again" github_autopublish "$P6"
has "$(cat "$P6/github-last.txt")" "(loose)" "a refusal is on the page, naming the files"
no "and the same commit is tried once, not every minute" github_autopublish "$P6"
rm "$T/w6/loose"; git -C "$T/w6" commit -q --allow-empty -m "add c"
echo "autopublish off" >> "$SYS/config/github.conf"
no "autopublish off: left to the human" github_autopublish "$P6"
sed -i.x 's/^autopublish off$/autopublish on/; s/^delivery push$/delivery local/' "$SYS/config/github.conf"
no "delivery local: nothing leaves the machine" github_autopublish "$P6"
sed -i.x 's/^delivery local$/delivery push/' "$SYS/config/github.conf"
sed -i.x 's/^INTEGRATIONS=github$/INTEGRATIONS="github agencyos-sync"/' "$P6/project.env"
no "another app is linked too: that app delivers it" github_autopublish "$P6"
sed -i.x 's/^INTEGRATIONS=.*/INTEGRATIONS=github/' "$P6/project.env"
git -C "$T/w6" switch -q main
no "the checkout moved on to another branch: left alone" github_autopublish "$P6"
git -C "$T/w6" switch -q feature/ap
yes "back on its branch: published" github_autopublish "$P6"
is "$(git -C "$T/o6.git" log -1 --format=%s feature/ap)" "add c" "with every commit"
finish
