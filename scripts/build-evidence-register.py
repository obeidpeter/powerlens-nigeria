"""Publish the same records used by the flagship pages as a versioned cross-product register."""
import csv
import hashlib
import io
import json
import re
import subprocess
from datetime import datetime, timezone
from html import escape
from source_archives import render as build_archive_coverage
from pathlib import Path
from urllib.parse import urldefrag, urlsplit

ROOT = Path(__file__).resolve().parents[1]
DATA = ROOT / 'dist/data'
OUTPUT = DATA / 'evidence-editions'
# The first manifests contained only content hashes. Dates below are the
# UTC dates those exact snapshots first appeared in the source repository.
LEGACY_REVISIONS = [
    {'id':'07fe9b5355a444c8', 'number':1, 'recorded':'2026-12-01'},
    {'id':'b917156d5ef95159', 'number':2, 'recorded':'2026-12-03'},
]


def load_json(path):
    return json.loads(path.read_text())


def csv_rows(path):
    with path.open(encoding='utf-8-sig', newline='') as handle:
        return list(csv.DictReader(handle))


def record(key, product, title, period, geography, status, detail, source_url, published, reviewed,
           view, value='', unit='', locator='', publisher='', parent=''):
    return dict(id=key, product=product, title=title, period=period, geography=geography,
                status=status, detail=detail, value='' if value is None else str(value), unit=unit,
                source_url=source_url, published=published, reviewed=reviewed, locator=locator,
                publisher=publisher, view=view, parent=parent)


def observations():
    nat = load_json(DATA / 'global.json')
    sources = {s['id']: s for s in nat['sources']}
    for r in nat['indicators']:
        s = sources[r['sourceId']]
        yield record('national-' + r['id'], 'Intelligence', r['label'], r['period'], r['geography'],
                     r['status'], r['definition'], s['url'], r.get('sourceDate') or s['date'],
                     r['updated'], '/data.html', r['value'], r['unit'], s['title'], s['organisation'])
    for r in csv_rows(DATA / 'intelligence/quarterly-finance-2026-q2.csv'):
        yield record(r['id'], 'Intelligence', r['metric'], r['period'], r['scope'], r['status'],
                     r['definition'], r['source_url'], r['source_date'], r['reviewed'],
                     '/intelligence/2026-q2.html', r['value'], r['unit'], r['locator'], 'NERC')
    for r in csv_rows(ROOT / 'models/evidence.csv'):
        yield record('model-' + r['id'].lower(), 'Solutions Lab', r['title'], r['reporting_period'],
                     r['geographic_coverage'], r['verification_status'], r['definition_method_and_limitations'],
                     r['url'], r['publication_date'], r['accessed'],
                     '/market-power-options.html#tariff-evidence' if r['id'] == 'PLM-NERC-AEDC-202507' else '/models.html', unit=r['units'], publisher=r['organisation'])
    atlas_sources = {s['id']: s for s in csv_rows(DATA / 'atlas-sources.csv')}
    for r in csv_rows(DATA / 'atlas-coverage.csv'):
        key = r['state_id'] + '-' + re.sub(r'[^a-z0-9]+', '-', r['indicator'].lower()).strip('-')
        s = atlas_sources.get(r['source_id'], {})
        yield record('coverage-' + key, 'Atlas', r['indicator'], r['period'], r['state'], r['status'],
                     r['geographic_scope'], r['source_url'], r['publication'], r['reviewed'],
                     '/states/' + r['state_id'] + '.html', r['value'], r['unit'], s.get('title',''), s.get('organisation',''))
    for r in csv_rows(DATA / 'atlas-project-register.csv'):
        s = atlas_sources.get(r['source_id'], {})
        yield record('project-' + r['record_id'] + '-' + r['state_id'], 'Atlas', r['title'], r['period'],
                     r['state'] + ' · ' + r['place'], r['stage'], r['scope_note'], r['source_url'], r['publication'],
                     r['reviewed'], '/states/' + r['state_id'] + '.html#projects', locator=s.get('title',''),
                     publisher=s.get('organisation',''), parent=r['record_id'])
    history = load_json(DATA / 'history-records.json')
    for chapter in history['chapters']:
        for r in chapter['records']:
            s = history['sources'][r['source']]
            yield record('history-' + chapter['id'] + '-' + r['id'], 'History', r['title'], r['date'],
                         r['scope'], r['kind'], r['body'], s['url'], s['date'], history['edition'],
                         r['url'], locator=s['title'], publisher=s['publisher'], parent=chapter['name'])
    monitor = load_json(DATA / 'monitor-ledger.json')
    monitor_sources = {s['id']: s for s in monitor['sources']}
    for item in monitor['records']:
        for r in item['milestones']:
            s = monitor_sources[r['sourceId']]
            yield record('monitor-' + item['id'] + '-' + r['id'], 'Monitor', item['title'] + ' · ' + r['stage'],
                         r['date'], item['geography'], r['basis'], r['detail'], s['url'], s['published'],
                         monitor['reviewed'], item['url'], r.get('value',''), r.get('unit',''), r['locator'],
                         s['publisher'], item['parentId'] or '')
    for series in nat['series']:
        if series['id'] != 'metering':
            continue
        for point in series['points']:
            if point['period'] not in ('2026-09','2026-10','September 2026','October 2026'):
                continue
            s = sources[point.get('sourceId', series['sourceId'])]
            yield record('media-coverage-' + point['period'].lower().replace(' ', '-'), 'Media',
                         series['label'], point['period'], s['geography'], 'Reported', series['definition'],
                         s['url'], s['date'], nat['asOf'], '/media/metering-rollout.html', point['value'],
                         series['unit'], s['title'], s['organisation'])


def revision_catalog(editions, current, previous):
    known = {r['id']: r for r in previous.get('revisions', LEGACY_REVISIONS)}
    number = max((r['number'] for r in known.values()), default=0)
    for revision in [e for e in editions if e != current] + [current]:
        if revision not in known:
            number += 1
            known[revision] = {'id': revision, 'number': number,
                               'recorded': datetime.now(timezone.utc).date().isoformat() if revision == current else ''}
    return sorted((known[e] for e in editions), key=lambda r: r['number'])


def source_titles(previous):
    # Match only the original document URL. A table number or page remains
    # the locator on the record and can differ between records of that document.
    titles = dict(previous.get('sourceTitles', {}))
    for sources in [load_json(DATA/'global.json')['sources'],
                    load_json(DATA/'monitor-ledger.json')['sources'],
                    load_json(DATA/'history-records.json')['sources'].values(),
                    csv_rows(DATA/'atlas-sources.csv'), csv_rows(ROOT/'models/evidence.csv')]:
        for source in sources:
            if source.get('url') and source.get('title'):
                titles.setdefault(urldefrag(source['url']).url, source['title'])
    return titles


def publish():
    rows = list(observations())
    ids = [r['id'] for r in rows]
    if len(set(ids)) != len(ids):
        raise ValueError('Duplicate evidence identifiers: ' + ', '.join(x for x in set(ids) if ids.count(x) > 1))
    for r in rows:
        if r['source_url'] and urlsplit(r['source_url']).scheme not in ('http','https') and not r['source_url'].startswith('/'):
            raise ValueError('Invalid source URL: ' + r['source_url'])
    OUTPUT.mkdir(parents=True, exist_ok=True)
    encoded = json.dumps(rows, ensure_ascii=False, separators=(',', ':')).encode()
    tag = hashlib.sha256(encoded).hexdigest()[:16]
    csv_buffer = io.StringIO(newline='')
    writer = csv.DictWriter(csv_buffer, fieldnames=rows[0].keys())
    writer.writeheader()
    writer.writerows(rows)
    csv_bytes = csv_buffer.getvalue().encode('utf-8-sig')
    for ext, data in [('json', encoded), ('csv', csv_bytes)]:
        path = OUTPUT / (tag + '.' + ext)
        if path.exists() and path.read_bytes() != data:
            raise ValueError('Published evidence revision changed: ' + path.name)
        if not path.exists():
            path.write_bytes(data)
    manifest_path = OUTPUT / 'current.json'
    previous = load_json(manifest_path) if manifest_path.exists() else {}
    editions = sorted(p.stem for p in OUTPUT.glob('*.json') if p.stem != 'current')
    revisions = revision_catalog(editions, tag, previous)
    manifest = {'edition': tag, 'records': len(rows), 'products': sorted({r['product'] for r in rows}),
                'editions': editions, 'revisions': revisions, 'sourceTitles': source_titles(previous)}
    (OUTPUT / 'current.json').write_text(json.dumps(manifest, separators=(',',':')), encoding='utf-8', newline='\n')
    html = (ROOT / 'scripts/evidence-register.template.html').read_text()
    build_archive_coverage(rows, tag)
    initial = []
    for item in rows[:10]:
        where = ' · '.join(x for x in (item['geography'], item['period'], item['status']) if x)
        original = (' · <a href="' + escape(item['source_url'], quote=True) + '">Open source</a>') if item['source_url'] else ''
        initial.append('<article><h2>' + escape(item['title']) + '</h2><p>' + escape(where) + '</p><p>' + escape(item['detail']) + '</p><a href="' + escape(item['view'], quote=True) + '">Read in PowerLens</a>' + original + '</article>')
    downloads = ['<a download href="/data/evidence-editions/'+r['id']+'.csv">Register revision '+str(r['number'])+(' · '+escape(r['recorded']) if r['recorded'] else '')+' (CSV)</a>' for r in reversed(revisions)]
    feature = subprocess.run(['node', str(ROOT/'scripts/render-evidence-feature.mjs')], check=True, capture_output=True, text=True).stdout
    html = html.replace('REGISTER_FEATURE', feature).replace('EDITION_ID', tag).replace('REVISION_DOWNLOADS', ' · '.join(downloads)).replace('REGISTER_COUNT', str(len(rows))).replace('REGISTER_INITIAL', ''.join(initial))
    (ROOT / 'dist/evidence-register.html').write_text(html, encoding='utf-8', newline='\n')
    print(f'Published shared evidence register with {len(rows)} records in revision {tag}.')


if __name__ == '__main__':
    publish()
