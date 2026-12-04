"""Content of the pages that help readers follow PowerLens and reuse its data.

build-reader-edition.py wraps these in the shared page frame. The descriptions
come from research/data-dictionary.json and the licence from release/licence.json.
"""
from html import escape
from pathlib import Path
import csv
import json

from reader_feeds import FEEDS, site_origin

ROOT = Path(__file__).resolve().parents[1]
DATA = ROOT / 'dist/data'
PODCAST = ('/media/feed.xml', 'PowerLens Nigeria podcast', 'Recorded explainers, for podcast apps.', '/media.html')
FEED_NOTES = {
    'changes': ('What changed', 'Each new edition, with the tools and reporting it added.'),
    'promises': ('Promise tracker', 'Each milestone recorded against an electricity promise, with its source.'),
    'corrections': ('Published corrections', 'Each amendment made after a reader’s correction was reviewed.'),
}


def licence():
    """The owner's chosen licence, or None while release/licence.json is still empty."""
    chosen = json.loads((ROOT / 'release/licence.json').read_text())
    fields = [chosen[key].strip() for key in ('name', 'short', 'url', 'summary')]
    if not any(fields):
        return None
    if not all(fields) or not chosen['url'].startswith('https://'):
        raise ValueError('release/licence.json needs name, short, an https url and summary together')
    return dict(zip(('name', 'short', 'url', 'summary'), fields))


def licence_statement():
    chosen = licence()
    third = ' Where a figure comes from another publisher, use the terms supplied by that publisher.'
    if not chosen:
        return ('<p>A general open licence for PowerLens text, graphics and downloads has yet to be published. '
                'Keep the original source and edition with any citation.' + third + '</p>')
    return ('<p>PowerLens’s own text, tables and data compilations are published under the <a rel="license" href="' + escape(chosen['url'], quote=True)
            + '">' + escape(chosen['name']) + '</a> licence (' + escape(chosen['short']) + '). ' + escape(chosen['summary'])
            + ' The licence does not extend to images, audio or video.' + third + '</p>')


def datasets():
    """Dictionary entries for the downloads that exist, each with its header and row count."""
    found = []
    for entry in json.loads((ROOT / 'research/data-dictionary.json').read_text())['datasets']:
        path = DATA / entry['file']
        if not path.is_file():
            continue
        with path.open(encoding='utf-8-sig', newline='') as handle:
            rows = list(csv.reader(handle))
        found.append({**entry, 'header': rows[0], 'count': len(rows) - 1, 'bytes': path.stat().st_size,
                      'anchor': entry['file'].removesuffix('.csv')})
    return found


def anchor(label, url):
    return '<a href="' + escape(url, quote=True) + '">' + escape(label) + '</a>'


def code(name):
    """A column name or code that may wrap after an underscore on a narrow screen."""
    return '<code>' + escape(name).replace('_', '_<wbr>') + '</code>'


def size(count):
    return f'{count / 1024:,.0f} KB' if count >= 1024 else f'{count} bytes'


def dictionary_body():
    entries = datasets()
    index = '<ul class="reader-records">' + ''.join('<li>' + anchor(row['title'], '#' + row['anchor']) + '</li>' for row in entries) + '</ul>'
    parts = ['<section><h2>The downloads</h2><p>Each file is a CSV table that opens in a spreadsheet. The first row names the columns. '
             'Dates are written year first. A blank cell means no value was recorded.</p>' + index + '</section>']
    for row in entries:
        facts = [('Each row', row['row']), ('Covers', row['coverage'])]
        if row['sources']:
            facts.append(('Source', ', '.join(anchor(label, url) for label, url in row['sources'])))
        if row['upstreamTerms']:
            facts.append(('Terms of the source material', row['upstreamTerms']))
        facts.append(('Used on', anchor(row['page'], row['page'])))
        listing = ''.join('<dt>' + escape(label) + '</dt><dd>' + (value if '<a ' in value else escape(value)) + '</dd>' for label, value in facts)
        columns = ''.join('<tr><th scope="row">' + code(name) + '</th><td>' + escape(meaning) + '</td></tr>' for name, meaning in row['columns'])
        codes = ''
        if row.get('codes'):
            listed = ''.join('<tr><th scope="row">' + code(name) + '</th><td>' + escape(meaning) + '</td></tr>' for name, meaning in row['codes']['values'])
            codes = ('<div class="pl-report-table" role="region" aria-label="Values of ' + escape(row['codes']['column'], quote=True) + ' in ' + escape(row['file'], quote=True)
                     + '" tabindex="0"><table><caption>Values of <code>' + escape(row['codes']['column']) + '</code></caption>'
                     '<thead><tr><th scope="col">Value</th><th scope="col">What it measures</th></tr></thead><tbody>' + listed + '</tbody></table></div>')
        parts.append(
            '<section id="' + row['anchor'] + '"><h2>' + escape(row['title']) + '</h2><p>' + escape(row['summary']) + '</p>'
            '<p><a download href="/data/' + row['file'] + '">Download ' + row['file'] + '</a> · ' + f'{row["count"]:,} rows · ' + size(row['bytes']) + '</p>'
            '<dl class="pl-dl">' + listing + '</dl>'
            '<div class="pl-report-table" role="region" aria-label="Columns of ' + escape(row['file'], quote=True) + '" tabindex="0"><table><caption>Columns</caption>'
            '<thead><tr><th scope="col">Column</th><th scope="col">What it holds</th></tr></thead><tbody>' + columns + '</tbody></table></div>' + codes + '</section>')
    parts.append('<section><h2>Reusing a download</h2>' + licence_statement()
                 + '<p>' + anchor('How to cite PowerLens and follow new releases', '/follow.html') + '.</p></section>')
    return ''.join(parts)


def dictionary_head(edition_date):
    """Dataset labels for search engines, in the schema.org vocabulary."""
    origin, chosen = site_origin(), licence()
    publisher = {'@type': 'Organization', 'name': 'PowerLens Nigeria', 'url': origin + '/'}
    graph = []
    for row in datasets():
        item = {
            '@type': 'Dataset', '@id': origin + '/data-dictionary.html#' + row['anchor'], 'name': row['title'],
            'description': row['summary'] + ' ' + row['row'] + ' ' + row['coverage'],
            'url': origin + '/data-dictionary.html#' + row['anchor'], 'creator': publisher, 'publisher': publisher,
            'inLanguage': 'en', 'isAccessibleForFree': True, 'dateModified': edition_date,
            'spatialCoverage': {'@type': 'Country', 'name': 'Nigeria'}, 'variableMeasured': [name for name, _ in row['columns']],
            'distribution': [{'@type': 'DataDownload', 'encodingFormat': 'text/csv', 'contentUrl': origin + '/data/' + row['file']}],
        }
        if row['temporalCoverage']:
            item['temporalCoverage'] = row['temporalCoverage']
        outside = [url for _, url in row['sources'] if url.startswith('https://')]
        if outside:
            item['isBasedOn'] = outside
        if chosen:
            item['license'] = chosen['url']
        graph.append(item)
    data = json.dumps({'@context': 'https://schema.org', '@graph': graph}, ensure_ascii=False, separators=(',', ':'))
    # A closing tag inside a string would end the script element early.
    return '<script type="application/ld+json">' + data.replace('</', '<\\/') + '</script>'


def feed_links(route):
    """Feed announcements for a page's head, so a feed reader finds them from the page address."""
    wanted = {'/': ('changes', 'promises'), '/follow.html': ('changes', 'promises', 'corrections'), '/changes.html': ('changes',),
              '/monitor-ledger.html': ('promises',), '/tracker.html': ('promises',),
              '/corrections.html': ('corrections',), '/corrections-log.html': ('corrections',)}.get(route, ())
    return ''.join('<link rel="alternate" type="application/atom+xml" title="' + escape(FEEDS[key][1], quote=True) + '" href="' + FEEDS[key][0] + '">'
                   for key in wanted)


def follow_body(edition_label, edition_date):
    origin = site_origin()
    rows = [(FEED_NOTES[key][0], FEEDS[key][0], FEED_NOTES[key][1]) for key in ('changes', 'promises', 'corrections')]
    rows.append(('Podcast', PODCAST[0], PODCAST[2]))
    feeds = ''.join('<li><strong>' + escape(name) + '</strong> · ' + escape(note) + '<br><a href="' + path + '">' + escape(origin + path) + '</a></li>'
                    for name, path, note in rows)
    downloads = ''.join('<li>' + anchor(row['title'], '/data-dictionary.html#' + row['anchor']) + '</li>' for row in datasets())
    return (
        '<section><h2>Follow by feed</h2><p>A feed reader checks these addresses for you and lists what is new. '
        'Copy an address into the reader or podcast app you use.</p><ul class="reader-feeds">' + feeds + '</ul></section>'
        '<section><h2>Keep the tools on your phone</h2><p>The ' + anchor('tools page', '/tools.html')
        + ' can save every offline tool on your phone and add PowerLens to your home screen.</p></section>'
        '<section><h2>Reuse the data</h2><p>Every table offered for download is a CSV file. The '
        + anchor('data dictionary', '/data-dictionary.html') + ' explains each file and each column.</p><ul class="reader-records">' + downloads + '</ul></section>'
        '<section><h2>Open JSON API and public MCP</h2><p>Civic-tech tools, journalists and AI assistants can query PowerLens’s verified NERC and state-regulator datasets directly with CORS enabled, <code>ETag</code>/<code>304</code> caching, and no API key required:</p>'
        '<ul class="reader-feeds">'
        '<li><strong>JSON API discovery</strong> · Feeder caps, state regulators, state transition milestones, DisCo scorecards, NESI money &amp; subsidy flows, grid collapses and catalogue search.<br><a href="/api/v1/">' + escape(origin) + '/api/v1/</a></li>'
        '<li><strong>OpenAPI 3.1.0 specification</strong> · Machine-readable schema for every endpoint and query parameter.<br><a href="/api/v1/openapi.json">' + escape(origin) + '/api/v1/openapi.json</a></li>'
        '<li><strong>Public read-only MCP endpoint</strong> · JSON-RPC 2.0 server exposing six read-only tools (<code>lookup_feeder_cap</code>, <code>get_state_regulator_and_tariffs</code>, <code>get_disco_scorecard</code>, <code>get_money_flow_ledger</code>, <code>get_grid_disturbances</code>, <code>search_powerlens_evidence</code>).<br><a href="/api/v1/mcp">' + escape(origin) + '/api/v1/mcp</a></li>'
        '</ul>'
        '<details class="reader-details"><summary>Copy-pasteable <code>curl</code> examples</summary><pre><code>'
        + escape(
            '# 1. Search NERC unmetered feeder energy caps\n'
            f'curl -s "{origin}/api/v1/feeders?q=garki&distributor=abuja&limit=5"\n\n'
            '# 2. Compare Enugu state tariff order vs. NERC federal Band A\n'
            f'curl -s "{origin}/api/v1/states?state=enugu"\n\n'
            '# 3. Fetch Q2 2026 Follow the Naira national money & subsidy ledger\n'
            f'curl -s "{origin}/api/v1/money-flow?quarter=2026-Q2&entity=all"'
        )
        + '</code></pre></details>'
        '<details class="reader-details"><summary>Copy-pasteable MCP client configuration (JSON)</summary><pre><code>'
        + escape(json.dumps({
            'mcpServers': {
                'powerlens-nigeria': {
                    'url': origin + '/api/v1/mcp',
                    'transport': 'http',
                }
            }
        }, indent=2))
        + '</code></pre></details>'
        '</section>'
        '<section><h2>Cite PowerLens</h2><p>Name PowerLens Nigeria, the page or file, the edition and the address. For example:</p>'
        '<p class="pl-note">PowerLens Nigeria, “Who regulates electricity in each state”, ' + escape(edition_label) + ', ' + escape(edition_date) + ', '
        + escape(origin) + '/data/state-regulators.csv</p><p>Name the original publisher too when you quote a figure PowerLens took from one. '
        'Each row or page carries its source.</p></section>'
        '<section><h2>Licence</h2>' + licence_statement() + '<p>' + anchor('Licence and credits', '/licence.html') + '.</p></section>')
