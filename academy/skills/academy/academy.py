#!/usr/bin/env python3
"""The academy skill's lookups. Everything here comes from a registry, never from a model,
so a title, a DOI or a page of text it prints can be trusted to exist.

  academy.py search "<query>" [--sources openalex,pubmed,arxiv,s2] [--limit 10] [--since 2015] [--json]
  academy.py meta <doi>                  one work: exists? venue, type, retracted, citations, OA link
  academy.py refs <doi> [--limit 50]     what it cites (backward snowballing)
  academy.py cites <doi> [--limit 50]    what cites it (forward snowballing)
  academy.py bib <doi> <citekey>         BibTeX from Crossref/DataCite, with our citekey
  academy.py pdf <file.pdf> <out.txt>    the text page by page, "=== page N ===" before each
  academy.py archive <url>               a Wayback Machine snapshot of a web page (saved now, or the latest)

Python stdlib only, except `pdf`, which re-runs itself under `uv run --with pypdf`.
"""
import json, os, re, sys, urllib.parse, urllib.request, xml.etree.ElementTree as ET

UA = {'User-Agent': 'agent-brain-academy/1 (mailto:%s)' % os.environ.get('ACADEMY_MAILTO', 'academy@example.org')}


def get(url, accept=None):
    h = dict(UA)
    if accept:
        h['Accept'] = accept
    with urllib.request.urlopen(urllib.request.Request(url, headers=h), timeout=30) as r:
        return r.read().decode('utf-8', 'replace')


def doi_of(s):
    s = (s or '').strip()
    s = re.sub(r'^(https?://(dx\.)?doi\.org/|doi:)', '', s, flags=re.I)
    return s.lower() or None


def row(title, year, venue, authors, doi, cites, kind, oa, src, retracted=False):
    return {'title': (title or '').strip(), 'year': year, 'venue': venue or '', 'authors': authors[:3] + (['et al.'] if len(authors) > 3 else []),
            'doi': doi_of(doi), 'citations': cites, 'type': kind or '', 'oa': oa or '', 'source': src, 'retracted': bool(retracted)}


def openalex_row(w):
    loc = (w.get('primary_location') or {}).get('source') or {}
    return row(w.get('display_name'), w.get('publication_year'), loc.get('display_name'),
               [a['author']['display_name'] for a in w.get('authorships', []) if a.get('author')],
               w.get('doi'), w.get('cited_by_count'), w.get('type'), (w.get('open_access') or {}).get('oa_url'),
               'openalex:' + w.get('id', '').rsplit('/', 1)[-1], w.get('is_retracted'))


def openalex(q, n, since):
    f = '&filter=from_publication_date:%s-01-01' % since if since else ''
    d = json.loads(get('https://api.openalex.org/works?per-page=%d&search=%s%s' % (n, urllib.parse.quote(q), f)))
    return [openalex_row(w) for w in d.get('results', [])]


def pubmed(q, n, since):
    term = q + (' AND %s:3000[dp]' % since if since else '')
    ids = json.loads(get('https://eutils.ncbi.nlm.nih.gov/entrez/eutils/esearch.fcgi?db=pubmed&retmode=json&retmax=%d&term=%s'
                         % (n, urllib.parse.quote(term))))['esearchresult']['idlist']
    if not ids:
        return []
    d = json.loads(get('https://eutils.ncbi.nlm.nih.gov/entrez/eutils/esummary.fcgi?db=pubmed&retmode=json&id=' + ','.join(ids)))['result']
    out = []
    for i in ids:
        s = d.get(i, {})
        doi = next((a['value'] for a in s.get('articleids', []) if a.get('idtype') == 'doi'), None)
        year = (re.match(r'\d{4}', s.get('pubdate', '')) or [None])[0]
        out.append(row(s.get('title'), int(year) if year else None, s.get('fulljournalname') or s.get('source'),
                       [a['name'] for a in s.get('authors', [])], doi, None, ', '.join(s.get('pubtype', [])), None,
                       'pubmed:' + i, 'Retracted Publication' in s.get('pubtype', [])))
    return out


def arxiv(q, n, since):
    ns = {'a': 'http://www.w3.org/2005/Atom', 'x': 'http://arxiv.org/schemas/atom'}
    root = ET.fromstring(get('https://export.arxiv.org/api/query?max_results=%d&search_query=all:%s' % (n, urllib.parse.quote(q))))
    out = []
    for e in root.findall('a:entry', ns):
        year = int(e.findtext('a:published', '0000', ns)[:4])
        if since and year < int(since):
            continue
        out.append(row(' '.join(e.findtext('a:title', '', ns).split()), year, 'arXiv (preprint)',
                       [a.findtext('a:name', '', ns) for a in e.findall('a:author', ns)], e.findtext('x:doi', None, ns),
                       None, 'preprint', e.findtext('a:id', '', ns), 'arxiv:' + e.findtext('a:id', '', ns).rsplit('/', 1)[-1]))
    return out


def s2(q, n, since):
    f = 'title,year,venue,authors,externalIds,citationCount,openAccessPdf,publicationTypes'
    y = '&year=%s-' % since if since else ''
    d = json.loads(get('https://api.semanticscholar.org/graph/v1/paper/search?limit=%d&fields=%s&query=%s%s' % (n, f, urllib.parse.quote(q), y)))
    return [row(p.get('title'), p.get('year'), p.get('venue'), [a['name'] for a in p.get('authors', [])],
                (p.get('externalIds') or {}).get('DOI'), p.get('citationCount'), ', '.join(p.get('publicationTypes') or []),
                (p.get('openAccessPdf') or {}).get('url'), 's2:' + p.get('paperId', '')) for p in d.get('data', [])]


SOURCES = {'openalex': openalex, 'pubmed': pubmed, 'arxiv': arxiv, 's2': s2}


def table(rows):
    print('| # | Title | Year | Venue | Authors | DOI | Cited by | Type | Found in |')
    print('|---|---|---|---|---|---|---|---|---|')
    for i, r in enumerate(rows, 1):
        flag = ' **RETRACTED**' if r['retracted'] else ''
        print('| %d | %s%s | %s | %s | %s | %s | %s | %s | %s |' % (i, r['title'].replace('|', '/'), flag, r['year'] or '?', r['venue'].replace('|', '/'),
              ', '.join(r['authors']), r['doi'] or '—', '' if r['citations'] is None else r['citations'], r['type'], r['source']))


def merge(rows):
    """One row per work: a DOI found by two registries is one paper, and the first registry's row wins."""
    seen, out = {}, []
    for r in rows:
        k = r['doi'] or r['title'].lower()
        if k in seen:
            seen[k]['source'] += ', ' + r['source']
            continue
        seen[k] = r
        out.append(r)
    return out


def opt(args, name, default=None):
    if name in args:
        i = args.index(name)
        v = args[i + 1]
        del args[i:i + 2]
        return v
    return default


def work(doi):
    return json.loads(get('https://api.openalex.org/works/doi:' + urllib.parse.quote(doi_of(doi))))


def main(a):
    if not a:
        sys.exit(__doc__)
    cmd, a = a[0], a[1:]
    as_json = '--json' in a
    a = [x for x in a if x != '--json']
    limit = int(opt(a, '--limit', 10 if cmd == 'search' else 50))
    if cmd == 'search':
        since = opt(a, '--since')
        names = opt(a, '--sources', 'openalex,pubmed,arxiv').split(',')
        rows = []
        for s in names:
            try:
                rows += SOURCES[s](' '.join(a), limit, since)
            except Exception as e:  # one registry down must not hide the others
                print('note: %s failed: %s' % (s, e), file=sys.stderr)
        rows = merge(rows)
    elif cmd == 'meta':
        rows = [openalex_row(work(a[0]))]
    elif cmd == 'refs':
        ids = [w.rsplit('/', 1)[-1] for w in work(a[0]).get('referenced_works', [])][:limit]
        rows = []
        for i in range(0, len(ids), 50):  # OpenAlex takes up to 50 ids per OR filter
            d = json.loads(get('https://api.openalex.org/works?per-page=50&filter=openalex_id:' + '|'.join(ids[i:i + 50])))
            rows += [openalex_row(w) for w in d.get('results', [])]
    elif cmd == 'cites':
        wid = work(a[0])['id'].rsplit('/', 1)[-1]
        d = json.loads(get('https://api.openalex.org/works?sort=cited_by_count:desc&per-page=%d&filter=cites:%s' % (min(limit, 200), wid)))
        rows = [openalex_row(w) for w in d.get('results', [])]
    elif cmd == 'bib':
        doi, key = doi_of(a[0]), a[1]
        bib = get('https://doi.org/' + urllib.parse.quote(doi), accept='application/x-bibtex').strip()
        print(re.sub(r'^@(\w+)\{[^,]*,', lambda m: '@%s{%s,' % (m.group(1), key), bib, count=1))
        return
    elif cmd == 'archive':
        # A web citation rots; the snapshot is what a reader can still open in five years.
        url = a[0]
        try:
            with urllib.request.urlopen(urllib.request.Request('https://web.archive.org/save/' + url, headers=UA), timeout=90) as r:
                if '/web/' in r.geturl():
                    print(r.geturl())
                    return
        except Exception as e:
            print('note: saving failed (%s), looking for an existing snapshot' % e, file=sys.stderr)
        snap = json.loads(get('https://archive.org/wayback/available?url=' + urllib.parse.quote(url))).get('archived_snapshots', {}).get('closest')
        if not snap:
            sys.exit('no snapshot of %s' % url)
        print(snap['url'], '(existing snapshot, %s)' % snap['timestamp'])
        return
    elif cmd == 'pdf':
        try:
            from pypdf import PdfReader
        except ImportError:
            if os.environ.get('ACADEMY_REEXEC'):
                sys.exit('pypdf is not available and uv could not provide it')
            os.environ['ACADEMY_REEXEC'] = '1'
            os.execvp('uv', ['uv', 'run', '--quiet', '--with', 'pypdf', 'python3', os.path.abspath(__file__), 'pdf'] + a)
        pages = PdfReader(a[0]).pages
        with open(a[1], 'w') as f:
            for i, p in enumerate(pages, 1):
                f.write('=== page %d ===\n%s\n' % (i, p.extract_text() or ''))
        empty = sum(1 for p in pages if not (p.extract_text() or '').strip())
        print('%d pages -> %s%s' % (len(pages), a[1], '; %d pages had no text (scanned? needs OCR)' % empty if empty else ''))
        return
    else:
        sys.exit(__doc__)
    print(json.dumps(rows, indent=1)) if as_json else table(rows)


if __name__ == '__main__':
    main(sys.argv[1:])
