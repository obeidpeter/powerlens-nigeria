"""Publish original reports and authorised data extracts to readable static HTML."""
import csv, json, re, shutil, subprocess
from html import escape as e, unescape
from pathlib import Path
from urllib.parse import urlsplit
from xml.etree import ElementTree as ET
from publish_chart_editions import publish as publish_chart_edition
from search_evidence import figure_index
root=Path(__file__).resolve().parents[1]; d=root/'dist'; r=d/'reports'
chart_revision=publish_chart_edition(root)
r.mkdir(exist_ok=True); downloads=r/'downloads';downloads.mkdir(exist_ok=True)
origin='https://powerlens-nigeria.mossy-gleam-3974.chatgpt.site'
topics={'research':'Sector research','blueprint':'Reform and scenarios','atlas':'State atlas','institution':'Governance and media','models':'Education and models','product':'Product and design','editorial':'Data methods','release':'Edition and delivery'}
from flagships import library_entries
catalogue=list(library_entries()); index=[]
def reading_layout(body):
 """Keep the report's edition note distinct and its wide tables keyboard-scrollable."""
 def style_note(match):
  paragraph = match.group(1)
  dated_note = re.fullmatch(r'<strong>(?:(?!</strong>).)*</strong>', paragraph, re.S) and re.search(
   r'cutoff|\bversion\b|\bedition\b', paragraph, re.I)
  if dated_note or paragraph.startswith(('<strong>Review date</strong>', 'Commissioning edition •', 'Decision brief for the founder and editorial board •')):
   return '<p class="pl-metadata">' + paragraph + '</p>'
  return match[0]
 # Pandoc emits consecutive opening paragraphs before a report's first subsection.
 opening = re.search(r'</h1>(?:\s*<p>(?:(?!</p>).)*</p>)+', body, re.S)
 if opening:
  start, end = opening.span()
  body = body[:start] + re.sub(r'<p>(.*?)</p>', style_note, opening[0], flags=re.S) + body[end:]

 heading_id = ''
 def table_region(match):
  nonlocal heading_id
  tag = match[0]
  if match.group(1):
   heading_id = match.group(1)
  elif tag.startswith('<table'):
   label = f'aria-labelledby="{heading_id}"' if heading_id else 'aria-label="Report table"'
   return f'<div class="pl-report-table" role="region" {label} tabindex="0">' + tag
  elif tag == '</table>':
   return tag + '</div>'
  return tag
 return re.sub(r'<h[1-6] id="([^"]+)"[^>]*>|<table\b[^>]*>|</table>', table_region, body)

def report_contents(body):
 """Link to Pandoc's existing section IDs, including reports organised entirely with h3 headings."""
 heading_pattern = re.compile(r'<h([2-6]) id="([^"]+)"([^>]*)>(.*?)</h\1>', re.S)
 headings = list(heading_pattern.finditer(body))
 words = unescape(re.sub(r'<[^>]+>', ' ', body)).split()
 if len(headings) < 3 or len(words) < 500:
  return body
 first_level = min(int(h[1]) for h in headings)
 main_sections = [h for h in headings if int(h[1]) == first_level]
 if len(main_sections) < 3:
  main_sections = [h for h in headings if int(h[1]) <= first_level + 1]
 if len(main_sections) < 3:
  return body

 def plain_title(heading):
  return ' '.join(unescape(re.sub(r'<[^>]+>', '', heading[4])).split())

 links = ''.join(f'<li><a href="#{h[2]}">{e(plain_title(h))}</a></li>' for h in main_sections)
 contents = ('<nav class="pl-report-contents" aria-label="In this report">'
             '<details><summary>In this report</summary><ul>' + links + '</ul></details></nav>')
 section_ids = {h[2] for h in main_sections}
 def section_heading(h):
  if h[2] not in section_ids:
   return h[0]
  prefix = contents if h[2] == main_sections[0][2] else ''
  return (prefix + '<div class="pl-report-heading">'
          + f'<h{h[1]} id="{h[2]}"{h[3]} tabindex="-1">{h[4]}</h{h[1]}></div>')
 return heading_pattern.sub(section_heading, body)

def shell(title,body,slug):
 body=reading_layout(body)
 if slug: body=report_contents(body)
 section_script = '<script defer src="/report-sections.js"></script>' if 'class="pl-report-contents"' in body else ''
 return f'''<!doctype html><html lang="en-NG"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>{e(title)} | PowerLens Nigeria</title><meta name="description" content="{e(title)}. PowerLens Nigeria research and methods, December 2026 edition."><link rel="stylesheet" href="/style.css"><link rel="canonical" href="{origin}/reports/{slug}"><script defer src="/shell.js"></script>{section_script}</head><body><main class="pl-article"><a href="/library.html">Research library</a>{body}</main></body></html>'''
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
  public_copy=d/'data'/path.name
  if public_copy.is_file() and path.read_bytes()==public_copy.read_bytes(): continue
  title=path.stem.replace('_',' ').replace('-',' ').title()
  catalogue.append(dict(title=title,topic=topics[folder],type='Dataset',url='/reports/downloads/'+name,date='2026-12-01',organisation='PowerLens Nigeria',geography='Nigeria',description='Machine-readable '+title.lower()+'. See associated report for scope and definitions.'))
for path in sorted((d/'data').glob('*.csv')):
 catalogue.append(dict(title=path.stem.replace('-',' ').title(),topic='State atlas' if 'atlas' in path.name else 'Sector research',type='Dataset',url='/data/'+path.name,date='2026-12-01',organisation='PowerLens Nigeria',geography='Nigeria',description='Machine-readable source observations, classifications or coverage notes.'))
for f,topic in [(root/'blueprint/blueprint_source_register.csv',topics['blueprint']),(d/'data/atlas-sources.csv',topics['atlas']),(root/'models/evidence.csv',topics['models']),(root/'research/human-impact-sources.csv','Human and economic costs')]:
 if not f.is_file():continue
 for row in csv.DictReader(f.open(encoding='utf-8-sig')):
  url=row.get('url',''); org=row.get('organisation') or re.sub(r'^https?://([^/]+).*',r'\1',url)
  if not url.startswith(('http://','https://')): continue
  geography=row.get('geographic_coverage') or row.get('geography') or ''
  period=row.get('reporting_period') or row.get('period') or ''
  description=row.get('method') or row.get('definition_and_method') or row.get('definition_method_and_limitations') or ''
  catalogue.append(dict(title=row['title'],topic=topic,type='Source publication',url=url,date=row.get('publication') or row.get('publication_date',''),organisation=org,geography=geography,period=period,description=description))
catalogue.append(dict(title='Gudu Market electricity diary', topic='Field reporting', type='Reporting pilot',
                      url='/gudu-diary.html', date='2026-12-01', organisation='PowerLens Nigeria',
                      geography='Abuja, Federal Capital Territory, Nigeria',
                      description='Blank field sheets and seven-day workbook for three consenting businesses. Recruitment and observations pending.',
                      aliases=['Gudu Market', 'business electricity diary', 'outage diary']))
for title,url,kind,topic,description in [('Can you power a whole market?', '/market.html', 'Scenario', 'Business electricity', 'Replay a day of shared solar, battery and generator power for four market trades.'), ('Why is my street dark?', '/street-mystery.html', 'Case study', 'Education and models', 'Read witness accounts and service records to decide what caused an outage.'), ('Who gains from this reform?', '/reform-effects.html', 'Calculator', 'Reform and scenarios', 'Compare bills, hours and public costs for a tenant, shop, distributor and government.'), ('Can both headlines be true?', '/headlines.html', 'Lesson', 'Education and models', 'Check units, reporting periods, denominators and geography to interpret competing electricity claims.'), ('Seven days in Gudu Market', '/gudu-week.html', 'Reporting pilot', 'Field reporting', 'Record and replay a seven-day business diary of supply, work and sales on your device.')]:
 catalogue.append(dict(title=title,url=url,type=kind,topic=topic,description=description,organisation='PowerLens Nigeria',geography='Nigeria',date='2026-12-01'))
reg=root/'institution/institution-media-sources.csv'
if reg.exists():
 for item in csv.DictReader(reg.open(encoding='utf-8-sig')):
  url=item['direct_url']
  if url.startswith('https://'):
   topic='Media research' if 'Episode ' in item.get('appears_in','') else 'Governance and media'
   catalogue.append(dict(title=item['title'],topic=topic,period=item.get('period',''),type='Source publication',url=url,date=item['date_or_vintage'],organisation=url.split('/')[2],geography=item['scope'],description=item['method_and_limits']))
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
  catalogue.insert(0,dict(title=s['title'],topic='Sector evidence',type='Source publication',url=s['url'],date=s.get('date'),organisation=s.get('organisation'),geography=s.get('geography'),period=s.get('period',''),description=s.get('method')))
statefile=d/'data/atlas-states.json'
if statefile.exists():
 atlas=json.loads(statefile.read_text()); states=atlas.get('states',[]) if isinstance(atlas,dict) else atlas
 if isinstance(states,dict):states=states.values()
 for state in states:
  if not isinstance(state,dict) or 'name' not in state:continue
  slug=state.get('id') or state.get('slug') or ('fct' if state['name']=='Federal Capital Territory' else state['name'].lower().replace(' ','-'))
  catalogue.append(dict(title=state['name']+' electricity profile',topic='State atlas',type='State profile',url='/states/'+slug+'.html',date='2026-12-01',organisation='PowerLens Nigeria',geography=state['name'],description='State-level indicators, infrastructure evidence, comparison and data gaps.'))

# Index the actual lessons and calculators so titles stay aligned with their pages.
tool_script = """
import { lessons, references } from './lesson-data.mjs';
import { models } from './model-engine.mjs';
import { scenes } from './stories/registry.mjs';
const records = [...Object.entries(lessons).map(([id, lesson]) => ({id, kind:'Lesson', title:lesson.title, description:lesson.lede, reference:references[lesson.sources[0]]})),
                 ...Object.entries(models).map(([id, model]) => ({id, kind:'Calculator', title:model.title, description:model.question})),
                 ...scenes.map(scene => ({id:scene.id, kind:scene.calculator ? 'Calculator' : '3D story', title:scene.title, description:scene.excerpt, section:scene.section}))];
console.log(JSON.stringify(records));
"""
tool_aliases={
 ('Calculator','sme'):['SME calculator','power costs','generator costs','business electricity costs','small business calculator','diesel generator','backup spending'],
 ('Calculator','household'):['household electricity calculator','generator running cost','home power costs','generator costs'],
 ('Calculator','tariff'):['tariff calculator','bill calculator','electricity bill','electricity price'],
 ('Calculator','solar'):['solar calculator','solar panels','inverter battery','backup power'],
 ('Lesson','grid'):['grid collapse','blackout','power cuts','national grid collapse','outages','power outage','load shedding'],
 ('Lesson','meter'):['estimated billing','prepaid meter','meter reading','meter bill'],
 ('Lesson','tariffs'):['electricity tariff','service bands','band A','electricity bill'],
}
for tool in json.loads(subprocess.check_output(['node','--input-type=module','-e',tool_script],cwd=d,text=True)):
 key=(tool['kind'],tool['id'])
 routes = {'Calculator':'/models.html?model={}', 'Lesson':'/learn.html?lesson={}', '3D story':'/stories/{}.html'}
 route = '/stories/'+tool['id']+'.html' if 'section' in tool else routes[tool['kind']].format(tool['id'])
 aliases = tool_aliases.get(key, [])
 if 'section' in tool:
  aliases = [tool['section'], tool['title']+(' calculator' if tool['kind']=='Calculator' else ' 3D story')]
 catalogue.append(dict(title=tool['title'],topic=topics['models'],type=tool['kind'],url=route,date='2026-12-01',organisation='PowerLens Nigeria',geography='Nigeria',description=tool['description'],aliases=aliases, **({'reference':tool['reference']} if tool.get('reference') else {})))
if (d/'data/global.json').exists():
 for item in json.loads((d/'data/global.json').read_text()).get('tracker',[]):
  slug=item.get('id') or re.sub(r'[^a-z0-9]+','-',item['title'].lower()).strip('-')
  catalogue.append(dict(title=item['title'],topic='Reform tracker',type='Commitment',url='/tracker.html?item='+slug,date=item.get('latest',''),organisation='PowerLens Nigeria',geography='Nigeria',description=item['summary'],aliases=[item['owner']]))

def standard_publisher(item):
 name=(item.get('organisation') or '').strip()
 aliases={'NERC':'Nigerian Electricity Regulatory Commission (NERC)','NBS':'National Bureau of Statistics','REA':'Rural Electrification Agency'}
 if name in aliases:return aliases[name]
 host=(urlsplit(item['url']).hostname or '').lower().removeprefix('www.')
 if name.lower().removeprefix('www.')==host:
  for domain,publisher in [('nerc.gov.ng',aliases['NERC']),('rea.gov.ng',aliases['REA']),('nigerianstat.gov.ng',aliases['NBS']),('worldbank.org','World Bank'),('afdb.org','African Development Bank')]:
   if host==domain or host.endswith('.'+domain):return publisher
 return name

seen=set();final=[]
for item in catalogue:
 if item['url'] in seen: continue
 item['organisation']=standard_publisher(item)
 item['collection']='Project materials' if item['topic'] in ('Product and design','Edition and delivery','Data methods','Governance and media') else 'Electricity evidence'
 if item['url'].endswith('/institution-ownership-and-editorial-charter.html'):
  item['collection']='Electricity evidence'
  item['topic']='Editorial standards'
 if item['type']=='State profile':
  item['aliases']=[item['geography']]
  if item['url']=='/states/fct.html':
   item['aliases']+=['Abuja','FCT','Abuja electricity','Federal Capital Territory']
 seen.add(item['url']);final.append(item)
(d/'data/catalogue.json').write_text(json.dumps({'records':final,'figures':figure_index(d,chart_revision)},ensure_ascii=False,separators=(',',':')))
body='<h1>Research editions</h1><p>Readable reports and methods from the December 2026 edition. The accompanying project archive contains the editable source files, datasets and software.</p>'
by_url={item['url']:item for item in final}
for collection in ('Electricity evidence','Project materials'):
 groups={}
 for title,url,_ in index:
  item=by_url[url]
  if item['collection']==collection:groups.setdefault(item['topic'],[]).append((title,url))
 if collection=='Project materials':body+='<details><summary>Project materials</summary>'
 for topic,entries in groups.items():
  body+='<h2>'+e(topic)+'</h2><ul>'+''.join('<li><a href="'+e(url)+'">'+e(title)+'</a></li>' for title,url in entries)+'</ul>'
 if collection=='Project materials':body+='</details>'
(r/'index.html').write_text(shell('Research editions',body,''))
ns='http://www.sitemaps.org/schemas/sitemap/0.9';ET.register_namespace('',ns);sitemap=ET.Element('{'+ns+'}urlset')
for path in sorted(d.rglob('*.html')):
 route='/'+path.relative_to(d).as_posix()
 if route.endswith('/index.html'):route=route[:-10]
 node=ET.SubElement(sitemap,'{'+ns+'}url');ET.SubElement(node,'{'+ns+'}loc').text=origin+route
ET.ElementTree(sitemap).write(d/'sitemap.xml',encoding='utf-8',xml_declaration=True)
(d/'robots.txt').write_text('User-agent: *\nAllow: /\nSitemap: '+origin+'/sitemap.xml\n')
print('Catalogued',len(final),'records and',len(index),'readable editions.')
