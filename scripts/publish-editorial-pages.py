"""Build reader research, About indexes, editorial method lines and public reply status."""
import json
import re
from html import escape
from pathlib import Path
from monitor_replies import read_log, reply_html

ROOT = Path(__file__).resolve().parents[1]
DIST = ROOT / "dist"
DATA = DIST / "data"

def anchor(text, path):
    return f'<a href="{escape(path,quote=True)}">{escape(text)}</a>'

def write_page(path, heading, summary, body, parent=True, extra=""):
    target=DIST / path
    target.parent.mkdir(parents=True,exist_ok=True)
    breadcrumb = anchor("About PowerLens","/about.html") if parent else anchor("PowerLens Nigeria","/")
    target.write_text('<!doctype html><html lang="en-NG"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">'+
        '<title>'+escape(heading)+' | PowerLens Nigeria</title><meta name="description" content="'+escape(summary,quote=True)+'">'+
        '<link rel="stylesheet" href="/style.css"><link rel="icon" href="/assets/mark.svg"><script defer src="/shell.js"></script>'+extra+'</head>'+
        '<body><main id="content" class="pl-article"><p>'+breadcrumb+'</p><h1>'+escape(heading)+'</h1><p class="pl-deck">'+escape(summary)+'</p>'+body+'</main></body></html>')

def list_entries(items):
    return '<ul>'+''.join('<li>'+anchor(r['title'],r['url'])+'</li>' for r in items)+'</ul>'

def is_internal(item):
    return item['topic'] in ('Editorial standards','Governance and media','Product and design','Edition and delivery','Data methods')

def reading_lists():
    records=json.loads((DATA / 'catalogue.json').read_text())['records']
    reports=[r for r in records if r['url'].startswith('/reports/') and (r['url'].endswith('.html') or r['type']=='Downloadable edition')]
    front=[r for r in reports if not is_internal(r)]
    desk=[r for r in reports if is_internal(r) and 'brand-and-naming' not in r['url']]
    slugify = lambda s: 'reports-' + re.sub(r'[^a-z0-9]+', '-', s.lower()).strip('-')
    groups = list(dict.fromkeys(x['topic'] for x in front))
    jump_items = [('reports-start', 'Start with a reader question')] + [(slugify(g), g) for g in groups]
    jump_nav = '<nav class="reports-jump-pills" aria-label="Research sections">' + ''.join(
        f'<a href="#{gid}">{escape(lbl)}</a>' for gid, lbl in jump_items
    ) + '</nav>'
    filter_bar = (
        '<div class="reports-filter-bar" id="reports-filter-bar" hidden>'
        '<label for="reports-search">Filter research documents<input type="search" id="reports-search" placeholder="e.g. blueprint, tariff, human impact, Zungeru, international" autocomplete="off"></label>'
        '<p id="reports-count" class="pl-source" role="status" aria-live="polite"></p></div>'
    )
    body = jump_nav + filter_bar
    body += '<section id="reports-start" data-report-group><h2>Start with a reader question</h2><ul>'+''.join('<li>'+anchor(t,u)+'</li>' for t,u in [
      ('Why do the lights go out?','/investigation.html'),('Bills fell. Cash collections rose.','/intelligence/2026-q2.html'),
      ('Which mini-grid grant reached Bayelsa?','/bayelsa-grant.html'),('What changed in the official figures?','/figure-revisions.html'),
      ('Zungeru across three presidencies','/history/zungeru.html'),('Six Months After the Ribbon','/after-the-ribbon.html'),('Which electricity reforms worked in other countries?','/cases.html')])+'</ul></section>'
    for group in groups:
        body+='<section id="'+slugify(group)+'" data-report-group><h2>'+escape(group)+'</h2>'+list_entries([x for x in front if x['topic']==group])+'</section>'
    write_page('reports/index.html','Research','Read the documents, data and methods behind Nigeria’s electricity system.',body,False,extra='<script defer src="/reports-filter.js"></script>')
    internal='<p>'+anchor('Current public edition and change log','/changes.html')+' · '+anchor('Planned field reporting and recordings','/about/working-on.html')+'</p>'
    for group in dict.fromkeys(x['topic'] for x in desk):
        internal+='<h2>'+escape(group)+'</h2>'+list_entries([x for x in desk if x['topic']==group])
    write_page('about/building.html','How we are building PowerLens','Read the standards, design notes and operating documents. Draft proposals retain their original status.',internal)
    return front

def plans():
    body='<section id="gudu"><h2>Gudu Market electricity study</h2><p><strong>Planned study.</strong> The proposed diary follows five Abuja traders for seven days. The field workbook is ready. Recruitment, observation and participant review have yet to take place.</p>'+anchor('Study plan and field workbook','/about/gudu-study.html')+'</section>'
    body+='<section id="oloibiri"><h2>Electricity service in Oloibiri</h2><p><strong>Public documents reviewed.</strong> Two reported commissioning dates lead to different six-month checkpoints. Operator records, dated bills and first-hand interviews are outstanding.</p>'+anchor('Read the document trace','/after-the-ribbon.html')+' · '+anchor('Open the field worksheet','/about/oloibiri-worksheet.html')+'</section>'
    body+='<section id="bayelsa-method"><h2>Why start the project traces in Bayelsa?</h2><p>The promise tracker contains six Bayelsa-specific records and a six-state award that includes Bayelsa. The material lets readers follow distinct stages, from an award or registration to a named site. The Oloibiri trace adds a dated commissioning claim and later reports that can be compared. These sites provide a documented starting point; they do not measure typical service across the state.</p>'+anchor('Follow the Bayelsa project trace','/bayelsa-grant.html')+'</section>'
    body+='<section id="gudu-film"><h2>Proposed Gudu Market film</h2><p><strong>Commissioning concept.</strong> This separate film would follow three consenting businesses. Recruitment and recording have yet to begin.</p></section><h2>Podcast proposals</h2><p>These concepts have no confirmed guests, recordings or release dates. '+anchor('Find published recordings in Media','/media.html')+'.</p>'
    for ep in json.loads((DATA/'media.json').read_text())['episodes']:
        body+='<details><summary>'+escape(ep['title'])+'</summary><p>'+escape(ep['question'])+'</p><p>'+escape(ep['format'])+' · '+escape(ep['status'])+'</p></details>'
    write_page('about/working-on.html','What we are working on','Reporting plans, their current status and the evidence each project still needs.',body)
    sheet=(ROOT/'editorial/fieldwork/oloibiri-worksheet.html').read_text()
    write_page('about/oloibiri-worksheet.html','Oloibiri field worksheet','Record observations only after arranging access and permission. Private entries stay on the device.',sheet,extra='<link rel="stylesheet" href="/after-the-ribbon.css"><script type="module" src="/after-the-ribbon.mjs"></script>')

def classify(path,kind,method,trace=None,log=None):
    p=DIST / path.lstrip("/")
    if not p.is_file(): raise ValueError('Missing editorial page: '+str(p))
    s=p.read_text()
    stamp='<!--editorial-method--><p class="pl-metadata"><strong>'+escape(kind)+'</strong> · '+escape(method)+'</p><!--/editorial-method-->'
    s=re.sub(r'<!--editorial-method-->.*?<!--/editorial-method-->','',s,flags=re.S)
    s,count=re.subn(r'</h1>',lambda m:m[0]+stamp,s,count=1,flags=re.I)
    if count!=1: raise ValueError('Editorial page has no headline: '+str(p))
    if trace:
        s=re.sub(r'<!--editorial-replies-->.*?<!--/editorial-replies-->','',s,flags=re.S)
        # Bayelsa uses the same reply log in its Monitor generator.
        if trace!="bayelsa-grant":
            s=s.replace('</main>', '<!--editorial-replies-->'+reply_html(trace,log)+'<!--/editorial-replies--></main>',1)
    p.write_text(s)

def publish():
    work=reading_lists()
    plans()
    log=read_log()
    for path,kind,method,trace in [
        ('investigation.html','Explainer','PowerLens compared published grid, commercial and access records. The cold store is an illustrative example.',None),
        ('intelligence/2026-q2.html','Data brief','Calculated from NERC quarterly tables for the eleven reporting distributors.',None),
        ('figure-revisions.html','Data brief','Compares published NERC tables for the same measures and reporting periods.',None),
        ('bayelsa-grant.html','Trace','Compares lender, award, registration and project records. PowerLens has not visited the sites for this trace.','bayelsa-grant'),
        ('after-the-ribbon.html','Trace','Compares public commissioning announcements, registration, operator updates and published reporting. No PowerLens interviews or site visit.','oloibiri'),
        ('history/zungeru.html','Trace','Links construction, concession and first grid export to separate public records.','zungeru'),
        ('night-lights.html','Explainer','Compares NASA night-light observations from 2012 and 2016. Lighting is an indirect signal of activity.',None),
        ('media.html','Data brief','Published film and audio use NERC’s monthly metering records and synthetic narration.',None),
        ('media/metering-rollout.html','Data brief','The film and audio compare NERC’s September and October 2026 metering tables. Narration is synthetic.',None),
    ]:
        classify(path,kind,method,trace,log)
    for r in work:
        if r['url'].endswith('.html'):
            classify(r['url'],'Explainer','PowerLens summarised published records and documented the assumptions and limits in the text.')
    for p in (DIST/'history').glob('*.html'):
        if p.name!='zungeru.html':classify('history/'+p.name,'Explainer','Dated public documents are arranged by administration; later outcomes retain their own dates.')

if __name__ == '__main__':
    publish()
