from pathlib import Path
from html import escape
from datetime import date
from urllib.parse import urlencode
from publish_chart_editions import chart_release
from flagships import LEAD_IMAGES, home_navigation, with_lead_image
import argparse, json
parser=argparse.ArgumentParser(description="Regenerate PowerLens pages")
parser.add_argument("--only", nargs="+", help="Regenerate only the named pages")
selected_pages=parser.parse_args().only
root=Path(__file__).resolve().parents[1]; d=root/'dist'; origin='https://powerlens-nigeria.mossy-gleam-3974.chatgpt.site'
def write_page(name,title,desc,content,dynamic=False):
 if selected_pages and name not in selected_pages:return
 url=origin+('/' if name=='index' else '/'+name+'.html')
 og_image = 'grid-dark/hero.webp' if name == 'index' else 'pylons-960.webp'
 page_title = 'PowerLens Nigeria' if name == 'index' else f'{title} | PowerLens Nigeria'
 scripts='<script defer src="/shell.js"></script>'
 if name=='solutions':scripts+='<link rel="stylesheet" href="/solutions-workbench.css"><script type="module" src="/solutions-workbench.mjs"></script>'
 if name=='media':scripts+='<link rel="stylesheet" href="/media/recordings.css"><link rel="alternate" type="application/rss+xml" href="/media/feed.xml" title="PowerLens Nigeria Podcast">'
 if name in ('index','investigation'):
  scripts='<link rel="preload" href="/assets/barlow-condensed-bold.woff2" as="font" type="font/woff2" crossorigin>'+scripts
 if name in ('tracker','blueprint','future'):scripts+='<link rel="stylesheet" href="/policy.css">'
 if name=='tracker':scripts+='<link rel="stylesheet" href="/monitor.css"><script defer src="/monitor-trail.js"></script>'
 if name in ("index","library"):scripts+='<link rel="stylesheet" href="/discovery.css">'
 if name=='index':scripts+='<script defer src="/home.js"></script>'
 if name=="library":scripts+='<script type="module" src="/library.mjs"></script>'
 elif dynamic:scripts+='<script defer src="/explore.js"></script>'
 if name in LEAD_IMAGES:
  og_image = f'grid-dark/{LEAD_IMAGES[name][0]}.webp'
  if name=='tracker':og_image = 'grid-dark/bayelsa-creek.webp'
  else:scripts += '<link rel="stylesheet" href="/flagship-leads.css">'
 schema={"@context":"https://schema.org","@type":"WebSite" if name=='index' else "WebPage","name":title,"description":desc,"url":url,"inLanguage":"en-NG"}
 (d/f'{name}.html').write_text(f'''<!doctype html><html lang="en-NG"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta name="theme-color" content="#173f34"><title>{escape(page_title)}</title><meta name="description" content="{escape(desc,quote=True)}"><link rel="canonical" href="{url}"><meta property="og:title" content="{escape(title,quote=True)}"><meta property="og:description" content="{escape(desc,quote=True)}"><meta property="og:image" content="{origin}/assets/{og_image}"><link rel="icon" href="/assets/mark.svg"><link rel="stylesheet" href="/style.css"><script type="application/ld+json">{json.dumps(schema)}</script>{scripts}</head><body data-page="{name}"><noscript><nav><a href="/">Overview</a> · <a href="/library.html">Library</a> · <a href="/reports/">Research</a></nav></noscript>{content}</body></html>''')
ops='https://nerc.gov.ng/resources/operational-performance-factsheet-october-2026/'
meter='https://nerc.gov.ng/resources/metering-factsheet-for-september-and-october-2026/'
access='https://data.worldbank.org/indicator/EG.ELC.ACCS.ZS?locations=NG'
commercial='https://nerc.gov.ng/media/nerc-publishes-september-commercial-performance-factsheet/'
edition = json.loads((d/'data/global.json').read_text())
sources = {source['id']: source for source in edition['sources']}
indicators = {row['id']: row for row in edition['indicators']}
_, chart_manifest = chart_release(edition)

def indicator_html(indicator, label, unit):
 row = indicators[indicator]
 source = sources[row['sourceId']]
 publisher = 'NERC' if source['organisation'].endswith('(NERC)') else source['organisation']
 value = f"{row['value']:,}"
 if indicator == 'collections':
  value = '₦' + value
 reviewed = date.fromisoformat((row.get('reviewedAt') or row['updated'])[:10])
 reviewed_label = f"{reviewed.day} {reviewed:%b %Y}"
 gap = '' if unit == '%' else ' '
 trend = chart_manifest['homeTrends'][indicator]
 trend_link = ''
 if trend.get('series'):
  params = urlencode({'series':trend['series'], 'range':'recent', 'edition':chart_manifest['revision']})
  trend_link = f'<a href="/chart.html?{escape(params, quote=True)}" aria-label="View trend for {escape(label)}">View trend</a>'
 claim = f'{label}: {value}{gap}{unit} · {row["period"]}'
 page = '/#indicator-' + indicator
 correction = urlencode({'page':page, 'claim':claim, 'period':row['period'], 'source':source['url']})
 return (f'<div class="pl-stat" id="indicator-{indicator}"><strong>{value}{gap}<small>{unit}</small></strong><b>{label}</b>'
         f'<p class="pl-indicator-trend"><span>{escape(trend["comparison"])}</span> {trend_link}</p>'
         f'<a class="pl-indicator-source" href="{escape(source["url"], quote=True)}">{escape(publisher)} · {escape(row["period"])}</a>'
         f'<details class="pl-source pl-indicator-review" data-review-indicator="{indicator}">'
         f'<summary>Reviewed <time datetime="{reviewed.isoformat()}">{reviewed_label}</time></summary>'
         f'<p>{escape(row["definition"])}</p><a class="pl-correct-figure" href="/corrections.html?{escape(correction, quote=True)}">Suggest a correction</a></details></div>')

metrics = ''.join(indicator_html(*metric) for metric in [
 ('generation', 'Average grid generation', 'MW'), ('metered', 'Active customers metered', '%'),
 ('access', 'People with electricity access', '%'), ('collections', 'Collected by distributors', 'bn')
])
def state_options():
 options = ['<option value="">Choose a state</option>']
 for state in json.loads((d/'data/atlas-states.json').read_text())['states']:
  slug = escape(state['id'], quote=True)
  title = 'Federal Capital Territory (Abuja)' if slug == 'fct' else state['name']
  access = state.get('member_access_pct')
  sample = 'partial' if state['partial'] else 'statewide'
  value = f"{access:g}" if access is not None else ''
  options.append(f'<option value="{slug}" data-access="{value}" data-sample="{sample}">{escape(title)}</option>')
 return ''.join(options)

lead_headline = '<h1 class="lead-headline">Why do the <span class="lead-ending">lights go out?</span></h1>'

home=f'''<main id="content" class="pl-wrap">
<section class="pl-hero grid-lead">
 <picture class="grid-lead-visual"><source media="(max-width: 640px)" srcset="/assets/grid-dark/hero-mobile-440.webp 440w, /assets/grid-dark/hero-mobile.webp 760w" sizes="100vw"><img src="/assets/grid-dark/hero.webp" srcset="/assets/grid-dark/hero-960.webp 960w, /assets/grid-dark/hero.webp 1536w" sizes="(max-width: 930px) 57vw, 63vw" width="1536" height="1024" fetchpriority="high" alt="Illustration of transmission pylons and power lines against a blue dusk sky."></picture>
 <div class="grid-lead-copy"><h1 class="lead-headline">Why do the <span>lights go</span> out?</h1>
 <p>Trace Nigeria’s electricity from the power station to the socket.</p>
 <div class="pl-actions"><a class="pl-primary" href="/investigation.html">Read the investigation</a><a class="pl-secondary" href="/blueprint.html">Explore proposed reforms</a></div></div>
</section>
<nav class="grid-shortcuts" aria-label="Electricity tools">
 <a href="/atlas.html"><strong>State atlas</strong><span class="grid-shortcut-map"><img src="/assets/grid-dark/atlas-shortcut.svg" width="864" height="340" alt=""></span></a>
 <a href="/market-power-options.html"><strong>Electricity costs</strong><img class="grid-demand" src="/assets/grid-dark/demand.svg" alt="Illustrative market electricity demand peaks at 4.95 kW at 18:00." width="450" height="160" loading="lazy"></a>
 <a href="/tracker.html"><strong>Monitor</strong><img src="/assets/grid-dark/reform-shortcut.webp" alt="" width="800" height="450" loading="lazy"></a>
</nav>
<section class="pl-strip" aria-label="National indicators"><div class="pl-sectionline"><b>National indicators</b><span>Editorial review · 1 December 2026</span></div><div class="pl-statgrid">{metrics}</div></section>
{home_navigation()}
<section class="reader-feature" aria-labelledby="reader-feature-title">
 <figure><img src="/assets/grid-dark/receipt-at-dusk.webp" width="900" height="600" alt="A prepaid electricity receipt beside a keypad at dusk." loading="lazy" decoding="async"><figcaption>Illustration</figcaption></figure>
 <div><span class="pl-cap">Household electricity</span><h2 id="reader-feature-title">How many units did your money buy?</h2><p>Check an Abuja prepaid receipt line by line. See how much went to energy and what to ask about any difference.</p><a class="pl-primary" href="/receipt-check.html">Check your prepaid electricity receipt</a></div>
 <nav aria-label="More tools for a home or business"><a href="/before-you-rent.html">Compare two places before you rent</a><a href="/solar-quotes.html">Read two solar quotes side by side</a><a href="/cost-per-sale.html">Find the power cost of a sale</a></nav>
</section>
<section class="pl-section"><div class="pl-sechead"><h2>Explore the evidence</h2><a class="pl-textlink" href="/library.html">Browse the library</a></div><div class="pl-features">
<article class="pl-feature"><a class="pl-cover pl-mapcov" id="atlas-map-cover" href="/atlas.html#national-map"><img loading="lazy" src="/data/atlas-preview.svg" alt="State electricity access from the 2021 NBS and UNICEF MICS survey. Borno is grey because only seven LGAs were sampled."></a><span class="pl-cap">State atlas</span><h3><a id="atlas-link" href="/states/">Electricity, state by state</a></h3><p>Compare access and see where local evidence is available.</p><div class="home-tasks"><a href="/states/">Browse state profiles</a></div><div class="pl-atlaschoice" id="atlas-quick"><select id="atlas-picker" aria-label="Preview electricity access by state" hidden>{state_options()}</select><a class="pl-textlink" id="atlas-profile-link" href="/states/" hidden>Open profile</a><a class="pl-textlink" id="atlas-map-link" href="/atlas.html#national-map">View on map</a><p aria-live="polite" id="atlas-quick-note" hidden></p></div></article>
<a class="pl-feature" href="/learn.html?lesson=money"><div class="pl-cover pl-moneycov" aria-label="September 2026 values of energy received, billed and collected"><i style="width:100%"></i><i style="width:79.31%"></i><i style="width:65.35%"></i></div><span class="pl-cap">Follow the money</span><h3>Where does the money go?</h3><p>NERC · September 2026. Trace the value of energy received, billed and collected.</p></a>
<a class="pl-feature" href="/history.html"><div class="pl-cover pl-timecov" aria-hidden="true"><span>1999</span><i></i><span>2026</span></div><span class="pl-cap">History</span><h3>How we got here</h3><p>Explore the decisions that shaped the sector across five presidencies.</p></a></div></section>
<section class="market-discovery" aria-labelledby="market-feature-title">
 <div><span class="pl-cap">Solutions Lab</span><h2 id="market-feature-title">Can you power a whole market?</h2>
 <p>Four traders share one battery. Choose which loads run first, then check who has power when the sun goes down.</p>
 <div class="pl-actions"><a class="pl-primary" href="/market.html">Plan a day’s power supply</a><a class="pl-secondary" href="/market-power-options.html">Compare supply costs</a></div></div>
 <nav class="market-reading" aria-label="Related electricity tools"><h3>More electricity tools</h3><a href="/service-window.html">Plan power for the hours you need</a><a href="/street-mystery.html">Investigate a street outage</a><a href="/reform-effects.html">Compare the effects of a reform</a><a href="/headlines.html">Check competing electricity claims</a><a href="/gudu-week.html">Keep a seven-day electricity diary</a><a href="/stories.html">Explore electricity stories</a></nav>
</section>
<section class="pl-section pl-divider"><div class="pl-sechead"><h2>Reform and everyday costs</h2></div><div class="pl-grid"><article class="pl-entry"><img class="grid-editorial-thumb" src="/assets/grid-dark/policy-thumb.webp" alt="" width="800" height="450" loading="lazy"><span class="pl-cap">Policy review</span><h3><a href="/blueprint.html">What would it take to keep the lights on?</a></h3><p>An independent review of the proposed payment, metering and grid reforms.</p></article><article class="pl-entry"><img class="grid-editorial-thumb" src="/assets/grid-dark/business-thumb.webp" alt="" width="800" height="450" loading="lazy"><span class="pl-cap">Household and business</span><h3><a href="/models.html?model=sme">Work out the electricity cost per sale</a></h3><p>Use a shift cost and the number of goods or services sold.</p></article><article class="pl-entry"><img class="grid-editorial-thumb" src="/assets/grid-dark/metering-thumb.webp" alt="" width="800" height="450" loading="lazy"><span class="pl-cap" id="latest-period">Reform tracker · 2026-11-26</span><h3><a id="latest-title" href="/tracker.html?item=national-metering-coverage">National metering coverage</a></h3><p>See the latest evidence behind each project's funding and delivery status.</p></article><article class="pl-entry"><img class="grid-editorial-thumb" src="/assets/grid-dark/podcast-thumb.webp" alt="" width="800" height="450" loading="lazy"><span class="pl-cap">Podcast and film</span><h3><a href="/media/metering-rollout.html">Why did meter coverage rise while installations slowed?</a></h3><p>Watch the captioned film or listen to the 78-second podcast.</p></article></div></section></main>'''
write_page('index','PowerLens Nigeria','Independent research, electricity data, policy tools and an interactive state atlas for Nigeria.',home)
sections={
'data':('Electricity data centre','National data','Compare indicators, inspect their definitions and download the observations behind the charts.','Distinguish installed, available and generated power. A megawatt measures power at an instant. A megawatt-hour measures energy over time.'),
'history':('How we got here','History of reform','Explore decisions from the beginning of the Fourth Republic and see what the published record can tell us about their effects.','Infrastructure commissioned under one administration may have been designed, financed or begun under another. Use the timeline to trace that history.'),
'tracker':('Electricity promises','Accountability','Follow commitments from announcement to funding, construction and service. Open the evidence behind each status.','An approved loan confirms a financing decision. An operational project requires separate evidence that it serves customers.'),
'solutions':('The solutions lab','Technology and policy','Which investments fit a market, a hospital, an industrial cluster or an entire grid? Compare the options and the conditions each needs.','Start with the service people need, the hours of demand and who can pay. Then test the technology and financing against those conditions.'),
'blueprint':('A national electricity reform blueprint','Independent policy review','The attached reform proposal puts payment first. We checked the figures, the legal route and the sequence against published evidence.','Read the claim audit alongside the phased blueprint. Each phase identifies an accountable owner, a dependency and a measure of delivery.'),
'future':('Nigeria’s electricity futures','Scenario explorer','Explore what different paths could mean in 2030, 2035 and 2040. Each result depends on the assumptions shown.','These are conditional scenarios. Explore how the same planning horizon changes under different assumptions.'),
'cases':('Lessons beyond Nigeria','International case studies','Compare how other countries expanded supply, financed connections and dealt with losses. Each case includes a limit on transfer to Nigeria.','Local institutions, affordability and the cost of capital matter when transferring a policy between countries.'),
'library':('Search PowerLens','Research library','Find electricity lessons, state profiles, calculators, recordings and original sources.',''),
'media':('PowerLens Media','Podcast and film','Watch the data films, listen to the podcast and explore the evidence behind each story.',''),
'about':('About PowerLens Nigeria','Editorial standards','An independent research and media project for anyone who wants to understand the cost, reliability and governance of electricity in Nigeria.',''),
}
for page,(title,kicker,deck,lead) in sections.items():
 header = f'<div class="pl-pagehead"><div class="pl-eyebrow">{kicker}</div><h1>{title}</h1><p class="pl-deck">{deck}</p></div>'
 base = '<main id="content" class="pl-wrap pl-page">' + with_lead_image(page, header)
 if page=='tracker':
  base = '<main id="content" class="pl-wrap pl-page">' + (root/'research/monitor-entry.html').read_text()
 if page == 'solutions' and (not selected_pages or page in selected_pages):
  workbench = (root/'scripts/solutions-workbench.html').read_text()
  overview = workbench.replace('<span>Detailed market calculator</span>', '<span>Tools and technology assessments</span>').replace('<h1 id="lab-title">Power options for a market</h1>', '<h1 id="lab-title">PowerLens Solutions Lab</h1>')
  base = '<main id="content" class="pl-wrap pl-page">' + overview
  option_template = (root/'scripts/market-power-options.template.html').read_text()
  (d/'market-power-options.html').write_text(option_template.replace('{{workbench}}', workbench))
 story_entries = {
  'blueprint': [('Allocate a pilot budget', 'plan'), ('Try household support on a shared meter', 'meter')],
  'solutions': [('Compare cold-room backup options in Yenagoa', 'fish'), ('Try a repair budget', 'plan')],
  'future': [('Compare two neighbourhoods in 3D', 'futures')],
  'tracker': [('Examine the Bayelsa mini-grid grant in 3D', 'grant')],
 }
 if page=='solutions':
  base += '<nav class="story-related" aria-label="Electricity tools for home and business"><strong>For your home or business</strong><a href="/receipt-check.html">Check your prepaid electricity receipt</a><a href="/shared-meter.html">Split a shared electricity bill</a><a href="/before-you-rent.html">Compare properties before renting</a><a href="/cost-per-sale.html">Work out electricity cost per sale</a><a href="/solar-quotes.html">Compare solar quotes</a></nav>'
 if page=='tracker':
  base += '<section class="pl-section"><div class="pl-eyebrow">Six Months After the Ribbon</div><h2><a href="/after-the-ribbon.html">Did the lights stay on in Oloibiri?</a></h2><p>Follow the Bayelsa mini-grid from its commissioning announcement to what has since been reported about electricity at the clinic.</p></section>'
 if page in story_entries:
  links = ''.join(f'<a href="/stories/{slug}.html">{escape(label)}</a>' for label, slug in story_entries[page])
  if page=='solutions':links = '<a href="/market-power-options.html">Compare market power options</a>' + links
  base += f'<nav class="story-related" aria-label="Related electricity stories and tools"><strong>Related stories and tools</strong>{links}</nav>'
 if page=='tracker':
  base+='<section id="tracker-commitments" aria-labelledby="tracker-commitments-title"><div class="pl-eyebrow">Monitor</div><h2 id="tracker-commitments-title">All electricity commitments</h2><p class="pl-deck">'+escape(deck)+'</p></section>'
 if page=='about':
  base+='''<div class="pl-story"><h2>What a number means here</h2><p>Each observation carries its unit, period, reporting geography and original source. A state survey can describe residents. A distribution company may serve several states. A generator’s host state and its customers can be far apart. Combining those measures without their definitions would mislead readers.</p><h2>How evidence is reviewed</h2><p>Editors preserve the source and the original reporting date. Researchers record how a measure was calculated and any known limitations. A separate reviewer approves a change before publication. Receipt of information, budget approval, disbursement and verified delivery have separate entries.</p><h2>Funding and independence</h2><p>The proposed model keeps core research freely accessible. Any future sponsorship will be labelled, recorded in a public funding register and managed separately from commissioning and editing. Sponsors receive no approval rights over findings. The site is accessible to the public. Independent editorial and reader testing is still pending.</p><h2>Corrections</h2><p>Identify the page, disputed sentence or number, reporting period and supporting source. Signed-in readers can send a correction to the editorial queue. An interim AI reviewer checks the original evidence. Online submission gives you a private receipt link. The site owner decides whether to publish a correction after independent review. Approved material corrections should carry a dated notice and retain the prior release in the archive.</p><div class="pl-actions"><a class="pl-primary" href="/corrections.html">Suggest a correction</a><a href="/reports/">Read the research and policies</a></div></div>'''
 elif page=='media':
  from recording_page import player_html
  hub=(root/'institution/media/hub.html').read_text().replace('{{PLAYER}}', player_html())
  base='<main id="content" class="pl-wrap pl-page">' + hub + '<script defer src="/media/chapters.js"></script>'
 else:
  if lead:base+=f'<p class="pl-note">{lead}</p>'
  base+='<div id="controls"></div><div id="results" aria-busy="true"><p>Loading the reviewed edition…</p></div><noscript><p><a href="/reports/">Read the reports in lightweight HTML</a>.</p></noscript>'
  kinds={'data':'indicator,chart','history':'article','tracker':'tracker','library':'research,article','solutions':'article','blueprint':'article','cases':'article'}
  if page in kinds:base+=f'<div data-editorial-kind="{kinds[page]}"></div><script defer src="/editorial-public.js"></script>'
 if page=='data':base = base.replace('<div id="controls">','<p><a href="/intelligence.html">Read the quarterly finance brief in PowerLens Intelligence</a></p><div id="controls">')
 write_page(page,title,deck,base+'</main>',page not in ('about','media'))
story=f'''<main class="pl-wrap pl-page"><div class="pl-story"><div class="pl-eyebrow">PowerLens Nigeria</div>{lead_headline}<p class="pl-deck">A shop can have a wire, a meter and money on the meter, yet still lose power. The explanation starts well before the socket.</p><p class="pl-metadata">PowerLens research desk · Reviewed 1 December 2026</p><h2>Start at the socket</h2><p>Think of a cold store that needs its freezer to stay on overnight. A new connection solves one problem. Predictable hours solve a second. Enough power to start the compressor solves a third. The national access figure measures the first of those needs. It cannot tell the owner how much fuel to keep in reserve tonight.</p><p>In 2024, the World Bank recorded electricity access for 62.5% of Nigeria’s population. The atlas uses a separate household survey to explore state differences. Its dates and denominator travel with the map. <a href="{access}">World Bank electricity access series</a>.</p><figure class="pl-documentary-photo"><img src="/assets/lagos-generator-repairmen.jpg" width="1200" height="675" loading="lazy" decoding="async" alt="Two mechanics work on portable generators beside a brick wall."><figcaption>Generator mechanics at work in Iju, Lagos, on 14 June 2017. Photograph by <a href="https://commons.wikimedia.org/wiki/File:Generator_repairmen.jpg">Meneoma</a> · <a rel="license" href="https://creativecommons.org/licenses/by-sa/4.0/">CC BY-SA 4.0</a>.</figcaption></figure><h2>Follow the electricity</h2><p>Fuel or moving water makes a generator turn. Transmission carries bulk power over distance. A distributor brings it to local premises. A shortage upstream can reduce supply in many places. A local equipment fault can interrupt one neighbourhood while a neighbouring area stays on.</p><p>In October 2026, NERC reported average available generation capacity of 4,744 MW and average hourly output of 4,047 MW from grid-connected plants. The 697 MW difference tells us how much available capacity went unused on average. The figures alone cannot tell us the reason for each hour’s gap. <a href="{ops}">NERC October operational factsheet</a>.</p><h2>Follow the money back</h2><p>In September 2026, distributors received energy valued at ₦341.05 billion, billed ₦270.49 billion and collected ₦222.86 billion. That leaves two distinct questions. Why did some value fail to become a bill? Why did some billed value fail to become cash that month? Metering, billing errors, affordability and payment timing call for different evidence and different responses. <a href="{commercial}">NERC September commercial factsheet</a>.</p><p>Cash collected in one month may include older bills. These differences cannot establish theft, the value of unpaid government subsidy or the amount remitted to any gas supplier. For those questions the relevant records are settlement accounts, contractual obligations and dated payments.</p><h2>What would change the customer’s night?</h2><p>For the cold store, the useful evidence is hours actually supplied, how long interruptions last, the price paid per usable kWh and the cost of backup. For a policymaker, those customer measures belong alongside grid output, billed revenue and settlement. A payment reform should improve cash certainty. Network maintenance and local capacity must then translate that certainty into service.</p><p>Our revised blueprint starts with reconciling current bills and old debt, protecting low-use customers, and testing service improvements before national expansion. The simulator lets readers change assumptions and see which conclusions survive.</p><div class="pl-actions"><a class="pl-primary" href="/blueprint.html">Read the revised blueprint</a><a class="pl-textlink" href="/models.html?model=sme">Try the SME calculator</a></div></div></main>'''
story = story.replace('<h2>Start at the socket</h2>', '<nav class="story-related" aria-label="Related electricity stories and tools"><strong>Related stories and tools</strong><a href="/stories/gudu.html">Compare outage responses in Gudu</a><a href="/stories/street.html">Trace electricity payments</a></nav><h2>Start at the socket</h2>')
story = story.replace('</div></main>', '<aside class="pl-note"><a href="/about/working-on.html">Planned reporting in Gudu Market</a></aside></div></main>')
write_page('investigation','Why do the lights go out?','Follow the electricity and the cash through the Nigerian power system.',story)

write_page('gudu-diary', 'Gudu Market electricity diary', 'Field sheets and a seven-day electricity diary workbook for a planned reporting pilot in Gudu Market, Abuja.', (root/'editorial/fieldwork/gudu-page.html').read_text())
