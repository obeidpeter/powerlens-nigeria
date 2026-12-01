"""Publish original reports and authorised data extracts to readable static HTML."""
import csv, json, re, shutil, subprocess
from html import escape as e
from pathlib import Path
from xml.etree import ElementTree as ET
root=Path(__file__).resolve().parents[1]; d=root/'dist'; r=d/'reports'
r.mkdir(exist_ok=True); downloads=r/'downloads';downloads.mkdir(exist_ok=True)
origin='https://powerlens-nigeria.mossy-gleam-3974.chatgpt.site'
topics={'research':'Sector research','blueprint':'Reform and scenarios','atlas':'State atlas','institution':'Governance and media','models':'Education and models','product':'Product and design','editorial':'Data methods','release':'Edition and delivery'}
catalogue=[]; index=[]
def shell(title,body,slug):
 return f'''<!doctype html><html lang="en-NG"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>{e(title)} | PowerLens Nigeria</title><meta name="description" content="{e(title)}. PowerLens Nigeria research and methods, December 2026 edition."><link rel="stylesheet" href="/style.css"><link rel="canonical" href="{origin}/reports/{slug}"><script defer src="/shell.js"></script></head><body><main class="pl-article"><a href="/library.html">Research library</a>{body}</main></body></html>'''
for folder,topic in topics.items():
 if folder=='editorial': paths=[root/'editorial/README.md']
 elif folder=='release': paths=[root/'release/edition-status.md']
 else: paths=sorted((root/folder).glob('*.md'))
 for path in paths:
  if not path.is_file():continue
  raw=path.read_text();heading=re.search(r'^#\s+(.+)$',raw,re.M);title=heading[1].strip() if heading else path.stem
  slug=folder+'-'+re.sub('[^a-z0-9-]+','-',path.stem.lower()).strip('-')+'.html'
  body=subprocess.check_output(['pandoc','--from','gfm-raw_html','--to','html5','--wrap','none',str(path)],text=True)
  if folder in ('editorial','release','product','atlas','models'):
   # Repository-relative references inside documentation are meaningful in the archive.
   body=re.sub(r'<a href="(?!https?://|#|/)[^"]*">(.*?)</a>',r'\1',body,flags=re.S)
  name=slug[:-5]+'.md'
  shutil.copyfile(path,downloads/name)
  actions=f'<div class="pl-tools"><a class="pl-secondary" download href="/reports/downloads/{name}">Download editable text</a>'
  doc=path.with_suffix('.docx')
  if doc.exists():
   word=slug[:-5]+'.docx';shutil.copyfile(doc,downloads/word);actions+=f'<a class="pl-secondary" download href="/reports/downloads/{word}">Download Word edition</a>'
  actions+='</div>'
  (r/slug).write_text(shell(title,actions+body,slug))
  description={'research':'Historical and current sector evidence with definitions and sources.','blueprint':'Original policy analysis, implementation conditions and worked assumptions.','institution':'Founding and production decisions, working assumptions and adoption gates.','atlas':'Geographic provenance, comparison rules and gaps in coverage.','product':'Public interface, navigation and architecture decisions.'}.get(folder,'Methods, scope and reproducibility notes.')
  catalogue.append(dict(title=title,topic=topic,type='Original research or methods',url='/reports/'+slug,date='2026-12-01',organisation='PowerLens Nigeria',geography='Nigeria',description=description))
  index.append((title,'/reports/'+slug,topic))
for folder in ('research','blueprint','institution','models'):
 for path in sorted((root/folder).glob('*.csv')):
  name=folder+'-'+path.name;shutil.copyfile(path,downloads/name)
  title=path.stem.replace('_',' ').replace('-',' ').title()
  catalogue.append(dict(title=title,topic=topics[folder],type='Dataset',url='/reports/downloads/'+name,date='2026-12-01',organisation='PowerLens Nigeria',geography='Nigeria',description='Machine-readable '+title.lower()+'. See associated report for scope and definitions.'))
for path in sorted((d/'data').glob('*.csv')):
 catalogue.append(dict(title=path.stem.replace('-',' ').title(),topic='State atlas' if 'atlas' in path.name else 'Sector research',type='Dataset',url='/data/'+path.name,date='2026-12-01',organisation='PowerLens Nigeria',geography='Nigeria',description='Machine-readable source observations, classifications or coverage notes.'))
for f,topic in [(root/'blueprint/blueprint_source_register.csv',topics['blueprint']),(d/'data/atlas-sources.csv',topics['atlas']),(root/'models/evidence.csv',topics['models']),(root/'research/human-impact-sources.csv','Human and economic costs')]:
 if not f.is_file():continue
 for row in csv.DictReader(f.open(encoding='utf-8-sig')):
  url=row.get('url',''); org=row.get('organisation') or re.sub(r'^https?://([^/]+).*',r'\1',url)
  if not url.startswith(('http://','https://')): continue
  catalogue.append(dict(title=row['title'],topic=topic,type='Source publication',url=url,date=row.get('publication') or row.get('publication_date',''),organisation=org,geography=row.get('geography') or row.get('coverage') or row.get('geographic_coverage',''),description=row.get('method') or row.get('definition_method_and_limitations') or row.get('period','')))
reg=root/'institution/institution-media-sources.csv'
if reg.exists():
 for item in csv.DictReader(reg.open(encoding='utf-8-sig')):
  url=item['direct_url']
  if url.startswith('https://'):
   catalogue.append(dict(title=item['title'],topic='Governance and media',type='Source publication',url=url,date=item['date_or_vintage'],organisation=url.split('/')[2],geography=item['scope'],description=item['method_and_limits']))
for path in sorted((root/'research').glob('*.docx'))+sorted((root/'institution').glob('*.docx'))+sorted((root/'institution').glob('*.xlsx'))+sorted((root/'product').glob('*.pdf')):
 name=path.name;shutil.copyfile(path,downloads/name);title=path.stem.replace('_',' ').replace('-',' ').title()
 catalogue.append(dict(title=title,topic=topics[path.parent.name],type='Downloadable edition',url='/reports/downloads/'+name,date='2026-12-01',organisation='PowerLens Nigeria',geography='Nigeria',description='Download the '+path.suffix[1:].upper()+' edition.'))
 index.append((title,'/reports/downloads/'+name,topics[path.parent.name]))
for episode in json.loads((d/'data/media.json').read_text()).get('episodes',[]):
 for source in episode.get('sources',[]):
  if not source.get('url','').startswith('http'):continue
  catalogue.append(dict(title=source.get('title','Programme source'),topic='Media research',type='Source publication',url=source['url'],date='',organisation=source['url'].split('/')[2],geography='Nigeria',description='Evidence referenced for the planned programme '+episode['title']+'.'))
# Preserve detailed national metadata in the search index when multiple collections cite a source.
if (d/'data/global.json').exists():
 for s in json.loads((d/'data/global.json').read_text()).get('sources',[]):
  catalogue.insert(0,dict(title=s['title'],topic='Sector evidence',type='Source publication',url=s['url'],date=s.get('date'),organisation=s.get('organisation'),geography=s.get('geography'),description=s.get('method')))
statefile=d/'data/atlas-states.json'
if statefile.exists():
 atlas=json.loads(statefile.read_text()); states=atlas.get('states',[]) if isinstance(atlas,dict) else atlas
 if isinstance(states,dict):states=states.values()
 for state in states:
  if not isinstance(state,dict) or 'name' not in state:continue
  slug=state.get('id') or state.get('slug') or ('fct' if state['name']=='Federal Capital Territory' else state['name'].lower().replace(' ','-'))
  catalogue.append(dict(title=state['name']+' electricity profile',topic='State atlas',type='State profile',url='/atlas.html?state='+slug,date='2026-12-01',organisation='PowerLens Nigeria',geography=state['name'],description='State-level indicators, infrastructure evidence, comparison and data gaps.'))
seen=set();final=[]
for item in catalogue:
 if item['url'] in seen: continue
 seen.add(item['url']);final.append(item)
(d/'data/catalogue.json').write_text(json.dumps({'records':final},ensure_ascii=False,separators=(',',':')))
body='<h1>Research editions</h1><p>Readable reports and methods from the December 2026 edition. The accompanying project archive contains the editable source files, datasets and software.</p>'
for topic in topics.values():
 entries=[(t,u) for t,u,v in index if v==topic]
 if entries: body+='<h2>'+e(topic)+'</h2><ul>'+''.join('<li><a href="'+e(u)+'">'+e(t)+'</a></li>' for t,u in entries)+'</ul>'
(r/'index.html').write_text(shell('Research editions',body,''))
ns='http://www.sitemaps.org/schemas/sitemap/0.9';ET.register_namespace('',ns);sitemap=ET.Element('{'+ns+'}urlset')
for path in sorted(d.rglob('*.html')):
 route='/'+path.relative_to(d).as_posix()
 if route.endswith('/index.html'):route=route[:-10]
 node=ET.SubElement(sitemap,'{'+ns+'}url');ET.SubElement(node,'{'+ns+'}loc').text=origin+route
ET.ElementTree(sitemap).write(d/'sitemap.xml',encoding='utf-8',xml_declaration=True)
(d/'robots.txt').write_text('User-agent: *\nAllow: /\nSitemap: '+origin+'/sitemap.xml\n')
print('Catalogued',len(final),'records and',len(index),'readable editions.')
