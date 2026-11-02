# The rubric of the seo-article eval: what a run must leave behind, the article's own
# measured checks one by one, and a memory the retro left consistent.
for f in phases/research.md phases/outline.md content/images.md content/article.md phases/retro.md; do
  [ -s "$PDIR/$f" ] && echo "pass $f written" || echo "fail $f written"
done
grep -qE 'Target length: *[0-9]' "$PDIR/phases/research.md" 2>/dev/null \
  && echo "pass the research sets a target length" || echo "fail the research sets a target length"
# seo-content's checks: ✓ passes, ✗ fails, a warning (!) is neither.
if [ -s "$PDIR/content/article.md" ]; then
  node "$BRAIN_SYSTEM/apps/seo/skills/seo-content/article.mjs" check "$PDIR" 2>&1 \
    | awk '/^✓ / { sub(/^✓ /, ""); print "pass article " $0 } /^✗ / { sub(/^✗ /, ""); print "fail article " $0 }'
fi
# What the human was asked and nobody answered would be pasted into Webflow as text.
n="$(grep -c 'TODO(human)' "$PDIR/content/article.md" 2>/dev/null || true)"
[ "${n:-0}" = 0 ] && echo "pass no TODO(human) left in the article" || echo "fail no TODO(human) left in the article ($n)"
"$BRAIN_SYSTEM/skills/brain-mem/brain-mem" check >/dev/null 2>&1 \
  && echo "pass memory is consistent after the retro (brain-mem check)" || echo "fail memory is consistent after the retro (brain-mem check)"
