#!/usr/bin/env bash
# brain academy without a sandbox: creating a workspace, and the lint that says whether
# its wiki and bibliography still agree. The runs themselves need sbx; what they leave
# behind is what this checks.
#
#   brain app test academy        (or: BRAIN=<brain repo> bash test/academy.sh)

APP="$(cd "$(dirname "$0")/.." && pwd)"
source "${BRAIN:?run it with brain app test academy, or set BRAIN to the brain repo}/test/lib.sh"
fake_brain
# Installed the way brain app install leaves it, so the launcher's kind and cli.sh lookups find it.
mkdir -p "$SYS/apps"; ln -s "$APP" "$SYS/apps/academy"
source "$APP/cli.sh"

section "academy new — a workspace from the template, its own repo, marked KIND=academy"
academy_new my-thesis >/dev/null
W="$DEV/my-thesis"
[ -f "$W/profile.md" ] && [ -f "$W/wiki/index.md" ] && [ -d "$W/wiki/claims" ] && ok || bad "template not copied"
[ -d "$W/.git" ] && ok || bad "no git repo"
has "$(cat "$MEM/projects/my-thesis/project.env")" "KIND=academy" "project.env"
has "$(cat "$W/.gitignore")" "data/raw/" ".gitignore keeps participant data out"
echo "mine" > "$W/profile.md"
out="$( (academy_new --dir "$W") 2>&1 )"
has "$out" "already exists" "a second new on the same workspace"
rm -f "$MEM/projects/my-thesis/project.env"; (academy_new --dir "$W") >/dev/null 2>&1
[ "$(cat "$W/profile.md")" = mine ] && ok || bad "an existing file was overwritten"

section "load_project refuses an academy workspace"
out="$(cd "$W" && (load_project) 2>&1)"
has "$out" "use brain academy" "playbook commands, pointed at the app"

section "academy_lint — a fresh workspace is clean"
out="$(academy_lint "$W")"
[ -z "$out" ] && ok || bad "fresh workspace has findings: $out"

section "academy_lint — what it must catch"
printf '@article{smith2020beauty,\n title={x}\n}\n' > "$W/references.bib"
mkdir -p "$W/sources/smith2020beauty"
printf '# smith2020beauty\nSource: [@smith2020beauty]\n' > "$W/notes/smith2020beauty.md"
printf '# A claim\nStatus: weak\nsupports:: [@smith2020beauty, p. 3] — x\n' > "$W/wiki/claims/one-source.md"
printf '# Bare\nStatus: open\nsee [[concepts/fluency]] and [@ghost2019x]\n' > "$W/wiki/claims/bare.md"
printf -- '- [one](claims/one-source.md)\n- [gone](claims/gone.md)\n' >> "$W/wiki/index.md"
printf '# stray\n' > "$W/notes/nobody2001y.md"
: > "$W/inbox/new.pdf"
out="$(academy_lint "$W")"
has "$out" "err  wiki/claims/bare.md is not listed" "unlisted page"
hasnt "$out" "one-source.md is not listed" "listed page"
has "$out" "links claims/gone.md, which does not exist" "dead index link"
has "$out" "[@ghost2019x] is cited but not in references.bib" "citation outside the bib"
hasnt "$out" "[@smith2020beauty] is cited" "citation in the bib"
has "$out" "[[concepts/fluency]] is linked but not written" "unwritten page"
has "$out" "notes/nobody2001y.md has no entry in references.bib" "note without bib entry"
has "$out" "one-source.md rests on a single source" "single-source claim"
has "$out" "bare.md has no evidence" "claim without evidence"
has "$out" "inbox/new.pdf is waiting" "inbox"
hasnt "$out" "smith2020beauty has no reading note" "noted source"

section "academy_lint — dossiers: facts with links, script verdicts, pages, a capped rating"
mkdir -p "$W/sources/smith2020beauty"
cat > "$W/sources/smith2020beauty/dossier.md" <<'EOF'
# Dossier — smith2020beauty
## Facts
<!-- written by source_check.py -->
- Title (Crossref): Beauty — https://api.crossref.org/works/10.1/x
- Cited by 12
## Checks
- exists: pass — resolves — https://doi.org/10.1/x
- standing: fail — Retraction 2021-1-1 — https://doi.org/10.1/r
- venue: probably — fine — https://openalex.org/S1
## Appraisal (AI — opinion)
<!-- Every point quotes the source with its page: "…" (p. N). -->
- Ten subjects: "ten subjects" (p. 3)
- Methods unclear (pp. 4–5)
- Retracted, see the standing check.
- Seems weak overall.
## Rating
B — Because: venue
## Override
EOF
out="$(academy_lint "$W")"
has "$out" "err  smith2020beauty/dossier.md: a fact without a link: Cited by 12" "fact without a link"
hasnt "$out" "a fact without a link: Title" "linked fact"
has "$out" "not a pass/fail/unknown check: venue: probably" "free-form check"
has "$out" "an appraisal point without a page: Seems weak overall." "appraisal point without a page"
hasnt "$out" "without a page: Ten subjects" "appraisal point with p."
hasnt "$out" "without a page: Methods" "appraisal point with pp."
hasnt "$out" "without a page: Retracted" "appraisal point naming a check"
has "$out" "err  smith2020beauty is rated B though its standing check failed" "rating above D after a failed check"
printf 'D — a misconduct case, kept for the discussion\n' >> "$W/sources/smith2020beauty/dossier.md"
out="$(academy_lint "$W")"
hasnt "$out" "is rated B though" "a human override lifts the cap"
hasnt "$out" "is not rated yet" "override counts as a rating"
printf -- '- [ ] notes/a.md: x\n- [x] notes/b.md: y\n- [!] wiki/claims/c.md: supports:: wrong page\n' > "$W/spotcheck.md"
out="$(academy_lint "$W")"
has "$out" "note 1 spot checks are waiting" "open spot checks"
has "$out" "err  spot check marked wrong: wiki/claims/c.md" "a spot check marked wrong"

section "source_check.py — the checks that need no network"
SC="$APP/skills/source-check/source_check.py"
if command -v python3 >/dev/null; then
  out="$(python3 "$SC" grim 3.47 20)"; has "$out" "FAIL" "GRIM: impossible mean"
  out="$(python3 "$SC" grim 3.45 20)"; has "$out" "pass" "GRIM: possible mean"
  printf '=== page 1 ===\nIntro.\n=== page 2 ===\nThe medial orbitofrontal cortex re-\nsponded more strongly to paintings judged beautiful than to ugly ones.\n' > "$W/sources/smith2020beauty/fulltext.txt"
  printf '# smith2020beauty\n## Findings\n- mOFC tracks beauty (p. 2)\n## Quotes\n- "responded more strongly to paintings judged beautiful" (p. 2)\n- "responded more strongly to paintings judged beautiful" (p. 1)\n- "beauty is nothing but dopamine in the striatum" (p. 2)\n' > "$W/notes/smith2020beauty.md"
  printf '# One\n\nThe medial orbitofrontal cortex responded more strongly to paintings judged beautiful than to ugly ones [@smith2020beauty].\n' > "$W/thesis/one.md"
  out="$(cd "$W" && python3 "$SC" audit)"
  has "$out" "on p. 2, not p. 1" "quote on the wrong page"
  has "$out" "NOT in the source text" "invented quote"
  [ "$(printf '%s\n' "$out" | grep -c '^- quote:')" = 2 ] && ok || bad "the right quote was reported too: $out"
  has "$out" "cited without a page" "thesis citation without a page"
  has "$out" "words in a row from [@smith2020beauty] without quotation marks" "close paraphrase (across a hyphenated line break)"
  has "$out" "smith2020beauty: standing: fail" "failed dossier check"
  rm -f "$W/spotcheck.md"; out="$(cd "$W" && python3 "$SC" spotcheck --n 5)"
  has "$out" "added to spotcheck.md" "spot check sample"
  has "$(cat "$W/spotcheck.md")" "- [ ] notes/smith2020beauty.md: mOFC tracks beauty" "sampled a finding"
  rm -f "$W/thesis/one.md" "$W/spotcheck.md"
else
  echo "  (no python3 here: skipped)"
fi

section "academy_run — what reaches the agent: the task, the output file, the level it really has"
prompt_of() { # verb words... -> the prompt launch was given
  ( launch() { printf '%s' "$4" > "$T/prompt"; return 0; }; sandbox_name() { echo sb; }
    BRAIN_AUTOSTOP=0; PDIR="$MEM/projects/my-thesis"; cd "$W" && academy_run "$@" ) >/dev/null 2>&1
  cat "$T/prompt"
}
printf '# P\n\n## Writing level\n<!-- coach, editor\nor co-writer -->\neditor\n' > "$W/profile.md"
p="$(prompt_of review 2.1 Beauty and reward supervisor)"
has "$p" "Stance: supervisor" "review stance from the last word"
has "$p" "reviews/$(date +%F)-2-1-beauty-and-reward.md" "review file"
has "$p" "Writing level for this run: editor" "level from the profile"
p="$(prompt_of draft 2-1-beauty --level co-writer)"
has "$p" "into drafts/2-1-beauty.md" "draft file"
has "$p" "Writing level for this run: co-writer" "--level beats the profile"
p="$(prompt_of review only-a-section)"
has "$p" "Stance: reviewer" "review defaults to the reviewer"
has "$(cat "$W/ai-log.md")" "writing level: co-writer" "ai-log names the level the run had"
out="$( (cd "$W" && PDIR="$MEM/projects/my-thesis" academy_run draft) 2>&1 )"
has "$out" "usage: brain academy draft <section>" "draft without a section"
[ ! -f "$MEM/projects/my-thesis/.academy-running" ] && ok || bad "a usage error left the running marker"


section "academy_export — Pandoc with citeproc, no AI"
if command -v pandoc >/dev/null || command -v uv >/dev/null; then
  printf '# P\n\n## Citation style\n<!-- APA 7, DIN 1505,\nHarvard -->\nAPA 7\n' > "$W/profile.md"
  printf '@article{smith2020beauty,\n title={The fMRI of beauty},\n author={Smith, Anna},\n journal={NeuroImage},\n year={2020}\n}\n' > "$W/references.bib"
  printf '# Introduction\n\nBeauty engages reward [@smith2020beauty, p. 3].\n' > "$W/thesis/1-intro.md"
  out="$(cd "$W" && academy_export html 2>&1)"
  has "$out" "exported: " "export ran"
  html="$(cat "$W/export/my-thesis.html" 2>/dev/null)"
  has "$html" "Smith" "citation rendered by citeproc"
  has "$html" "fMRI of beauty" "bibliography in the document"
  out="$( (cd "$W" && academy_export rtf) 2>&1 )"; has "$out" "export as docx" "unknown format"
  rm -rf "$W/thesis/1-intro.md" "$W/export"
else
  echo "  (no pandoc or uv here: skipped)"
fi

section "fill_brief — answers come from stdin, not from the list of headings"
printf '# P\n\n## One\n<!-- q1 -->\n\n## Two\n<!-- q2 -->\n\n## Three\n<!-- q3 -->\n' > "$T/p.md"
printf 'first\n\nthird\n' | fill_brief "$T/p.md" >/dev/null 2>&1
p="$(cat "$T/p.md")"
has "$p" "## One
first" "first answer"
has "$p" "<!-- q2 -->" "skipped section keeps its question"
has "$p" "## Three
third" "third answer"
hasnt "$p" "## One
## Two" "a heading read as an answer"

section "academy_record — the host writes ai-log.md and commits what the run changed"
printf '# run\n' > "$W/runs/r1.md"
(cd "$W" && academy_record ingest done research-librarian "claude opus medium" profile "doi:10.1/x" runs/r1.md) >/dev/null
log="$(cat "$W/ai-log.md")"
has "$log" "· ingest · done" "entry heading"
has "$log" "Role: research-librarian (claude opus medium)" "role and model"
has "$log" "- Asked: doi:10.1/x" "what was asked"
has "$log" "wiki/claims/bare.md" "changed files"
has "$(git -C "$W" log -1 --format=%s)" "academy: ingest — doi:10.1/x" "commit"
[ -z "$(git -C "$W" status --porcelain)" ] && ok || bad "run left uncommitted changes"

section "academy_queued — a Studio request becomes arguments, never a command line"
got=""; academy_run() { got="$(printf '<%s>' "$@")"; }
PDIR="$MEM/projects/my-thesis"
printf 'ask\neditor\nwhat is $(rm -rf /) beauty?\n' > "$PDIR/.academy-request.taken"
(cd "$W" && academy_queued; echo "$got") > "$T/q.out" 2>&1; got="$(tail -1 "$T/q.out")"
[ "$got" = '<ask><what is $(rm -rf /) beauty?><--level><editor>' ] && ok || bad "ask request: $got"
[ ! -f "$PDIR/.academy-request.taken" ] && ok || bad "request not consumed"
printf 'ingest\n\n10.1/abc\nhttps://x.org/a\n' > "$PDIR/.academy-request.taken"
got="$( academy_run() { printf '<%s>' "$@"; }; cd "$W" && academy_queued )"
[ "$got" = '<ingest><10.1/abc><https://x.org/a>' ] && ok || bad "ingest request: $got"
printf 'talk\nbogus\ncritique\nmy question\n' > "$PDIR/.academy-request.taken"
got="$( academy_run() { printf '<%s>' "$@"; }; cd "$W" && academy_queued )"
[ "$got" = '<talk><critique><my question>' ] && ok || bad "talk request (and a bad level dropped): $got"
printf 'check\n\n\n' > "$PDIR/.academy-request.taken"
got="$( academy_run() { printf '<%s>' "$@"; }; cd "$W" && academy_queued )"
[ "$got" = '<check>' ] && ok || bad "check request: $got"
printf 'review\n\n2-1-beauty\nsupervisor\n' > "$PDIR/.academy-request.taken"
got="$( academy_run() { printf '<%s>' "$@"; }; cd "$W" && academy_queued )"
[ "$got" = '<review><2-1-beauty><supervisor>' ] && ok || bad "review request: $got"
printf 'draft\nco-writer\n2-1-beauty\n' > "$PDIR/.academy-request.taken"
got="$( academy_run() { printf '<%s>' "$@"; }; cd "$W" && academy_queued )"
[ "$got" = '<draft><2-1-beauty><--level><co-writer>' ] && ok || bad "draft request: $got"
printf 'export\n\ndocx\n' > "$PDIR/.academy-request.taken"
got="$( academy_export() { printf '<export %s>' "$@"; }; academy_run() { printf '<run>'; }; cd "$W" && academy_queued )"
[ "$got" = '<export docx>' ] && ok || bad "export request (no AI run): $got"
unset -f academy_run; source <(sed -n '/^academy_run() {/,/^}/p' "$APP/cli.sh")

section "academy_watch — staged files and profile move in, a request opens a Terminal"
opened=""; terminal() { opened="$1|$2"; }
mkdir -p "$PDIR/inbox"; echo pdf > "$PDIR/inbox/paper.pdf"; echo "# edited" > "$PDIR/profile.staged"; echo "- [x] a" > "$PDIR/spotcheck.staged"
printf 'find\n\nbeauty\n' > "$PDIR/.academy-request"
MAX_PARALLEL=3; QUEUED=0; academy_watch >/dev/null
[ -f "$W/inbox/paper.pdf" ] && [ ! -e "$PDIR/inbox/paper.pdf" ] && ok || bad "uploaded file not moved into the workspace"
[ "$(cat "$W/profile.md")" = "# edited" ] && ok || bad "staged profile not moved in"
has "$(git -C "$W" log -2 --format=%s)" "profile (from the Studio)" "profile committed"
[ "$(cat "$W/spotcheck.md")" = "- [x] a" ] && ok || bad "marked spot checks not moved in"
has "$(git -C "$W" log -1 --format=%s)" "spotcheck (from the Studio)" "spot checks committed"
[ "$opened" = "$W|brain academy queued" ] && ok || bad "terminal: $opened"
[ -f "$PDIR/.academy-request.taken" ] && [ -f "$PDIR/.launching" ] && ok || bad "request not taken"
opened=""; rm -f "$PDIR/.launching" "$PDIR/.academy-request.taken"
printf 'find\n\nbeauty\n' > "$PDIR/.academy-request"; echo "$$ ingest x" > "$PDIR/.academy-running"
academy_watch >/dev/null
[ -z "$opened" ] && ok || bad "started a second run in a busy workspace"
echo "999999 ingest x" > "$PDIR/.academy-running"; academy_watch >/dev/null
[ -n "$opened" ] && [ ! -f "$PDIR/.academy-running" ] && ok || bad "a dead run's marker blocked the workspace"

section "watch_new — the Studio's New workspace"
mkdir -p "$MEM/.new/from-studio"; echo "academy from-studio" > "$MEM/.new/from-studio/request"
printf '# Profile\n\n## Project\nA thesis\n' > "$MEM/.new/from-studio/profile.md"
watch_new >/dev/null 2>&1
has "$(cat "$MEM/projects/from-studio/project.env" 2>&1)" "KIND=academy" "workspace created"
has "$(cat "$DEV/from-studio/profile.md" 2>&1)" "A thesis" "profile from the form"
[ ! -d "$MEM/.new/from-studio" ] && ok || bad "staging left behind: $(cat "$MEM/.new/from-studio/error" 2>/dev/null)"

finish
