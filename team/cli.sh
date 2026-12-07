# brain team — projects shared with other people's brains. bin/brain sources this file for
# `brain team <verb>` (cmd_team); everything it defines starts with team_.
#
#   brain team share <project> <git-url> [name]   start a team on that project's code folder
#   brain team share <project>                    write this brain's apps into the team's team.conf again
#   brain team join <git-url> [--dir <folder>]    join one: its projects, its apps, its code
#   brain team sync                               now, instead of at the next brain watch tick
#   brain team status                             teams, their projects, who holds what, app drift
#   brain team release <project>                  drop a claim its holder's dead run left behind
#   brain team apps [team]                        install the team's apps at the team's commits
#
# The Studio's Team page (ui/main.js) reads memory/apps/team/status.txt, which team_watch
# writes, and stages memory/apps/team/.team-request — one line, a verb and its words, every
# one checked in team_requests — answered into last.txt.
#
# A team is one code repo. Every project here whose PROJECT_DIR is the team's code folder is
# shared — a Frappe app's home and all its tasks — with the app memory their briefs point
# at (memory/apps/<app>/workspaces/<id>/).
#
# The team's memory is a git repo whose work tree is memory/ itself and whose git dir is
# memory/apps/team/<team>.git, so a shared file sits at the same path in every brain and
# nothing is copied. It tracks only what team_files names; the rest of memory/ never leaves.
#
# What comes in is checked before it is merged (team_safe, team_clear): a teammate's push
# lands only under projects/<name>/ and apps/, never as a dot file (the cockpit's request
# files are dot files), a project.env (sourced as bash on the host) or a symlink, and never
# over a file of this brain's own. project.env is rebuilt here from the shared team.env,
# line by line, with this machine's PROJECT_DIR.
#
# A run claims its project first (team_run_gate): the claim is a commit pushed without a
# merge, so of two brains that start at once the remote takes one and refuses the other.

# Machine state, never shared and refused when it arrives: where the code is here, what the
# github and frappe apps saw in this checkout, runs in flight.
TEAM_LOCAL="project.env github.json github-repo.txt github-last.txt frappe-workspace.json bench *.running *.paused"

cmd_team() {
  case "${1:-}" in
    share)   shift; team_share "$@" ;;
    join)    shift; team_join "$@" ;;
    sync)    local t; for t in $(team_names); do team_sync "$t" && info "team $t: in sync" || true; done ;;
    status)  team_status ;;
    release) shift; team_release "$@" ;;
    apps)    shift; team_apps_cmd "$@" ;;
    *) die "usage: brain team share <project> [<git-url> [name]] | join <git-url> [--dir <folder>] | sync | status | release <project> | apps [team]" ;;
  esac
}

# A remote git may be handed: https, ssh or a path. Never ext:: (it runs a command) or an option.
team_url_ok() { [[ "$1" =~ ^(https://|ssh://|file://|git@|/)[A-Za-z0-9@:/._~+-]+$ ]]; }
team_names() { local d; for d in "$MEM"/apps/team/*.git; do [ -d "$d" ] && basename "$d" .git; done; return 0; }
team_git() { local t="$1"; shift; git -C "$MEM" --git-dir="$MEM/apps/team/$t.git" --work-tree="$MEM" "$@"; }
team_me() { echo "$(git config user.name 2>/dev/null || echo "${USER:-someone}")@$(hostname -s 2>/dev/null || echo here)"; }
team_dir() { team_git "$1" config brain.dir 2>/dev/null || true; }
team_env() { awk -F= -v k="$2" '$1 == k { sub(/^[^=]*=/, ""); print }' "$1" 2>/dev/null | tr -d "\"'" || true; } # file KEY -> value
team_busy() { compgen -G "$1/phases/*.running" >/dev/null || compgen -G "$1/.*-running" >/dev/null || [ -f "$1/.launching" ]; }

team_projects() { # team -> its projects here: every one whose code folder is the team's
  local dir f p; dir="$(team_dir "$1")"; [ -n "$dir" ] || return 0
  for f in "$MEM"/projects/*/project.env; do
    [ -f "$f" ] || continue
    p="$(team_env "$f" PROJECT_DIR)"
    [ "${p/#\~/$HOME}" != "$dir" ] || basename "$(dirname "$f")"
  done; return 0
}
team_of() { # project -> its team; non-zero when it is nobody's
  local t; for t in $(team_names); do
    case " $(team_projects "$t" | tr '\n' ' ') " in *" $1 "*) echo "$t"; return 0 ;; esac
  done; return 1
}

team_files() { # team -> every file here that is the team's, tracked yet or not
  local t="$1" p x; local -a skip=(-name '.*') names
  read -ra names <<< "$TEAM_LOCAL"; for x in "${names[@]}"; do skip+=(-o -name "$x"); done
  { echo "apps/team/$t"; team_projects "$t" | sed 's|^|projects/|'
    for p in $(team_projects "$t"); do
      grep -oE '\$BRAIN_MEMORY/apps/[a-z0-9][a-z0-9-]*/workspaces/[A-Za-z0-9_-]+/' "$MEM/projects/$p/brief.md" 2>/dev/null | sed 's|^\$BRAIN_MEMORY/||; s|/$||' || true
    done; } | sort -u | while read -r p; do
    [ -d "$MEM/$p" ] && (cd "$MEM" && find "$p" \( "${skip[@]}" \) -prune -o -type f -print) || true
  done
}

team_commit() { # team -> what changed here, committed
  local t="$1" p c who at now; now="$(date +%s)"
  for p in $(team_projects "$t"); do # project.env without the machine's own line is what travels
    grep -v '^PROJECT_DIR=' "$MEM/projects/$p/project.env" > "$MEM/projects/$p/team.env.tmp" || true
    if cmp -s "$MEM/projects/$p/team.env.tmp" "$MEM/projects/$p/team.env"; then rm -f "$MEM/projects/$p/team.env.tmp"
    else mv "$MEM/projects/$p/team.env.tmp" "$MEM/projects/$p/team.env"; fi
  done
  # A claim of this brain's whose run is over. Not in its first two minutes: the gate
  # writes it before the run's own marker exists.
  for c in "$MEM/apps/team/$t/claims"/*; do
    [ -f "$c" ] || continue
    who="$(sed -n 1p "$c")"; at="$(sed -n 2p "$c" | tr -dc 0-9)"
    [ "$who" = "$(team_me)" ] && [ $((now - ${at:-0})) -gt 120 ] && ! team_busy "$MEM/projects/$(basename "$c")" && rm -f "$c"
  done
  team_git "$t" add -u >/dev/null 2>&1 || true
  # -f: memory's own .gitignore hides projects/ from every repo on this work tree.
  team_files "$t" | (cd "$MEM" && tr '\n' '\0' | xargs -0 git --git-dir="$MEM/apps/team/$t.git" --work-tree="$MEM" add -f -- 2>/dev/null) || true
  team_git "$t" diff --cached --quiet 2>/dev/null \
    || team_git "$t" commit -qm "$(team_me): $(team_git "$t" diff --cached --name-status | awk -F'\t' '
        { n = split($NF, a, "/"); what = "app memory" }
        $NF ~ /^apps\/team\/[^\/]+\/claims\// { what = ($1 == "D" ? "finished a run on " : "started a run on ") a[n] }
        $NF ~ /^apps\/team\/[^\/]+\/team\.conf$/ { what = "the team apps" }
        $NF ~ /^projects\// { what = a[2] }
        !seen[what]++ { out = out (out == "" ? "" : ", ") what; if (++k == 4) exit }
        END { print out }')" >/dev/null
  # The Team page knows people by their commits: a brain that joined and has changed nothing
  # yet says so, or nobody else sees it is on the team.
  team_git "$t" log --format=%s 2>/dev/null | awk -v m="$(team_me): " 'index($0, m) == 1 { f = 1 } END { exit !f }' \
    || team_git "$t" commit -q --allow-empty -m "$(team_me): joined the team" >/dev/null
}

team_safe() { # team ref -> non-zero, saying why, unless every file in that tree may land in this memory
  local bad
  bad="$(team_git "$1" ls-tree -r "$2" | awk -v local_names="$TEAM_LOCAL" '
    BEGIN { n = split(local_names, l, " "); for (i = 1; i <= n; i++) { g = l[i]; gsub(/\./, "[.]", g); gsub(/\*/, ".*", g); re = re (i > 1 ? "|" : "") g } }
    { mode = $1; path = $0; sub(/^[^\t]*\t/, "", path); m = split(path, part, "/"); why = "" }
    mode != "100644" && mode != "100755" { why = "not a plain file" }
    path !~ /^projects\/[a-z0-9][a-z0-9-]*\/[^\/]/ && path !~ /^apps\/team\/[a-z0-9][a-z0-9-]*\/[^\/]/ && path !~ /^apps\/[a-z0-9][a-z0-9-]*\/workspaces\/[A-Za-z0-9_-]+\/[^\/]/ { why = "outside the projects and the app memory a team shares" }
    { for (i = 1; i <= m; i++) { if (part[i] ~ /^\./ || part[i] ~ /\.git$/) why = "a dot file or a git folder"; if (part[i] ~ ("^(" re ")$")) why = "a file of one machine only" } }
    why != "" { print why ": " path }' | head -5)"
  [ -z "$bad" ] || { echo "$bad"; return 1; }
}

team_clear() { # team ref -> non-zero, saying why, when merging that tree would write over something of this brain's
  local t="$1" ref="$2" f p
  if team_git "$t" rev-parse -q --verify HEAD >/dev/null 2>&1; then team_git "$t" diff --name-only --diff-filter=A HEAD "$ref"
  else team_git "$t" ls-tree -r --name-only "$ref"; fi | while read -r f; do
    # Memory's .gitignore makes every file under projects/ expendable to git: it would be replaced without a word.
    if [ -e "$MEM/$f" ] && ! team_git "$t" ls-files --error-unmatch -- "$f" >/dev/null 2>&1; then echo "$f exists here and is not the team's"; exit 1; fi
    case "$f" in projects/*/team.env) p="${f#projects/}"; p="${p%%/*}"
      [ ! -f "$MEM/projects/$p/project.env" ] || team_git "$t" ls-files --error-unmatch -- "projects/$p/team.env" >/dev/null 2>&1 \
        || { echo "a project '$p' exists here already and is not the team's"; exit 1; } ;;
    esac
  done
}

team_env_ok() { # team.env -> true when sourcing it as bash can only set variables, and none names a path
  awk '
    /^$/ || /^#/ { next }
    !match($0, /^[A-Z][A-Z0-9_]*=/) { exit 1 }
    { k = substr($0, 1, RLENGTH - 1); v = substr($0, RLENGTH + 1)
      if (v ~ /^\047[^\047]*\047$/) v = substr(v, 2, length(v) - 2); else if (v !~ /^[A-Za-z0-9_.:@,+-]*$/) exit 1
      if (k == "PROJECT_DIR") exit 1
      if (k ~ /^(PLAYBOOK|KIND|THINK_ROLE|BUILD_ROLE|CLIENT|EVAL)$/ && v !~ /^[a-z0-9][a-z0-9-]*$/) exit 1 }' "$1"
}

team_arrived() { # team [old-head] -> what a merge brought, put to use
  local t="$1" old="${2:-}" f p dir env; dir="$(team_dir "$t")"
  # Every shared project gets its project.env: the team's lines, checked one by one because
  # the file is sourced as bash on this host, and this machine's code folder.
  for f in $(team_git "$t" ls-files ':(glob)projects/*/team.env'); do
    p="${f#projects/}"; p="${p%%/*}"; env="$MEM/projects/$p/project.env"
    team_env_ok "$MEM/$f" || { echo "projects/$p/team.env has a line that is not a plain KEY=value — its project.env stays as it was"; continue; }
    { cat "$MEM/$f"; printf 'PROJECT_DIR=%s\n' "$dir"; } > "$env.tmp"
    if cmp -s "$env.tmp" "$env"; then rm -f "$env.tmp"; else mv "$env.tmp" "$env"; fi
  done
  # A retro someone else ran: its lessons become a source here, which this brain compiles
  # into its own knowledge/ like any other (brain lint lists it until it is).
  if [ -n "$old" ]; then team_git "$t" diff --name-only "$old" HEAD -- ':(glob)projects/*/phases/retro.md'
  else team_git "$t" ls-files ':(glob)projects/*/phases/retro.md'; fi | while read -r f; do
    [ -f "$MEM/$f" ] || continue
    p="${f#projects/}"; p="${p%%/*}"; mkdir -p "$MEM/sources"
    cp "$MEM/$f" "$MEM/sources/team-$p-retro.md"
    echo "$p finished its retro: its lessons are in sources/team-$p-retro.md, to compile into your knowledge (brain open)"
  done
}

team_pull() { # team -> the remote merged in. 1: unreachable; 2: refused or a conflict, said on stdout
  local t="$1" why old f
  team_git "$t" fetch -q origin 2>/dev/null || { echo "the team's repo did not answer — not synced"; return 1; }
  team_git "$t" rev-parse -q --verify origin/main >/dev/null 2>&1 || return 0
  ! team_git "$t" merge-base --is-ancestor origin/main HEAD 2>/dev/null || return 0
  why="$(team_safe "$t" origin/main)" || { echo "not merged — the team's repo holds what a team may not share: $why"; return 2; }
  why="$(team_clear "$t" origin/main)" || { echo "not merged — $why"; return 2; }
  old="$(team_git "$t" rev-parse -q --verify HEAD 2>/dev/null || true)"
  if ! team_git "$t" merge -q --no-edit origin/main >/dev/null 2>&1; then
    why="$(team_git "$t" diff --name-only --diff-filter=U | tr '\n' ' ')"
    if [ -n "$(printf '%s\n' $why | grep -v "^apps/team/$t/claims/" || true)" ]; then
      team_git "$t" merge --abort >/dev/null 2>&1 || true
      echo "not merged — you and a teammate both changed: ${why}. Settle it by hand: git -C $MEM --git-dir=apps/team/$t.git --work-tree=. merge origin/main"
      return 2
    fi
    # Only claims two brains changed at once: the remote's stand, it is where a claim is decided.
    for f in $why; do
      if team_git "$t" cat-file -e "origin/main:$f" 2>/dev/null; then team_git "$t" show "origin/main:$f" > "$MEM/$f"; team_git "$t" add -f -- "$f"
      else rm -f "$MEM/$f"; team_git "$t" rm -q --cached -- "$f" >/dev/null 2>&1 || true; fi
    done
    team_git "$t" commit -q --no-edit >/dev/null
  fi
  team_arrived "$t" "$old"
}

team_sync() { # team -> committed, merged, pushed. Says only what matters; non-zero when it is not in sync
  local t="$1"
  team_commit "$t"
  team_pull "$t" || return $?
  team_git "$t" push -q origin main 2>/dev/null || { echo "could not push to the team's repo — trying again at the next sync"; return 3; }
}

team_watch() { # every tick; each team at most every BRAIN_TEAM_EVERY seconds, a problem said once
  local t gd now out rc did=""; now="$(date +%s)"
  team_requests && did=1
  for t in $(team_names); do
    gd="$MEM/apps/team/$t.git"
    [ -n "$did" ] || [ $((now - $(cat "$gd/brain-synced" 2>/dev/null || echo 0))) -ge "${BRAIN_TEAM_EVERY:-20}" ] || continue
    echo "$now" > "$gd/brain-synced"
    rc=0; out="$(team_sync "$t" 2>&1)" || rc=$?
    [ "$out" = "$(cat "$gd/brain-said" 2>/dev/null || true)" ] || { [ -z "$out" ] || printf '%s\n' "$out" | sed "s/^/▸ team $t: /"; }
    printf '%s' "$out" > "$gd/brain-said"; echo "$rc" > "$gd/brain-rc"; [ "$rc" != 0 ] || echo "$now" > "$gd/brain-ok"
    did=1
  done
  if [ -n "$did" ]; then team_text > "$MEM/apps/team/status.txt.tmp" 2>/dev/null && mv "$MEM/apps/team/status.txt.tmp" "$MEM/apps/team/status.txt" || true; fi
  return 0
}

# What the Team page shows, as text, because the cockpit cannot run git: one record a line,
# fields split by the unit separator (0x1f).
#   M me                                      who this brain is to the team
#   T team remote dir rc synced-at said       rc: 0 in sync, 1 unreachable, 2 stopped (said: why), 3 not pushed yet
#   P team project holder since               holder empty when nobody runs it
#   A team app state theirs here source       state: same | differs | missing | local
#   L team unix-time subject                  the team's last 40 commits, newest first
team_text() {
  local t gd u=$'\037' p c a src commit path ver state have
  printf 'M%s%s\n' "$u" "$(team_me)"
  for t in $(team_names); do
    gd="$MEM/apps/team/$t.git"
    printf 'T%s%s%s%s%s%s%s%s%s%s%s%s\n' "$u" "$t" "$u" "$(team_git "$t" config --get remote.origin.url)" "$u" "$(team_dir "$t")" "$u" \
      "$(cat "$gd/brain-rc" 2>/dev/null || echo 0)" "$u" "$(cat "$gd/brain-ok" 2>/dev/null || echo 0)" "$u" "$(tr '\n' ' ' < "$gd/brain-said" 2>/dev/null || true)"
    for p in $(team_projects "$t"); do
      c="$MEM/apps/team/$t/claims/$p"
      printf 'P%s%s%s%s%s%s%s%s\n' "$u" "$t" "$u" "$p" "$u" "$(sed -n 1p "$c" 2>/dev/null || true)" "$u" "$(sed -n 2p "$c" 2>/dev/null | tr -dc 0-9 || true)"
    done
    team_apps_need "$t" | while read -r a src commit path ver state have; do
      printf 'A%s%s%s%s%s%s%s%s%s%s%s%s\n' "$u" "$t" "$u" "$a" "$u" "$state" "$u" "$ver" "$u" "$have" "$u" "$src"
    done
    team_git "$t" log --no-merges -n 40 --format="L$u$t$u%at$u%s" 2>/dev/null || true
  done
}

team_request_run() { # verb a b c — in a subshell: 64 is "not a request"
  local name='^[a-z0-9][a-z0-9-]*$' data="$MEM/apps/team"
  export BRAIN_NONINTERACTIVE=1   # nothing here may wait for a key: this is the watcher
  case "$1" in
    sync)    [ -z "${2:-}" ] || exit 64; local t; for t in $(team_names); do team_sync "$t" || true; done ;;
    release) [[ "${2:-}" =~ $name ]] && [ -z "${3:-}" ] || exit 64; team_release "${2:-}" ;;
    share)   [[ "${2:-}" =~ $name ]] && team_url_ok "${3:-}" && { [ -z "${4:-}" ] || [[ "${4:-}" =~ $name ]]; } || exit 64; team_share "${2:-}" "${3:-}" ${4:-} ;;
    pin)     [[ "${2:-}" =~ $name ]] && [ -z "${3:-}" ] || exit 64; team_share "${2:-}" ;;
    join)    team_url_ok "${2:-}" && [[ "${3:-}" =~ ^/[A-Za-z0-9_./-]+$ ]] && [ -z "${4:-}" ] || exit 64; team_join "${2:-}" --dir "${3:-}" ;;
    apps)    [[ "${2:-}" =~ $name ]] && [ -d "$data/${2:-}.git" ] && [ -z "${3:-}" ] || exit 64; team_apps_match "${2:-}" ;;
    *) exit 64 ;;
  esac
}

team_requests() { # the Studio's request, if one waits: checked word by word, run, answered into last.txt. Non-zero when none
  local data="$MEM/apps/team" verb a b c rc=0 out
  [ -f "$data/.team-request" ] || return 1
  read -r verb a b c < "$data/.team-request" || true; rm -f "$data/.team-request"
  out="$(team_request_run "$verb" "$a" "$b" "$c" 2>&1)" || rc=$?
  [ "$rc" != 64 ] || out="not a request the Team page makes"
  { echo "$(date +%s) $rc $verb"; printf '%s\n' "$out" | sed 's/^▸ //; s/^brain: //'; } > "$data/last.txt"
  return 0
}

team_run_gate() { # project project-dir -> non-zero while a teammate's run holds it; else it is claimed for this brain
  local t c who n rc; t="$(team_of "$1")" || return 0
  c="$MEM/apps/team/$t/claims/$1"
  for n in 1 2 3 4 5; do
    rc=0; team_sync "$t" >/dev/null 2>&1 || rc=$?
    [ "$rc" != 1 ] || { info "team $t: its repo did not answer — running '$1' without a claim, a teammate may be on it too"; return 0; }
    [ "$rc" != 2 ] || { echo "team $t is not in sync, so nobody can tell who is on '$1' — see: brain team sync"; return 1; }
    who="$(sed -n 1p "$c" 2>/dev/null || true)"
    [ -z "$who" ] || [ "$who" = "$(team_me)" ] || { echo "'$1' is being run by $who — it is theirs until that run ends (a dead run: brain team release $1)"; return 1; }
    mkdir -p "$(dirname "$c")"; printf '%s\n%s\n' "$(team_me)" "$(date +%s)" > "$c"
    team_commit "$t"
    # No merge before this push: the remote takes it only if nobody pushed since the sync
    # above, which is what makes the claim one brain's and not two.
    team_git "$t" push -q origin main 2>/dev/null && return 0
    [ -n "$who" ] || { team_git "$t" reset -q HEAD~1 >/dev/null 2>&1 || true; rm -f "$c"; }
  done
  echo "could not claim '$1' in five tries — the team's repo keeps moving; try again"; return 1
}

team_release() { # project
  local t; t="$(team_of "${1:-}")" || die "'${1:-}' is not a team's project"
  team_sync "$t" >/dev/null || true   # first what the team has: the claim may have changed since
  rm -f "$MEM/apps/team/$t/claims/$1"
  team_sync "$t" && info "'$1' is free again"
}

team_apps() { # team -> the installed apps its projects run on, and the apps those require
  local t="$1" p f v w d todo="team" a seen=" "
  for p in $(team_projects "$t"); do
    f="$MEM/projects/$p/project.env"
    v="$(team_env "$f" PLAYBOOK)"; [ -z "$v" ] || for d in "$SYS"/apps/*/playbooks/"$v"/; do [ -d "$d" ] && todo="$todo $(basename "$(dirname "$(dirname "$d")")")"; done
    v="$(team_env "$f" KIND)"; [ -z "$v" ] || for d in "$SYS"/apps/*/app.conf; do [ -f "$d" ] && [ "$(awk '$1 == "kind" { print $2 }' "$d")" = "$v" ] && todo="$todo $(basename "$(dirname "$d")")"; done
    for w in $(team_env "$f" THINK_ROLE) $(team_env "$f" BUILD_ROLE); do for d in "$SYS"/apps/*/roles/"$w".md; do [ -f "$d" ] && todo="$todo $(basename "$(dirname "$(dirname "$d")")")"; done; done
    for w in $(team_env "$f" INTEGRATIONS); do [ ! -f "$SYS/apps/$w/app.conf" ] || todo="$todo $w"; done
  done
  while [ -n "$todo" ]; do
    set -- $todo; [ $# -gt 0 ] || break; a="$1"; shift; todo="$*"
    case "$seen" in *" $a "*) continue ;; esac; seen="$seen$a "
    echo "$a"; todo="$todo $(awk '$1 == "requires" { $1 = ""; print }' "$SYS/apps/$a/app.conf" 2>/dev/null | tr '\n' ' ')"
  done | sort
}

team_pin() { # team -> apps/team/<team>/team.conf: what a brain needs to work on this team's projects
  local t="$1" a dir; dir="$(team_dir "$t")"; mkdir -p "$MEM/apps/team/$t"
  { echo "team $t"; echo "brain $BRAIN_VERSION"
    echo "code $(git -C "$dir" config --get remote.origin.url 2>/dev/null || echo -)"
    for a in $(team_apps "$t"); do
      awk -v n="$a" -v v="$(awk '$1 == "version" { print $2 }' "$SYS/apps/$a/app.conf" 2>/dev/null || true)" '$1 == n { print "app", $1, $2, $3, $4, (v == "" ? "-" : v) }' "$SYS/apps.lock" 2>/dev/null || true
    done
  } > "$MEM/apps/team/$t/team.conf"
}

team_apps_need() { # team -> "app source commit path version state here" for each app its team.conf names
  local a src commit path ver have state
  awk '$1 == "app" { print $2, $3, $4, $5, ($6 == "" ? "-" : $6) }' "$MEM/apps/team/$1/team.conf" 2>/dev/null | while read -r a src commit path ver; do
    [[ "$a" =~ ^[a-z0-9][a-z0-9-]*$ ]] && [[ "$path" =~ ^[A-Za-z0-9_./-]+$ ]] && [[ "$ver" =~ ^[A-Za-z0-9.+-]+$ ]] || continue
    have="$(awk '$1 == "version" { print $2 }' "$SYS/apps/$a/app.conf" 2>/dev/null || true)"
    if [ -n "$have" ] && [ "$have" = "$ver" ]; then state=same
    elif [[ "$src" =~ ^[A-Za-z0-9_.-]+/[A-Za-z0-9_.-]+$ ]] || { team_url_ok "$src" && [[ "$src" != /* ]]; }; then state="$( [ -n "$have" ] && echo differs || echo missing )"
    else state=local; src="-"; fi   # a folder on a teammate's machine, or nothing git may be handed
    echo "$a $src $commit $path $ver $state ${have:--}"
  done
}

team_apps_match() { # team -> its apps here as the team runs them. The caller has asked the human: an app's commands run on this machine
  local a src commit path ver state have bad=0
  while read -r a src commit path ver state have <&3; do
    case "$state" in
      same) continue ;;
      local) info "'$a' comes from a folder on a teammate's machine — ask them for it: brain app install $a --from <folder>"; bad=1; continue ;;
    esac
    info "$a $ver from $src"
    ( export BRAIN_APP_COMMIT="$commit" BRAIN_TRUST_APP="$a"; app_install "$a" --from "$src" "$path" ) || { info "'$a' was not installed"; bad=1; }
  done 3< <(team_apps_need "$1")
  return "$bad"
}

team_apps_cmd() { # [team]
  local t need
  for t in ${1:-$(team_names)}; do
    [ -d "$MEM/apps/team/$t.git" ] || die "no team '$t'"
    need="$(team_apps_need "$t" | awk '$6 != "same" { print "    " $1, $5, "from", $2, ($7 == "-" ? "(not installed)" : "(here: " $7 ")") }')"
    [ -n "$need" ] || { info "team $t: this brain runs the team's apps"; continue; }
    info "team $t runs these apps at another version than this brain:"; echo "$need"
    if interactive; then
      case "$(ask "Install them as the team has them? An app's commands run on this Mac. (y/N)")" in y|Y|yes) ;; *) continue ;; esac
    fi
    team_apps_match "$t" || true
  done
}

team_ignore() { # memory's own repo never takes a team's git dir in
  grep -qxF 'apps/team/*.git/' "$MEM/.gitignore" 2>/dev/null || printf '# The team app: each team'"'"'s repo. Its work tree is memory/ itself.\napps/team/*.git/\n' >> "$MEM/.gitignore"
}

team_init() { # team url -> its git dir, empty
  local gd="$MEM/apps/team/$1.git"
  git --git-dir="$gd" init -q; team_git "$1" config core.bare false; team_git "$1" symbolic-ref HEAD refs/heads/main
  team_git "$1" remote add origin "$2"
  # ponytail: two people's edits to one markdown file are both kept, line by line, never a
  # conflict that stops the sync — an agent tidies a doubled paragraph. Other files conflict.
  echo '*.md merge=union' > "$gd/info/attributes"
}

team_share() { # <project> [<git-url> [name]]
  local p="${1:-}" url="${2:-}" t dir gd
  [[ "$p" =~ ^[a-z0-9][a-z0-9-]*$ ]] && [ -f "$MEM/projects/$p/project.env" ] || die "usage: brain team share <project> [<git-url> [name]] — no project '$p'"
  if t="$(team_of "$p")"; then
    [ -z "$url" ] || die "'$p' is shared already, with the team $t"
    team_pin "$t"; team_sync "$t" || exit 1
    info "team $t: team.conf names this brain's apps again"; return 0
  fi
  [ -n "$url" ] || die "usage: brain team share $p <git-url> — an empty private repo your team can push to"
  team_url_ok "$url" || die "'$url' is not a git URL: https://…, ssh://…, git@host:owner/repo or a path"
  dir="$(team_env "$MEM/projects/$p/project.env" PROJECT_DIR)"; dir="${dir/#\~/$HOME}"
  [ -d "$dir" ] || die "'$p' has no code folder here ($dir)"
  [[ "$dir" =~ ^[A-Za-z0-9_./-]+$ ]] || die "the code folder's path has characters a project.env cannot carry: $dir"
  t="${3:-$(slug "$(basename "$dir")" | sed 's/^-*//; s/-*$//')}"
  [[ "$t" =~ ^[a-z0-9][a-z0-9-]*$ ]] || die "'$t' is not a usable team name"
  gd="$MEM/apps/team/$t.git"; [ ! -e "$gd" ] || die "a team '$t' exists here already"
  [ -z "$(git ls-remote --heads -- "$url" 2>/dev/null)" ] || die "$url is not empty — to work with the team that is there: brain team join $url"
  team_ignore; mkdir -p "$MEM/apps/team"
  team_init "$t" "$url"; team_git "$t" config brain.dir "$dir"
  team_pin "$t"
  team_sync "$t" || { rm -rf "$gd"; die "nothing was shared: could not push to $url"; }
  info "team $t: every project in $dir is shared from now on, at each brain watch tick:"
  team_projects "$t" | sed 's/^/    /'
  team_git "$t" ls-files | awk -F/ '$1 == "apps" && $2 != "team" { print "    " $1 "/" $2 "/" $3 "/" $4 "/  (app memory their briefs name)" }' | sort -u
  info "a teammate joins with: brain team join $url --dir <their checkout of the code>"
}

team_join() { # <git-url> [--dir <code folder>]
  local url="${1:-}" dir="" t gd tmp conf need code why
  [ -n "$url" ] || die "usage: brain team join <git-url> [--dir <code folder>]"
  team_url_ok "$url" || die "'$url' is not a git URL: https://…, ssh://…, git@host:owner/repo or a path"
  [ "${2:-}" != --dir ] || dir="${3:?--dir needs a folder}"
  team_ignore; mkdir -p "$MEM/apps/team"; tmp="$MEM/apps/team/joining.git"; rm -rf "$tmp"
  team_init joining "$url"
  team_join_stop() { rm -rf "$tmp"; die "$*"; }
  team_git joining fetch -q origin 2>/dev/null && team_git joining rev-parse -q --verify origin/main >/dev/null 2>&1 || team_join_stop "no team at $url (nothing on its main branch, or no access)"
  why="$(team_safe joining origin/main)" || team_join_stop "not joined — that repo holds what a team may not share: $why"
  t="$(team_git joining ls-tree --name-only origin/main apps/team/ | sed 's|^apps/team/||')"
  [[ "$t" =~ ^[a-z0-9][a-z0-9-]*$ ]] || team_join_stop "that repo is not one team's memory"
  gd="$MEM/apps/team/$t.git"; [ ! -e "$gd" ] || team_join_stop "this brain is in the team '$t' already"
  conf="$(team_git joining show "origin/main:apps/team/$t/team.conf" 2>/dev/null || true)"
  need="$(printf '%s\n' "$conf" | awk '$1 == "brain" { print $2 }' | tr -dc 0-9)"
  [ "${need:-0}" -le "$BRAIN_VERSION" ] || team_join_stop "the team works on brain $need, this base is $BRAIN_VERSION — brain update, then join"
  code="$(printf '%s\n' "$conf" | awk '$1 == "code" { print $2 }')"
  [ -n "$dir" ] || dir="$DEV/$(basename "${code%.git}")"
  dir="${dir/#\~/$HOME}"; [[ "$dir" =~ ^/[A-Za-z0-9_./-]+$ ]] || team_join_stop "--dir needs a full path of letters, digits, . _ - and /: $dir"
  if [ -e "$dir/.git" ]; then :
  elif [ -e "$dir" ]; then team_join_stop "$dir exists and is not a git checkout"
  elif ! team_url_ok "$code"; then team_join_stop "the team's code has no remote git can clone — get it from a teammate and name it with --dir"
  else info "cloning $code into $dir"; git clone -q -- "$code" "$dir" || team_join_stop "could not clone $code"; fi
  why="$(team_clear joining origin/main)" || team_join_stop "not joined — $why"
  mv "$tmp" "$gd"; team_git "$t" config brain.dir "$dir"
  team_git "$t" checkout -q -B main origin/main
  team_arrived "$t" | sed 's/^/▸ /'
  info "joined the team $t: $(team_projects "$t" | tr '\n' ' ')— code in $dir, synced at each brain watch tick"
  # The same apps as the team: named here, installed only when the human says so.
  [ -z "$(team_apps_need "$t" | awk '$6 != "same"')" ] || { if interactive; then team_apps_cmd "$t"; else info "the team runs apps this brain has not, or has at another version: brain team apps $t"; fi; }
}

team_status() {
  local t c
  [ -n "$(team_names)" ] || { info "no team yet — brain team share <project> <git-url>, or brain team join <git-url>"; return 0; }
  for t in $(team_names); do
    echo "$t   $(team_git "$t" config --get remote.origin.url)   code: $(team_dir "$t")"
    team_projects "$t" | while read -r c; do
      echo "  $c$( [ ! -f "$MEM/apps/team/$t/claims/$c" ] || echo "   ← running: $(sed -n 1p "$MEM/apps/team/$t/claims/$c")")"
    done
    team_apps_need "$t" | awk '$6 != "same" { print "  app " $1 ": the team runs " $5 ", this brain " ($7 == "-" ? "has not got it" : $7) " — brain team apps" }'
  done
}
