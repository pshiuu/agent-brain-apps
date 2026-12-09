#!/usr/bin/env bash
# The git conventions a project follows, one "key value" line each. The project's brief
# (its "## Git" section) wins, then this brain's GitHub settings (system/config/github.conf,
# from Admin → Apps → GitHub), then the defaults below. A value of the wrong shape is
# skipped with a warning, so the next source decides. Agents run it in the sandbox (the
# git-workflow skill), `brain github` on the host and other apps' host code, so they all
# read the same answer. Bash 3.2, no jq.
#
#   conventions.sh [project memory folder]      BRAIN_SYSTEM names system/ when set
set -u
SYS="${BRAIN_SYSTEM:-$(cd "$(dirname "$0")/../../../.." && pwd)}"
KEYS="base protected types branch commits delivery draft reviewers autopublish"
default() {
  case "$1" in
    base|protected) echo main ;; types) echo feature,fix,chore ;; branch) echo '{type}/{topic}' ;;
    commits) echo plain ;; delivery) echo local ;; draft|autopublish) echo on ;; reviewers) echo - ;;
  esac
}
valid() { # key value -> zero when the value has that key's shape
  local name='[A-Za-z0-9][A-Za-z0-9._/-]*'
  case "$1" in
    base) [[ "$2" =~ ^$name$ ]] ;;
    protected|types) [[ "$2" =~ ^$name(,$name)*$ ]] ;;
    branch) [[ "$2" =~ ^[A-Za-z0-9._/{}-]+$ ]] && [[ "$2" == *"{topic}"* || "$2" == *"{project}"* ]] ;;
    commits) [ "$2" = plain ] || [ "$2" = conventional ] ;;
    delivery) [ "$2" = local ] || [ "$2" = push ] || [ "$2" = pr ] ;;
    draft|autopublish) [ "$2" = on ] || [ "$2" = off ] ;;
    reviewers) [ "$2" = - ] || [[ "$2" =~ ^[A-Za-z0-9-]+(,[A-Za-z0-9-]+)*$ ]] ;;
  esac
}
# "key: value" lines (a list dash is fine) under "## Git", up to the next heading.
brief="$( [ -n "${1:-}" ] && [ -f "$1/brief.md" ] && awk '/^## /{ on = ($0 == "## Git"); next } on' "$1/brief.md" \
  | sed -nE 's/^[-*[:space:]]*([a-z]+)[[:space:]]*:[[:space:]]*([^[:space:]]+)[[:space:]]*$/\1 \2/p')"
conf="$( [ -f "$SYS/config/github.conf" ] && awk 'NF == 2 && $1 !~ /^#/' "$SYS/config/github.conf")"
pick() { printf '%s\n' "$2" | awk -v k="$1" '$1 == k { print $2; exit }'; }
for k in $KEYS; do
  v=""
  for from in brief conf; do
    c="$(pick "$k" "$( [ "$from" = brief ] && printf '%s' "$brief" || printf '%s' "$conf")")"
    [ -n "$c" ] || continue
    if valid "$k" "$c"; then v="$c"; break; fi
    echo "git conventions: ignoring $k '$c' from the $([ "$from" = brief ] && echo "brief's ## Git" || echo "GitHub settings")" >&2
  done
  echo "$k ${v:-$(default "$k")}"
done
