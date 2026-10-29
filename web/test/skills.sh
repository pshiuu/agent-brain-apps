#!/usr/bin/env bash
# Every skill a web role names on its Skills: line is one the brain declares: this app's own
# skills/ or skills.list, or the base's. A name nobody declares is a role that silently runs
# without the skill. brain app test web runs this.
APP="$(cd "$(dirname "$0")/.." && pwd)"
source "$BRAIN/test/lib.sh"
known=" $(skill_dirs | xargs -n1 basename | tr '\n' ' ') $(skills_lists | awk '$1 !~ /^#/ && NF > 1 { $1 = ""; print }' | tr '\n' ' ') "
for f in "$APP"/roles/*.md; do
  for s in $(sed -n 's/^Skills:[[:space:]]*//p' "$f" | tr ',' ' '); do
    case "$known" in *" $s "*) ok ;; *) bad "$(basename "$f" .md) names '$s', which this brain does not declare" ;; esac
  done
done
finish
