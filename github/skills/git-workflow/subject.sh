#!/usr/bin/env bash
# A commit's subject in the project's style (conventions.sh `commits`): at most 72
# characters, and `type(scope): subject` when the style is conventional. One rule, two uses:
#
#   subject.sh check <message-file> [project memory folder]
#       the commit-msg hook `brain github` puts into a linked repo: refuses the commit and
#       says why, so whoever wrote it (an agent, mostly) writes it again
#   subject.sh fix [project memory folder]   < message > message
#       what `brain github publish` runs over commits not pushed yet: shortens the subject
#       at a word, the rest goes into the body; a missing type becomes chore:
set -u
MAX=72
TYPES='feat|fix|chore|docs|refactor|test|perf|style|build|ci|revert'
here="$(cd "$(dirname "$0")" && pwd)"
style() { BRAIN_SYSTEM="${BRAIN_SYSTEM:-$(cd "$here/../../../.." && pwd)}" bash "$here/conventions.sh" "${1:-}" 2>/dev/null | awk '$1 == "commits" { print $2 }'; }
conventional() { [[ "$1" =~ ^($TYPES)(\([^\)]+\))?!?:\ .+ ]]; }

case "${1:-}" in
  check)
    subj="$(grep -v '^#' "$2" | awk 'NF { print; exit }')"
    case "$subj" in Merge\ *|Revert\ *|fixup!\ *|squash!\ *) exit 0 ;; esac
    why=""
    [ "${#subj}" -le $MAX ] || why="the subject is ${#subj} characters; at most $MAX (put the rest in the body, after a blank line)"
    [ "$(style "${3:-}")" != conventional ] || conventional "$subj" || why="${why:+$why; }this project writes Conventional Commits: type(scope): subject, type one of ${TYPES//|/, }"
    [ -z "$why" ] && exit 0
    echo "commit refused — $why" >&2
    echo "  $subj" >&2
    exit 1 ;;
  fix)
    msg="$(cat)"; subj="$(printf '%s\n' "$msg" | head -1)"; rest="$(printf '%s\n' "$msg" | tail -n +2)"
    case "$subj" in Merge\ *|Revert\ *) printf '%s\n' "$msg"; exit 0 ;; esac
    if [ "$(style "${2:-}")" = conventional ] && ! conventional "$subj"; then subj="chore: $subj"; fi
    more=""
    if [ "${#subj}" -gt $MAX ]; then
      cut="${subj:0:$MAX}"; cut="${cut% *}"          # at the last space that fits
      [ "${#cut}" -ge 40 ] || cut="${subj:0:$MAX}"   # no sensible space: cut hard
      more="…${subj:${#cut}}"; more="…${more#… }"; subj="$cut"
    fi
    body="$(printf '%s\n' "$rest" | sed '/./,$!d')"   # the old body, without its leading blank lines
    printf '%s\n' "$subj"
    [ -z "$more" ] || printf '\n%s\n' "$more"
    [ -z "$body" ] || printf '\n%s\n' "$body"
    exit 0 ;;
  *) echo "usage: subject.sh check <message-file> [project] | fix [project] < message" >&2; exit 2 ;;
esac
