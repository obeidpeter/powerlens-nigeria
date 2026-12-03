"""Build the Atom feeds readers can follow: edition changes and the promise tracker.

The corrections feed is served by the Worker (/corrections/amendments.xml)
because published amendments live in the editorial queue, not in this edition.
"""
from html import escape
from html.parser import HTMLParser
from pathlib import Path
from urllib.parse import urlsplit
from xml.etree import ElementTree as ET
import json
import re

ROOT = Path(__file__).resolve().parents[1]
DIST = ROOT / 'dist'
ATOM = 'http://www.w3.org/2005/Atom'
XML = 'http://www.w3.org/XML/1998/namespace'
# Feed address, title, description and the page it accompanies.
FEEDS = {
    'changes': ('/feeds/changes.xml', 'PowerLens Nigeria: what changed', 'New tools, reporting and data in each PowerLens edition.', '/changes.html'),
    'promises': ('/feeds/promises.xml', 'PowerLens Nigeria: promise tracker',
                 'Milestones recorded against electricity commitments. Each entry carries the date its cited source was published or checked.', '/monitor-ledger.html'),
    'corrections': ('/corrections/amendments.xml', 'PowerLens Nigeria: published corrections',
                    'Amendments made to PowerLens pages after a reader’s correction was reviewed.', '/corrections-log.html'),
}


class Canonical(HTMLParser):
    href = ''

    def handle_starttag(self, tag, attrs):
        a = dict(attrs)
        if tag == 'link' and 'canonical' in a.get('rel', '').split():
            self.href = a.get('href', '')


def site_origin():
    parser = Canonical()
    parser.feed((DIST / 'index.html').read_text().split('</head>', 1)[0])
    site = urlsplit(parser.href)
    if site.scheme != 'https' or not site.netloc:
        raise ValueError('The homepage needs a canonical HTTPS address')
    return site.scheme + '://' + site.netloc


def element(parent, name, text=None, **attrs):
    node = ET.SubElement(parent, '{' + ATOM + '}' + name, attrs)
    if text is not None:
        node.text = text
    return node


def feed(origin, key, updated, licence=None):
    path, title, subtitle, page = FEEDS[key]
    root = ET.Element('{' + ATOM + '}feed', {'{' + XML + '}lang': 'en-NG'})
    element(root, 'id', origin + path)
    element(root, 'title', title)
    element(root, 'subtitle', subtitle)
    element(root, 'updated', updated)
    element(element(root, 'author'), 'name', 'PowerLens Nigeria')
    element(root, 'link', rel='self', type='application/atom+xml', href=origin + path)
    element(root, 'link', rel='alternate', type='text/html', href=origin + page)
    if licence:
        element(root, 'rights', 'PowerLens Nigeria text, published under the ' + licence['name'] + ' licence (' + licence['short'] + ').')
        element(root, 'link', rel='license', href=licence['url'])
    return root


def entry(root, identifier, title, updated, link, summary, content=None):
    node = element(root, 'entry')
    element(node, 'id', identifier)
    element(node, 'title', title)
    element(node, 'updated', updated)
    element(node, 'link', rel='alternate', type='text/html', href=link)
    element(node, 'summary', summary)
    if content:
        element(node, 'content', content, type='html')


def changes(origin, licence=None):
    editions = json.loads((ROOT / 'release/edition-history.json').read_text())['editions']
    root = feed(origin, 'changes', editions[0]['sourceRevisionAt'], licence)
    for row in editions:
        link = origin + '/changes.html#edition-' + str(row['edition'])
        items = ''
        for group, label in (('readerChanges', 'Reader tools and reporting'), ('earlierChanges', 'Other changes included in this edition')):
            if row.get(group):
                items += '<p>' + label + '</p><ul>' + ''.join(
                    '<li><a href="' + escape(origin + url, quote=True) + '">' + escape(title) + '</a>. ' + escape(detail) + '</li>'
                    for title, url, detail in row[group]) + '</ul>'
        entry(root, link, 'Edition ' + str(row['edition']), row['sourceRevisionAt'], link, row['summary'],
              '<p>' + escape(row['summary']) + '</p>' + items)
    return root


def evidence_date(published):
    """The first calendar date in a source's publication note, as an Atom timestamp."""
    found = re.search(r'\b(\d{4})-(\d{2})(?:-(\d{2}))?\b', published or '')
    if not found:
        raise ValueError('No calendar date in the publication note: ' + repr(published))
    return f'{found[1]}-{found[2]}-{found[3] or "01"}T00:00:00Z'


def promises(origin, licence=None):
    ledger = json.loads((DIST / 'data/monitor-ledger.json').read_text())
    sources = {row['id']: row for row in ledger['sources']}
    rows = []
    for record in ledger['records']:
        for step in record['milestones']:
            source = sources[step['sourceId']]
            rows.append((evidence_date(source['published']), record, step, source))
    # Newest evidence first. The ledger order settles ties so the file is stable.
    rows = [row for _, row in sorted(enumerate(rows), key=lambda item: (item[1][0], -item[0]), reverse=True)]
    root = feed(origin, 'promises', ledger['reviewed'] + 'T00:00:00Z', licence)
    for updated, record, step, source in rows:
        link = origin + record['url']
        basis = step['basis'] + ' · ' + step['date'] + ' · ' + record['geography']
        content = ('<p>' + escape(step['detail']) + '</p><p>' + escape(basis) + '</p><p>Source: <a href="' + escape(source['url'], quote=True) + '">'
                   + escape(source['publisher'] + ', ' + source['title']) + '</a> (' + escape(step['locator']) + ').</p>')
        entry(root, origin + '/monitor-ledger.html#' + step['id'], record['title'] + ': ' + step['stage'] + ' · ' + step['date'], updated, link, step['detail'], content)
    return root


def write(path, root):
    ET.register_namespace('', ATOM)
    data = ET.tostring(root, encoding='utf-8', xml_declaration=True) + b'\n'
    if not path.exists() or path.read_bytes() != data:
        path.parent.mkdir(parents=True, exist_ok=True)
        path.write_bytes(data)


def build():
    from reuse_pages import licence     # reuse_pages imports this module, so the import waits until the build runs
    origin, chosen = site_origin(), licence()
    write(DIST / 'feeds/changes.xml', changes(origin, chosen))
    write(DIST / 'feeds/promises.xml', promises(origin, chosen))


if __name__ == '__main__':
    build()
