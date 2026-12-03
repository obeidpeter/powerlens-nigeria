"""Rebuild the public sitemap from canonical, indexable HTML files."""
from html.parser import HTMLParser
from pathlib import Path
from urllib.parse import urlsplit
from xml.etree import ElementTree as ET

ROOT = Path(__file__).resolve().parents[1] / 'dist'
NS = 'http://www.sitemaps.org/schemas/sitemap/0.9'

class Metadata(HTMLParser):
    canonical = None
    indexable = True
    def handle_starttag(self, tag, attrs):
        a = dict(attrs)
        if tag == 'meta':
            if a.get('http-equiv', '').lower() == 'refresh':
                self.indexable = False
            if a.get('name', '').lower() in {'robots','googlebot'} and 'noindex' in a.get('content', '').lower():
                self.indexable = False
        if tag == 'link' and 'canonical' in a.get('rel', '').lower().split():
            self.canonical = a.get('href')

def rebuild():
    metadata=Metadata()
    metadata.feed((ROOT/'index.html').read_text())
    parsed=urlsplit(metadata.canonical or '')
    if parsed.scheme != 'https' or not parsed.netloc:
        raise ValueError('The homepage needs a canonical HTTPS address')
    origin=parsed.scheme+'://'+parsed.netloc
    ET.register_namespace('',NS)
    tree=ET.Element('{'+NS+'}urlset')
    for file in sorted(ROOT.rglob('*.html')):
        route='/'+file.relative_to(ROOT).as_posix()
        if route.startswith(('/admin/','/private/','/corrections/review','/server/')):
            continue
        meta=Metadata()
        meta.feed(file.read_text())
        if not meta.indexable:
            continue
        if route.endswith('/index.html'):
            route=route[:-10]
        item=ET.SubElement(tree,'{'+NS+'}url')
        ET.SubElement(item,'{'+NS+'}loc').text=origin+route
    output=ET.tostring(tree,encoding='utf-8',xml_declaration=True)
    path=ROOT/'sitemap.xml'
    if not path.exists() or path.read_bytes()!=output:
        path.write_bytes(output)
    print(f'Sitemap contains {len(tree)} canonical public pages.')

if __name__ == '__main__':
    rebuild()
