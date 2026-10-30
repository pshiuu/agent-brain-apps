#!/usr/bin/env python3
"""The source-check skill: background checks on sources, and integrity checks on the
workspace, done by script so a model never supplies a fact or a verdict it could invent.
Run inside an academy workspace (the folder with references.bib).

  source_check.py dossier <citekey>|--all   write the Facts and Checks of sources/<key>/dossier.md
  source_check.py cite "<title>" [--author A] [--year Y]   does a work with this title exist?
  source_check.py refs <citekey|doi> [--limit 40]   do the source's own references resolve?
  source_check.py statcheck <fulltext.txt>   recompute reported p-values (t, F, r, chi2, z)
  source_check.py grim <mean> <n> [--items 1]   is a mean possible for n integer answers?
  source_check.py audit                     quotes, citations, close paraphrase, dossiers
  source_check.py spotcheck [--n 5]         add a random sample of AI statements to spotcheck.md

Python stdlib only, except `statcheck`, which re-runs itself under `uv run --with scipy`.
"""
import datetime, difflib, json, os, random, re, sys, urllib.parse

sys.dont_write_bytecode = True  # no __pycache__ in the read-only system/
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'academy'))
from academy import doi_of, get, opt  # noqa: E402  (the same fetch and DOI rules as academy.py)

TODAY = datetime.date.today().isoformat()
STAMP = '<!-- written by source_check.py on %s: re-run `source_check.py dossier %s`, never edit by hand -->'
BAD_UPDATES = {'retraction', 'withdrawal', 'removal', 'expression_of_concern', 'expression-of-concern'}


def js(url):
    return json.loads(get(url))


def norm(s):
    """Text as compared: PDF ligatures, quotes, dashes and line-break hyphens made plain."""
    s = (s or '').replace('ﬁ', 'fi').replace('ﬂ', 'fl').replace('­', '')
    s = re.sub(r'(\w)-\s*\n\s*(\w)', r'\1\2', s)
    s = re.sub('[‘’‚‛`´]', "'", s)
    s = re.sub('[“”„«»]', '"', s)
    s = re.sub('[‐-―−]', '-', s)
    return re.sub(r'\s+', ' ', s).strip().lower()


def similar(a, b):
    return difflib.SequenceMatcher(None, norm(a), norm(b)).ratio()


def bib(path='references.bib'):
    """key -> {type, title, author, year, doi, url}, enough to check an entry against the registries."""
    out = {}
    text = open(path).read() if os.path.exists(path) else ''
    for e in re.split(r'(?m)^(?=@)', text):
        m = re.match(r'@(\w+)\s*\{\s*([^,\s]+)\s*,', e)
        if not m:
            continue

        def field(name):
            f = re.search(r'[,{\s]%s\s*=\s*' % name, e, re.I)
            if not f:
                return ''
            i, depth, val = f.end(), 0, ''
            if e[i:i + 1] == '{':
                for ch in e[i:]:
                    depth += ch == '{'
                    depth -= ch == '}'
                    val += ch
                    if depth == 0:
                        break
            elif e[i:i + 1] == '"':
                val = e[i + 1:e.index('"', i + 1)]
            else:
                val = re.match(r'[^,}]*', e[i:]).group(0)
            return re.sub(r'\s+', ' ', val.replace('{', '').replace('}', '')).strip()
        out[m.group(2)] = {'type': m.group(1).lower(), 'title': field('title'), 'author': field('author'),
                           'year': field('year'), 'doi': doi_of(field('doi')), 'url': field('url')}
    return out


# ---------- dossier ----------

def registry(doi):
    """The work's record at Crossref, or DataCite for datasets and some preprints."""
    try:
        m = js('https://api.crossref.org/works/' + urllib.parse.quote(doi))['message']
        return {'agency': 'Crossref', 'link': 'https://api.crossref.org/works/' + doi, 'title': (m.get('title') or [''])[0],
                'authors': [a.get('family') or a.get('name', '') for a in m.get('author', [])],
                'year': ((m.get('issued') or {}).get('date-parts') or [[None]])[0][0], 'venue': (m.get('container-title') or [''])[0],
                'type': m.get('type', ''), 'publisher': m.get('publisher', ''), 'refs': m.get('reference-count'),
                'refs_doi': sum(1 for r in m.get('reference', []) if r.get('DOI')), 'relation': m.get('relation') or {}}
    except Exception:
        pass
    try:
        a = js('https://api.datacite.org/dois/' + urllib.parse.quote(doi))['data']['attributes']
        return {'agency': 'DataCite', 'link': 'https://api.datacite.org/dois/' + doi, 'title': (a.get('titles') or [{}])[0].get('title', ''),
                'authors': [c.get('familyName') or c.get('name', '') for c in a.get('creators', [])], 'year': a.get('publicationYear'),
                'venue': a.get('publisher', ''), 'type': (a.get('types') or {}).get('resourceTypeGeneral', ''), 'publisher': a.get('publisher', ''),
                'refs': None, 'refs_doi': 0, 'relation': {}}
    except Exception:
        return None


def updates(doi):
    """Notices that update this work — retractions, corrections, expressions of concern.
    Crossref carries Retraction Watch's database as well as the publishers' own notices."""
    items = js('https://api.crossref.org/works?rows=20&filter=updates:' + urllib.parse.quote(doi))['message']['items']
    out = []
    for it in items:
        for u in it.get('update-to', []):
            if doi_of(u.get('DOI')) == doi:
                when = '-'.join(str(x) for x in ((u.get('updated') or {}).get('date-parts') or [['?']])[0])
                out.append({'type': u.get('type', '').lower(), 'label': u.get('label') or u.get('type'), 'date': when,
                            'by': u.get('source', 'publisher'), 'link': 'https://doi.org/' + it['DOI']})
    return out


def facts_and_checks(e):
    facts, checks = [], []
    F = lambda text, link: facts.append('- %s — %s' % (text, link))  # noqa: E731
    C = lambda name, verdict, why, link: checks.append('- %s: %s — %s — %s' % (name, verdict, why, link))  # noqa: E731
    doi = e['doi']
    if not doi:
        # A web source, a report or a dataset without a DOI: what can be checked is that it is still there.
        url = e['url']
        if not url:
            C('exists', 'unknown', 'no DOI and no URL in references.bib, so nothing can be looked up', 'references.bib')
            return facts, checks
        F('URL: %s (from references.bib)' % url, url)
        try:
            snap = js('https://archive.org/wayback/available?url=' + urllib.parse.quote(url)).get('archived_snapshots', {}).get('closest')
        except Exception:
            snap = None
        if snap:
            F('Archived copy %s' % snap['timestamp'][:8], snap['url'])
            C('archived', 'pass', 'the Wayback Machine holds a copy', snap['url'])
        else:
            C('archived', 'fail', 'no Wayback Machine copy: run academy.py archive', 'https://web.archive.org/web/*/' + url)
        C('venue', 'unknown', 'a web source: who publishes it and why is for the appraisal', url)
        return facts, checks

    r = registry(doi)
    if not r:
        C('exists', 'fail', 'the DOI resolves at neither Crossref nor DataCite: the citation may be fabricated', 'https://doi.org/' + doi)
        return facts, checks
    C('exists', 'pass', 'the DOI resolves at %s' % r['agency'], 'https://doi.org/' + doi)
    F('Title (%s): %s' % (r['agency'], r['title']), r['link'])
    F('Authors: %s' % ', '.join(r['authors'][:8] + (['et al. (%d)' % len(r['authors'])] if len(r['authors']) > 8 else [])), r['link'])
    F('Year %s · %s · %s · %s' % (r['year'], r['venue'] or '—', r['type'], r['publisher']), r['link'])

    sim, why = similar(e['title'], r['title']), []
    why.append('title %.2f similar' % sim)
    yr_ok = not e['year'] or not r['year'] or abs(int(re.sub(r'\D', '', e['year']) or 0) - int(r['year'])) <= 1
    why.append('year %s vs %s' % (e['year'] or '?', r['year']))
    first = norm(re.split(r'\s+and\s+', e['author'])[0].split(',')[0]) if e['author'] else ''
    au_ok = not first or any(first and first in norm(a) or norm(a) and norm(a) in first for a in r['authors'])
    why.append('first author %s' % ('found' if au_ok else '"%s" not among the registry\'s authors' % first))
    C('matches', 'pass' if sim >= 0.9 and yr_ok and au_ok else 'fail', ', '.join(why), r['link'])

    try:
        w = js('https://api.openalex.org/works/doi:' + urllib.parse.quote(doi))
    except Exception:
        w = None
    if w:
        wl = 'https://openalex.org/' + w['id'].rsplit('/', 1)[-1]
        src = (w.get('primary_location') or {}).get('source') or {}
        pct = (w.get('citation_normalized_percentile') or {}).get('value')
        F('Cited by %s; field- and age-normalised percentile %s; FWCI %s' % (w.get('cited_by_count'), '%.0f' % (pct * 100) if pct is not None else '?', w.get('fwci')), wl)
        for a in w.get('authorships', [])[:6]:
            inst = '; '.join(i['display_name'] for i in a.get('institutions', [])) or 'no affiliation listed'
            orcid = (a.get('author') or {}).get('orcid')
            F('Author %s — %s%s' % ((a.get('author') or {}).get('display_name'), inst, ', ORCID ' + orcid.rsplit('/', 1)[-1] if orcid else ', no ORCID'),
              orcid or (a.get('author') or {}).get('id') or wl)
        if src:
            sl = 'https://openalex.org/' + (src.get('id') or '').rsplit('/', 1)[-1]
            F('Venue %s (%s), indexed in: %s' % (src.get('display_name'), src.get('type'), ', '.join(src.get('listed_in') or []) or 'none listed'), sl)
            if src.get('type') == 'repository' or w.get('type') == 'preprint':
                C('venue', 'fail', 'a preprint: not peer-reviewed. Look for the published version', sl)
            elif src.get('is_core') or src.get('is_in_doaj'):
                C('venue', 'pass', '%s is %s' % (src.get('display_name'), 'in the CWTS core list' if src.get('is_core') else 'in DOAJ'), sl)
            else:
                C('venue', 'unknown', 'neither in the CWTS core list nor in DOAJ: check the journal by hand (predatory-journal signals)', sl)
        else:
            C('venue', 'unknown', 'OpenAlex knows no venue for it', wl)
        for loc in w.get('locations', []):
            if loc.get('version') == 'publishedVersion' and w.get('type') == 'preprint' and (loc.get('source') or {}).get('type') == 'journal':
                F('A published version exists: %s' % (loc['source'].get('display_name')), loc.get('landing_page_url') or wl)
    else:
        C('venue', 'unknown', 'OpenAlex has no record of the DOI', 'https://api.openalex.org/works/doi:' + doi)
    for rel, items in (r.get('relation') or {}).items():
        if rel in ('is-preprint-of', 'has-preprint', 'is-version-of', 'has-version'):
            for it in items:
                F('Crossref relation %s %s' % (rel, it.get('id')), 'https://doi.org/' + it.get('id', ''))

    try:
        ups = updates(doi)
        bad = [u for u in ups if u['type'] in BAD_UPDATES]
        for u in ups:
            F('%s %s (%s)' % (u['label'], u['date'], u['by']), u['link'])
        if bad or (w and w.get('is_retracted')):
            C('standing', 'fail', '; '.join('%s %s' % (u['label'], u['date']) for u in bad) or 'OpenAlex marks it retracted',
              bad[0]['link'] if bad else 'https://openalex.org/' + w['id'].rsplit('/', 1)[-1])
        else:
            C('standing', 'pass', 'no retraction, withdrawal or expression of concern at Crossref (incl. Retraction Watch)%s'
              % ('; corrected' if ups else ''), 'https://api.crossref.org/works?filter=updates:' + doi)
    except Exception as ex:
        C('standing', 'unknown', 'Crossref did not answer (%s)' % ex, 'https://api.crossref.org/works?filter=updates:' + doi)

    if r['refs'] is not None:
        F('%s references deposited, %d with a DOI' % (r['refs'], r['refs_doi']), r['link'])
    C('critique', 'unknown', 'PubPeer has no open API: look at it and say what you found in the appraisal', 'https://pubpeer.com/search?q=' + doi)
    return facts, checks


def dossier(key, entries):
    e = entries.get(key)
    if not e:
        sys.exit('%s is not in references.bib' % key)
    facts, checks = facts_and_checks(e)
    path = 'sources/%s/dossier.md' % key
    old = open(path).read() if os.path.exists(path) else ''
    # The script owns Facts and Checks; the appraisal, the rating and the human's override
    # are kept as they are, so a re-check never erases a judgement.
    rest = old[old.index('## Appraisal'):] if '## Appraisal' in old else (
        '## Appraisal (AI — opinion)\n<!-- What the reading shows: design, sample, method, the field\'s known pitfalls.\n'
        'Every point quotes the source with its page: "…" (p. N). -->\n\n'
        '## Rating\n<!-- A, B, C or D, then "Because:" and the reasons, from the checks and the appraisal. -->\n\n'
        '## Override\n<!-- Yours: a rating and the reason, e.g. "B — replicated in 2021, see [@x]". It beats the rating above. -->\n')
    os.makedirs(os.path.dirname(path), exist_ok=True)
    with open(path, 'w') as f:
        f.write('# Dossier — %s\nSource: [@%s]%s\n\n## Facts\n%s\n%s\n\n## Checks\n%s\n%s\n\n%s' % (
            key, key, ' · doi:' + e['doi'] if e['doi'] else '', STAMP % (TODAY, key), '\n'.join(facts) or 'None: there was nothing to look up.',
            STAMP % (TODAY, key), '\n'.join(checks), rest))
    fails = [c for c in checks if ': fail —' in c]
    print('%s: %d facts, %d checks%s -> %s' % (key, len(facts), len(checks), ', FAILED: ' + '; '.join(c[2:c.index(' —')] for c in fails) if fails else '', path))


# ---------- does it exist ----------

def cite(title, author='', year=''):
    q = ' '.join(x for x in (title, author, year) if x)
    found = []
    try:
        for it in js('https://api.crossref.org/works?rows=5&query.bibliographic=' + urllib.parse.quote(q))['message']['items']:
            found.append(((it.get('title') or [''])[0], ((it.get('issued') or {}).get('date-parts') or [[None]])[0][0],
                          ', '.join(a.get('family', '') for a in it.get('author', [])[:3]), it.get('DOI'), 'Crossref'))
    except Exception as ex:
        print('note: Crossref failed: %s' % ex, file=sys.stderr)
    try:
        for w in js('https://api.openalex.org/works?per-page=5&search=' + urllib.parse.quote(title))['results']:
            found.append((w.get('display_name') or '', w.get('publication_year'),
                          ', '.join(a['author']['display_name'] for a in w.get('authorships', [])[:3]), doi_of(w.get('doi')), 'OpenAlex'))
    except Exception as ex:
        print('note: OpenAlex failed: %s' % ex, file=sys.stderr)
    best = max(found, key=lambda f: similar(title, f[0]), default=None)
    s = similar(title, best[0]) if best else 0
    yr_ok = not year or not best or not best[1] or abs(int(year) - int(best[1])) <= 1
    verdict = 'exists' if s >= 0.9 and yr_ok else 'close — compare by hand' if s >= 0.75 else 'no registry record: possibly fabricated, or grey literature (search the web)'
    print('Verdict: %s' % verdict)
    if best:
        print('Best match (%.2f): %s (%s) %s — doi:%s [%s]' % (s, best[0], best[1], best[2], best[3], best[4]))
    return verdict


def refs(arg, limit):
    doi = entries_doi(arg)
    m = js('https://api.crossref.org/works/' + urllib.parse.quote(doi))['message']
    rs = m.get('reference', [])
    if not rs:
        print('%s deposited no reference list at Crossref: resolve its references from fulltext.txt with `cite`' % doi)
        return
    with_doi = [r for r in rs if r.get('DOI')]
    missing = []
    for i in range(0, len(with_doi), 50):  # OpenAlex takes up to 50 DOIs per OR filter
        chunk = [doi_of(r['DOI']) for r in with_doi[i:i + 50]]
        known = {doi_of(w.get('doi')) for w in js('https://api.openalex.org/works?per-page=50&select=doi&filter=doi:' + '|'.join(urllib.parse.quote(d) for d in chunk))['results']}
        missing += [d for d in chunk if d not in known]
    unresolved, looked = [], 0
    for r in rs:
        if r.get('DOI') or looked >= limit:
            continue
        text = r.get('article-title') or r.get('unstructured') or ''
        if not text:
            continue
        looked += 1
        it = (js('https://api.crossref.org/works?rows=1&query.bibliographic=' + urllib.parse.quote(text[:300]))['message']['items'] or [{}])[0]
        if r.get('article-title') and similar(r['article-title'], (it.get('title') or [''])[0]) < 0.75:
            unresolved.append(text[:160])
        elif not r.get('article-title') and norm((it.get('title') or ['#'])[0])[:40] not in norm(text):
            unresolved.append(text[:160])
    print('%s: %d references deposited; %d with a DOI (%d unknown to OpenAlex); %d without, %d of them looked up, %d match no registry record'
          % (doi, len(rs), len(with_doi), len(missing), len(rs) - len(with_doi), looked, len(unresolved)))
    for d in missing:
        print('- DOI unknown to OpenAlex: https://doi.org/%s' % d)
    for t in unresolved:
        print('- no match (books, reports and old work often have none; many unmatched journal articles are a fabrication signal): %s' % t)


def entries_doi(arg):
    return bib().get(arg, {}).get('doi') or doi_of(arg) or sys.exit('%s: no DOI' % arg)


# ---------- statistics ----------

STAT = re.compile(r'(?P<k>\bt|\bF|\br|χ2|χ²|chi2|chi-square|\bz)\s*(?:\(\s*(?P<d1>\d+(?:\.\d+)?)\s*(?:,\s*(?P<d2>\d+(?:\.\d+)?))?(?:\s*,\s*N\s*=\s*\d+)?\s*\))?'
                  r'\s*=\s*(?P<v>-?\d*\.?\d+)\s*,\s*p\s*(?P<op>[<>=])\s*(?P<p>0?\.\d+)', re.I)


def statcheck(path):
    try:
        from scipy import stats
    except ImportError:
        if os.environ.get('SOURCECHECK_REEXEC'):
            sys.exit('scipy is not available and uv could not provide it')
        os.environ['SOURCECHECK_REEXEC'] = '1'
        os.execvp('uv', ['uv', 'run', '--quiet', '--with', 'scipy', 'python3', os.path.abspath(__file__), 'statcheck', path])

    def p_of(k, v, d1, d2):
        k = k.lower()
        if k == 't':
            return 2 * stats.t.sf(abs(v), d1)
        if k == 'f':
            return stats.f.sf(v, d1, d2)
        if k == 'r':
            return 2 * stats.t.sf(abs(v) * (d1 / max(1e-12, 1 - v * v)) ** .5, d1)
        if k == 'z':
            return 2 * stats.norm.sf(abs(v))
        return stats.chi2.sf(v, d1)

    page, n, bad = 1, 0, 0
    text = open(path).read().replace('−', '-').replace('¼', '=').replace(' ', ' ')
    for chunk in re.split(r'(=== page \d+ ===)', text):
        m = re.match(r'=== page (\d+) ===', chunk)
        if m:
            page = int(m.group(1))
            continue
        for s in STAT.finditer(chunk):
            k = s.group('k').lower().replace('χ²', 'chi2').replace('χ2', 'chi2').replace('chi-square', 'chi2')
            d1 = float(s.group('d1')) if s.group('d1') else None
            d2 = float(s.group('d2')) if s.group('d2') else None
            if k in ('t', 'r', 'chi2') and d1 is None or k == 'f' and d2 is None:
                continue
            raw, rep, op = s.group('v'), float(s.group('p')), s.group('op')
            dec = len(raw.split('.')[1]) if '.' in raw else 0
            half = 0.5 * 10 ** -dec
            v = float(raw)
            ps = sorted([p_of(k, v - half, d1, d2), p_of(k, v + half, d1, d2)])
            pd = 0.5 * 10 ** -len(s.group('p').split('.')[1])
            ok = {'=': ps[0] - pd <= rep <= ps[1] + pd, '<': ps[0] < rep, '>': ps[1] > rep}[op]
            n += 1
            if not ok:
                bad += 1
                gross = (rep < .05 if op != '>' else False) != (ps[0] < .05)
                print('- p. %d: %s — recomputed p = %.4f to %.4f%s' % (page, ' '.join(s.group(0).split()), ps[0], ps[1],
                                                                   ' — GROSS: it changes significance at .05' if gross else ''))
    print('%d test results found, %d inconsistent%s' % (n, bad, '' if n else ' (none in APA format; the PDF text may have mangled them)'))


def grim(mean, n, items=1):
    dec = len(mean.split('.')[1]) if '.' in mean else 0
    m, total = float(mean), int(n) * int(items)
    if total >= 10 ** dec:
        print('GRIM cannot test this: %d answers are enough for any mean at %d decimals' % (total, dec))
        return True
    ok = any(round(s / total, dec) == round(m, dec) for s in (int(m * total), int(m * total) + 1))
    print('GRIM: %s — a mean of %s from %d integer answers %s' % ('pass' if ok else 'FAIL', mean, total, 'is possible' if ok else 'is impossible'))
    return ok


# ---------- the workspace ----------

def pages(key):
    p = 'sources/%s/fulltext.txt' % key
    if not os.path.exists(p):
        return None
    out, page = {}, 1
    for chunk in re.split(r'(=== page \d+ ===)', open(p).read()):
        m = re.match(r'=== page (\d+) ===', chunk)
        if m:
            page = int(m.group(1))
        else:
            out[page] = out.get(page, '') + norm(chunk)
    return out


def md_files(*dirs):
    for d in dirs:
        for root, _, files in os.walk(d):
            for f in sorted(files):
                if f.endswith('.md'):
                    yield os.path.join(root, f)


QUOTE = re.compile(r'["“]([^"“”]{20,}?)["”]\s*(?:\((?:p|pp)\.\s*(\d+)[^)]*\)|\[@([A-Za-z0-9_:-]+),\s*(?:p|pp)\.\s*(\d+)[^\]]*\])')
CITE = re.compile(r'\[([^\]]*@[A-Za-z0-9_:-]+[^\]]*)\]')


def audit():
    entries, out = bib(), []
    say = lambda kind, text: out.append('- %s: %s' % (kind, text))  # noqa: E731
    cache = {}
    pg = lambda k: cache.setdefault(k, pages(k))  # noqa: E731
    # Quotes: verbatim, and on the page they claim. In a note the key is the note's own.
    for f in md_files('notes', 'wiki', 'answers', 'thesis', 'drafts'):
        text = open(f).read()
        own = os.path.basename(f)[:-3] if f.startswith('notes') else None
        for q in QUOTE.finditer(text):
            key, page = q.group(3) or own, int(q.group(2) or q.group(4))
            if not key:
                continue
            ps = pg(key)
            if ps is None:
                continue
            needle = norm(q.group(1)).strip(' .,…')
            if needle in ps.get(page, ''):
                continue
            where = [p for p, t in ps.items() if needle in t]
            say('quote', '%s: "%s…" [@%s] — %s' % (f, q.group(1)[:60], key, 'on p. %s, not p. %d' % (where[0], page) if where else 'NOT in the source text: misquoted or invented'))
    # Citations in the human's text, the AI's drafts and the answers: in the bib, with a note, with a page.
    for f in md_files('thesis', 'drafts', 'answers'):
        for c in CITE.finditer(open(f).read()):
            for part in c.group(1).split(';'):
                k = re.search(r'@([A-Za-z0-9_:-]+)', part)
                if not k:
                    continue
                k = k.group(1)
                if k not in entries:
                    say('citation', '%s: [@%s] is not in references.bib' % (f, k))
                elif not os.path.exists('notes/%s.md' % k):
                    say('citation', '%s: [@%s] has no reading note — nothing shows the source says it' % (f, k))
                elif f.startswith(('thesis', 'drafts')) and not re.search(r'\b(p|pp|§|sec)\.?\s*\d', part):
                    say('page', '%s: [@%s] cited without a page' % (f, k))
    # Close paraphrase: eight or more words in a row from a cited source, not in quotes.
    for f in md_files('thesis', 'drafts'):
        for para in re.split(r'\n\s*\n', open(f).read()):
            keys = set(re.findall(r'@([A-Za-z0-9_:-]+)', para))
            words = norm(re.sub(r'"[^"]*"|“[^”]*”|\[[^\]]*\]', ' ', para)).split()
            for k in keys:
                ps = pg(k)
                if not ps or len(words) < 8:
                    continue
                src = ' '.join(ps.values()).split()
                grams = {' '.join(src[i:i + 8]) for i in range(len(src) - 7)}
                i = 0
                while i <= len(words) - 8:
                    if ' '.join(words[i:i + 8]) in grams:
                        j = i + 8
                        while j < len(words) and ' '.join(words[j - 7:j + 1]) in grams:
                            j += 1
                        say('paraphrase', '%s: %d words in a row from [@%s] without quotation marks: "%s"' % (f, j - i, k, ' '.join(words[i:j])[:120]))
                        i = j
                    else:
                        i += 1
    # Dossiers: every source has one, and what the checks failed is said.
    for k in entries:
        p = 'sources/%s/dossier.md' % k
        if not os.path.exists(p):
            say('dossier', '%s has no dossier' % k)
            continue
        for line in open(p):
            if re.match(r'- [a-z-]+: fail —', line):
                say('dossier', '%s: %s' % (k, line[2:].split(' — http')[0].strip()))
    print('\n'.join(out) if out else 'No findings.')
    print('\n%d findings (quotes, citations, pages, paraphrase, dossiers).' % len(out))


def spotcheck(n):
    """AI statements a person checks by hand: findings in reading notes and the evidence
    lines of claims, sampled at random so the AI cannot choose which ones are looked at."""
    have = open('spotcheck.md').read() if os.path.exists('spotcheck.md') else (
        '# Spot checks\n\n<!-- A random sample of what the AI wrote, for you to check against the source.\n'
        'Mark each: [x] correct, [!] wrong (say what is wrong after the line). The lint reports every [!]. -->\n\n')
    pool = []
    for f in md_files('notes'):
        sec = ''
        for line in open(f):
            sec = line[3:].strip() if line.startswith('## ') else sec
            if sec == 'Findings' and line.startswith('- ') and len(line) > 12:
                pool.append('%s: %s' % (f, line[2:].strip()))
    for f in md_files('wiki/claims'):
        for line in open(f):
            if re.match(r'(supports|contradicts)::', line):
                pool.append('%s: %s' % (f, line.strip()))
    pool = [p for p in pool if p not in have]
    pick = random.sample(pool, min(n, len(pool)))
    with open('spotcheck.md', 'w') as f:
        f.write(have.rstrip('\n') + '\n' + ''.join('- [ ] %s\n' % p for p in pick))
    print('%d added to spotcheck.md (%d statements not sampled yet)' % (len(pick), len(pool) - len(pick)))


def main(a):
    if not a:
        sys.exit(__doc__)
    cmd, a = a[0], a[1:]
    if cmd == 'dossier':
        entries = bib()
        for k in (list(entries) if a == ['--all'] else a):
            try:
                dossier(k, entries)
            except Exception as ex:  # one registry down must not stop the rest
                print('%s: failed (%s) — run it again' % (k, ex), file=sys.stderr)
    elif cmd == 'cite':
        author, year = opt(a, '--author', ''), opt(a, '--year', '')
        cite(' '.join(a), author, year)
    elif cmd == 'refs':
        limit = int(opt(a, '--limit', 40))
        refs(a[0], limit)
    elif cmd == 'statcheck':
        statcheck(a[0])
    elif cmd == 'grim':
        items = opt(a, '--items', 1)
        sys.exit(0 if grim(a[0], a[1], items) else 1)
    elif cmd == 'audit':
        audit()
    elif cmd == 'spotcheck':
        spotcheck(int(opt(a, '--n', 5)))
    else:
        sys.exit(__doc__)


if __name__ == '__main__':
    main(sys.argv[1:])
