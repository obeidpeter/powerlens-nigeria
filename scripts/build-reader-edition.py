"""Build the task pages and common, script-independent navigation for PowerLens."""
from html import escape, unescape
from pathlib import Path
from datetime import date
import json
import re

from offline_tools import APP_LINKS, OFFLINE_TOOLS
from reuse_pages import dictionary_body, dictionary_head, feed_links, follow_body, licence_statement

ROOT = Path(__file__).resolve().parents[1]
DIST = ROOT / 'dist'
EDITION_HISTORY = json.loads((ROOT / 'release/edition-history.json').read_text())['editions']
CURRENT_EDITION = EDITION_HISTORY[0]
EDITION_ISO = CURRENT_EDITION['sourceRevisionDate']
EDITION_DAY = date.fromisoformat(EDITION_ISO)
EDITION_DATE = f"{EDITION_DAY.day} {EDITION_DAY:%B %Y}"
EDITION_LABEL = f"Public edition {CURRENT_EDITION['edition']}"

MAIN = [('Learn','/learn.html'),('State atlas','/atlas.html'),('Tools','/tools.html'),('Numbers','/check.html'),('Promises','/monitor-ledger.html'),('Media','/media.html')]
# Current location uses the same six destinations on wide and narrow screens.
SECTION_ROUTES = {
    '/learn.html': {'/investigation.html', '/stories.html', '/history.html', '/street-mystery.html', '/hydropower.html',
                    '/blueprint.html', '/cases.html', '/future.html', '/gudu-diary.html', '/gudu-report.html'},
    '/atlas.html': {'/atlas-compare.html', '/night-lights.html', '/atlas-coverage.html', '/regulators.html', '/state-markets.html'},
    '/tools.html': {'/models.html', '/market.html', '/market-power-options.html', '/solutions.html', '/shared-meter.html',
                    '/before-you-rent.html','/solar-quotes.html','/cost-per-sale.html','/complaint-record.html','/gudu-week.html',
                    '/receipt-check.html','/service-window.html','/supply-diary.html','/estimated-bill.html',
                    '/feeder-finder.html','/get-a-meter.html','/household-power.html',
                    '/disconnection-check.html','/meter-trouble.html','/my-records.html'},
    '/check.html': {'/headlines.html','/chart.html','/data.html','/intelligence.html','/figure-revisions.html',
                    '/evidence-register.html','/review-calendar.html','/source-archive-coverage.html','/grid-disturbances.html','/money-flow.html',
                    '/data-dictionary.html'},
    '/monitor-ledger.html': {'/tracker.html','/after-the-ribbon.html','/bayelsa-grant.html','/reform-effects.html','/right-of-reply.html'},
}
SECTION_PREFIXES = (('/states/','/atlas.html'),('/distributors/','/atlas.html'),('/media/','/media.html'),
                    ('/history/','/learn.html'),('/stories/','/learn.html'),('/intelligence/','/check.html'),
                    ('/reports/','/check.html'))

def section_for(route):
    for section, children in SECTION_ROUTES.items():
        if route in children:
            return section
    return next((section for prefix, section in SECTION_PREFIXES if route.startswith(prefix)), None)

FOOT = [('About','/about.html'),('Contact','/contact.html'),('Corrections','/corrections.html'),('Privacy','/privacy.html'),('Licence and credits','/licence.html'),('How we use AI','/how-we-use-ai.html'),('Funding','/funding.html'),('What changed','/changes.html'),('Follow and reuse','/follow.html')]
FEATURE_PAGES = {
    '/receipt-check.html', '/service-window.html', '/atlas.html',
    '/evidence-register.html', '/history/zungeru.html', '/media/metering-rollout.html',
}
TOOLS = [('Check your prepaid electricity receipt','/receipt-check.html','Trace your payment, deductions and electricity units. The built-in tariff lookup covers the 11 distribution companies wherever NERC’s tariff order names the state.'),
         ('Plan power for my shop','/service-window.html','Compare supply options for your equipment and working hours.'),
         ('Split a shared-meter bill','/shared-meter.html','Show each household its share and explain any unassigned amount.'),
         ('Before you rent','/before-you-rent.html','Compare meter access and backup charges at two properties.'),
         ('Compare solar quotes','/solar-quotes.html','Check usable storage and continuous output against a working shift.'),
         ('Calculate electricity cost per sale','/cost-per-sale.html','Divide the electricity cost of your shift by the number of goods or services sold.'),
         ('Compare market power options','/market-power-options.html','Compare grid, generator and solar supply against a market’s hourly demand and running costs.'),
         ('Find my electricity regulator','/regulators.html','Find the supplier and complaints route for your location.'),
         ('Prepare an electricity complaint','/complaint-record.html','Keep a printable record of your disputed bill, complaint reference, replies and local escalation route.'),
         ('Am I getting my band’s hours?','/supply-diary.html','Log when the light comes and goes. Compare each day and week with the hours your tariff band promises.'),
         ('Check an estimated bill','/estimated-bill.html','No meter? Compare the units on your bill with the monthly cap set for your feeder.'),
         ('Find my feeder, cap and tariff','/feeder-finder.html','Search across all 11 distributors to see your unmetered cap, Band A–E prices, and federal vs. state regulator rates.'),
         ('How to get a meter (MAP & MAF check)','/get-a-meter.html','Check free MAF eligibility, MAP price deregulation rules, and the 10-working-day installation countdown.'),
         ('Generator vs. solar household check','/household-power.html','Pick Nigerian household appliances, check motor startup surge warnings against inverter ratings, and test local fuel prices.'),
         ('Was my disconnection unlawful?','/disconnection-check.html','Check 10-working-day written notice, active bill-dispute protection, shared-transformer disconnection bans and the 48-hour reconnection rule.'),
         ('Prepaid meter trouble & debt check','/meter-trouble.html','Zero-PII diagnostic for rejected tokens, tamper lockouts, previous-tenant arrears, faulty meters and unused credit transfer.'),
         ('My saved records (Local backup vault)','/my-records.html','Export, restore or clear all PowerLens complaint cases, supply diaries and checklists stored locally on this phone.')]
# The homepage still features a short selection. The directory groups the full set by task.
TOOL_GROUPS = [
    ('Bills and household costs', [
        TOOLS[0], TOOLS[10], TOOLS[11], TOOLS[13], TOOLS[2], TOOLS[3],
        ('Estimate household power costs','/models.html?model=household','Compare annual costs for the same electricity use on grid, petrol, diesel, solar or a mix.'),
    ]),
    ('Shops and markets', [
        TOOLS[1], TOOLS[5], TOOLS[4], TOOLS[6],
        ('Estimate the cost of business outages','/models.html?model=sme','Use working hours, backup receipts and lost trading income to assess a proposed upgrade.'),
    ]),
    ('Supply, meters, complaints and customer support', [TOOLS[9], TOOLS[12], TOOLS[14], TOOLS[15], TOOLS[7], TOOLS[8], TOOLS[16]]),
    ('Energy and policy scenarios', [
        ('Follow the Naira: money, energy & subsidy flows','/money-flow.html','Trace six quarters of verified NERC energy, billing, collection, NBET/MO and federal tariff-shortfall flows, or test metering, loss and tariff levers in the Policy Sandbox.'),
        ('Test a tariff or subsidy','/models.html?model=tariff','See how discounted electricity units change a household bill and public funding.'),
        ('Compare power plant output','/models.html?model=generation','Change the mix of gas, hydro and solar capacity to estimate annual energy.'),
        ('Test electricity market reforms','/models.html?model=reform','See how supply, metering and collections affect unpaid costs.'),
        ('Estimate a solar investment','/models.html?model=solar','Estimate equipment capacity, installation cost and the value of the power replaced.'),
        ('Plan a state electricity project','/models.html?model=state','Compare projected demand, delivery and funding for an example project.'),
    ]),
]
def links(pairs, path=''):
    return ''.join('<a href="'+url+'"'+(' aria-current="page"' if url==path else '')+'>'+escape(name)+'</a>' for name,url in pairs)
def page(file, title, lead, body, head=''):
    text=f'''<!doctype html><html lang="en-NG"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>{escape(title)} | PowerLens Nigeria</title><meta name="description" content="{escape(lead,quote=True)}"><link rel="icon" href="/assets/mark.svg"><link rel="stylesheet" href="/style.css"><script defer src="/shell.js"></script>{head}</head><body><main id="content" class="pl-wrap pl-page"><div class="pl-pagehead"><h1>{escape(title)}</h1><p class="pl-deck">{escape(lead)}</p></div>{body}</main></body></html>'''
    (DIST/file).write_text(text, encoding='utf-8', newline='\n')
def article(file,title,lead,body,head=''):
    page(file,title,lead,'<div class="pl-story">'+body+'</div>',head)
def section(title,body):
    return '<section><h2>'+escape(title)+'</h2>'+body+'</section>'
OFFLINE_ROUTES = {'/'+name+'.html' for name in OFFLINE_TOOLS}
MULTILINGUAL_ROUTES = {
    '/receipt-check.html', '/estimated-bill.html', '/supply-diary.html', '/complaint-record.html',
    '/feeder-finder.html', '/get-a-meter.html', '/household-power.html',
    '/disconnection-check.html', '/meter-trouble.html', '/money-flow.html',
    '/shared-meter.html', '/before-you-rent.html', '/service-window.html',
    '/cost-per-sale.html', '/solar-quotes.html',
}
def cards(options, mark_offline=False):
    def badges(url):
        if not mark_offline:
            return ''
        parts = []
        if url in OFFLINE_ROUTES:
            parts.append('<p class="reader-offline-note">Offline ready</p>')
        if url in MULTILINGUAL_ROUTES:
            parts.append('<p class="reader-badge reader-badge-lang">Pidgin · HA · YO · IG</p>')
        return ''.join(parts)
    return '<div class="reader-task-grid">'+''.join(
        f'<article><h3><a href="{url}">{escape(label)}</a></h3><p>{escape(detail)}</p>{badges(url)}</article>'
        for label,url,detail in options
    )+'</div>'
def home():
    path=DIST/'index.html';text=path.read_text()
    text = text.replace('<meta name="theme-color" content="#173f34">', '<meta name="theme-color" content="#07111f">')
    headline = '<h1 class="lead-headline"><a href="/investigation.html">Why do the <span>lights go</span> out?</a></h1>'
    text = re.sub(r'(<div class="grid-lead-copy">)\s*<h1 class="lead-headline">.*?</h1>', lambda m: m[1] + headline, text, count=1, flags=re.S)
    actions = [('Read the explainer', '/investigation.html')]
    text = text.replace('Trace Nigeria’s electricity from the power station to the socket.',
                        'Follow electricity from the power station to your socket and see where supply breaks down.')
    text = text.replace('>State atlas</strong>', '>Open the state map</strong>').replace('>Electricity costs</strong>', '>Compare power costs</strong>').replace('>Monitor</strong>', '>Track electricity promises</strong>')
    text = re.sub(r'<a href="/atlas.html"><strong>(?:Find my state|Open the state map)</strong>', '<a href="/atlas.html#national-map"><strong>Open the state map</strong>', text)
    text = text.replace('<a href="/states/">Find my state</a>', '<a href="/states/">Browse state profiles</a>')
    text = text.replace('href="/learn.html?lesson=money"', 'href="/money-flow.html"')
    text = text.replace(
        'NERC · September 2026. Trace the value of energy received, billed and collected.',
        'Trace verified NERC energy, billing, collection, NBET/MO and federal tariff-shortfall flows, or test reforms in the Policy Sandbox.'
    )
    hero = '<div class="pl-actions reader-actions">' + links(actions) + '</div>'
    text=re.sub(r'(<div class="grid-lead-copy">.*?)<div class="pl-actions[^"]*">.*?</div>',lambda m:m[1]+hero,text,count=1,flags=re.S)
    extras = (
        '<section class="pl-section" aria-label="Household and business tools">'
        '<div class="pl-sechead"><h2>Tools for your electricity</h2><a class="pl-textlink" href="/tools.html">Browse all tools →</a></div>'
        + cards([TOOLS[11], TOOLS[10], TOOLS[14], TOOLS[12], TOOLS[13], TOOLS[1]], mark_offline=True)
        + '</section>'
    )
    text=re.sub(r'<section (?:class="market-discovery"[^>]*|class="pl-section" aria-label="Household and business tools")>.*?</section>',lambda _:extras,text,count=1,flags=re.S)
    text = text.replace('Check an Abuja prepaid receipt line by line.', 'Trace a prepaid purchase line by line. Check the approved rate for your distribution company where NERC’s tariff order names your state.')
    text=text.replace('/models.html?model=sme','/cost-per-sale.html')
    products = re.search(r'<section class="flagship-section"[^>]*>.*?</section>',text,flags=re.S)
    indicators_at = text.find('<section class="pl-strip" aria-label="National indicators">')
    if products and 0 <= indicators_at < products.start():
        without_products = text[:products.start()] + text[products.end():]
        text = without_products[:indicators_at] + products[0] + '\n' + without_products[indicators_at:]
    if 'reader-image-credit' not in text:
        text=text.replace('<nav class="grid-shortcuts"', '<p class="reader-image-credit">Editorial illustration of the transmission network at dusk.</p><nav class="grid-shortcuts"',1)
    if 'reader-card-credit' not in text:
        text=re.sub(r'(<img class="flagship-cover"[^>]*>)',lambda m:m[1]+'<small class="reader-card-credit">'+('Cartographic illustration · OCHA / OSGOF' if 'atlas-card' in m[1] else 'Editorial illustration')+'</small>',text)
    path.write_text(text, encoding='utf-8', newline='\n')
    return re.search(r'<section class="pl-strip" aria-label="National indicators">.*?</section>',text,flags=re.S)[0]
def phone_box():
    """Offer the offline copies and the home-screen install. /tools-install.mjs shows it where it can work."""
    pages=' '.join(sorted(OFFLINE_ROUTES))
    return ('<section id="tools-phone" class="reader-phone" hidden data-offline-pages="'+pages+'"><h2>Keep the tools on your phone</h2>'
            '<p>Save the tools once while you have a connection. After that they open without data. What you enter stays on this phone.</p>'
            '<p class="reader-phone-actions"><button type="button" id="tools-keep">Save every tool for offline use</button>'
            '<button type="button" id="tools-install" hidden>Add PowerLens to the home screen</button></p>'
            '<p id="tools-ios" hidden>On an iPhone or iPad, open the Share menu in Safari and choose Add to Home Screen.</p>'
            '<p id="tools-phone-status" class="pl-source" role="status"></p></section>')
def catalogue(indicators):
    triage_items = [
        ('My light was cut off', '/disconnection-check.html', 'Notice, dispute & 48h reconnection rules'),
        ('Token rejected / meter fault', '/meter-trouble.html', 'Tamper, tenant debt & STS rollover'),
        ('Crazy estimated bill', '/estimated-bill.html', 'Check NERC’s monthly kWh cap'),
        ('Band A hours too low', '/supply-diary.html', 'Log hours & 7-day downgrade trigger'),
        ('I want a meter (MAP / MAF)', '/get-a-meter.html', 'Free MAF check & 10-day timeline'),
        ('Find my feeder & tariff', '/feeder-finder.html', 'All 11 DisCos & state regulators'),
    ]
    triage = (
        '<section class="tools-triage" aria-labelledby="tools-triage-heading">'
        '<h2 id="tools-triage-heading">Start from your situation</h2>'
        '<div class="tools-triage-grid">'
        + ''.join(
            f'<a href="{href}"><strong>{escape(label)}</strong><span>{escape(hint)}</span></a>'
            for label, href, hint in triage_items
        )
        + '</div></section>'
    )
    group_ids = ['tools-bills', 'tools-shops', 'tools-rights', 'tools-policy']
    jump_nav = (
        '<nav class="tools-jump-pills" aria-label="Tool categories">'
        + ''.join(
            f'<a href="#{gid}">{escape(title)} <span>({len(items)})</span></a>'
            for gid, (title, items) in zip(group_ids, TOOL_GROUPS)
        )
        + '</nav>'
        + '<div class="tools-filter-bar" id="tools-filter-bar" hidden>'
        + '<label for="tools-search">Filter tools<input type="search" id="tools-search" placeholder="Search by need (e.g. feeder, bill, meter, solar, disconnection, naira)" autocomplete="off"></label>'
        + '<button type="button" id="tools-search-clear" hidden>Clear</button>'
        + '<p id="tools-match-count" class="reader-note" role="status" aria-live="polite"></p>'
        + '</div>'
    )
    groups = ''.join(
        f'<section id="{gid}" data-tool-group><h2>{escape(title)}</h2>{cards(items, mark_offline=True)}</section>'
        for gid, (title, items) in zip(group_ids, TOOL_GROUPS)
    )
    page('tools.html','Electricity tools','Check a bill, log your supply, compare power costs or test an energy decision.',triage+phone_box()+jump_nav+groups,
         head='<script type="module" src="/tools-install.mjs"></script>')
    records=json.loads((DIST/'data/monitor-ledger.json').read_text())['records']
    promise_list='<ul class="reader-records">'+''.join(f'<li><a href="/monitor-ledger.html#{escape(r["id"])}">{escape(r["title"])}</a> · {escape(r["geography"])}</li>' for r in records)+'</ul>'
    search='<form action="/library.html" class="reader-search"><label for="research-query">Find a figure, source or promise</label><div><input id="research-query" name="q" type="search" placeholder="Try metering or Abuja"><button type="submit">Search</button></div></form>'
    ledgers = section('Money flows, reliability and institutional accountability',
                      '<ul class="reader-records"><li><a href="/money-flow.html">Follow the Naira: electricity money, energy &amp; subsidy flow explorer</a> · Six NERC quarters (2025 Q1–2026 Q2), all 11 DisCos and What-If Policy Sandbox</li>'
                      '<li><a href="/grid-disturbances.html">National grid disturbance &amp; collapse ledger</a> · NERC quarterly reports, 2025 to Q2 2026</li>'
                      '<li><a href="/state-markets.html">State electricity market transition tracker</a> · 36 states &amp; FCT post-Electricity Act 2023 milestones</li>'
                      '<li><a href="/right-of-reply.html">Right-of-reply tracker</a> · 18 electricity institutions questioned across Monitor and investigations</li></ul>')
    page('check.html','Check a number or a promise','See the reporting period, follow the original source and check what has happened since a commitment was made.',search+indicators+ledgers+section('Promise tracker','<p><a href="/monitor-ledger.html">Open the tracker and its evidence</a></p>'+promise_list))
def information():
    article('privacy.html','Privacy','What happens to information you enter into PowerLens.',section('Calculators and diaries','<p>The bill, feeder, meter, surge and shift calculations run in your browser. A shared result includes the text you choose to copy, print or send. The rental checklist saves on this device when you select Save. Your light or dark theme choice and Nigerian Pidgin guide preference also stay on this device. On supported browsers, the offline cache stores tool pages and their calculation code. Saving every tool from the tools page also keeps the date of the last save on this device. The <a href="/supply-diary.html">supply diary</a> saves each entry on this device as you make it. It has backup, restore and delete controls, and it sends nothing to PowerLens or your distributor. The field diary stores entries locally and provides export and deletion controls. A link between tools can include the selected state, supplier, feeder, load or shift. Check a link before sharing it.</p>')+section('Electricity complaint records','<p>The <a href="/complaint-record.html">complaint worksheet</a> keeps entries in the open page and lets you store multiple separate complaint cases in this browser. Opening it from a receipt check, meter check, supply diary or estimated-bill check passes the question in this browser tab. Choose Save to keep a case on this device or Delete to remove it. The worksheet does not send a complaint to a distributor or PowerLens.</p>')+section('Editorial corrections','<p>Sending a correction sends the page, disputed claim, proposed change, evidence link and any reporting period to the editorial queue. Online intake requires a signed-in session. The queue stores its account identifier, submission reference, timestamps and review history. The form has no name, email or meter number field. Anyone with a private receipt link can check its status. Keep the link private.</p>')+section('Audience measurement','<p>This edition includes no added audience analytics or tracking pixels. Selecting an external source or a sharing service opens that service under its own privacy terms.</p>'))
    article('contact.html','Contact PowerLens','Choose a route according to what needs to be checked.',section('A claim on the site','<p><a href="/corrections.html">Send an editorial correction</a> for a claim, number or source. Keep the private status link returned by the form.</p>')+section('A bill, meter or outage','<p><a href="/regulators.html">Find the supplier and complaints route for your location</a>. The PowerLens editorial queue handles corrections to this publication. A general editorial inbox and WhatsApp number have yet to be published.</p>'))
    article('licence.html','Licence and credits','Check the permission and attribution for each item before reusing it.',section('PowerLens material',licence_statement()+'<p><a href="/follow.html">How to cite PowerLens and reuse its data</a>.</p>')+section('Third-party material','<ul><li>The state boundaries credit OCHA and OSGOF under <a href="https://creativecommons.org/licenses/by/3.0/igo/">CC BY 3.0 IGO</a>.</li><li>The lead explainer credits Meneoma’s Lagos generator photograph under CC BY-SA 4.0. See the <a href="/investigation.html">original credit</a>.</li><li>The <a href="/night-lights.html">night-lights viewer</a> identifies NASA Earth Observatory and NASA/NOAA imagery, its years and its processing.</li><li>Inter, Barlow Condensed and Baskervville use the SIL Open Font License. '+links([('Inter licence','/assets/Inter-LICENSE.txt'),('Barlow Condensed licence','/assets/Barlow-Condensed-LICENSE.txt'),('Baskervville licence','/assets/Baskervville-LICENSE.txt')])+'</li></ul>'))
    article('how-we-use-ai.html','How we use AI','PowerLens uses AI assistance in site development, drafting and preliminary evidence review.',section('Words, images and audio','<p>AI assists with code, visual development and drafts. Editorial illustrations depict a subject. Documentary photographs, measured observations and satellite imagery carry their own credits. The metering film and podcast use a synthetic voice reading the published script. The chart uses the cited metering figures.</p><p><a href="/media/metering-rollout.html">Read the script and source</a>.</p>')+section('Evidence and decisions','<p>The interim reviewer checks disputed claims against independently located originals, including period, units and denominator. Preliminary assessments remain private. The site owner makes the final publication decision. A field report needs interviews or firsthand observations with a documented method. AI-generated scenes or voices cannot establish that anyone was interviewed or visited.</p>'))
    article('funding.html','Funding','The published budget describes a proposed operating model.', '<p>The figures are planning assumptions. Actual contributions, funding sources and amounts have yet to be disclosed in the published record. The draft charter sets out how support and conflicts would be declared.</p><p><a href="/reports/institution-ownership-and-editorial-charter.html">Read the draft charter</a>.</p>')
    def history_entry(row):
        detail=''
        for key,label in [('readerChanges','Reader tools and reporting'),('earlierChanges','Other changes included in this edition')]:
            if row.get(key):
                detail+='<h3>'+label+'</h3><ul>'+''.join('<li><a href="'+escape(url,quote=True)+'">'+escape(title)+'</a>. '+escape(description)+'</li>' for title,url,description in row[key])+'</ul>'
        if row.get('performanceCheck'):
            check=row['performanceCheck']
            rows=''.join('<tr><th scope="row">'+escape(task)+'</th><td>'+escape(before)+'</td><td>'+escape(after)+'</td></tr>' for task,before,after in check['results'])
            edition=int(row['edition'])
            detail+=f'<details id="edition-{edition}-performance"><summary>See the slow-network test results</summary><p>'+escape(check['method'])+f'</p><div class="pl-report-table" role="region" aria-label="Slow-network timing results" tabindex="0"><table><caption>Load times in seconds</caption><thead><tr><th scope="col">Reader task</th><th scope="col">Edition {edition-1}</th><th scope="col">Edition {edition}</th></tr></thead><tbody>{rows}</tbody></table></div></details>'
        return '<li id="edition-'+str(row['edition'])+'"><strong>Edition '+str(row['edition'])+'</strong> · <time datetime="'+escape(row['sourceRevisionDate'])+'">'+escape(row['sourceRevisionDate'])+'</time><p>'+escape(row['summary'])+'</p>'+detail+'</li>'
    entries=''.join(history_entry(row) for row in EDITION_HISTORY)
    article('changes.html','What changed','Reader-facing changes by PowerLens edition, newest first. The dates identify the saved content revisions.',section('Edition history','<p><a href="/corrections-log.html">Public corrections log</a> · <a href="/follow.html">Follow new editions by feed</a>.</p><ol reversed>'+entries+'</ol>'))
    article('follow.html','Follow and reuse','Get new work as it is published, and take the data with you.',follow_body(EDITION_LABEL,EDITION_DATE))
    article('data-dictionary.html','Data dictionary','What each PowerLens download contains, column by column.',dictionary_body(),dictionary_head(EDITION_ISO))
    article('corrections-log.html','Public corrections log','Published article amendments authorised through the corrections desk.', '<p><a href="/corrections/amendments">Read the current list of published amendments</a>. Each entry shows the decision date, amended page and public reason. Private submissions and preliminary assessments remain in the review queue.</p><p><a href="/changes.html">Read the edition change history</a> · <a href="/follow.html">Follow published corrections by feed</a>.</p>')
def consistent_names(text):
    terms=[('Programme, award and site ledger','Promise tracker'),('programme, award and site ledger','promise tracker'),('Evidence register','Source register'),('evidence register','source register'),('Evidence ledger','Promise tracker'),('evidence ledger','promise tracker'),('Reform tracker','Monitor'),('reform tracker','promise tracker'),('Research editions','Research'),('Research reports','Research'),('Lead investigation','Lead explainer'),('lead investigation','lead explainer'),('Read the investigation','Read the explainer'),('Bayelsa grant investigation','Bayelsa grant trace'),('Gudu field edition','Gudu fieldwork plan')]
    terms.extend([('Read the full investigation', 'Read the quarterly data brief'), ('quarterly finance investigation', 'quarterly finance brief'), ('Longer investigation into financial flows', 'Read the research on financial flows'), ('PowerLens financial investigation', 'PowerLens financial research'), ('five-trader field edition', 'five-trader fieldwork plan'), ('reviewed field edition', 'reviewed field report'), ('evidence ledger', 'promise tracker'), ('Electricity reform tracker', 'Electricity promises'), ('machine-readable reform tracker', 'machine-readable promise tracker'), ('Work out what electricity costs your business', 'Work out the electricity cost per sale'), ('Change the assumptions and compare grid power, generators, solar and batteries.', 'Use a shift cost and the number of goods or services sold.')])
    pieces=re.split(r'(<script\b[^>]*>.*?</script>|<style\b[^>]*>.*?</style>|<[^>]+>)',text,flags=re.S|re.I)
    for i in range(0,len(pieces),2):
        for old,new in terms: pieces[i]=pieces[i].replace(old,new)
    return ''.join(pieces)
def chrome(path):
    text=path.read_text()
    text=re.sub(r'<!--reader-nav-->.*?<!--/reader-nav-->|<!--reader-footer-->.*?<!--/reader-footer-->','',text,flags=re.S)
    # Older editions put this button in the footer or just outside main.
    text=re.sub(r'<div class="reader-theme-wrap">\s*<button\b[^>]*data-theme-switch[^>]*>.*?</button>\s*</div>|<button\b[^>]*data-theme-switch[^>]*>.*?</button>', '', text, flags=re.S)
    text=re.sub(r'<noscript><nav><a href="/">Overview</a> · <a href="/library.html">Library</a> · <a href="/reports/">[^<]*</a></nav></noscript>','',text)
    if path.name=='tracker.html' and 'id="bayelsa-pilot"' not in text:
        note='<section id="bayelsa-pilot" class="pl-story"><h2>Why start in Bayelsa?</h2><p>Six tracker records concern Bayelsa and another award spans six states, including Bayelsa. This gives readers a documented trail from a programme to named sites. These sites cannot establish how projects performed across Nigeria.</p><p><a href="/about/working-on.html">Read the fieldwork plan and its limits</a>.</p></section>'
        text=text.replace('</main>',note+'</main>',1)
    if path == DIST/'about.html':
        text=re.sub(r'<p>Public edition \d+ · [^<]+?</p>', '<p>'+EDITION_LABEL+' · '+EDITION_DATE+'.</p>',text,count=1)
    text=re.sub(r'<!--reader-breadcrumb-->.*?<!--/reader-breadcrumb-->','',text,flags=re.S)
    text=text.replace('<meta name="theme-color" content="#173f34">', '<meta name="theme-color" content="#07111f">')
    match=re.search(r'<main\b[^>]*>',text)
    if not match:return
    main=match[0]
    found=re.search(r'\bid="([^"]+)"',main)
    target=found[1] if found else 'content'
    if not found:
        main_new=main[:-1]+' id="content">'
        text=text.replace(main,main_new,1)
        main=main_new
    route='/'+path.relative_to(DIST).as_posix();route=route.replace('/index.html','/') if route.endswith('/index.html') else route
    nav=links(MAIN,route)
    current_section = section_for(route)
    if current_section:
        nav=nav.replace('href="'+current_section+'"','href="'+current_section+'" aria-current="location"',1)
    if current_section and 'aria-label="Breadcrumb"' not in text:
        section_names = {url: name for name, url in MAIN}
        title_match = re.search(r'<title>(.*?)</title>', text, flags=re.S | re.I)
        page_label = unescape(re.sub(r'\s*\|\s*PowerLens[^|]*$', '', title_match[1].strip())) if title_match else route.strip('/')
        crumbs = [('Home', '/'), (section_names[current_section], current_section)]
        if route.startswith('/states/') and route != '/states/':
            crumbs.append(('State profiles', '/states/'))
        elif route.startswith('/distributors/') and route != '/distributors/':
            crumbs.append(('Electricity distributors', '/distributors/'))
        elif route.startswith('/reports/') and route != '/reports/':
            crumbs.append(('Research publications', '/reports/'))
        elif route.startswith('/stories/') and route != '/stories/':
            crumbs.append(('Stories', '/stories.html'))
        elif route.startswith('/history/') and route != '/history/':
            crumbs.append(('History', '/history.html'))
        crumb_html = (
            '<!--reader-breadcrumb--><nav class="pl-breadcrumb" aria-label="Breadcrumb"><ol>'
            + ''.join(f'<li><a href="{u}">{escape(lbl)}</a></li>' for lbl, u in crumbs)
            + f'<li aria-current="page">{escape(page_label)}</li></ol></nav><!--/reader-breadcrumb-->'
        )
        text = text.replace(main, main + crumb_html, 1)
    if route in FEATURE_PAGES:
        tag=re.search(r'<body\b[^>]*>',text,flags=re.I)
        if tag and 'grid-after-dark-feature' not in tag[0]:
            body=tag[0]
            if 'class="' in body:
                body=body.replace('class="','class="grid-after-dark-feature ',1)
            else:
                body=body[:-1]+' class="grid-after-dark-feature">'
            text=text[:tag.start()]+body+text[tag.end():]
        if '/feature-edition.css' not in text:
            text=text.replace('</head>','<link rel="stylesheet" href="/feature-edition.css"></head>',1)
    search_link=links([("Search","/library.html")],route)
    theme_switch='<button type="button" class="reader-theme" data-theme-switch hidden>Light theme</button>'
    banner=f'''<!--reader-nav--><a class="pl-skip" href="#{target}">Skip to content</a><header class="pl-head"><div class="pl-head-inner"><a class="pl-logo" href="/" aria-label="PowerLens Nigeria home"><img width="34" height="34" src="/assets/mark.svg" alt=""><b>PowerLens</b><span>Nigeria</span></a><nav aria-label="Main" class="pl-nav">{nav}</nav><div class="pl-utilities">{search_link}{theme_switch}<details class="pl-mobile-nav"><summary>Menu</summary><nav aria-label="Main menu">{nav}</nav></details></div></div></header><!--/reader-nav-->'''
    foot=f'''<!--reader-footer--><footer class="pl-foot reader-footer"><div class="pl-foot-inner"><div class="pl-foot-meta"><strong class="pl-foot-brand">PowerLens Nigeria</strong><span class="pl-foot-edition">{EDITION_LABEL} · <time datetime="{EDITION_ISO}">{EDITION_DATE}</time></span></div><nav aria-label="Publication information">{links(FOOT)}</nav></div></footer><!--/reader-footer-->'''
    text=re.sub(r'(<body\b[^>]*>)',lambda m:m[1]+banner,text,count=1,flags=re.I).replace('</body>',foot+'</body>')
    if 'src="/theme-init.js"' not in text:text=text.replace('</head>','<script src="/theme-init.js"></script></head>',1)
    if '/reader-edition.css' not in text:text=text.replace('</head>','<link rel="stylesheet" href="/reader-edition.css"></head>')
    if 'rel="manifest"' not in text:text=text.replace('</head>',APP_LINKS+'</head>',1)
    feeds=feed_links(route)
    if feeds and feeds not in text:
        text=re.sub(r'<link rel="alternate" type="application/atom\+xml"[^>]*>','',text).replace('</head>',feeds+'</head>',1)
    path.write_text(consistent_names(text), encoding='utf-8', newline='\n')
if __name__=='__main__':
    catalogue(home())
    information()
    for path in sorted(DIST.rglob('*.html')): chrome(path)
