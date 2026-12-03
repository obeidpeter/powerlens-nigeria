"""Conservative first-view transfer estimate. Run with --report for every public page.

All local styles, font faces and eagerly loaded images count, even when a small
screen would choose a single image or font. Multimedia tagged preload=none,
lazy images, download links and user-activated views do not count.
"""
from functools import lru_cache
from html.parser import HTMLParser
from pathlib import Path
from urllib.parse import urljoin, urlsplit
import argparse
import gzip
import hashlib
import json
import re

ROOT=Path(__file__).resolve().parents[1]/'dist'
TOOLS={'complaint-record','receipt-check','service-window','check','numbers','shared-meter','before-you-rent','solar-quotes','cost-per-sale','market-power-options','market','models','solutions','regulators','who-regulates'}

class Assets(HTMLParser):
    def __init__(self):
        super().__init__()
        self.urls=[]
    def handle_starttag(self,tag,attrs):
        a=dict(attrs)
        if tag=='link' and a.get('rel') in ('stylesheet','icon','preload','modulepreload'):
            self.urls.append(a.get('href',''))
        if tag=='script':self.urls.append(a.get('src',''))
        if tag=='img' and a.get('loading')!='lazy':
            self.urls.append(a.get('src',''))
            self.urls.extend(v.strip().split()[0] for v in a.get('srcset','').split(',') if v.strip())
        if tag=='image': self.urls.append(a.get('href') or a.get('xlink:href',''))
        if tag=='video': self.urls.append(a.get('poster',''))
        if tag in ('video','audio') and a.get('preload') not in ('none',None):self.urls.append(a.get('src',''))
        if tag=='source' and a.get('srcset'):self.urls.extend(i.strip().split()[0] for i in a['srcset'].split(',') if i.strip())

def local_path(base, dep):
    if not dep or dep.startswith(('#','data:','//')) or urlsplit(dep).scheme: return None
    return urlsplit(urljoin('/'+base,dep)).path.lstrip('/')

def dependencies(page):
    pending=[page];seen=set();name=page.removesuffix('.html')
    while pending:
        path=pending.pop()
        if path in seen:continue
        seen.add(path);file=ROOT/path
        if not file.is_file(): raise FileNotFoundError(f'{page} depends on /{path}')
        ext=file.suffix;urls=[]
        if path=='shell.js': urls.append('/freshness.js')
        if ext=='.html':
            parser=Assets();parser.feed(file.read_text());urls=parser.urls
        elif ext=='.css':
            urls=re.findall(r'url\(\s*["\']?([^"\')]+)',file.read_text())
        elif ext in ('.mjs','.js'):
            js=file.read_text()
            urls+=re.findall(r'(?:\bfrom\s*|\bimport\s*)(["\'])(\.?\.?/[^"\']+)\1',js)
            urls=[x[1] if isinstance(x,tuple) else x for x in urls]
            # Known eager data fetches which assemble an edition path at runtime.
            if path=='explore.js' and name in ('history','tracker','cases'):urls+=['/data/reading/'+name+'.json']
            if path=='explore.js' and name in ('solutions','blueprint','future'):urls+=['/data/blueprint.json','/policy-pages.mjs']
            if path=='explore.js' and name=='tracker':urls+=['/policy-pages.mjs','/data/tracker-evidence.json']
            if path=='chart.js':urls+=['/data/chart-editions/'+json.loads((ROOT/'data/chart-editions/current.json').read_text())['revision']+'.json']
            if path=='evidence-register.mjs':urls+=['/data/evidence-editions/'+json.loads((ROOT/'data/evidence-editions/current.json').read_text())['edition']+'.json']
            urls+=re.findall(r"(?:fetch|getJSON|read)\(\s*['\"](/[^'\"]+\.(?:json|csv|geojson))['\"]\s*\)",js)
            urls+=re.findall(r"import\(\s*['\"]([./][^'\"]+)['\"]\s*\)",js) if path in ('freshness.js','stories/player.mjs') else []
            if path=='stories/player.mjs':urls=[u for u in urls if 'story-world' not in u]
        for u in urls:
            dest=local_path(path,u)
            if dest:pending.append(dest)
    return seen

@lru_cache(maxsize=None)
def size(path):
    data=(ROOT/path).read_bytes()
    text_ext={'.html','.css','.js','.mjs','.svg','.csv','.json','.xml','.geojson','.vtt'}
    return len(gzip.compress(data,compresslevel=6,mtime=0)) if Path(path).suffix in text_ext else len(data)

def offline_manifest():
    entries={}
    for page in ('complaint-record','receipt-check','shared-meter','before-you-rent','solar-quotes','service-window','market-power-options','cost-per-sale'):
        file=page+'.html';paths=sorted(dependencies(file))
        digest=hashlib.sha256(b''.join((ROOT/p).read_bytes() for p in paths)).hexdigest()[:16]
        entries['/'+file]={'revision':digest,'assets':['/'+p for p in paths]}
    out=ROOT/'data'/'reading'/'offline-tools.js'
    text='self.POWERLENS_OFFLINE_TOOLS='+json.dumps(entries,sort_keys=True,separators=(',',':'))+';\n'
    if not out.exists() or out.read_text()!=text:out.write_text(text)

def main():
    p=argparse.ArgumentParser();p.add_argument('--report',action='store_true');p.add_argument('--offline',action='store_true')
    args=p.parse_args()
    if args.offline:offline_manifest()
    budgeted={}
    for f in sorted(ROOT.rglob('*.html')):
        page=f.relative_to(ROOT).as_posix()
        if f.name=='index.html' and f.parent==ROOT: ceiling=800000
        elif page.removesuffix('.html') in TOOLS: ceiling=500000
        else: ceiling=None
        if not ceiling and not args.report:continue
        total=sum(size(p) for p in dependencies(page))
        if ceiling:budgeted[page]=(total,ceiling)
        if args.report or ceiling: print(f'{page:47} {total:8,} bytes'+(f' / {ceiling:,}' if ceiling else ''))
    fonts=sum(p.stat().st_size for p in (ROOT/'assets').glob('*.woff2'))
    print(f'Font files: {fonts:,} / 100,000 bytes')
    return fonts>100000 or any(total>limit for total,limit in budgeted.values())

if __name__=='__main__':raise SystemExit(int(main()))
