"""Product entry points shared by the front page and the library index."""
from html import escape


PRODUCTS = [
    ('Atlas', '/atlas.html', 'Explore the electricity map for your state', '/atlas-compare.html', 'Compare states side by side', 'Nigeria'),
    ('History', '/history.html', 'Follow a reform across presidencies', '/history/zungeru.html', 'Trace Zungeru from construction to grid supply', 'Niger State'),
    ('Intelligence', '/intelligence.html', 'Check an electricity statistic', '/intelligence/2026-q2.html', 'Reproduce the quarterly billing and collections figures', 'Nigeria'),
    ('Solutions Lab', '/solutions.html', 'Compare ways to power a working day', '/market-power-options.html', 'Compare grid, diesel and solar with storage', 'Nigeria'),
    ('Monitor', '/tracker.html', 'Track a promise to its evidence', '/bayelsa-grant.html', 'Follow the money behind a Bayelsa mini-grid grant', 'Bayelsa'),
    ('Media', '/media.html', 'Watch and listen to the reporting', '/media/metering-rollout.html', 'Watch the metering film or play the podcast', 'Nigeria'),
]


CARD_IMAGES = {
    'Atlas': 'atlas-card.svg',
    'History': 'hydro.webp',
    'Intelligence': 'meter.webp',
    'Solutions Lab': 'solar.webp',
    'Monitor': 'substation.webp',
    'Media': 'media.webp',
}


def card_cover(name, sizes):
    image = CARD_IMAGES[name]
    directory = '/assets/grid-dark'
    if image.endswith('.svg'):
        art = f'<img class="flagship-cover" src="{directory}/{image}" width="864" height="360"'
        source = ''
    else:
        stem = image.removesuffix('.webp')
        source = (f'<source type="image/avif" srcset="{directory}/{stem}-card-480.avif 480w, '
                  f'{directory}/{stem}-card-800.avif 800w" sizes="{sizes}">')
        art = (f'<img class="flagship-cover" src="{directory}/{image}" width="800" height="533" '
               f'srcset="{directory}/{stem}-480.webp 480w, {directory}/{image} 800w" sizes="{sizes}"')
    return (f'<picture>{source}{art} alt="" loading="lazy" decoding="async" fetchpriority="low">'
            '</picture>')


def home_navigation():
    entries = []
    sizes = '(max-width: 33rem) 92vw, (max-width: 55rem) 45vw, min(29vw, 420px)'
    for name, url, question, feature, action, _ in PRODUCTS:
        entries.append(
            f'<article><h3><a class="flagship-cover-link" href="{url}">'
            f'{card_cover(name, sizes)}<span>PowerLens {name}</span></a></h3>'
            f'<p>{escape(question)}.</p>'
            f'<a class="flagship-action" href="{feature}">{escape(action)}</a></article>'
        )
    return ('<section class="flagship-section" aria-labelledby="products"><div class="pl-sechead">'
            '<h2 id="products">Explore PowerLens</h2><a class="pl-textlink" href="/evidence-register.html">'
            'Open the source register</a></div><div class="flagship-entries">' + ''.join(entries) + '</div></section>')


def library_entries():
    for name, url, question, feature, action, geography in PRODUCTS:
        title = 'PowerLens ' + name
        yield dict(title=title, url=url, type='Product', topic=title, description=question + '.',
                   organisation='PowerLens Nigeria', geography='Nigeria', date='2026-12-01')
        yield dict(title=action, url=feature, type='Trace' if name in ('Monitor','History') else 'Data brief' if name=='Intelligence' else
                   {'Atlas':'Interactive comparison','Solutions Lab':'Calculator','Media':'Podcast and film'}[name],
                   topic=title, description=('Compare electricity access, survey coverage and project evidence for Nigerian states and the FCT.'
                                             if name=='Atlas' else question + '.'), aliases=[title], organisation='PowerLens Nigeria',
                   geography=geography, date='2026-12-01')
    for label, url, topic, description in [
        ('Compare coverage across all 37 jurisdictions', '/atlas-coverage.html', 'PowerLens Atlas', 'See which states each survey covered and where the project inventory has records.'),
        ('Source register', '/evidence-register.html', 'Evidence and methods', 'Look up a dated observation, compare its scope with a claim, or download the edition.'),
        ('Promise tracker', '/monitor-ledger.html', 'PowerLens Monitor', 'Follow dated milestones, project records and evidence gaps.'),
    ]:
        yield dict(title=label,url=url,type='Dataset',topic=topic,description=description,
                   organisation='PowerLens Nigeria',geography='Nigeria',date='2026-12-01')
    for title, url, topic, kind, geography, description, aliases in [
        ('Check a prepaid electricity receipt', '/receipt-check.html', 'PowerLens Solutions Lab', 'Calculator', 'Nigeria',
         'Compare payment, deductions and credited units. Look up the approved rate for your distribution company where NERC’s tariff order names your state, or enter a confirmed rate.', ['token', 'AEDC', 'prepaid', 'tariff']),
        ('Prepare an electricity complaint', '/complaint-record.html', 'PowerLens Solutions Lab', 'Checklist', 'Nigeria',
         'Keep a printable record of a disputed bill, complaint reference, supplier replies and local escalation route.', ['complaint record', 'complaint letter', 'document a billing dispute', 'complaint reference', 'complaint worksheet']),
        ('Before you rent', '/before-you-rent.html', 'PowerLens Solutions Lab', 'Checklist', 'Nigeria',
         'Compare electricity arrangements for two flats or shops and take private questions to the next viewing.', ['landlord', 'tenant', 'property viewing', 'shared meter']),
        ('Split a shared electricity bill', '/shared-meter.html', 'PowerLens Solutions Lab', 'Calculator', 'Nigeria',
         'Divide one payment between households using submeter readings or agreed shares. Track common lighting, pumping and unassigned amounts.', ['shared meter bill', 'split NEPA bill', 'compound light bill', 'share a light bill', 'split prepaid units', 'submeter', 'tenants', 'pump']),
        ('What does power add to the price of one sale?', '/cost-per-sale.html', 'PowerLens Solutions Lab', 'Calculator', 'Nigeria',
         'Divide power spending by sellable haircuts, bags of ice or other units and account separately for spoilage and missed turnover.', ['barber', 'ice seller', 'cost per unit']),
        ('Compare two solar quotes', '/solar-quotes.html', 'PowerLens Solutions Lab', 'Calculator', 'Nigeria',
         'Carry your equipment and shift into a battery comparison. See how many working hours each quote could cover and which ratings are missing.', ['inverter', 'battery capacity', 'solar quotations', 'warranty']),
        ('What changed in the official figures?', '/figure-revisions.html', 'PowerLens Intelligence', 'Dataset', 'Nigeria',
         'Inspect the original and later values for the same reporting period and open the NERC tables that printed each one.', ['revisions', 'restatement', 'meter deployment', 'NERC']),
        ('Six Months After the Ribbon', '/after-the-ribbon.html', 'PowerLens Monitor', 'Trace', 'Oloibiri, Bayelsa, Nigeria',
         'Revisit the Oloibiri solar mini-grid’s commissioning promise, documented follow-up and questions for operators and users.', ['clinic', 'Ogbia', 'six-month follow-up', 'mini-grid']),
        ('Share a state comparison', '/atlas-compare.html#share-finding', 'PowerLens Atlas', 'Interactive comparison', 'Nigeria',
         'Save a picture or copy a finding with survey values, their denominators and the coverage of each state.', ['Share this finding', 'WhatsApp', 'MICS']),
        ('Nigeria after dark', '/night-lights.html', 'PowerLens Atlas', 'Interactive map', 'Nigeria',
         'Slide between NASA’s 2012 and 2016 night images and zoom into the Niger Delta to interpret light near gas flares.', ['night lights', 'Black Marble', 'gas flaring']),
        ('Inside a hydropower station', '/hydropower.html', 'PowerLens History', 'Interactive model', 'Niger State, Nigeria',
         'Turn a turbine cutaway, change water flow and compare modeled output with the record for Zungeru.', ['Zungeru', 'dam', 'turbine', '3D']),
        ('Plan power for the hours you need', '/service-window.html', 'PowerLens Solutions Lab', 'Calculator', 'Nigeria',
         'Compare grid, diesel and solar coverage for a shift and work out the fuel cost of your own petrol generator.', ['evening power', '6 to 10 p.m.', 'service window']),
        ('Log your electricity supply hours', '/supply-diary.html', 'PowerLens Solutions Lab', 'Calculator', 'Nigeria',
         'Record when the light comes on and goes off. Compare your hours each day with the minimum for the service band on your bill, and take the record to your supplier.',
         ['supply diary', 'supply-hours diary', 'hours of supply', 'hours of light', 'outage log', 'power cut diary', 'Band A hours', 'service band hours']),
        ('Check an estimated bill against the monthly cap', '/estimated-bill.html', 'PowerLens Solutions Lab', 'Calculator', 'Nigeria',
         'No meter? Compare the units on your bill with the monthly cap NERC set for your feeder, and take the result to your supplier.',
         ['estimated billing', 'no meter', 'unmetered customer', 'energy cap', 'monthly energy cap', 'feeder cap', 'NERC cap']),
        ('Find my feeder, cap and tariff', '/feeder-finder.html', 'PowerLens Solutions Lab', 'Calculator', 'Nigeria',
         'Search across all 11 distributors to see your unmetered monthly cap, approved Band A–E prices, federal vs. state regulator rates and direct links into the bill and diary tools.',
         ['feeder finder', 'find my feeder', 'feeder band', 'state tariff', 'EERC', 'Enugu tariff', 'MainPower']),
        ('How to get a meter (MAP & MAF check)', '/get-a-meter.html', 'PowerLens Solutions Lab', 'Checklist', 'Nigeria',
         'Check free Meter Acquisition Fund (MAF) eligibility, MAP price deregulation rules, and the 10-working-day installation countdown.',
         ['get a meter', 'MAP meter price', 'MAF free meter', 'Tranche C', 'meter installation delay', 'prepaid meter application']),
        ('Generator vs. solar household check', '/household-power.html', 'PowerLens Solutions Lab', 'Calculator', 'Nigeria',
         'Pick Nigerian household appliances, check motor startup surge warnings for borehole pumps, freezers and ACs against inverter ratings, and test local petrol or diesel pump prices.',
         ['generator vs solar', 'inverter sizing', 'borehole pump surge', 'freezer surge', 'inverter kVA', 'petrol cost']),
        ('National grid disturbance & collapse ledger', '/grid-disturbances.html', 'PowerLens Intelligence', 'Dataset', 'Nigeria',
         'Every total and partial national grid collapse recorded in NERC’s quarterly reports from Q1 2025 to Q2 2026, paired with zero-incident quarters and annual benchmarks.',
         ['grid collapse', 'national grid collapse', 'system disturbance', 'partial collapse', 'total collapse', 'blackout history']),
        ('Right-of-reply tracker', '/right-of-reply.html', 'PowerLens Monitor', 'Dataset', 'Nigeria',
         'Public log of document-specific questions prepared for 18 electricity institutions, regulators, lenders and contractors, showing dispatch status and replies.',
         ['right of reply', 'institutional responses', 'NERC response', 'TCN response', 'NBET response', 'accountability']),
        ('Was my disconnection unlawful?', '/disconnection-check.html', 'PowerLens Solutions Lab', 'Checklist', 'Nigeria',
         'Check 10-working-day written notice, active bill-dispute protections, shared-transformer disconnection bans and the 48-hour reconnection rule under NERC CPR 2023.',
         ['unlawful disconnection', 'illegal disconnection', 'reconnection 48 hours', '10 working days notice', 'shared transformer cut']),
        ('Prepaid meter trouble & debt check', '/meter-trouble.html', 'PowerLens Solutions Lab', 'Checklist', 'Nigeria',
         'Zero-PII diagnostic for rejected tokens, STS TID rollover, tamper lockouts, previous-tenant debt migration, faulty meters and unused credit transfer.',
         ['meter trouble', 'tamper mode', 'token rejected', 'TID rollover', 'previous tenant debt', 'credit transfer']),
        ('My saved records (Local backup vault)', '/my-records.html', 'PowerLens Solutions Lab', 'Checklist', 'Nigeria',
         'Inspect, export, restore or clear all PowerLens complaint cases, supply diaries and checklists saved locally on this phone in one offline JSON backup.',
         ['local backup', 'saved records', 'export complaints', 'restore diary', 'offline vault']),
        ('State electricity market transition tracker', '/state-markets.html', 'PowerLens Atlas', 'Dataset', 'Nigeria',
         'Track Nigeria’s 36 states and FCT across five verified Electricity Act 2023 decentralisation milestones: transfer orders, completed handovers, state sub-DisCos, public contacts and independent tariff orders.',
         ['state electricity markets', 'Electricity Act 2023', 'SERC tracker', 'state regulators', 'decentralisation']),
        ('Follow the Naira: electricity money, energy & subsidy flows', '/money-flow.html', 'PowerLens Intelligence', 'Interactive model', 'Nigeria',
         'Interactive Sankey explorer tracing six NERC quarters (2025 Q1–2026 Q2) across all 11 DisCos from generation and DisCo trading points through unbilled losses, collections, NBET/MO remittances and federal tariff-shortfall obligations, plus a What-If Policy Sandbox.',
         ['follow the naira', 'money flow', 'Sankey', 'electricity subsidy', 'tariff shortfall', 'ATC&C losses', 'NBET remittance', 'what if policy sandbox']),
        ('Compare the electricity distributors', '/distributors/', 'PowerLens Intelligence', 'Dataset', 'Nigeria',
         'Compare the 11 distribution companies on metering, bills collected, energy billed, market payments and losses, quarter by quarter, from NERC’s reports. '
         'Each company’s page adds complaints, appeals and approved prices.',
         ['DisCo scorecard', 'DisCo scorecards', 'distributor scorecard', 'distribution company results', 'metering rate by DisCo', 'collection efficiency by DisCo', 'ATC&C losses', 'customer care']),
        ('Follow and reuse PowerLens', '/follow.html', 'Evidence and methods', 'Reader guide', 'Nigeria',
         'Follow new editions, the promise tracker and published corrections by feed. Find the data downloads, how to cite PowerLens and the licence.',
         ['RSS', 'Atom feed', 'feed reader', 'subscribe to updates', 'cite PowerLens', 'reuse the data', 'data licence']),
        ('Data dictionary', '/data-dictionary.html', 'Evidence and methods', 'Reader guide', 'Nigeria',
         'What each PowerLens download contains, column by column, with its source and coverage.',
         ['CSV downloads', 'column definitions', 'codebook', 'open data', 'download the data', 'data downloads']),
        ('What did it cost to stay open in Gudu?', '/about/working-on.html#gudu', 'Reporting plans', 'Proposed study', 'Gudu, Abuja, Federal Capital Territory, Nigeria',
         'Follow the reporting plan for five traders over seven days and see which observations still need to be collected.', ['Gudu Market', 'trader diary', 'field reporting']),
    ]:
        yield dict(title=title, url=url, topic=topic, type=kind, geography=geography,
                   description=description, aliases=aliases, organisation='PowerLens Nigeria',
                   date='2026-12-04' if url in ('/disconnection-check.html','/meter-trouble.html','/my-records.html','/state-markets.html','/money-flow.html')
                   else '2026-12-03' if url in ('/complaint-record.html','/shared-meter.html','/solar-quotes.html','/service-window.html','/supply-diary.html',
                                              '/estimated-bill.html','/feeder-finder.html','/get-a-meter.html','/household-power.html','/grid-disturbances.html',
                                              '/right-of-reply.html','/distributors/','/follow.html','/data-dictionary.html') else '2026-12-02')
    for slug, label in [('obasanjo','Olusegun Obasanjo'),('yaradua','Umaru Musa Yar’Adua'),
                        ('jonathan','Goodluck Jonathan'),('buhari','Muhammadu Buhari'),('tinubu','Bola Ahmed Tinubu')]:
        yield dict(title=f'Electricity under {label}',url=f'/history/{slug}.html',topic='PowerLens History',
                   type='History chapter',description='Trace policy, finance, infrastructure and electricity service.',
                   organisation='PowerLens Nigeria',geography='Nigeria',date='2026-12-01')


LEAD_IMAGES = {
    'history': ('history-lead', 'An older powerhouse hall lined with industrial machinery.'),
    'intelligence': ('intelligence-lead', 'A grid analyst at a control-room console.'),
    'solutions': ('solutions-lead', 'A modular battery installation for storing electricity.'),
    'tracker': ('monitor-lead', 'An engineer inspecting electricity infrastructure.'),
    'media': ('media-lead', 'A documentary camera on a tripod at dusk.'),
}


def with_lead_image(page, heading):
    if page not in LEAD_IMAGES:
        return heading
    asset, alt = LEAD_IMAGES[page]
    return (
        f'<div class="pl-flagship-lead">{heading}'
        f'<figure class="pl-lead-art"><img src="/assets/grid-dark/{asset}.webp" '
        f'alt="{escape(alt, quote=True)}" width="960" height="540" decoding="async">'
        '<figcaption>Illustration</figcaption></figure></div>'
    )
