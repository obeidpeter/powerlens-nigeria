"""Build the text editions and opt-in interactive views after the editorial generators.

Keep the original HTML byte-for-byte outside the selected elements. In particular,
SVG attribute case and literal JSON in structured-data scripts must survive a rebuild.
"""
from collections import defaultdict
from html import escape
from pathlib import Path
import gzip
import json
import re
import subprocess
import sys
from urllib.parse import urlsplit

from atlas_reader_feature import apply_atlas_feature, apply_comparison_picker, atlas_nav
from offline_tools import APP_LINKS, OFFLINE_TOOLS

DIST = Path(__file__).resolve().parents[1] / 'dist'


def read(path):
    return json.loads((DIST / path).read_text())


def write(path, value):
    if not path.exists() or path.read_text() != value:
        path.parent.mkdir(exist_ok=True, parents=True)
        path.write_text(value, encoding='utf-8', newline='\n')


def escaped(value):
    return escape('' if value is None else str(value), quote=True)


def link(label, href):
    parsed = urlsplit(str(href or ''))
    if parsed.scheme not in ('https','http') and not (str(href).startswith('/') and not str(href).startswith('//')):
        return escaped(label)
    return f'<a href="{escaped(href)}">{escaped(label)}</a>'


def edit_element(markup, key, contents):
    opening = re.search(r'<([a-zA-Z0-9]+)\b[^>]*\bid=["\']'+re.escape(key)+r'["\'][^>]*>', markup)
    if not opening:
        return markup
    tag = opening[1]
    depth = 1
    for token in re.finditer(r'</?'+tag+r'(?=[\s>])[^>]*>',markup[opening.end():],re.I):
        depth += -1 if token[0].startswith('</') else 1
        if depth == 0:
            start = opening[0].replace('aria-busy="true"','aria-busy="false"')
            return markup[:opening.start()] + start + contents + markup[opening.end()+token.start():]
    raise ValueError('Unclosed element '+key)


def rows(headers, values, label=None):
    head = ''.join('<th scope="col">'+escaped(v)+'</th>' for v in headers)
    body = ''.join('<tr>'+''.join('<td>'+v+'</td>' for v in row)+'</tr>' for row in values)
    name = ' aria-label="'+escaped(label)+'"' if label else ''
    return '<div class="pl-tablebox"><table class="pl-table"'+name+'><thead><tr>'+head+'</tr></thead><tbody>'+body+'</tbody></table></div>'


def details(title, body):
    return '<details class="reader-details"><summary>'+escaped(title)+'</summary>'+body+'</details>'


def section(title, body):
    return '<article class="pl-entry"><h3>'+escaped(title)+'</h3>'+body+'</article>'


def para(text):
    return '<p>'+escaped(text)+'</p>' if text else ''


def sources(ids, registry):
    return '<p class="pl-source">'+' · '.join(link(registry[i]['title'],registry[i]['url']) for i in ids if i in registry)+'</p>'


def listing(items):
    return '<ul>'+''.join('<li>'+x+'</li>' for x in items)+'</ul>'


def control(label, module, target=''):
    return ('<div class="reader-interaction"><button type="button" hidden data-reader-module="'+escaped(module)+'" data-reader-target="'+escaped(target)+'">'+escaped(label)+'</button>'
            '<span role="status"></span></div>')


def index_by(records):
    return {v['id']:v for v in records}


def reading_library():
    # Use the same normalization, records and numerical citations as interactive search.
    expr = ("import fs from 'node:fs';import {prepareRecords} from './dist/library.mjs';"
            "let d=JSON.parse(fs.readFileSync('dist/data/catalogue.json'));"
            "console.log(JSON.stringify(prepareRecords(d.records,d.figures)));")
    items = json.loads(subprocess.check_output(['node','--input-type=module','-e',expr],cwd=DIST.parent))
    grouped=defaultdict(list)
    by_figure=defaultdict(list)
    counts=defaultdict(int)
    for record in items:
        if record.get('collection') == 'Project materials':
            continue
        kind=record['type']
        counts[kind]+=1
        if kind=='Figure':
            value, separator, metric=record['title'].partition(' · ')
            # Combine observations only when their edition, source and definition match.
            key=(metric if separator else record['title'], record['url'],tuple(record['reference']),
                 record.get('description'),record.get('geography'),record.get('organisation'),
                 record.get('date'),record.get('classification'))
            by_figure[key].append((record.get('period'),value))
            continue
        caption=' · '.join(str(x) for x in (record.get('geography'),record.get('period') or record.get('date'),record.get('organisation')) if x)
        content=link(record['title'],record.get('url'))
        # Source titles and profile names identify their destination. Keep descriptive
        # guidance for tasks and models where the distinction matters for selection.
        if kind not in ('Source publication','State profile','Distributor profile','Dataset','Original research or methods'):
            content+=para(record.get('description'))
        if caption: content+=' · '+escaped(caption)
        grouped[kind].append(content)
    for (metric,href,reference,definition,scope,publisher,date,status),observations in by_figure.items():
        original=link(reference[0],reference[1])
        context=' · '.join(str(x) for x in (scope,publisher,date,status) if x)
        values=' · '.join(escaped(str(period)+' — '+value) if period else escaped(value) for period,value in observations)
        entry=link(metric,href)+para(definition)+para(context)+'<p>'+values+'</p>'
        if href!=reference[1]: entry+='<p>Source · '+original+'</p>'
        grouped['Figure'].append(entry)

    shortcuts = [
        ('Check your prepaid electricity receipt','/receipt-check.html'), ('Plan a shop shift','/service-window.html'),
        ('Find my distributor and complaint route','/regulators.html'), ('Check a published number','/check.html')
    ]
    simple_routes = '<nav aria-label="Browse by task">'+listing([link(label,href) for label,href in shortcuts])+'</nav>'
    return simple_routes+''.join(details(k+' ('+str(counts[k])+')',listing(v)) for k,v in sorted(grouped.items()))


def library_shell(src, catalogue):
    # Produce a portable gzip representation without changing the authoring catalogue.
    source=(DIST/'data/catalogue.json').read_bytes()
    compressed=gzip.compress(source,compresslevel=9,mtime=0)
    variant=DIST/'data/catalogue.json.gz'
    existing=variant.read_bytes() if variant.exists() else b''
    # Platform-specific gzip OS metadata does not change the catalogue. Preserve its cache key.
    if existing[:9]!=compressed[:9] or existing[10:]!=compressed[10:]:
        variant.write_bytes(compressed)
    old_preload='<link rel="preload" as="fetch" href="/data/catalogue.json" crossorigin="anonymous" media="(scripting: enabled)">'
    src=src.replace(old_preload,'')
    preload="""<script data-catalogue-preload>
(() => {
  const link=document.createElement('link');
  link.rel='preload';
  link.as='fetch';
  link.crossOrigin='anonymous';
  link.href=typeof DecompressionStream==='function' ? '/data/catalogue.json.gz' : '/data/catalogue.json';
  document.head.append(link);
})();
</script>"""
    if preload not in src:
        src=src.replace('<script type="module" src="/library.mjs">',preload+'<script type="module" src="/library.mjs">',1)
    starter_chips = [
        ('Band A', 'Band A'),
        ('unlawful disconnection', 'Unlawful disconnection'),
        ('tamper lockout', 'Tamper / meter fault'),
        ('get a meter', 'Get a meter (MAP / MAF)'),
        ('Follow the Naira', 'Follow the Naira'),
        ('national grid collapse', 'Grid collapses'),
        ('Lagos vs Kano', 'Compare Lagos vs Kano'),
    ]
    chips_html = '<div class="library-quick-chips" aria-label="Popular searches"><span>Try:</span>' + ''.join(
        f'<a href="/library.html?q={escaped(q.replace(" ", "+"))}">{escaped(lbl)}</a>' for q, lbl in starter_chips
    ) + '</div>'
    form = """<form class="library-form" action="/library.html">
<div class="library-searchrow"><label>What are you looking for?<input type="search" name="q" disabled placeholder="Try a figure, Abuja or a question about your bill"></label><button type="button" class="pl-secondary" data-search-reset disabled>Reset</button></div>
""" + chips_html + """
<details class="library-filters"><summary>Filter results</summary><div class="pl-controls"><p>Filters open when search is ready.</p></div></details></form>"""
    index = '<details class="reader-details library-index"><summary>Browse the full catalogue by type</summary>'+catalogue+'</details>'
    src=edit_element(src,'controls',form+index+'<noscript><p>Use the catalogue above to browse without JavaScript.</p></noscript>')
    return edit_element(src,'results','')

def chart_tables():
    revision=read('data/chart-editions/current.json')['revision']
    chart=read(f'data/chart-editions/{revision}.json')
    refs=index_by(chart['sources'])
    blocks=[]
    for s in chart['series']:
        body=[]
        for point in s['points']:
            source=refs.get(point.get('sourceId'),{})
            body.append([escaped(point['period']),escaped(point.get('value') if point.get('value') is not None else 'No published value'),
                         link(source.get('title','Source not recorded'),source.get('url'))])
        blocks.append(details(s['label']+' ('+s['unit']+')',para(s['definition'])+rows(['Period',s['unit'],'Original source'],body,label=s['label']+' ('+s['unit']+')')))
    return ''.join(blocks)


def atlas_directory():
    atlas=read('data/atlas-states.json')
    values=[]
    for v in atlas['states']:
        values.append([link(v['name'],'/states/'+v['id']+'.html'),escaped(v['member_access_pct']),escaped(v['hh_grid_pct']),
                      'Seven local government areas sampled' if v['partial'] else 'State or FCT estimate'])
    return (para('2021 MICS household survey. Access uses household members as its denominator. Grid connection uses households.')
            +rows(['Jurisdiction','Members with access (%)','Households on grid (%)','Survey coverage'],values)
            +sources(['mics'],index_by(atlas['sources'])))


def slices(global_data):
    def payload(name,data):
        write(DIST/'data'/'reading'/(name+'.json'),json.dumps(data,ensure_ascii=False,separators=(',',':'))+'\n')
    home_ids=set(read('data/chart-editions/current.json')['homeTrends'])
    home_indicators=[v for v in global_data['indicators'] if v['id'] in home_ids]
    home_sources={v['sourceId'] for v in home_indicators}
    dated=[v for v in global_data['tracker'] if re.fullmatch(r'\d{4}-\d{2}-\d{2}',v['latest'])]
    payload('home',{'indicators':home_indicators,'sources':[s for s in global_data['sources'] if s['id'] in home_sources],'tracker':sorted(dated,key=lambda v:v['latest'],reverse=True)[:1]})
    latest_series=[]
    for s in global_data['series']:
        latest=next((p for p in reversed(s['points']) if p.get('value') is not None),None)
        latest_series.append({k:v for k,v in s.items() if k!='points'}|{'points':[latest] if latest else []})
    review_ids={v['sourceId'] for v in global_data['indicators']}
    review_ids.update(s.get('sourceId') for s in latest_series)
    review_ids.update(p.get('sourceId') for s in latest_series for p in s['points'])
    payload('review',{'indicators':global_data['indicators'],'series':latest_series,'sources':[s for s in global_data['sources'] if s['id'] in review_ids]})
    fields={'data':['indicators'],'tracker':['tracker','series'],'history':['timeline','series'],'cases':['cases']}
    for name,keys in fields.items():
        d={key:global_data[key] for key in keys}
        if 'series' in d:
            selected='access' if name=='history' else 'metering'
            d['series']=[s for s in d['series'] if s['id']==selected]
        wanted=set()
        for records in d.values():
            for record in records:
                wanted.update(record.get('sourceIds',[]))
                if record.get('sourceId'): wanted.add(record['sourceId'])
                wanted.update(p.get('sourceId') for p in record.get('points',[]))
        if name=='tracker':
            evidence=read('data/tracker-evidence.json')
            wanted.update(m['source'] for x in evidence['milestones'].values() for m in x)
        d.update(asOf=global_data['asOf'],sources=[s for s in global_data['sources'] if s['id'] in wanted])
        write(DIST/'data'/'reading'/(name+'.json'),json.dumps(d,ensure_ascii=False,separators=(',',':'))+'\n')


def insert_gate(markup, module, label, before, target=''):
    marker='data-reader-module="'+module+'"'
    if marker in markup: return markup
    pattern=r'<script\b[^>]*\bsrc="'+re.escape(module)+r'"[^>]*></script>'
    if before not in markup: return markup
    markup=re.sub(pattern,'',markup)
    pos=markup.find(before)
    return markup[:pos]+control(label,module,target)+markup[pos:]


def review_calendar(edition):
    # The dynamic review note and this static calendar must agree on explicit
    # deadlines, calendar-month addition, leap years and unscheduled records.
    expression = """
      import fs from 'node:fs';
      import {reviewDetails, displayDate} from './dist/review-calendar.mjs';
      const edition=JSON.parse(fs.readFileSync('dist/data/global.json'));
      const checks=JSON.parse(fs.readFileSync('dist/data/editorial.json')).checks;
      const sources=new Map(edition.sources.map(s=>[s.id,s]));
      const rows=edition.indicators.map(row=>{
        const source=sources.get(row.sourceId);
        const review=reviewDetails(row,source,checks,edition.asOf);
        return {id:row.id,title:row.label,period:row.period,source:source?.title,
          sourceURL:source?.url,...review,
          reviewedLabel:displayDate(review.reviewed),dueLabel:displayDate(review.due)};
      });
      console.log(JSON.stringify(rows));
    """
    review=json.loads(subprocess.check_output(['node','--input-type=module','-e',expression],cwd=DIST.parent))
    def time(value,label):
        return '<time datetime="'+escaped(value)+'">'+escaped(label)+'</time>' if value else 'No review date recorded'
    lines=[]
    for row in sorted(review,key=lambda r:(not r['due'],r['due'],r['title'])):
        due=time(row['due'],row['dueLabel']) if row['due'] else 'On new evidence'
        note='<small> Latest source check failed.</small>' if row['failed'] else ''
        cells=[escaped(row['title']),escaped(row['period']),time(row['reviewed'],row['reviewedLabel']),
               due+'<br><small>'+escaped(row['schedule'])+'</small>'+note,
               link(row['source'] or 'Source unavailable',row['sourceURL'])]
        lines.append('<tr id="review-'+escaped(row['id'])+'">'+'<th scope="row">'+cells[0]+'</th>'+''.join('<td>'+v+'</td>' for v in cells[1:])+'</tr>')
    # Reuse the edition's public navigation and footer; the page is generated
    # after the shared shell so its timestamp and navigation follow the edition.
    shell=(DIST/'check.html').read_text()
    nav=re.search(r'<!--reader-nav-->.*?<!--/reader-nav-->',shell,re.S)
    foot=re.search(r'<!--reader-footer-->.*?<!--/reader-footer-->',shell,re.S)
    title='Indicator review calendar'
    deck='Find the next PowerLens check for each national electricity indicator, the period it describes and the publication behind it.'
    headers=''.join('<th scope="col">'+col+'</th>' for col in ['Indicator','Reporting period','Last reviewed','Next editorial check','Original publication'])
    body=('<main class="pl-wrap pl-page" id="content"><div class="pl-pagehead"><h1>'+title+'</h1><p class="pl-deck">'+deck+
           '</p></div><p>These are PowerLens review dates. Each publisher sets its own release timetable. Historical milestones without a fixed review cycle are checked when new evidence appears.</p>'+
           '<div class="pl-tablebox"><table class="pl-table"><caption>National indicators in the '+escaped(edition['asOf'])+' data edition</caption><thead><tr>'+headers+
           '</tr></thead><tbody>'+''.join(lines)+'</tbody></table></div><p>'+link('See the national indicators','/check.html')+' · '+link('Explore the underlying observations','/data.html')+'</p></main>')
    head=('<!doctype html><html lang="en-NG"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>'+title+
          ' | PowerLens Nigeria</title><meta name="description" content="'+deck+'"><meta property="og:title" content="'+title+'"><meta property="og:description" content="'+deck+
          '"><link rel="icon" href="/assets/mark.svg">'+APP_LINKS+'<link rel="stylesheet" href="/style.css"><link rel="stylesheet" href="/reader-edition.css"><script defer src="/shell.js"></script></head><body>')
    canonical=re.search(r'<link\b[^>]*rel="canonical"[^>]*href="([^"]+)"/?>',shell)
    if canonical:
        base=canonical[1].rsplit('/',1)[0]
        own=escaped(base+'/review-calendar.html')
        head=head.replace('</head>','<link rel="canonical" href="'+own+'"><meta property="og:url" content="'+own+'"><meta property="og:image" content="'+escaped(base+'/assets/grid-dark/meter.webp')+'"></head>')
    furniture=nav[0].replace(' aria-current="page"','') if nav else ''
    write(DIST/'review-calendar.html',head+furniture+body+(foot[0] if foot else '')+'</body></html>')
    return {row['id']:row for row in review}


def indicator_check_links(markup, review):
    markup=re.sub(r'<!--next-review:[a-z0-9-]+-->.*?<!--/next-review-->', '',markup,flags=re.S)
    def append(match):
        id=match[1]
        row=review.get(id)
        if not row: return match[0]
        label='Next check '+row['dueLabel'] if row['due'] else 'Review on new evidence'
        return match[0]+'<!--next-review:'+escaped(id)+'--><p class="pl-source">'+link(label,'/review-calendar.html#review-'+id)+'</p><!--/next-review-->'
    return re.sub(r'<details\b[^>]*\bdata-review-indicator="([^"]+)"[^>]*>.*?</details>',append,markup,flags=re.S)


def rebuild():
    g=read('data/global.json');reg=index_by(g['sources']);slices(g)
    reviews=review_calendar(g)
    historic=''.join(section(x['title'],para(str(x['year'])+' · '+x['administration'])+para(x['summary'])+sources(x['sourceIds'],reg)) for x in g['timeline'])
    monitor=''.join(section(x['title'],para(x['summary'])+para(' · '.join([x['status'],x['owner'],x['latest'],x['deadline']]))+sources(x['sourceIds'],reg)+'<p>'+link('Open the dated record','/monitor-ledger.html#'+x['id'])+'</p>') for x in g['tracker'])
    observed=''.join(section(x['label'],para(str(x['value'])+' '+x['unit']+' · '+x['period']+' · '+x['geography'])+para(x['definition'])+para('Reviewed '+x['updated'])+sources([x['sourceId']],reg)) for x in g['indicators'])
    cases=''.join(section(x['country']+' · '+x['title'],para(x['lesson'])+para(x['tradeoff'])+sources(x['sourceIds'],reg)) for x in g['cases'])
    bp=read('data/blueprint.json');sr=index_by(bp['sources'])
    solutions=''.join(section(s['title'],para(s['where'])+para(s['benefit'])+para(s['tradeoff'])+para(s['gate'])+para(s['finance'])+para(s['timing'])+sources(s['sources'],sr)) for s in bp['solutions'])
    blueprint=''.join(section(s['title'],para(s['period'])+para(s['action'])+para(s['owner'])+para(s['cost'])+para(s['funding'])+para(s['dependencies'])+para(s['kpi'])+sources(s['sources'],sr)) for s in bp['phases'])
    blueprint+=''.join(details(s['title']+' · '+s['verdict'],para(s['detail'])+sources(s['sources'],sr)) for s in bp['findings'])
    future=rows(['Pathway','Year','Central net supply (TWh)','Low (TWh)','High (TWh)','Assumption'],[[escaped(s[k]) for k in ('name','year','netTWh','lowTWh','highTWh','note')] for s in bp['scenarios']], 'Estimated net electricity supply by pathway and year (TWh)')
    fallback={'history':historic,'tracker':monitor,'library':reading_library(),'data':'<h2>Observation tables</h2>'+chart_tables()+'<h2>National observations</h2>'+observed,'cases':cases,'blueprint':blueprint,'solutions':solutions,'future':future}
    directory=atlas_directory()
    media=read('media/editions.json')['episodes']
    register_meta=read('data/evidence-editions/current.json')
    register=read('data/evidence-editions/'+register_meta['edition']+'.json')
    registry_groups=defaultdict(list)
    archive_index=DIST/'data/source-archives/index.json'
    copies=json.loads(archive_index.read_text())['sources'] if archive_index.exists() else {}
    for v in register:
        source=v.get('source_url','')
        citation=link(v.get('publisher') or 'Original source',source) if source else 'Source unavailable'
        archived=copies.get((source or '').split('#')[0],{})
        if archived.get('archive_status')=='reachable' and archived.get('url'):
            citation+=' · '+link(archived.get('label') or 'Archived copy',archived['url'])
        registry_groups[v['product']].append(escaped(v['title'])+' · '+escaped(v['period'])+para(v.get('detail'))+citation)
    for path in sorted(DIST.rglob('*.html')):
        if 'server' in path.parts or '.openai' in path.parts: continue
        src=path.read_text();name=path.relative_to(DIST).as_posix().removesuffix('.html')
        if name in ('atlas-compare', 'night-lights'):
            atlas_section = 'compare' if name == 'atlas-compare' else 'night'
            src = re.sub(r'<nav class="atlas-view-nav"[^>]*>.*?</nav>', lambda _: atlas_nav(atlas_section),
                         src, count=1, flags=re.S)
        if name in ('atlas', 'atlas-compare', 'night-lights', 'atlas-coverage', 'regulators') or name.startswith(('states/', 'distributors/')):
            if 'src="/atlas-navigation.js"' not in src:
                src = src.replace('</head>', '<script defer src="/atlas-navigation.js"></script></head>', 1)
        if name in ('index','check'): src=indicator_check_links(src,reviews)
        if name=='library':
            src=library_shell(src,fallback[name])
        elif name in fallback:
            src=edit_element(src,'results',fallback[name])
        if name=='data':
            src=insert_gate(src,'/explore.js','Explore interactive charts','<div id="controls"')
        elif name in ('atlas','atlas-compare'):
            module='/atlas.js'
            if name == 'atlas':
                src = apply_atlas_feature(src)
            if name=='atlas-compare':
                src=apply_comparison_picker(src)
                src=re.sub(r'<script\b[^>]*src="/atlas-finding.mjs"[^>]*></script>','',src)
            if 'id="atlas-reading"' not in src:
                reading_table=details('Survey table for all states and the FCT',directory)
                if name=='atlas-compare':
                    src=src.replace('<section class="atlas-methods"', '<section id="atlas-reading">'+reading_table+'</section><section class="atlas-methods"',1)
                else:
                    anchor=re.search(r'<section\b[^>]*id="workspace"',src)
                    if anchor:
                        box='<section id="atlas-reading"><img class="reader-map-poster" src="/data/atlas-preview.svg" width="675" height="520" alt="Map of Nigeria’s states and the Federal Capital Territory">'+reading_table+'</section>'
                        src=src[:anchor.start()]+box+src[anchor.start():]
            src=src.replace('<table class="pl-table"><thead><tr><th scope="col">Jurisdiction', '<table class="pl-table" aria-label="2021 household electricity survey by state"><thead><tr><th scope="col">Jurisdiction')
            if name=='atlas-compare':
                src=src.replace('data-reader-target="workspace">Show comparison</button>', 'data-reader-target="workspace">Explore the map and more indicators</button>')
                src=insert_gate(src,module,'Explore the map and more indicators','<section id="workspace"','workspace')
            else:
                src=insert_gate(src,module,'Open the interactive map','<section id="atlas-reading"','workspace')
            src=re.sub(r'(<section\b[^>]*id="workspace")(?![^>]*data-reader-deferred)',r'\1 hidden data-reader-deferred',src)
            if name=='atlas-compare':
                src=re.sub(r'(<section\b[^>]*\bid="(?:share-finding|compare)")(?=[^>]*>)(?![^>]*data-reader-companion)',r'\1 hidden data-reader-companion="workspace"',src)
            src=src.replace('Loading layers…','Choose a layer').replace('Loading states…','Choose a state').replace('Loading measures…','Choose a measure').replace('Loading the state profile…','Select a state to read its electricity profile.')
            src=edit_element(src,'source-notes',listing(link(s['title'],s['url'])+' · '+escaped(s.get('period')) for s in read('data/atlas-states.json')['sources']))
        elif name=='night-lights':
            if 'id="night-image-preview"' not in src:
                src=src.replace('<div class="nl-workspace">','<figure id="night-image-preview"><img src="/data/atlas-night-2016.png" width="487" height="375" alt="NASA night lights over Nigeria in 2016"><figcaption>NASA Black Marble composite, 2016. Open the viewer to compare the same crop in 2012.</figcaption></figure><div class="nl-workspace" id="night-workspace" hidden data-reader-deferred>')
                src=src.replace('<image href="/data/atlas-night-','<image data-reader-src="/data/atlas-night-')
            src=insert_gate(src,'/night-lights.mjs','Compare the satellite images','<figure id="night-image-preview"','night-workspace')
        elif name=='hydropower':
            src=insert_gate(src,'/history/hydropower.mjs','Explore the 3D hydro station','<div class="hyd-stage"')
        elif name=='media':
            src=edit_element(src,'published-media',listing(link(ep['title'],ep['path'])+para(ep['summary']) for ep in media))
        elif name=='chart':
            tables='<h2>Current published observation tables</h2>'+chart_tables()
            src,count=re.subn(r'<h2>Current published observation tables</h2>.*?(?=<noscript>)',lambda _: tables,src,count=1,flags=re.S)
            if not count:
                src=src.replace('<p>Loading observations…</p>',tables)
        elif name=='evidence-register':
            src=edit_element(src,'records',''.join(details(k+' ('+str(len(v))+')',listing(v)) for k,v in sorted(registry_groups.items())))
            src=edit_element(src,'result-count',escaped(str(len(register))+' records in the current edition'))
        if name in OFFLINE_TOOLS and 'id="reader-offline"' not in src:
            src=src.replace('</main>','<p id="reader-offline" class="pl-source" role="status"></p></main>',1)
        if 'src="/theme-init.js"' not in src:
            src=src.replace('</head>','<script src="/theme-init.js"></script></head>',1)
        if 'src="/reader-display.js"' not in src:
            src=src.replace('</head>','<link rel="stylesheet" href="/reader-display.css"><script src="/reader-display.js" defer></script></head>',1)
        if 'data-theme-switch' not in src:
            widget='<button type="button" class="reader-theme" data-theme-switch hidden>Light theme</button>'
            if '</footer>' in src: src=src.replace('</footer>',widget+'</footer>',1)
            else: src=src.replace('</body>','<div class="reader-theme-wrap">'+widget+'</div></body>',1)
        write(path,src)


if __name__=='__main__':
    rebuild()
    subprocess.run([sys.executable,str(Path(__file__).with_name('check-reading-budgets.py')),'--offline'],check=True)
