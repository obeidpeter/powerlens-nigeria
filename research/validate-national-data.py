"""Verify the national evidence bundle and independently reproduce selected ratios."""
from pathlib import Path
import csv
import json
from urllib.parse import urlsplit
from zipfile import ZipFile
from xml.etree import ElementTree

root = Path(__file__).resolve().parents[1]
data = json.loads((root / 'dist/data/global.json').read_text())
sources = {s['id']: s for s in data['sources']}
assert len(sources) == len(data['sources'])
indicators = {x['id']: x for x in data['indicators']}
assert len(indicators) == len(data['indicators'])
required = {'title', 'url', 'date', 'period', 'accessed', 'geography', 'units',
            'method', 'limitations', 'status', 'licence', 'organisation'}
for source in sources.values():
    assert required <= source.keys()
    assert all(str(source[key]).strip() for key in required)
    assert urlsplit(source['url']).scheme == 'https'
for item in indicators.values():
    assert item['sourceId'] in sources
    assert item['period'] and item['geography'] and item['definition']
for series in data['series']:
    assert series['sourceId'] in sources
    periods = [point['period'] for point in series['points']]
    assert periods == sorted(set(periods))
    assert all(p['sourceId'] in sources for p in series['points'])
    if series['unit'] == '%':
        assert all(0 <= p['value'] <= 100 for p in series['points'])
for name in ['timeline', 'tracker', 'cases']:
    assert all(set(x['sourceIds']) <= sources.keys() for x in data[name])
assert round(100 * (1 - 603.64 / 946.57), 2) == indicators['atcc']['value']
assert round(100 * 222.86 / 270.49, 2) == indicators['collection-eff']['value']
assert round(100 * 8352714 / 12912114, 2) == indicators['metered']['value']
assert round((1 - .625) * 232679478 / 1_000_000, 2) == 87.25
assert abs(4022.40 * 24 * 91 / 1000 - 8784.93) < .01
assert round(410.38 - 385.44, 2) == 24.94
assert round(321.26 + 326.46, 2) == 647.72
with (root / 'research/national-indicators.csv').open(encoding='utf-8-sig') as handle:
    assert {row['id'] for row in csv.DictReader(handle)} == indicators.keys()
with (root / 'research/national-source-register.csv').open(encoding='utf-8-sig') as handle:
    assert {row['id'] for row in csv.DictReader(handle)} == sources.keys()
with ZipFile(root / 'research/Nigeria_Electricity_Sector_Study.docx') as book:
    rels = ElementTree.fromstring(book.read('word/_rels/document.xml.rels'))
    urls = {el.attrib['Target'] for el in rels if el.attrib.get('TargetMode') == 'External'}
    assert len(urls) >= 40 and urls <= {s['url'] for s in sources.values()}
print(f"Verified {len(indicators)} indicators, {len(data['series'])} time series, "
      f"{len(sources)} national dossier sources, {len(data['timeline'])} timeline entries, "
      f"{len(data['tracker'])} reform records, {len(data['cases'])} comparisons and "
      f"{len(urls)} unique linked sources in the Word study.")
