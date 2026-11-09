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

github_publish() { # [project]
  local pdir dir conv base protected delivery draft reviewers commits branch bad r
  pdir="$(github_pdir "${1:-}")" || exit 1
  conv="$(github_conventions "$(basename "$pdir")")" || exit 1
  github_get() { printf '%s\n' "$conv" | awk -v k="$1" '$1 == k { print $2 }'; }
  base="$(github_get base)"; protected="$(github_get protected)"; delivery="$(github_get delivery)"
  draft="$(github_get draft)"; reviewers="$(github_get reviewers)"; commits="$(github_get commits)"
  [ "$delivery" != local ] || die "delivery is local for $(basename "$pdir"): its commits stay on this machine. Change it in Admin → Apps → GitHub, or in the brief's ## Git"
  dir="$(awk -F= '$1 == "PROJECT_DIR" { print $2 }' "$pdir/project.env" | tr -d '"')"; dir="${dir/#\~/$HOME}"
  git -C "$dir" rev-parse --git-dir >/dev/null 2>&1 || die "$dir is not a git repository"
  branch="$(git -C "$dir" branch --show-current)"
  [ -n "$branch" ] || die "$dir is not on a branch"
  case ",$protected,$base," in *",$branch,"*) die "$dir is on '$branch', which nobody commits to directly. The work belongs on its own branch: nothing was pushed" ;; esac
  [ -z "$(git -C "$dir" status --porcelain)" ] || die "$dir has uncommitted changes: commit or stash them first"
  git -C "$dir" fetch -q origin "$base" || die "could not fetch origin/$base from $dir"
  [ "$(git -C "$dir" rev-list --count "origin/$base..HEAD")" -gt 0 ] || die "'$branch' has no commits beyond origin/$base"
  if [ "$commits" = conventional ]; then
    bad="$(git -C "$dir" log --no-merges --format=%s "origin/$base..HEAD" | while IFS= read -r s; do
      [ "${#s}" -le 72 ] && [[ "$s" =~ ^(feat|fix|chore|docs|refactor|test|perf|style|build|ci|revert)(\([^\)]+\))?!?:\ .+ ]] || echo "  $s"
    done)"
    [ -z "$bad" ] || die "these commits are not Conventional Commits of at most 72 characters — reword them before publishing:
$bad"
  fi
  git -C "$dir" push -q -u origin "HEAD:refs/heads/$branch" || die "could not push '$branch'"
  info "pushed '$branch'"
  [ "$delivery" = pr ] || return 0
  command -v gh >/dev/null 2>&1 || die "opening the pull request needs gh: brew install gh && gh auth login"
  r="$(cd "$dir" && gh pr list --head "$branch" --base "$base" --state open --json url -q '.[0].url' 2>/dev/null)"
  if [ -n "$r" ]; then info "its pull request is open, now with the new commits: $r"; return 0; fi
  local -a args=(pr create --base "$base" --head "$branch" --fill)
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
  branch="$(git -C "$dir" branch --show-current 2>/dev/null || true)"
  head="$(git -C "$dir" rev-parse --short HEAD 2>/dev/null || true)"
  repo="$(git -C "$dir" config --get remote.origin.url 2>/dev/null | sed -nE 's#^(https://github\.com/|git@github\.com:|ssh://git@github\.com/)([^/]+/[^/]+)$#\2#p' | sed 's/\.git$//' || true)"
  dirty="$(git -C "$dir" status --porcelain 2>/dev/null | wc -l | tr -d ' ' || true)"
  # Measured against the remote-tracking refs as this Mac last saw them: no fetch on a tick.
  ahead="$(git -C "$dir" rev-list --count "origin/$base..HEAD" 2>/dev/null || git -C "$dir" rev-list --count "$base..HEAD" 2>/dev/null || echo 0)"
  pushed=false; unpushed="$ahead"
  if [ -n "$branch" ] && git -C "$dir" rev-parse -q --verify "refs/remotes/origin/$branch" >/dev/null 2>&1; then
    pushed=true; unpushed="$(git -C "$dir" rev-list --count "origin/$branch..HEAD" 2>/dev/null || echo 0)"
  fi
  if [ "$pushed" = true ] && command -v gh >/dev/null 2>&1; then
    pr="$(cd "$dir" && GH_PROMPT_DISABLED=1 gh pr list --head "$branch" --state all --limit 1 \
      --json number,url,state,isDraft,mergedAt,baseRefName -q '.[0] // empty' 2>/dev/null || true)"
    [ -n "$pr" ] || pr=null
  fi
  local own=true; case ",$protected,$base," in *",$branch,"*) own=false ;; esac
  printf '{"checked_at":"%s","git":true,"repo":"%s","branch":"%s","base":"%s","own_branch":%s,"head":"%s","commits":%s,"uncommitted":%s,"pushed":%s,"unpushed":%s,"pr":%s}\n' \
    "$now" "$repo" "$branch" "$base" "$own" "$head" "${ahead:-0}" "${dirty:-0}" "$pushed" "${unpushed:-0}" "$pr"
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
