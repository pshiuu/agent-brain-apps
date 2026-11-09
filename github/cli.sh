# brain github — the github app's host verbs. bin/brain sources this file for
# `brain github <verb>` (cmd_github). It uses only the launcher's documented helpers
# (system/skills/app-format/SKILL.md); everything it defines starts with github_.
#
#   brain github conventions [project]   the git conventions that project's agents follow
#   brain github publish [project]       push the project's branch and, with delivery pr,
#                                        open its pull request (or show the open one)
#   brain github status [project]        where its work is: branch, commits, pushed, pull request
#
# Each `brain watch` tick (github_watch) refreshes that status for one project, at most once
# a minute each, into memory/projects/<p>/github.json — so any app's Studio page can show
# whether a task was committed, pushed, opened as a pull request and merged.
#
# Pushing happens here, with the host's own git and gh login: a sandbox never holds a
# GitHub credential. Before anything leaves the machine, publish checks the branch and the
# commits against the same conventions the agents were given (skills/git-workflow).

cmd_github() {
  case "${1:-}" in
    conventions) shift; github_conventions "$@" ;;
    publish)     shift; github_publish "$@" ;;
    status)      shift; local d; d="$(github_pdir "${1:-}")" || exit 1; github_status "$d" ;;
    *) die "usage: brain github conventions|publish|status [project]" ;;
  esac
}

github_pdir() { # [project] -> its memory folder
  local p="${1:-}"
  [ -n "$p" ] || p="$(project_name)" || exit 1
  [[ "$p" =~ ^[a-z0-9][a-z0-9-]*$ ]] && [ -f "$MEM/projects/$p/project.env" ] || die "no project '$p'"
  echo "$MEM/projects/$p"
}

github_conventions() { # [project] -> "key value" lines (skills/git-workflow/conventions.sh)
  local pdir; pdir="$(github_pdir "${1:-}")" || exit 1
  BRAIN_SYSTEM="$SYS" bash "$SYS/apps/github/skills/git-workflow/conventions.sh" "$pdir"
}

github_remote() { # dir -> the remote work goes to: origin, else the only remote there is
  local all; all="$(git -C "$1" remote 2>/dev/null || true)"
  if printf '%s\n' "$all" | grep -qx origin; then echo origin
  elif [ -n "$all" ] && [ "$(printf '%s\n' "$all" | wc -l | tr -d ' ')" = 1 ]; then echo "$all"
  else return 1; fi
}
github_repo() { # dir remote -> owner/repo when that remote is on github.com, else nothing
  git -C "$1" config --get "remote.$2.url" 2>/dev/null | sed -nE 's#^(https://github\.com/|git@github\.com:|ssh://git@github\.com/)([^/]+/[^/]+)$#\2#p' | sed 's/\.git$//' || true
}

# The commit-msg hook: the project's commit style checked at every commit, in the sandbox as
# much as here (system/ and memory/ are mounted at the same paths), so a subject that is too
# long is refused when it is written, not found at publish. Ours is marked; a hook of the
# repo's own is never replaced, and core.hooksPath (a team's own hooks) is left alone.
github_hook() { # dir project-memory-folder
  local hooks f mark="# brain github: commit-msg"
  [ -z "$(git -C "$1" config --get core.hooksPath 2>/dev/null || true)" ] || return 0
  hooks="$(git -C "$1" rev-parse --git-path hooks 2>/dev/null)" || return 0
  case "$hooks" in /*) ;; *) hooks="$1/$hooks" ;; esac
  f="$hooks/commit-msg"
  [ ! -f "$f" ] || grep -qF "$mark" "$f" || return 0
  mkdir -p "$hooks"
  printf '#!/bin/sh
%s — the project'"'"'s commit style (apps/github/skills/git-workflow/subject.sh).
# Delete this file to turn it off; the next phase puts it back while the project is linked.
s=%q
[ -f "$s" ] || exit 0
exec bash "$s" check "$1" %q
' \
    "$mark" "$SYS/apps/github/skills/git-workflow/subject.sh" "$2" > "$f.tmp" && chmod +x "$f.tmp" && mv "$f.tmp" "$f"
}

github_publish() { # [project]
  local pdir dir conv base protected delivery draft reviewers commits branch bad r remote repo want
  pdir="$(github_pdir "${1:-}")" || exit 1
  conv="$(github_conventions "$(basename "$pdir")")" || exit 1
  github_get() { printf '%s\n' "$conv" | awk -v k="$1" '$1 == k { print $2 }'; }
  base="$(github_get base)"; protected="$(github_get protected)"; delivery="$(github_get delivery)"
  draft="$(github_get draft)"; reviewers="$(github_get reviewers)"; commits="$(github_get commits)"
  [ "$delivery" != local ] || die "delivery is local for $(basename "$pdir"): its commits stay on this machine. Change it in Admin → Apps → GitHub, or in the brief's ## Git"
  dir="$(awk -F= '$1 == "PROJECT_DIR" { print $2 }' "$pdir/project.env" | tr -d '"')"; dir="${dir/#\~/$HOME}"
  git -C "$dir" rev-parse --git-dir >/dev/null 2>&1 || die "$dir is not a git repository"
  remote="$(github_remote "$dir")" || die "$dir has no remote to push to — or several, and none called origin. Name the one to publish to origin: git -C $dir remote rename <name> origin"
  repo="$(github_repo "$dir" "$remote")"
  branch="$(git -C "$dir" branch --show-current)"
  [ -n "$branch" ] || die "$dir is not on a branch"
  # A brain/<phase> branch from before the task branches: published under the task's name.
  want="$(github_task_branch "$pdir")"
  if [[ "$branch" == brain/* ]] && [ -n "$want" ] && ! git -C "$dir" rev-parse -q --verify "refs/heads/$want" >/dev/null 2>&1; then
    git -C "$dir" branch -m "$branch" "$want" || die "could not rename '$branch' to '$want'"
    info "'$branch' is now '$want', the task's branch"; branch="$want"
  fi
  case ",$protected,$base," in *",$branch,"*) die "$dir is on '$branch', which nobody commits to directly. The work belongs on its own branch: nothing was pushed" ;; esac
  [ -z "$(git -C "$dir" status --porcelain)" ] || die "$dir has uncommitted changes: commit or stash them first"
  github_hook "$dir" "$pdir"
  git -C "$dir" fetch -q "$remote" "+refs/heads/$base:refs/remotes/$remote/$base" || die "could not fetch $remote/$base from $dir — is there a '$base' branch on $remote? (the GitHub base setting)"
  [ "$(git -C "$dir" rev-list --count "$remote/$base..HEAD" 2>/dev/null || echo 0)" -gt 0 ] || die "'$branch' has no commits beyond $remote/$base"
  # Commits not pushed yet that break the style (made before the hook, or past it) are put
  # right here: subjects shortened at a word, the rest into the body, a missing type made
  # chore:. Only those: history that is already on the remote is never rewritten.
  local from="$remote/$base" s bad=0 sub one; one="$(mktemp)"
  git -C "$dir" rev-parse -q --verify "refs/remotes/$remote/$branch" >/dev/null 2>&1 && from="$remote/$branch"
  sub="$SYS/apps/github/skills/git-workflow/subject.sh"
  while IFS= read -r s; do
    printf '%s\n' "$s" > "$one"
    BRAIN_SYSTEM="$SYS" bash "$sub" check "$one" "$pdir" 2>/dev/null || bad=$((bad + 1))
  done < <(git -C "$dir" log --no-merges --format=%s "$from..HEAD")
  rm -f "$one"
  if [ "$bad" -gt 0 ]; then
    FILTER_BRANCH_SQUELCH_WARNING=1 git -C "$dir" filter-branch -f --msg-filter "BRAIN_SYSTEM='$SYS' bash '$sub' fix '$pdir'" -- "$from..HEAD" >/dev/null 2>&1 \
      || die "could not reword the commits that break the commit style — reword them by hand: git -C $dir rebase -i $from"
    git -C "$dir" update-ref -d "refs/original/refs/heads/$branch" 2>/dev/null || true
    info "reworded $bad commit subject(s) to the project's style before pushing"
  fi
  git -C "$dir" push -q -u "$remote" "HEAD:refs/heads/$branch" || die "could not push '$branch' to $remote${repo:+ ($repo)} — does your GitHub login have write access there?"
  info "pushed '$branch' to $remote${repo:+ ($repo)}"
  [ "$delivery" = pr ] || return 0
  command -v gh >/dev/null 2>&1 || die "opening the pull request needs gh: brew install gh && gh auth login"
  [ -n "$repo" ] || die "$remote is not on github.com, so there is no pull request to open — the branch is pushed"
  r="$(cd "$dir" && gh pr list --repo "$repo" --head "$branch" --base "$base" --state open --json url -q '.[0].url' 2>/dev/null || true)"
  if [ -n "$r" ]; then info "its pull request is open, now with the new commits: $r"; return 0; fi
  local -a args=(pr create --repo "$repo" --base "$base" --head "$branch" --fill)
  [ "$draft" = on ] && args+=(--draft)
  [ "$reviewers" = - ] || args+=(--reviewer "$reviewers")
  (cd "$dir" && gh "${args[@]}") || die "gh could not open the pull request"
}

# ---------- status for the Studio -------------------------------------------------
github_mtime() { stat -c %Y "$1" 2>/dev/null || stat -f %m "$1" 2>/dev/null || echo 0; }

github_status() { # project memory folder -> its git state as one JSON object
  local pdir="$1" dir conv base protected branch repo head ahead dirty pushed unpushed pr=null now
  now="$(date -u +%Y-%m-%dT%H:%M:%SZ)"
  dir="$(awk -F= '$1 == "PROJECT_DIR" { print $2 }' "$pdir/project.env" 2>/dev/null | tr -d '"')"; dir="${dir/#\~/$HOME}"
  if [ -z "$dir" ] || ! git -C "$dir" rev-parse --git-dir >/dev/null 2>&1; then
    printf '{"checked_at":"%s","git":false}\n' "$now"; return 0
  fi
  conv="$(BRAIN_SYSTEM="$SYS" bash "$SYS/apps/github/skills/git-workflow/conventions.sh" "$pdir" 2>/dev/null)"
  base="$(printf '%s\n' "$conv" | awk '$1 == "base" { print $2 }')"; protected="$(printf '%s\n' "$conv" | awk '$1 == "protected" { print $2 }')"
  local delivery; delivery="$(printf '%s\n' "$conv" | awk '$1 == "delivery" { print $2 }')"
  branch="$(git -C "$dir" branch --show-current 2>/dev/null || true)"
  head="$(git -C "$dir" rev-parse --short HEAD 2>/dev/null || true)"
  local remote; remote="$(github_remote "$dir" || echo origin)"
  repo="$(github_repo "$dir" "$remote")"
  dirty="$(git -C "$dir" status --porcelain 2>/dev/null | wc -l | tr -d ' ' || true)"
  # Measured against the remote-tracking refs as this Mac last saw them: no fetch on a tick.
  ahead="$(git -C "$dir" rev-list --count "$remote/$base..HEAD" 2>/dev/null || git -C "$dir" rev-list --count "$base..HEAD" 2>/dev/null || echo 0)"
  pushed=false; unpushed="$ahead"
  if [ -n "$branch" ] && git -C "$dir" rev-parse -q --verify "refs/remotes/$remote/$branch" >/dev/null 2>&1; then
    pushed=true; unpushed="$(git -C "$dir" rev-list --count "$remote/$branch..HEAD" 2>/dev/null || echo 0)"
  fi
  if [ "$pushed" = true ] && [ -n "$repo" ] && command -v gh >/dev/null 2>&1; then
    pr="$(cd "$dir" && GH_PROMPT_DISABLED=1 gh pr list --repo "$repo" --head "$branch" --state all --limit 1 \
      --json number,url,state,isDraft,mergedAt,baseRefName -q '.[0] // empty' 2>/dev/null || true)"
    [ -n "$pr" ] || pr=null
  fi
  local own=true; case ",$protected,$base," in *",$branch,"*) own=false ;; esac
  printf '{"checked_at":"%s","git":true,"repo":"%s","branch":"%s","base":"%s","delivery":"%s","own_branch":%s,"head":"%s","commits":%s,"uncommitted":%s,"pushed":%s,"unpushed":%s,"pr":%s}\n' \
    "$now" "$repo" "$branch" "$base" "$delivery" "$own" "$head" "${ahead:-0}" "${dirty:-0}" "$pushed" "${unpushed:-0}" "$pr"
}

# One project per tick, the one checked longest ago, and none more than once a minute:
# gh asks GitHub, and the watcher's tick must stay short.
github_watch() {
  local f pdir best="" oldest="" m now; now="$(date +%s)"
  for f in "$MEM"/projects/*/project.env; do
    [ -f "$f" ] || continue
    pdir="${f%/project.env}"; m="$(github_mtime "$pdir/github.json")"
    [ $((now - m)) -ge 60 ] || continue
    if [ -z "$oldest" ] || [ "$m" -lt "$oldest" ]; then oldest="$m"; best="$pdir"; fi
  done
  [ -n "$best" ] || return 0
  github_status "$best" > "$best/github.json.tmp" 2>/dev/null && mv "$best/github.json.tmp" "$best/github.json" || rm -f "$best/github.json.tmp"
  return 0
}

# ---------- the task's branch, before every phase -----------------------------------
# A project linked to github (INTEGRATIONS=github in its project.env, which a playbook's
# playbook.env can set for all its projects) gets its branch from the host, not from an
# agent: before each phase, project_integrations_check calls this. The name is the
# GitHub `branch` setting with {project} and {topic} as the project's name, the one given
# when it was made — `feature/invoice-export`. Only this machine's checkout changes;
# nothing is pushed.
#   on the task's branch                  nothing to do
#   on the base, a protected branch or detached
#                                         the task's branch: switched to when it exists,
#                                         else made from the latest base (fetched), or from
#                                         here when there are uncommitted changes to carry
#   on a brain/<phase> branch from before renamed, its commits with it
#   on another branch of its own           left alone (an app that names its own, a branch
#                                         made by hand) and said so
github_type() { # playbook types -> the branch type for that kind of work, one of types
  local want=feature t
  case "$1" in *fix*) want=fix ;; *investigat*|*research*|*audit*) want=chore ;; esac
  case ",$2," in *",$want,"*) echo "$want"; return ;; esac
  t="${2%%,*}"; [ "$want" = chore ] && t="${2##*,}"; echo "$t"
}

github_task_branch() { # project-memory-folder -> the branch its work belongs on
  local pdir="$1" conv name playbook
  conv="$(BRAIN_SYSTEM="$SYS" bash "$SYS/apps/github/skills/git-workflow/conventions.sh" "$pdir" 2>/dev/null)"
  # TOPIC= in project.env names the branch when the project's own name would not say what the
  # task is (a project named by an app that makes them, say); else the project's name.
  name="$(awk -F= '$1 == "TOPIC" { print $2 }' "$pdir/project.env" | tr -d '"' | tr '[:upper:]' '[:lower:]' | tr -c 'a-z0-9-\n' '-')"
  [ -n "$name" ] || name="$(basename "$pdir")"
  playbook="$(awk -F= '$1 == "PLAYBOOK" { print $2 }' "$pdir/project.env" | tr -d '"')"
  printf '%s\n' "$conv" | awk -v n="$name" -v t="$(github_type "$playbook" "$(printf '%s\n' "$conv" | awk '$1 == "types" { print $2 }')")" \
    '$1 == "branch" { b = $2; gsub(/\{type\}/, t, b); gsub(/\{project\}/, n, b); gsub(/\{topic\}/, n, b); print b }'
}

github_project_check() { # project — called before each phase of a project linked to github
  local pdir="$MEM/projects/$1" dir conv base protected want cur start
  dir="$(awk -F= '$1 == "PROJECT_DIR" { print $2 }' "$pdir/project.env" | tr -d '"')"; dir="${dir/#\~/$HOME}"
  # No repository yet: the phase that writes the code makes it, and the next phase gets a branch.
  git -C "$dir" rev-parse --git-dir >/dev/null 2>&1 || return 0
  conv="$(BRAIN_SYSTEM="$SYS" bash "$SYS/apps/github/skills/git-workflow/conventions.sh" "$pdir" 2>/dev/null)"
  base="$(printf '%s\n' "$conv" | awk '$1 == "base" { print $2 }')"
  protected="$(printf '%s\n' "$conv" | awk '$1 == "protected" { print $2 }')"
  github_hook "$dir" "$pdir"
  want="$(github_task_branch "$pdir")"
  git check-ref-format --branch "$want" >/dev/null 2>&1 || { info "github: '$want' is not a branch name — check the branch setting"; return 1; }
  cur="$(git -C "$dir" branch --show-current 2>/dev/null || true)"
  [ "$cur" != "$want" ] || return 0
  if [ -n "$cur" ] && [[ "$cur" == brain/* ]] && ! git -C "$dir" rev-parse -q --verify "refs/heads/$want" >/dev/null 2>&1; then
    git -C "$dir" branch -m "$cur" "$want" || { info "github: could not rename '$cur' to '$want'"; return 1; }
    info "github: '$cur' is now '$want', the task's branch"; return 0
  fi
  case ",$protected,$base,," in
    *",$cur,"*) ;;
    *) info "github: working on '$cur', not '$want' — switch yourself if that is not the task's"; return 0 ;;
  esac
  if git -C "$dir" rev-parse -q --verify "refs/heads/$want" >/dev/null 2>&1; then
    git -C "$dir" switch -q "$want" || { info "github: could not switch to '$want' — commit or stash what is in the way"; return 1; }
    info "github: back on '$want'"; return 0
  fi
  start=HEAD
  if [ -z "$(git -C "$dir" status --porcelain 2>/dev/null || true)" ]; then
    local remote; remote="$(github_remote "$dir" || echo origin)"
    git -C "$dir" fetch -q "$remote" "+refs/heads/$base:refs/remotes/$remote/$base" >/dev/null 2>&1 || true
    if git -C "$dir" rev-parse -q --verify "refs/remotes/$remote/$base" >/dev/null 2>&1; then start="$remote/$base"
    elif git -C "$dir" rev-parse -q --verify "refs/heads/$base" >/dev/null 2>&1; then start="$base"; fi
  fi
  git -C "$dir" switch -q --no-track -c "$want" "$start" || { info "github: could not make '$want' from $start"; return 1; }
  info "github: '$want' made from $start for this task"
}
