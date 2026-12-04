"""Offline release checks for public HTML, static assets, sources and 37 profiles.

Run: python tests/site_checks.py [--dist /path/to/dist]
Verifies local reachability and source identity. Third-party URL availability,
visual rendering and assistive technology behaviour need separate checks.
"""
from argparse import ArgumentParser
from collections import Counter
import hashlib
from html.parser import HTMLParser
import json
import math
from pathlib import Path
import re
import sys
from urllib.parse import parse_qs, unquote, urljoin, urlsplit
from xml.etree import ElementTree

VOID = set('area base br col embed hr img input link meta param source track wbr'.split())
STATES = set('abia adamawa akwa-ibom anambra bauchi bayelsa benue borno cross-river delta ebonyi edo ekiti enugu fct gombe imo jigawa kaduna kano katsina kebbi kogi kwara lagos nasarawa niger ogun ondo osun oyo plateau rivers sokoto taraba yobe zamfara'.split())
SITEMAP_NS = '{http://www.sitemaps.org/schemas/sitemap/0.9}'

class Page(HTMLParser):
    def __init__(self):
        super().__init__(convert_charrefs=True)
        self.stack = []
        self.ids = Counter()
        self.links = []
        self.controls = []
        self.labels = []
        self.tables = []
        self.buttons = []
        self.images = []
        self.titles = []
        self.h1 = []
        self.mains = 0
        self.language = ''
        self.viewport = False
        self.indexable = True
        self.navlinks = {}
        self.footers = []
        self.edition_dates = []
        self.anchors = []
        self.reader_text = []
        self.theme_switches = 0

    def handle_starttag(self, tag, attributes):
        a = dict(attributes)
        node = {'tag':tag,'attrs':a,'text':''}
        if a.get('id'):
            self.ids[a['id']] += 1
        if tag == 'html': self.language = a.get('lang','')
        if tag == 'meta' and a.get('name','').lower() == 'viewport': self.viewport = True
        if tag == 'main': self.mains += 1
        if tag == 'nav' and a.get('aria-label'):
            self.navlinks.setdefault(a['aria-label'], [])
        if tag == 'footer' and 'reader-footer' in a.get('class','').split(): self.footers.append(node)
        if tag == 'time' and any(i in self.footers for i in self.stack): self.edition_dates.append(a.get('datetime',''))
        if tag == 'button' and 'data-theme-switch' in a: self.theme_switches += 1
        if tag == 'a':
            self.anchors.append(node)
            nav = next((i for i in reversed(self.stack) if i['tag']=='nav' and i['attrs'].get('aria-label')),None)
            if nav: self.navlinks[nav['attrs']['aria-label']].append(node)
        if tag == 'meta' and (a.get('http-equiv','').lower()=='refresh' or
            a.get('name','').lower() in ('robots','googlebot') and 'noindex' in a.get('content','').lower()):
            self.indexable = False
        if tag == 'title' and any(i['tag']=='head' for i in self.stack): self.titles.append(node)
        if tag == 'h1': self.h1.append(node)
        if tag == 'label' and a.get('for'): self.labels.append(node)
        if tag == 'table':
            node['headers'] = 0
            node['rows'] = 0
            self.tables.append(node)
        if tag in ('tr','th'):
            ancestor = next((p for p in reversed(self.stack) if p['tag']=='table'),None)
            if ancestor:
                ancestor['rows' if tag=='tr' else 'headers'] += 1
        if tag in ('input','select','textarea') and a.get('type','').lower() not in ('hidden','submit','button','image','reset'):
            self.controls.append((node, any(p['tag']=='label' for p in self.stack)))
        if tag == 'button': self.buttons.append(node)
        if tag == 'img': self.images.append(node)
        for key in ('href','src','poster','action','data'):
            if key in a and a[key] and (key != 'data' or tag == 'object'):
                self.links.append((a[key], tag+'.'+key))
        for candidate in (a.get('srcset') or '').split(','):
            urls = candidate.strip().split()
            if urls: self.links.append((urls[0],tag+'.srcset'))
        if tag not in VOID:
            self.stack.append(node)

    def handle_endtag(self, tag):
        for i in range(len(self.stack)-1,-1,-1):
            if self.stack[i]['tag'] == tag:
                del self.stack[i:]
                break

    def handle_data(self, text):
        tags = {n['tag'] for n in self.stack}
        if 'main' in tags or 'title' in tags:
            if tags.isdisjoint({'style','script','template'}):
                self.reader_text.append(text)
        for n in self.stack:
            if n['tag'] in ('button','label','title','h1','a','footer'): n['text'] += text

class Checks:
    def __init__(self, root):
        self.root = root.resolve()
        self.errors = []
        self.pages = {}
        self.checks = Counter()
        self.internal_hosts = set()
        routes_file = self.root.parent/'worker/static-response.mjs'
        source = routes_file.read_text() if routes_file.is_file() else ''
        pairs = re.search(r'const shortcuts\s*=\s*\{([^}]+)\}',source)
        self.redirects = dict(re.findall(r"'(/[^']*)'\s*:\s*'(/[^']*)'",pairs[1])) if pairs else {}

    def check(self, condition, message, category):
        self.checks[category] += 1
        if not condition:
            self.errors.append(message)
        return condition

    def read_json(self, rel):
        path = self.root / rel
        self.check(path.is_file(), 'Missing JSON '+rel, 'JSON')
        return json.loads(path.read_text()) if path.is_file() else {}

    def check_url(self, source, raw, context, fragment=True):
        if not isinstance(raw,str) or not raw.strip():
            self.check(False,source+' empty URL in '+context,'URLs')
            return
        base = 'https://site.invalid/'+source
        url = urlsplit(urljoin(base,raw.strip()))
        if url.scheme not in ('https','http','mailto','tel','data','blob'):
            self.check(False,f'{source} unsupported URL scheme: {raw} ({context})','URLs')
            return
        if url.scheme not in ('https','http'): return
        if url.netloc not in self.internal_hosts | {'site.invalid'}:
            self.check(bool(url.hostname),f'{source} invalid external URL {raw}','external syntax')
            return
        pathname = unquote(url.path).lstrip('/')
        pathname=self.redirects.get('/'+pathname,'/'+pathname).lstrip('/')
        if pathname in ('corrections/review','corrections/form','corrections/amendments','corrections/amendments.xml','data/correction-channel.json'):
            handler=self.root.parent/'worker/corrections.mjs'
            if handler.is_file():
                self.check('/'+pathname in handler.read_text(), 'Unregistered Worker route /'+pathname, 'worker routes')
            self.check((self.root.parent/'worker/corrections.mjs').is_file() or (self.root/'server/index.js').is_file(),
                       'Missing server for the corrections review route', 'worker routes')
            return
        if pathname == 'api/v1' or pathname.startswith('api/v1/'):
            handler=self.root.parent/'worker/public-api.mjs'
            self.check(handler.is_file() or (self.root/'server/index.js').is_file(),
                       'Missing server for public API route /'+pathname, 'worker routes')
            return
        target = (self.root/pathname).resolve()
        if not target.is_relative_to(self.root):
            self.check(False,f'{source} target outside public directory: {raw}','local links')
            return
        if target.is_dir(): target /= 'index.html'
        relative = target.relative_to(self.root).as_posix()
        if not self.check(target.is_file() and target.stat().st_size>0,f'{source} missing {raw} ({context})','local links'): return
        if fragment and url.fragment and relative in self.pages:
            self.check(unquote(url.fragment) in self.pages[relative].ids,
                f'{source} missing fragment #{unquote(url.fragment)} on {relative} ({context})','fragments')

    def run(self):
        sitemap = self.root / 'sitemap.xml'
        if self.check(sitemap.is_file(),'Missing sitemap.xml','SEO'):
            urls=[n.text for n in ElementTree.parse(sitemap).iter(SITEMAP_NS+'loc')]
            self.internal_hosts = {urlsplit(u).netloc for u in urls}
            self.check(len(self.internal_hosts)==1,'Sitemap uses inconsistent origins','SEO')
            self.check(len(urls)==len(set(urls)),'Duplicate sitemap URL','SEO')
        else: urls=[]
        for f in sorted(self.root.rglob('*.html')):
            rel=f.relative_to(self.root).as_posix()
            page=Page();page.feed(f.read_text());page.close();self.pages[rel]=page
        for rel,p in self.pages.items():
            self.check(bool(p.language),rel+' missing document language','HTML')
            self.check(p.viewport,rel+' missing viewport','HTML')
            self.check(len(p.titles)==1 and bool(p.titles[0]['text'].strip()),rel+' absent/empty/duplicate title','HTML')
            self.check(len(p.h1)==1 and bool(p.h1[0]['text'].strip()),rel+' absent/empty/duplicate h1','HTML')
            self.check(p.mains==1,rel+' needs one main landmark','HTML')
            for id,count in p.ids.items(): self.check(count==1,f'{rel} duplicate id {id}','HTML')
            for t in p.tables:
                self.check(t['rows']>0 and t['headers']>0,rel+' table has no rows or header cells','tables')
                if rel.startswith('reports/'):
                    heading_ids=t['attrs'].get('aria-labelledby','').split()
                    self.check(bool(heading_ids) and all(value in p.ids for value in heading_ids),
                               rel+' research table lacks a linked heading','tables')
                if rel=='future.html':
                    self.check('TWh' in t['attrs'].get('aria-label',''),
                               rel+' scenario table lacks its unit in its accessible name','tables')
            targets={l['attrs']['for']:l for l in p.labels}
            for ident,lab in targets.items():
                self.check(ident in p.ids,rel+' label target absent: '+ident,'labels')
                self.check(bool(lab['text'].strip()) or bool(lab['attrs'].get('aria-label')),rel+' empty explicit label '+ident,'labels')
            for n,wrapped in p.controls:
                a=n['attrs']; field=a.get('id',n['tag'])
                self.check(wrapped or field in targets or bool(a.get('aria-label')) or bool(a.get('aria-labelledby')),
                    rel+' unnamed form control: '+field,'labels')
                for target in (a.get('aria-labelledby') or '').split():
                    self.check(target in p.ids,rel+' missing aria-labelledby target '+target,'labels')
            for b in p.buttons:
                self.check(bool(b['text'].strip()) or bool(b['attrs'].get('aria-label')) or bool(b['attrs'].get('aria-labelledby')),rel+' unnamed button','labels')
            for img in p.images: self.check('alt' in img['attrs'],rel+' image without alt: '+str(img['attrs'].get('src')),'images')
            for raw,context in p.links:self.check_url(rel,raw,context)
        for u in urls:self.check_url('sitemap.xml',u,'sitemap')
        linked={urlsplit(u).path.rstrip('/')+'/index.html' if urlsplit(u).path.endswith('/') else urlsplit(u).path for u in urls}
        for rel,page in self.pages.items():
            expected=page.indexable and '/'+rel not in self.redirects and not rel.startswith(('private/','admin/','server/'))
            self.check(('/'+rel in linked)==expected,rel+' unexpected sitemap inclusion or omission','SEO')
        self.reader_edition()
        self.theme_palette()
        for f in self.root.rglob('*.css'):
            for m in re.finditer(r'url\(\s*([\x22\x27]?)(.*?)\1\s*\)',f.read_text(),flags=re.S):
                self.check_url(f.relative_to(self.root).as_posix(),m[2],'CSS URL')
        for f in [*self.root.rglob('*.mjs'),*self.root.rglob('*.js')]:
            for m in re.finditer(r'(?:from\s+|import\s*\(\s*|fetch\s*\(\s*)([\x22\x27])([^\x22\x27]+)\1',f.read_text()):
                raw=m[2]
                # Build-time API URLs or query fragments cannot be resolved to static assets.
                # Full literal asset paths and relative module imports can.
                if re.search(r'\.(?:js|mjs|json|geojson|csv|svg|png|webp|xml)$',urlsplit(raw).path):
                    self.check_url(f.relative_to(self.root).as_posix(),raw,'JS module/fetch')
        self.datasets()
        return not self.errors

    def reader_edition(self):
        primary = [('Atlas','/atlas.html'),('History','/history.html'),('Intelligence','/intelligence.html'),('Solutions Lab','/tools.html'),('Monitor','/monitor-ledger.html'),('Media','/media.html')]
        footer_links = {'/about.html','/contact.html','/corrections.html','/privacy.html','/licence.html','/how-we-use-ai.html','/funding.html','/changes.html'}
        retired = re.compile(r'\b(?:reform tracker|programme, award and site ledger|evidence ledger|evidence register|lead investigation|research (?:reports|editions)|field edition)\b',re.I)
        chart = self.pages.get('changes.html')
        latest = re.search(r'\bEdition\s+(\d+)\s*·\s*(\d{4}-\d{2}-\d{2})', ' '.join(chart.reader_text),re.I) if chart else None
        baseline = self.pages.get('index.html')
        for rel,page in self.pages.items():
            if not page.indexable: continue
            for name in ['Main','Main menu']:
                found = [(a['text'].strip(),a['attrs'].get('href')) for a in page.navlinks.get(name,[])]
                self.check(found==primary,rel+' incorrect '+name+' navigation','reader navigation')
            if rel in ('atlas.html','atlas-compare.html','atlas-coverage.html','night-lights.html','regulators.html') or rel.startswith(('states/','distributors/')):
                routes = page.navlinks.get('PowerLens Atlas', [])
                expected = ['Local guide','National map','Compare states','State profiles']
                self.check([a['text'].strip() for a in routes[:4]] == expected,
                           rel+' missing or reordered Atlas destinations','Atlas navigation')
                if len(routes) >= 4:
                    self.check(urlsplit(routes[1]['attrs']['href']).fragment == 'national-map',
                               rel+' national map link opens the wrong section','Atlas navigation')
            foot_urls = {a['attrs'].get('href') for a in page.navlinks.get('Publication information',[])}
            self.check(footer_links<=foot_urls,rel+' footer lacks '+', '.join(sorted(footer_links-foot_urls)), 'reader footer')
            self.check(len(page.footers)==1 and len(page.edition_dates)==1 and baseline and page.edition_dates==baseline.edition_dates and latest
                       and page.edition_dates==[latest[2]] and 'Public edition '+latest[1] in page.footers[0]['text'],rel+' inconsistent shared edition/date', 'reader footer')
            if rel == 'index.html':
                bundle = (self.root/'assets/home.css').read_bytes()
                version = hashlib.sha256(bundle).hexdigest()[:16]
                styles = (f'/assets/home.css?v={version}', 'link.href') in page.links
                styles = styles and (self.root/'reader-display.css').read_bytes() in bundle
            else:
                styles = ('/reader-display.css','link.href') in page.links
            self.check(page.theme_switches==1 and ('/reader-display.js','script.src') in page.links and styles,
                       rel+' missing theme switch, script or styles','reader theme')
            # Preserved original report text can use older terminology. Its navigation is checked above.
            if not (rel.startswith('reports/') and rel!='reports/index.html'):
                active = ' '.join(page.reader_text)
                found = sorted({m[0].lower() for m in retired.finditer(active)})
                if rel in ('intelligence.html','figure-revisions.html','stories/street.html','investigation.html','bayelsa-grant.html','after-the-ribbon.html') and re.search(r'\binvestigation\b',active,re.I):
                    found.append('investigation')
                self.check(not found,rel+' outdated reader labels: '+', '.join(found),'reader labels')
        for file in sorted([*self.root.rglob('*.mjs'),*self.root.rglob('*.js')]):
            rel=file.relative_to(self.root).as_posix()
            if rel.startswith(('server/','data/','vendor/')): continue
            found=sorted({m[0].lower() for m in retired.finditer(file.read_text())})
            self.check(not found,rel+' outdated interactive labels: '+', '.join(found),'reader labels')
        catalogue=self.root/'data/catalogue.json'
        if catalogue.is_file():
            for row in json.loads(catalogue.read_text()).get('records',[]):
                text=' '.join(str(row.get(key) or '') for key in ('title','description','summary','type'))
                found=sorted({m[0].lower() for m in retired.finditer(text)})
                self.check(not found, 'Live catalogue '+str(row.get('url'))+' uses '+', '.join(found),'reader labels')
        flows = {'index.html':{'/receipt-check.html','/service-window.html','/check.html'},
                 'check.html':{'/monitor-ledger.html','/library.html'},
                 'tools.html':{'/regulators.html','/receipt-check.html','/shared-meter.html','/complaint-record.html',
                               '/cost-per-sale.html','/market-power-options.html'},
                 'receipt-check.html':{'/complaint-record.html'},
                 'states/fct.html':{'/receipt-check.html'},
                 'corrections.html':{'/corrections/form'},
                 'media.html':{'/media/metering-rollout.html','/media/feed.xml'}}
        for rel,expected in flows.items():
            page=self.pages.get(rel)
            paths={urlsplit(url).path for url,kind in page.links if kind in ('a.href','form.action')} if page else set()
            self.check(expected<=paths,rel+' missing reader path '+', '.join(sorted(expected-paths)),'reader tasks')

    def theme_palette(self):
        """Measure the shared screen palette. Page-specific overrides need visual/device testing."""
        base=(self.root/'style.css').read_text()
        display=(self.root/'reader-display.css').read_text()
        def colours(block):
            return dict(re.findall(r'(--[a-z-]+)\s*:\s*(#[0-9a-fA-F]{3,6})\b',block))
        dark=next((colours(m[1]) for m in re.finditer(r':root\s*\{([^}]+)\}',base)
                   if re.search(r'color-scheme\s*:\s*dark',m[1])),{})
        common=re.search(r':root\s*\{([^}]+)\}',display)
        light=re.search(r':root\[data-theme=light\]\s*\{([^}]+)\}',display)
        if common: dark.update(colours(common[1]))
        # Read the colour pairs used by the rendered comparison links so future
        # palette edits cannot make either state name disappear again.
        atlas_css=(self.root/'atlas.css').read_text()
        profile_pairs=[]
        for selector in ('.atlas-profile-link', '.atlas-profile-link:nth-child(2)'):
            rule=re.search(re.escape('.atlas-compare-page .atlas-pair-links '+selector)+r'\s*\{([^}]+)\}', atlas_css)
            if rule:
                props=dict(re.findall(r'(?:^|;)\s*(color|background):\s*var\((--[a-z-]+)\)',rule[1]))
                if 'color' in props and 'background' in props:
                    profile_pairs.append((props['color'], props['background'], 4.5))
        self.check(len(profile_pairs)==2,'Both Atlas profile links need a defined foreground and background','palette contrast')
        def luminance(hex_value):
            rgb=hex_value.lstrip('#')
            if len(rgb)==3: rgb=''.join(c+c for c in rgb)
            values=[int(rgb[i:i+2],16)/255 for i in (0,2,4)]
            linear=[c/12.92 if c<=0.04045 else ((c+0.055)/1.055)**2.4 for c in values]
            return sum(c*w for c,w in zip(linear,(0.2126,0.7152,0.0722)))
        for name,palette in [('dark',dark),('light',colours(light[1]) if light else {})]:
            surface_pairs=[(ink,surface,threshold)
                           for ink,threshold in [('--ink',4.5),('--muted',4.5),('--forest',4.5),('--reader-edge',3)]
                           for surface in ('--paper','--surface')]
            for foreground,background,threshold in surface_pairs+profile_pairs:
                ratio=0
                if foreground in palette and background in palette:
                    low,high=sorted([luminance(palette[foreground]),luminance(palette[background])])
                    ratio=(high+0.05)/(low+0.05)
                self.check(ratio>=threshold, f'{name} {foreground} on {background} contrast {ratio:.2f}, expected {threshold}','palette contrast')

    def registry(self, dataset, collection):
        ids=[]
        for s in collection:
            key=s.get('id'); ids.append(key)
            self.check(bool(key) and bool(s.get('title')),dataset+' missing source identity','reference')
            self.check_external(s.get('url'),dataset+' source '+str(key))
        self.check(len(ids)==len(set(ids)),dataset+' duplicate source identifier','reference')
        return set(ids)

    def check_external(self,url,label):
        u=urlsplit(url or '')
        self.check(u.scheme in ('http','https') and bool(u.hostname) and not any(c.isspace() for c in (url or '')),
                   label+' has invalid source URL '+repr(url),'external sources')

    def check_refs(self,items,ids,context):
        self.check(isinstance(items,list) and len(items)>0,context+' has no source references','reference')
        for s in items or []:self.check(s in ids,context+' unresolved source ID '+str(s),'reference')

    def datasets(self):
        g=self.read_json('data/global.json'); ids=self.registry('global',g.get('sources',[]))
        for key in ('indicators','series','timeline','tracker','cases'):
            self.check(bool(g.get(key)), 'global '+key+' is empty','reference')
        for r in g.get('indicators',[]):
            label='national indicator '+r['id']
            self.check_refs([r.get('sourceId')],ids,label)
            self.check(all(r.get(k) for k in ('period','unit','geography','status','definition')),label+' incomplete context','reference')
            self.check(isinstance(r.get('value'),(int,float)) and math.isfinite(r['value']),label+' invalid number','reference')
        for s in g.get('series',[]):
            label='national series '+s['id']
            self.check_refs([s.get('sourceId')],ids,label)
            self.check(bool(s.get('points')) and bool(s.get('unit')),label+' empty points/unit','reference')
            for pt in s.get('points',[]):self.check_refs([pt.get('sourceId')],ids,label+' '+str(pt.get('period')))
        for k in ('timeline','tracker','cases'):
            for row in g.get(k,[]):self.check_refs(row.get('sourceIds'),ids,k+' '+row.get('title','?'))
        b=self.read_json('data/blueprint.json'); b_ids=self.registry('blueprint',b.get('sources',[]))
        for k in ('phases','solutions','findings'):
            self.check(bool(b.get(k)),k+' empty in blueprint','reference')
            for row in b.get(k,[]):self.check_refs(row.get('sources'),b_ids,k+' '+row.get('title','?'))
        expected={(s['name'],h) for s in b.get('scenarioAssumptions',[]) for h in (2030,2035,2040)}
        seen={(s['name'],s['year']) for s in b.get('scenarios',[])}
        self.check(bool(b.get('scenarioMethod')) and len(expected)==18 and expected==seen,'Blueprint scenario assumptions/horizons disagree','reference')
        for s in b.get('scenarios',[]):
            self.check(s.get('lowTWh',math.inf)<=s.get('netTWh',-1)<=s.get('highTWh',-math.inf),'Scenario interval fails for '+str((s['name'],s['year'])),'reference')

        media=self.read_json('data/media.json');episodes=media.get('episodes',[])
        self.check(len(episodes)==20 and set(range(1,21))=={e.get('number') for e in episodes},'Media calendar must have 20 numbered concepts','media')
        for ep in episodes:
            label='Episode '+str(ep['number'])
            self.check(all(ep.get(k) for k in ('title','sources','status','question','production','guest','month')),label+' missing concept context','media')
            for s in ep.get('sources',[]):
                self.check(bool(s.get('title')),label+' source title missing','media')
                self.check_external(s.get('url'),label)
            if ep['number']<=5:self.check(all(ep.get(k) for k in ('script','questions','chapters','notes')),label+' missing script or production materials','media')
        feed=self.root/'media/feed.xml'
        if self.check(feed.is_file(),'Media feed missing','media'):
            tree=ElementTree.parse(feed);self.check(tree.find('./channel') is not None,'Media feed lacks RSS channel','media')
            for item in tree.iter('enclosure'): self.check_url('media/feed.xml',item.get('url'),'RSS enclosure')

        atlas=self.read_json('data/atlas-states.json'); entries=atlas.get('states',[])
        source_ids=self.registry('atlas',atlas.get('sources',[]))
        self.check({r.get('id') for r in entries}==STATES and len(entries)==37,'Atlas dataset differs from the 36 states and FCT','profiles')
        bounds=self.read_json('data/atlas-boundaries.geojson').get('features',[])
        self.check({r['properties']['id'] for r in bounds}==STATES and len(bounds)==37,'State boundary IDs differ from expected profiles','profiles')
        directory=self.pages.get('states/index.html')
        self.check(bool(directory),'State profile directory absent','profiles')
        profile_paths={(self.root/'states'/Path(urlsplit(v).path).name).relative_to(self.root).as_posix() for v,_ in directory.links if urlsplit(v).path.endswith('.html')} if directory else set()
        for row in entries:
            slug=row['id']; path='states/'+slug+'.html'; p=self.pages.get(path)
            self.check(bool(p),path+' unavailable','profiles')
            self.check(path in profile_paths,path+' unreachable in state directory','profiles')
            self.check((self.root/('data/atlas-lga/'+slug+'.geojson')).is_file(),slug+' local boundary layer unavailable','profiles')
            if p:
                self.check(any(parse_qs(urlsplit(v).query).get('state')==[slug] and urlsplit(v).path.endswith('/atlas.html') for v,_ in p.links),path+' lacks working atlas selection link','profiles')
                # The territory also has a published display form for its federal-capital seat.
                headings = {row['name']}
                if slug=='fct': headings.update({'FCT','FCT (Abuja)','Federal Capital Territory (Abuja)'})
                self.check(len(p.h1)==1 and p.h1[0]['text'].strip() in headings,path+' state heading mismatch','profiles')
            for proj in row.get('projects',[]):self.check_refs([proj.get('source')],source_ids,slug+' '+proj.get('title','project'))
        catalogue=self.read_json('data/catalogue.json').get('records',[])
        self.check(bool(catalogue),'Release catalogue is empty','catalogue')
        for r in catalogue:
            self.check(all(r.get(k) for k in ('title','type','url')), 'Catalogue record missing title, type or URL','catalogue')
            self.check_url('library.html',r['url'],'catalogue record')
        linked={r['url'] for r in catalogue}
        for slug in STATES: self.check('/states/'+slug+'.html' in linked,'Missing searchable profile '+slug,'catalogue')
        for name in ('sector-study','human-impact','administrations','financial-flows','systems-and-human-cost','international-cases'):
            self.check('/reports/research-'+name+'.html' in linked,'Missing original research from catalogue: '+name,'catalogue')
        sources={s['url'] for s in g.get('sources',[]) + b.get('sources',[]) + atlas.get('sources',[])}
        sources.update(s['url'] for ep in episodes for s in ep.get('sources',[]))
        for url in sources:self.check(url in linked,'Public source absent from catalogue: '+url,'catalogue')

def main():
    parser=ArgumentParser(description=__doc__)
    parser.add_argument('--dist',type=Path,default=Path(__file__).resolve().parents[1]/'dist')
    options=parser.parse_args()
    checks=Checks(options.dist)
    try: ok=checks.run()
    except (ValueError,KeyError,OSError,ElementTree.ParseError) as e:
        checks.errors.append('Release data or markup could not be read: '+str(e));ok=False
    print(str(len(checks.pages))+' public HTML files. '+str(sum(checks.checks.values()))+' assertions.')
    print(', '.join(f'{k}: {n}' for k,n in sorted(checks.checks.items())))
    for e in sorted(set(checks.errors)):print('FAIL '+e)
    print('PASS' if ok else f'FAIL ({len(checks.errors)} findings)')
    return 0 if ok else 1

if __name__=='__main__': sys.exit(main())
