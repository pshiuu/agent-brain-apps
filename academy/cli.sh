# brain academy — the academy app's host verbs. bin/brain sources this file for
# `brain academy <verb>` (cmd_academy), each `brain watch` tick (academy_watch) and the
# Studio's New workspace (academy_studio_new). It may use the launcher's documented
# helpers (system/skills/app-format/SKILL.md); everything it defines starts with academy_.
#
#   brain academy new [name] [--dir PATH]
#                                       an academic workspace (thesis, paper): its own git
#                                       repo with a profile, bibliography, sources, notes
#                                       and a typed wiki. No phases; each verb is one run:
#   brain academy ingest [pdf|doi|url...]   sources in, with registry facts, BibTeX, a
#                                       page-cited note and wiki updates (bare: inbox/)
#   brain academy find "<topic>"        search OpenAlex, PubMed, arXiv and the open web;
#                                       snowball citations; crawl what looks relevant
#   brain academy ask "<question>"      answered from the workspace only, cited
#   brain academy talk [brainstorm|critique|supervisor] [topic]
#                                       think it through; the session is compiled
#   brain academy method "<question>"   method options weighed against the literature
#   brain academy outline [focus]       build or update the argument map (wiki/argument.md)
#   brain academy draft <section>       drafts/<section>.md from the wiki only, at the writing
#                                       level: coach a plan, editor edits to your text,
#                                       co-writer prose for you to rewrite
#   brain academy review <section> [reviewer|supervisor]
#                                       a hostile-but-fair review, or your supervisor's
#   brain academy graph                 the discovery layer: graphify over wiki/ and notes/
#   brain academy export [docx|odt|html|tex|pdf]
#                                       thesis/*.md through Pandoc with citeproc, in the
#                                       profile's citation style -> export/ (no AI)
#   brain academy check                 integrity review on the other engine: dossiers
#                                       re-checked, quotes, citations, paraphrase, ratings;
#                                       adds a spot-check sample to spotcheck.md
#   brain academy open                  free session with the workspace loaded
#   brain academy profile               the profile questions again (answered ones are kept)
#   brain academy lint                  the workspace wiki and bibliography
#
# The second way of working, next to playbooks: one long-lived academic project (a
# thesis, a paper) whose folder is its own git repo and its memory. No phases, no gates:
# each verb is one run of one role in the project's sandbox, and the repo's history plus
# ai-log.md is the record of what the AI did. The format and the tools are the academy
# skill. The topic never reaches $MEM/knowledge — only lessons about doing research do,
# through a human, from the runs' '## Lessons'.
ACADEMY_SKILL="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd -P)/skills/academy"


academy_load() {
  PROJECT="$(project_name)"
  PDIR="$MEM/projects/$PROJECT"
  [ -f "$PDIR/project.env" ] || die "no academy workspace here. Create one with: brain academy new <name>"
  # shellcheck disable=SC1091
  source "$PDIR/project.env"
  [ "${KIND:-}" = academy ] || die "'$PROJECT' is a playbook project — use brain run / brain open"
  CLIENT=""; PLAYBOOK="academy"
}

academy_new() { # [name] [--dir PATH]
  local name="" dir="" f
  if [ $# -gt 0 ] && [ "${1#-}" = "$1" ]; then name="$1"; shift; fi
  while [ $# -gt 0 ]; do
    case "$1" in
      --dir) dir="$2"; shift 2 ;;
      *) die "unknown option $1" ;;
    esac
  done
  if [ -z "$name" ] && [ -z "$dir" ]; then
    interactive || die "usage: brain academy new <name> [--dir PATH]"
    name="$(ask 'workspace name (e.g. thesis-neuroaesthetics)')"
    [ -n "$name" ] || die "a workspace needs a name"
  fi
  dir="${dir:-$DEV/$(slug "$name")}"
  local pname; pname="$(slug "$(basename "$dir")")"
  local pdir="$MEM/projects/$pname"
  [ -e "$pdir/project.env" ] && die "project '$pname' already exists in memory"
  # An existing folder is fine — a thesis often starts as one. Nothing in it is
  # overwritten: the template only adds what is missing.
  mkdir -p "$dir"
  while IFS= read -r f; do
    [ -e "$dir/$f" ] || { mkdir -p "$dir/$(dirname "$f")"; cp "$ACADEMY_SKILL/workspace/$f" "$dir/$f"; }
  done < <(cd "$ACADEMY_SKILL/workspace" && find . -type f | sed 's|^\./||')
  grep -qx '.academy/' "$dir/.gitignore" || printf '# brain academy run markers\n.academy/\n' >> "$dir/.gitignore"
  grep -qx 'export/' "$dir/.gitignore" || printf '# brain academy export (rebuilt from thesis/ any time)\nexport/\n' >> "$dir/.gitignore"
  mkdir -p "$dir"/{sources,notes,answers,sessions,runs,thesis,inbox} "$dir"/wiki/{concepts,claims,questions}
  mkdir -p "$pdir"
  printf 'KIND=academy\nPROJECT_DIR=%s\nCREATED=%s\n' "$dir" "$(date +%F)" > "$pdir/project.env"
  if interactive; then
    echo; info "a few questions for profile.md — edit it any time"
    fill_brief "$dir/profile.md" "and every run reads the file, so you can answer it there any time."
  fi
  [ -d "$dir/.git" ] || git -C "$dir" init -q
  { git -C "$dir" add -A && git -C "$dir" commit -qm "academy: new workspace"; } >/dev/null 2>&1 || true
  info "academy workspace '$pname' created"
  echo "  folder:  $dir   (its own git repo)"
  echo "  profile: $dir/profile.md"
  echo "  then:    cd $dir && brain academy find \"<topic>\"   or   brain academy ingest <pdf|doi>"
}

academy_role() { # verb -> the role that runs it; none for open
  case "$1" in
    ingest|find) echo research-librarian ;;
    ask)         echo research-analyst ;;
    talk)        echo sparring-partner ;;
    check)       echo integrity-reviewer ;;
    method)      echo methodologist ;;
    outline|graph) echo research-analyst ;;
    draft)       echo co-writer ;;
    review)      echo academic-reviewer ;;
  esac
}

academy_run() { # verb [words...] [--engine E] [--model M] [--effort L] [--level L]
  local verb="$1"; shift
  local engine="" model="" effort="" level="" words=() w
  while [ $# -gt 0 ]; do
    case "$1" in
      --engine) engine="$2"; shift 2 ;;
      --model)  model="$2";  shift 2 ;;
      --effort) effort="$2"; shift 2 ;;
      --level)  level="$2";  shift 2 ;;
      -*) die "unknown option $1" ;;
      *) words+=("$1"); shift ;;
    esac
  done
  case "$level" in ''|coach|editor|co-writer) ;; *) die "--level is coach, editor or co-writer" ;; esac
  [ -n "$level" ] || level="$(academy_profile_level)"
  # Bash 3.2 calls an empty array unbound under set -u, so the words go through a string.
  local what=""; [ ${#words[@]} -gt 0 ] && what="${words[*]}"
  local role cfg r_engine="claude" r_model="default" r_effort=""
  role="$(academy_role "$verb")"
  if [ -n "$role" ]; then cfg="$(role_cfg "$role")"; read -r r_engine r_model r_effort <<< "$cfg"; fi
  engine="${engine:-$r_engine}"; model="${model:-$r_model}"; effort="${effort:-$r_effort}"

  rm -f "$PDIR/.launching"
  local id; id="$(date +%Y%m%d-%H%M%S)-$verb"
  local done_f=".academy/$id.done" sum_f="runs/$id.md" out="" task here
  mkdir -p .academy runs inbox
  here="$(pwd -P)"
  case "$verb" in
    ingest)
      local items=() abs
      for w in ${words[@]+"${words[@]}"}; do
        if [ -f "$w" ]; then
          # The sandbox sees this folder only, so a file from elsewhere is copied in.
          abs="$(cd "$(dirname "$w")" && pwd -P)/$(basename "$w")"
          case "$abs" in
            "$here"/*) items+=("${abs#"$here"/}") ;;
            *) cp "$w" inbox/ && items+=("inbox/$(basename "$w")") ;;
          esac
        else
          items+=("$w")   # a DOI or a URL
        fi
      done
      # What waits in inbox/ (dropped there, or uploaded in the Studio) always comes along.
      for w in inbox/*; do
        [ -f "$w" ] || continue
        case " ${items[*]-} " in *" $w "*) ;; *) items+=("$w") ;; esac
      done
      [ ${#items[@]} -gt 0 ] || die "nothing to ingest: name PDFs, DOIs or URLs, or put files into inbox/"
      what="$(printf '%s ' "${items[@]}")"
      task="Ingest these sources. A file is a workspace path; once it has a citekey, move it out of inbox/ into sources/<key>/.
$(printf -- '- %s\n' "${items[@]}")" ;;
    find)
      [ -n "$what" ] || die "usage: brain academy find \"<topic>\""
      task="Find literature on: $what" ;;
    ask)
      [ -n "$what" ] || die "usage: brain academy ask \"<question>\""
      out="answers/$(date +%F)-$(slug "$what" | cut -c1-50 | sed 's/-*$//').md"
      task="Answer this question into $out:
$what" ;;
    talk)
      local stance=brainstorm
      case "${words[0]:-}" in
        brainstorm|critique|supervisor) stance="${words[0]}"; what="${what#"$stance"}"; what="${what# }" ;;
      esac
      task="Stance: $stance.${what:+ What the human brought: $what}
Talk with the human. When they say they are done, compile the session as your role says." ;;
    check)
      task="Check this workspace's integrity as your role says. The report is checks/$(date +%F).md." ;;
    method)
      [ -n "$what" ] || die "usage: brain academy method \"<question>\""
      out="methods/$(date +%F)-$(slug "$what" | cut -c1-50 | sed 's/-*$//').md"
      task="Weigh this method question into $out:
$what" ;;
    outline)
      task="Build or update the argument map, wiki/argument.md, from what the workspace holds.${what:+ Focus: $what}" ;;
    draft|review)
      local sec stance=""
      # review's last word may be its stance (bash 3.2 has no words[-1], and errors on an empty array).
      if [ "$verb" = review ] && [ ${#words[@]} -gt 0 ]; then
        case "${words[${#words[@]}-1]}" in reviewer|supervisor) stance="${words[${#words[@]}-1]}"; what="${what%"$stance"}"; what="${what% }" ;; esac
      fi
      sec="$(slug "$what" | cut -c1-50 | sed 's/-*$//')"
      [ -n "$sec" ] || die "usage: brain academy $verb <section>"
      if [ "$verb" = draft ]; then
        out="drafts/$sec.md"
        task="Draft the section '$what' into $out. Its place in the argument is in wiki/argument.md; the human's own text for it, if any, is thesis/$sec.md."
      else
        out="reviews/$(date +%F)-$sec.md"
        task="Stance: ${stance:-reviewer}. Review the section '$what' into $out: thesis/$sec.md, or drafts/$sec.md when the human has not written it yet."
      fi ;;
    graph)
      task="Build or refresh the discovery layer of the workspace graph with graphify, as the academy skill says." ;;
    open)
      task="Load the workspace (profile.md, open.md, wiki/index.md), give me a five-line status, then wait for my instructions." ;;
  esac

  # The Studio reads this to say what is running; brain watch, to start nothing else here.
  # Written once the request is known to be good, so a usage error leaves no marker behind.
  printf '%s %s %s\n' "$$" "$verb" "$what" > "$PDIR/.academy-running"
  trap 'rm -f "$PDIR/.academy-running"' EXIT INT TERM

  local prompt="You are working in a brain academy workspace: $here
It is one academic project's own git repo and its memory. The academy skill is its format
and its tools — use it. Brain instructions (read-only): $SYS
Do not write into $MEM in this run. A lesson about doing research that would help any
project goes into your run summary under '## Lessons'.
Writing level for this run: $level.

$task"
  [ "$verb" = open ] || prompt="$prompt

When you are finished, write the run summary to $sum_f (what you did, the files you wrote,
what is still open, and '## Lessons' if any), then create the empty file $done_f. Creating
it closes this session."

  # The same close-on-handoff as a phase: the done file lands, the sandbox stops, the
  # session ends. talk runs at the human's pace, so only the other verbs time out.
  local sbname stopper=""; sbname="$(sandbox_name "$engine")"
  if [ "$verb" != open ] && [ "${BRAIN_AUTOSTOP:-1}" = 1 ]; then
    ( waited=0
      until [ -f "$done_f" ]; do
        sleep 3; waited=$((waited + 3))
        kill -0 $$ 2>/dev/null || exit 0
        if [ "$verb" != talk ] && [ "$PHASE_TIMEOUT" -gt 0 ] && [ "$waited" -ge "$PHASE_TIMEOUT" ]; then
          info "no done file after ${PHASE_TIMEOUT}s — closing $sbname"; break
        fi
      done
      [ -f "$done_f" ] && info "'$verb' is done — closing $sbname"
      sbx stop "$sbname" >/dev/null 2>&1 || info "could not stop $sbname, type /exit to leave it" ) &
    stopper=$!
  fi
  local rc=0
  launch "$engine" "$model" "$effort" "$prompt" "$role" || rc=$?
  # Reaped here, or bash reports the killed watcher as "Terminated" in the middle of the output.
  [ -n "$stopper" ] && { kill "$stopper"; wait "$stopper"; } 2>/dev/null || true

  local status=done
  if [ "$verb" = open ]; then status=session
  elif [ ! -f "$done_f" ]; then status=incomplete; [ "$rc" -ne 0 ] && status="engine error ($rc)"; fi
  rm -f "$done_f"
  academy_record "$verb" "$status" "$role" "$engine $model${effort:+ $effort}" "$level" "$what" "$sum_f"
  [ -n "$out" ] && [ -f "$out" ] && { [ "$verb" = ask ] && { echo; cat "$out"; echo; }; info "written: $out"; }
  academy_lint_report
  [ "$status" = done ] || [ "$status" = session ] || die "'$verb' ended $status — the run summary, if any, is $sum_f"
}

# The host's record of the run, written after the agent has exited so it cannot be
# talked into a different one: ai-log.md for an AI-use declaration, and a commit, so
# `git log` / `git diff` show exactly what each run changed.
academy_record() { # verb status role "engine model effort" level what summary
  local changed
  changed="$(git status --porcelain -uall 2>/dev/null | grep -v ' ai-log.md$' | awk '{ print $NF }' | sed 's/^/  - /' || true)"
  {
    printf '\n## %s · %s · %s\n' "$(date '+%F %H:%M')" "$1" "$2"
    printf -- '- Role: %s (%s) · writing level: %s\n' "${3:-none (free session)}" "$4" "$5"
    [ -n "$6" ] && printf -- '- Asked: %s\n' "$6"
    [ -f "$7" ] && printf -- '- Summary: %s\n' "$7"
    if [ -n "$changed" ]; then printf -- '- Changed:\n%s\n' "$changed"; else printf -- '- Changed: nothing\n'; fi
  } >> ai-log.md
  git add -A >/dev/null 2>&1 || true
  git commit -qm "academy: $1${6:+ — $(printf '%s' "$6" | cut -c1-60)}" >/dev/null 2>&1 && info "committed to the workspace's git" || true
}

# The workspace wiki's lint, as lint_memory is the brain's: what is unlisted, what is
# cited without being in the bibliography, what is read but not noted, which claims
# rest on nothing or on one source. err is broken; note is work waiting.
academy_lint() { # workspace -> "err|note <finding>" lines
  local w="$1" f rel key n s bib
  bib=" $(grep -ohE '^@[A-Za-z]+\{[^,]+' "$w/references.bib" 2>/dev/null | sed 's/^@[A-Za-z]*{//' | tr '\n' ' ') "
  for f in "$w"/wiki/concepts/*.md "$w"/wiki/claims/*.md "$w"/wiki/questions/*.md; do
    [ -e "$f" ] || continue
    rel="${f#"$w"/wiki/}"
    grep -qF "$rel" "$w/wiki/index.md" 2>/dev/null || echo "err  wiki/$rel is not listed in wiki/index.md"
  done
  { grep -oE '\]\([A-Za-z0-9._/-]+\.md\)' "$w/wiki/index.md" 2>/dev/null || true; } | sed 's/^](//; s/)$//' | sort -u | while read -r rel; do
    [ -e "$w/wiki/$rel" ] || echo "err  wiki/index.md links $rel, which does not exist"
  done
  { grep -rhoE '\[[^]]*@[A-Za-z0-9_:-]+[^]]*\]' "$w/wiki" "$w/notes" "$w/answers" "$w/sessions" "$w/thesis" "$w/drafts" "$w/reviews" "$w/methods" 2>/dev/null || true; } \
    | grep -oE '@[A-Za-z0-9_:-]+' | sed 's/^@//' | sort -u | while read -r key; do
      case "$bib" in *" $key "*) ;; *) echo "err  [@$key] is cited but not in references.bib" ;; esac
    done
  { grep -rhoE '\[\[[^]]+\]\]' "$w/wiki" "$w/notes" "$w/answers" "$w/sessions" "$w/drafts" "$w/reviews" "$w/methods" 2>/dev/null || true; } | tr -d '[]' | sort -u | while read -r rel; do
    [ -e "$w/wiki/$rel.md" ] || echo "note [[$rel]] is linked but not written yet"
  done
  for key in $bib; do
    [ -d "$w/sources/$key" ] || echo "note $key is in references.bib but has no sources/$key/"
    [ -f "$w/notes/$key.md" ] || echo "note $key has no reading note yet (notes/$key.md)"
  done
  for f in "$w"/notes/*.md; do
    [ -e "$f" ] || continue
    key="$(basename "$f" .md)"
    case "$bib" in *" $key "*) ;; *) echo "err  notes/$key.md has no entry in references.bib" ;; esac
  done
  for f in "$w"/wiki/claims/*.md; do
    [ -e "$f" ] || continue
    n="$(grep -cE '^(supports|contradicts)::' "$f" || true)"
    s="$( { grep -E '^supports::' "$f" || true; } | grep -oE '@[A-Za-z0-9_:-]+' | sort -u | wc -l | tr -d ' ')"
    if [ "$n" = 0 ]; then echo "note wiki/claims/$(basename "$f") has no evidence (supports:: / contradicts::)"
    elif [ "$s" = 1 ]; then echo "note wiki/claims/$(basename "$f") rests on a single source"; fi
  done
  # Dossiers: the facts carry their links, the checks are the script's verdicts, every
  # appraisal point has its page, and a failed existence, match or standing check caps the
  # rating at D unless the human overrode it.
  for key in $bib; do
    f="$w/sources/$key/dossier.md"
    [ -f "$f" ] || { [ -d "$w/sources/$key" ] && echo "note $key has no dossier (source_check.py dossier $key)"; continue; }
    awk -v k="$key" '
      /^## / { sec = $0; sub(/^## /, "", sec); sub(/ .*/, "", sec); next }
      /^<!--/, /-->/ { next }
      sec == "Facts" && /^- / && !/https?:\/\// { print "err  " k "/dossier.md: a fact without a link: " substr($0, 3, 60) }
      sec == "Checks" && /^- / {
        if ($0 !~ /^- [a-z-]+: (pass|fail|unknown) — /) print "err  " k "/dossier.md: not a pass/fail/unknown check: " substr($0, 3, 60)
        else if ($0 ~ /^- (exists|matches|standing): fail/) { hard = hard (hard ? ", " : "") substr($2, 1, length($2) - 1) }
      }
      sec == "Appraisal" && /^- / && !/(pp?\.|§) ?[0-9]/ && !/(exists|matches|standing|venue|critique|archived) check/ { print "err  " k "/dossier.md: an appraisal point without a page: " substr($0, 3, 60) }
      sec == "Rating" && !rating && /^[ABCD]( |$)/ { rating = substr($0, 1, 1) }
      sec == "Override" && !over && /^[ABCD]( |$)/ { over = substr($0, 1, 1) }
      END {
        if (!rating && !over) print "note " k " is not rated yet (dossier.md ## Rating)"
        if (hard && !over && rating && rating != "D") print "err  " k " is rated " rating " though its " hard " check failed — D, or a human override"
        if (hard) print "note " k ": the " hard " check failed — see its dossier"
      }' "$f"
  done
  if [ -f "$w/spotcheck.md" ]; then
    n="$(grep -c '^- \[ \]' "$w/spotcheck.md" || true)"
    [ "$n" -gt 0 ] && echo "note $n spot checks are waiting for you (spotcheck.md)"
    { grep '^- \[!\]' "$w/spotcheck.md" || true; } | cut -c7-100 | sed 's/^/err  spot check marked wrong: /'
  fi
  for f in "$w"/inbox/*; do [ -f "$f" ] && echo "note inbox/$(basename "$f") is waiting to be ingested"; done
  return 0
}

academy_lint_report() {
  local out; out="$(academy_lint "$PWD")"
  # The Studio shows the same findings; it cannot run this itself.
  [ -n "${PDIR:-}" ] && printf '%s\n' "$out" > "$PDIR/academy-lint.txt"
  [ -z "$out" ] && { info "workspace wiki is consistent"; return 0; }
  echo "$out" | sed 's/^err /  ✗ /; s/^note /  · /'
}

# The profile's `## Writing level`, so a run and its ai-log entry name the level it had.
academy_profile_level() {
  local l
  l="$(awk '/^## /{ s = ($0 == "## Writing level") ; next } s && /^(coach|editor|co-writer)[[:space:]]*$/ { print $1; exit }' profile.md 2>/dev/null)"
  echo "${l:-coach}"
}

# thesis/*.md through Pandoc, with the bibliography and the profile's citation style. No
# AI and no sandbox: the same files make the same document. Pandoc comes from PATH, else
# from uv (the pypandoc_binary wheel carries it), so nothing has to be installed by hand.
academy_export() { # [docx|odt|html|tex|pdf]
  local fmt="${1:-docx}" pandoc style id csl engine="" out files=() f
  case "$fmt" in docx|odt|html|tex|pdf) ;; *) die "export as docx, odt, html, tex or pdf" ;; esac
  for f in thesis/*.md; do [ -f "$f" ] && files+=("$f"); done
  [ ${#files[@]} -gt 0 ] || die "nothing to export: thesis/ has no chapters yet"
  pandoc="$(command -v pandoc || true)"
  if [ -z "$pandoc" ]; then
    command -v uv >/dev/null || die "export needs Pandoc: brew install pandoc"
    pandoc="$(uv run --quiet --no-project --with pypandoc_binary python3 -c 'import pypandoc; print(pypandoc.get_pandoc_path())' 2>/dev/null | tail -1)"
    [ -x "$pandoc" ] || die "could not get Pandoc through uv: brew install pandoc"
  fi
  if [ "$fmt" = pdf ]; then
    for engine in tectonic xelatex lualatex pdflatex weasyprint ""; do [ -n "$engine" ] && command -v "$engine" >/dev/null && break; done
    [ -n "$engine" ] || die "a PDF needs a TeX engine: brew install tectonic — or export docx and save it as PDF"
  fi
  # A style of your own (thesis/style.csl) wins; else the profile's style from the Zotero
  # repository, fetched once. Unknown or offline: Pandoc's default, Chicago author-date.
  csl=""
  if [ -f thesis/style.csl ]; then csl=thesis/style.csl
  else
    style="$(awk '/^## /{ s = ($0 == "## Citation style"); next } s && /<!--/ { c = 1 } s && c { if (/-->/) c = 0; next } s && NF { print tolower($0); exit }' profile.md 2>/dev/null)"
    case "$style" in
      *apa*) id=apa ;; *harvard*) id=harvard-cite-them-right ;; *vancouver*) id=vancouver ;;
      *ieee*) id=ieee ;; *din*1505*) id=din-1505-2 ;; *chicago*) id=chicago-author-date ;; *mla*) id=modern-language-association ;; *) id="" ;;
    esac
    if [ -n "$id" ]; then
      csl=".academy/csl/$id.csl"
      [ -s "$csl" ] || { mkdir -p .academy/csl && curl -sfL -m 30 "https://www.zotero.org/styles/$id" -o "$csl"; } || { rm -f "$csl"; csl=""; info "could not fetch the $id style — using Pandoc's default"; }
    fi
  fi
  mkdir -p export
  out="export/$(basename "$PWD").$fmt"
  "$pandoc" "${files[@]}" --citeproc --bibliography references.bib ${csl:+--csl "$csl"} \
    $([ -f thesis/metadata.yaml ] && echo --metadata-file thesis/metadata.yaml) \
    ${engine:+--pdf-engine="$engine"} --standalone -o "$out" || die "Pandoc failed"
  info "exported: $PWD/$out"
}

# A run the Studio asked for. The request is a file — verb, writing level, then the text —
# so nothing a browser typed is ever part of a shell command line: brain watch opens
# `brain academy queued` and this reads the rest from the file.
academy_queued() {
  local f="$PDIR/.academy-request.taken" verb level stance text line args=()
  [ -f "$f" ] || die "nothing is queued for $PROJECT"
  { IFS= read -r verb; IFS= read -r level; } < "$f"
  case "$level" in coach|editor|co-writer) ;; *) level="" ;; esac
  case "$verb" in
    ingest) while IFS= read -r line; do [ -n "$line" ] && args+=("$line"); done < <(tail -n +3 "$f") ;;
    talk)   stance="$(sed -n 3p "$f")"; text="$(sed -n 4p "$f")"; args=("${stance:-brainstorm}"); [ -n "$text" ] && args+=("$text") ;;
    find|ask|method|outline|draft) text="$(sed -n 3p "$f")"; [ -n "$text" ] && args=("$text") ;;
    review) text="$(sed -n 3p "$f")"; stance="$(sed -n 4p "$f")"; [ -n "$text" ] && args=("$text"); [ -n "$stance" ] && args+=("$stance") ;;
    export) text="$(sed -n 3p "$f")"; rm -f "$f"; academy_export "${text:-docx}"; return ;;
    open|check|graph) ;;
    *) rm -f "$f"; die "the Studio asked for '$verb', which is not something a workspace does" ;;
  esac
  rm -f "$f"
  academy_run "$verb" ${args[@]+"${args[@]}"} ${level:+--level "$level"}
}

cmd_academy() {
  local verb="${1:-}"; [ $# -gt 0 ] && shift
  case "$verb" in
    new)  academy_new "$@" ;;
    lint) academy_load; academy_lint_report ;;
    profile)
      academy_load; interactive || die "brain academy profile asks its questions at a terminal; or edit profile.md"
      fill_brief profile.md "and every run reads the file, so you can answer it there any time."
      { git add profile.md && git commit -qm "academy: profile"; } >/dev/null 2>&1 || true ;;
    ingest|find|ask|talk|check|method|outline|draft|review|graph|open) academy_load; academy_run "$verb" "$@" ;;
    export) academy_load; academy_export "$@" ;;
    queued) academy_load; academy_queued ;;
    *) die "usage: brain academy new|profile|ingest|find|ask|talk|method|outline|draft|review|check|graph|export|open|lint — run brain with no arguments for help" ;;
  esac
}

# One tick for the academy workspaces: move in what the Studio staged (uploaded files, an
# edited profile), then start a requested run when the workspace is free and a slot is.
academy_watch() {
  local dir name pdir pid
  for dir in "$MEM"/projects/*/; do
    [ "$(awk -F= '$1 == "KIND" { print $2 }' "$dir/project.env" 2>/dev/null)" = academy ] || continue
    name="$(basename "$dir")"
    pdir="$(awk -F= '$1 == "PROJECT_DIR" { print $2 }' "$dir/project.env" | tr -d '"')"
    [ -n "$pdir" ] && [ -d "$pdir" ] || continue
    if compgen -G "$dir/inbox/*" >/dev/null; then
      mkdir -p "$pdir/inbox"; mv "$dir"/inbox/* "$pdir/inbox/" && info "$name: files from the Studio moved into inbox/"
    fi
    # The two files the human edits in the Studio: the profile, and the spot checks they marked.
    for f in profile spotcheck; do
      [ -f "$dir/$f.staged" ] || continue
      mv "$dir/$f.staged" "$pdir/$f.md"
      { git -C "$pdir" add "$f.md" && git -C "$pdir" commit -qm "academy: $f (from the Studio)"; } >/dev/null 2>&1 || true
      info "$name: $f.md saved from the Studio"
    done
    # Taken by a Terminal window that never got as far as starting the run.
    if [ -f "$dir/.academy-request.taken" ] && [ ! -f "$dir/.academy-running" ] && [ -n "$(find "$dir/.academy-request.taken" -mmin +3 2>/dev/null)" ]; then
      rm -f "$dir/.academy-request.taken"; info "$name: a queued run never started — dropped"
    fi
    [ -f "$dir/.academy-request" ] || continue
    # One run per workspace; a marker whose launcher died does not block it forever.
    if [ -f "$dir/.academy-running" ]; then
      pid="$(awk '{ print $1; exit }' "$dir/.academy-running")"
      if kill -0 "$pid" 2>/dev/null; then continue; fi
      rm -f "$dir/.academy-running"
    fi
    [ -f "$dir/.launching" ] && [ -z "$(find "$dir/.launching" -mmin +1 2>/dev/null)" ] && continue
    if [ "$MAX_PARALLEL" -gt 0 ] && [ "$(running_projects)" -ge "$MAX_PARALLEL" ]; then QUEUED=$((QUEUED + 1)); continue; fi
    mv "$dir/.academy-request" "$dir/.academy-request.taken"; : > "$dir/.launching"
    info "$name -> brain academy $(head -1 "$dir/.academy-request.taken")   ($pdir)"
    terminal "$pdir" "brain academy queued"
  done
}

# The Studio's New workspace: memory/.new/<slug>/ holds the request and the profile its form
# filled in. bin/brain's watch_new calls this for a request whose kind is academy.
academy_studio_new() { # slug stage-dir
  local slug="$1" st="$2"
  info "creating academy workspace $slug"
  (cd "$BRAIN" && BRAIN_NONINTERACTIVE=1 academy_new "$slug") > "$st/log" 2>&1 || return 1
  if [ -f "$st/profile.md" ]; then
    mv "$st/profile.md" "$DEV/$slug/profile.md"
    { git -C "$DEV/$slug" add profile.md && git -C "$DEV/$slug" commit -qm "academy: profile (from the Studio)"; } >/dev/null 2>&1 || true
  fi
}
