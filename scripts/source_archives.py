"""Build reader-facing source-copy coverage; run 'python scripts/source_archives.py weekly' for the link check."""
import argparse
from collections import Counter
from concurrent.futures import ThreadPoolExecutor
from datetime import datetime, timezone
from hashlib import sha256
from html import escape
import json
from pathlib import Path
from urllib.error import HTTPError, URLError
from urllib.parse import urldefrag, urlsplit
from urllib.request import Request, urlopen

ROOT = Path(__file__).resolve().parents[1]
OUTPUT = ROOT / 'dist'
DATA = OUTPUT / 'data/source-archives'
CONFIG = ROOT / 'editorial/archives'
REVIEW = CONFIG / 'link-check.json'
COPIES = CONFIG / 'verified-copies.json'


def load(path):
    return json.loads(path.read_text(encoding='utf-8')) if path.exists() else {}


def write_json(path, data):
    path.parent.mkdir(parents=True, exist_ok=True)
    tmp = path.with_suffix('.partial')
    tmp.write_text(json.dumps(data, ensure_ascii=False, indent=2, sort_keys=True) + '\n', encoding='utf-8', newline='\n')
    tmp.replace(path)


def latest_edition():
    base = OUTPUT / 'data/evidence-editions'
    tag = load(base / 'current.json')['edition']
    return load(base / (tag + '.json')), tag


def probe(url):
    """Check response content as well as HTTP status. Observed from one network."""
    try:
        if urlsplit(url).scheme != 'https':
            return 'unsupported scheme'
        req = Request(url, headers={'User-Agent':'PowerLens source verification/1.0', 'Accept-Encoding':'identity'})
        with urlopen(req, timeout=14) as response:
            start = response.read(4096)
            if not start or urlsplit(response.url).scheme != 'https':
                return 'empty or insecure response'
            if urlsplit(url).path.lower().endswith('.pdf') and b'%PDF-' not in start[:1024]:
                return 'expected PDF unavailable'
            if response.headers.get_content_type() == 'text/html' and any(x in start.lower() for x in (
                b'<title>just a moment', b'<title>access denied', b'<title>404', b'<title>page not found')):
                return 'interstitial or error page'
            return 'reachable'
    except HTTPError as err:
        return 'HTTP ' + str(err.code)
    except (URLError, OSError, ValueError) as err:
        return 'connection failed (' + type(err).__name__ + ')'


def confirm_copy(entry):
    url = entry['url']
    if url.startswith('/data/source-archives/'):
        path = (OUTPUT / url.lstrip('/')).resolve()
        if path.parent != DATA.resolve() or not path.is_file():
            raise ValueError('Missing local archive file: ' + url)
        if sha256(path.read_bytes()).hexdigest() != entry['sha256']:
            raise ValueError('Source archive checksum changed: ' + url)
        if not entry.get('rights') or not entry.get('retrieved_from'):
            raise ValueError('Missing archive attribution: ' + url)
        return 'reachable'
    if not url.startswith('https://') or not entry.get('verification'):
        raise ValueError('Missing external archive provenance: ' + url)
    return None


def weekly(rows):
    sources = sorted({urldefrag(r['source_url']).url for r in rows if r['source_url']})
    copies = load(COPIES)
    targets = set(sources)
    for source in sources:
        if source in copies and not confirm_copy(copies[source]):
            targets.add(copies[source]['url'])
    urls = sorted(targets)
    with ThreadPoolExecutor(max_workers=6) as pool:
        result = dict(zip(urls, pool.map(probe, urls)))
    write_json(REVIEW, {'checked':datetime.now(timezone.utc).date().isoformat(), 'urls':result})


def render(rows, edition):
    copies = load(COPIES)
    review = load(REVIEW)
    copy_gaps = load(CONFIG / 'copy-gaps.json')
    checks = review.get('urls', {})
    counts = Counter(urldefrag(row['source_url']).url for row in rows)
    gaps = counts.pop('', 0)
    titles = {}
    for row in rows:
        if row['source_url']:
            titles.setdefault(urldefrag(row['source_url']).url, row['locator'] or row['title'])
    index = {}
    table = []
    covered = 0
    failed = 0
    for source, count in sorted(counts.items(), key=lambda item:(-item[1], item[0])):
        copy = copies.get(source)
        live = checks.get(source, 'not checked')
        archive_status = None
        entry = {'live':live, 'records':count}
        if copy:
            archive_status = confirm_copy(copy) or checks.get(copy['url'], 'not checked')
            entry.update(copy)
            entry['archive_status'] = archive_status
        if archive_status == 'reachable':
            covered += count
            label = '<a href="' + escape(copy['url'], quote=True) + '">' + escape(copy['label']) + '</a>'
            desc = copy.get('verification', '') or copy.get('rights', '')
            label += '<br><small>' + escape(desc) + '</small>'
        else:
            reason = ('Previously documented copy. Availability check: ' + str(archive_status)) if copy else copy_gaps.get(source, 'This new source is awaiting archive review.')
            entry['reason'] = reason
            label = escape(reason)
        if not live.startswith('reachable') and archive_status != 'reachable':
            failed += count
        table.append('<tr><th scope="row"><a href="' + escape(source, quote=True) + '">' + escape(titles[source]) + '</a></th><td>' + str(count) + '</td><td>' + escape(live) + '</td><td>' + label + '</td></tr>')
        index[source] = entry
    checked = review.get('checked','not yet recorded')
    stats = {'edition':edition, 'checked':checked, 'records':len(rows), 'with_source':sum(counts.values()), 'without_source':gaps,
             'distinct_sources':len(counts), 'with_verified_copy':covered, 'no_working_route':failed}
    write_json(DATA / 'index.json', {'coverage':stats, 'sources':index})
    total_pct = covered / len(rows) * 100 if rows else 0
    cited_pct = covered / sum(counts.values()) * 100 if counts else 0
    doc = '''<!doctype html><html lang="en-NG"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Archive coverage | PowerLens Nigeria</title><link rel="stylesheet" href="/style.css"><script defer src="/shell.js"></script></head><body><main class="pl-wrap pl-page"><header class="pl-pagehead"><h1>Archive coverage</h1><p class="pl-deck">Find the publisher’s original and any verified copy used by the source register. A copy keeps a document or dataset available when the original link changes.</p></header>'''
    doc += f'<p>Link checks dated {escape(checked)}. {len(rows):,} records cite {len(counts)} distinct source addresses. {gaps} records document evidence gaps and have no source address.</p><p>{covered} records have a verified copy ({total_pct:.1f}% of all records, {cited_pct:.1f}% of records with a citation). {failed} cited records had neither a reachable original on the checking network nor a verified working copy in this check. A refused or timed-out request is not conclusive evidence a document has been withdrawn.</p>'
    doc += '<p>Publisher-deposited files and dated open-data downloads are labelled separately. Downloaded files carry their source, date, rights and checksum in the <a href="/data/source-archives/index.json">archive index (JSON)</a>. Each original may support several records. A live link, an edition CSV or a description of a dataset does not by itself count as an archived copy.</p><p><a href="/evidence-register.html">Open the source register</a></p>'
    doc += '<div style="overflow-x:auto"><table><caption>Original sources and available copies</caption><thead><tr><th scope="col">Original source</th><th scope="col">Records</th><th scope="col">Live check</th><th scope="col">Copy</th></tr></thead><tbody>' + ''.join(table) + '</tbody></table></div></main></body></html>'
    (OUTPUT / 'source-archive-coverage.html').write_text(doc, encoding='utf-8', newline='\n')
    return stats


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('command', choices=['build','weekly'])
    parser.add_argument('--require-98', action='store_true', help='Fail if verified public copies cover less than 98% of all records.')
    parser.add_argument('--strict-links', action='store_true', help='Fail a build if any cited record has neither a reachable original nor a verified copy.')
    opts = parser.parse_args()
    rows, edition = latest_edition()
    if opts.command == 'weekly':
        weekly(rows)
    stats = render(rows, edition)
    print(json.dumps(stats, indent=2))
    unreachable = stats['no_working_route'] and (opts.command == 'weekly' or opts.strict_links)
    below_target = opts.require_98 and stats['with_verified_copy'] * 100 < 98 * stats['records']
    return 1 if unreachable or below_target else 0

if __name__ == '__main__':
    raise SystemExit(main())
