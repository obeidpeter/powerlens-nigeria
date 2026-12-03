"""Compile reader-facing coverage and asset records from the published atlas inputs."""
import csv
from html import escape
import re


# The NBS columns have different denominators. Store the denominator with the unit.
INDICATORS = [
    ('member_access_pct', 'People with household electricity', '% of household members', 'mics'),
    ('hh_grid_pct', 'Grid connection', '% of households', 'mics'),
    ('hh_offgrid_pct', 'Off-grid electricity', '% of households', 'mics'),
    ('hh_none_pct', 'No electricity reported', '% of households', 'mics'),
    ('hh_missing_pct', 'Missing electricity response', '% of households', 'mics'),
    ('pilot_grid_pct', 'National grid connection', '% of surveyed dwellings', 'pilot'),
    ('pilot_supply_pct', 'Any grid supply in the previous 30 days', '% of grid-connected survey homes', 'pilot'),
    ('pilot_estimated_billing_pct', 'Estimated billing', '% of supplied survey homes', 'pilot'),
    ('census_people', 'Census population', 'people', 'census'),
    ('census_density', 'Historical population density', 'people per km²', 'census'),
    ('lga_count', 'Local administrative areas', 'local areas', 'boundary'),
    ('pvout_year', 'Annual solar yield potential', 'kWh per installed kWp per year', 'solar'),
]
EEP_CAMPUSES = {
    'fct':'Yakubu Gowon University, Abuja', 'kaduna':'Nigerian Defence Academy, Kaduna',
    'abia':'Michael Okpara University of Agriculture, Umudike',
    'cross-river':'University of Calabar and teaching hospital', 'ogun':'Federal University of Agriculture, Abeokuta',
    'borno':'University of Maiduguri and teaching hospital', 'yobe':'Federal University Gashua',
}
CATEGORIES = {'gas':'Gas generation','hydro':'Hydro generation','solar':'Institutional solar','station':'Substation investment',
              'line':'Transmission investment','pipeline':'Gas development','mini':'Community mini-grid','wind':'Wind project','hub':'Industrial hub'}


def anchor(label, url):
    return f'<a href="{escape(url, quote=True)}">{escape(label)}</a>'


def write_rows(path, rows):
    with path.open('w', encoding='utf-8', newline='') as handle:
        writer = csv.DictWriter(handle, fieldnames=rows[0].keys(), lineterminator="\n")
        writer.writeheader()
        writer.writerows(rows)


def coverage_rows(state, sources, review, settlement):
    base = {'state_id':state['id'], 'state':state['name']}
    rows = []
    def add(label, value, unit, status, scope, source_id, period=None):
        src = sources[source_id] if source_id else {}
        rows.append({**base, 'indicator':label, 'status':status, 'value':value, 'unit':unit, 'geographic_scope':scope,
                     'period':period or src.get('period',''), 'publication':src.get('publication',''),
                     'source_id':source_id, 'source_url':src.get('url',''), 'reviewed':review})
    for field, label, unit, sid in INDICATORS:
        val = state.get(field)
        status = 'Reported'
        scope = state['name']
        if sid == 'mics' and state['partial']:
            status, scope = 'Partial sample', 'Seven surveyed LGAs in Borno'
        elif sid == 'pilot' and val is None:
            status, scope = 'Outside sample', 'Nine surveyed states'
        elif sid == 'solar':
            status, scope = 'Modelled', 'Valid resource cells within '+state['name']
        elif field == 'census_density':
            status = 'Calculated'
        if val is None and status != 'Outside sample':
            status = 'Unavailable'
        add(label, val if val is not None else '', unit, status, scope, sid)
    total = sum(s['area_km2'] for s in settlement.values())
    for category, val in settlement.items():
        add(category+' share of mapped settlement land', round(100*val['area_km2']/total,1), '% of included settlement area',
            'Calculated','Mapped blocks wholly within '+state['name'],'settlements')
    add('Documented distributor overlap', ', '.join(state['distributors']), 'operating areas', 'Reported',
        'All or part of '+state['name'], 'distribution')
    transfer = state.get('transfer')
    add('Market oversight transition', transfer['status'] if transfer else '', 'administrative milestone',
        'Reported' if transfer else 'Unverified', state['name'], transfer['source'] if transfer else 'transfer', transfer['date'] if transfer else None)
    add('Average daily electricity service', '', 'hours per customer per day', 'Unverified', state['name'], '')
    add('Total electricity expenditure', '', '₦, defined accounting period', 'Unverified', state['name'], '')
    return rows


def project_rows(state, sources, review):
    rows = []
    def add(title, category, stage, place, precision, period, sid, scope_note, record_key, ledger_id=None):
        src = sources[sid]
        key = re.sub(r'[^a-z0-9]+','-',record_key.lower()).strip('-')
        rows.append({'record_id':key,'state_id':state['id'],'state':state['name'],'title':title,'category':CATEGORIES.get(category,category),
                     'stage':stage,'place':place,'precision':precision,'period':period,'publication':src['publication'],
                     'source_id':sid,'source_url':src['url'],'scope_note':scope_note,'reviewed':review,
                     'ledger_url':'/monitor-ledger.html#'+ledger_id if ledger_id else ''})
    for p in state['projects']:
        named = p.get('place') or (EEP_CAMPUSES.get(state['id']) if p['source']=='eep' else '')
        precision = p.get('precision') or ('Named institution' if named else 'Multiple jurisdictions' if len(p['states'])>1 else 'Jurisdiction')
        place = named or ', '.join(p['states'])
        note = p.get('context') or p.get('award_scope') or sources[p['source']]['limitations']
        record_key = p['source']+'-'+(named or p['title'])
        add(p['title'], p['layer'], p['status'], place, precision, p['period'], p['source'], note, record_key, p.get('ledger_id'))
    for plant in state['selected_plants']:
        add(plant['name'], plant['fuel'], 'Plant listed', plant['name']+', '+state['name'],'Named plant','December 2024','generation',
            f'{plant["mw"]:,} MW nameplate in the selected grid-plant register. Actual output and allocation to local customers need separate evidence.',
            'generation-'+state['id']+'-'+plant['name'])
    return rows


def evidence_table(rows, sources):
    cells = []
    for row in rows:
        src = sources.get(row['source_id'])
        source_text = (anchor(src['organisation'],src['url'])+'<small>Published '+escape(src['publication'])+'</small>') if src else 'Awaiting a source'
        value = row['value']
        if isinstance(value,(int,float)):
            value = f'{value:,}'
        measure = escape(str(value))+' · ' if value != '' else ''
        cells.append('<tr><th scope="row">'+escape(row['indicator'])+'<small>'+escape(row['period'] or 'Period unverified')+'</small></th>'
                     +'<td>'+measure+escape(row['unit'])+'</td><td><strong>'+escape(row['status'])+'</strong><small>'+escape(row['geographic_scope'])+'</small></td><td>'+source_text+'</td></tr>')
    return ('<details id="coverage" class="atlas-coverage-details"><summary>Indicator coverage and sources</summary>'
            '<p>Dates refer to the period measured. A unit without a value identifies a gap in the records reviewed for this profile.</p>'
            '<div class="atlas-table-scroll" role="region" aria-label="Indicator coverage table" tabindex="0"><table class="atlas-register-table" aria-label="Indicator coverage and sources"><thead><tr>'
            '<th scope="col">Indicator and period</th><th scope="col">Value and unit</th><th scope="col">Coverage</th><th scope="col">Evidence</th></tr></thead><tbody>'
            +''.join(cells)+'</tbody></table></div></details>')


def inventory_section(state, rows, sources):
    entries = []
    for r in rows:
        src = sources[r['source_id']]
        extra = ''
        if r['source_id']=='renewvia-bayelsa':
            rea = sources['rea-bayelsa-nep']
            extra = ' · '+anchor('REA commissioning account',rea['url'])
        if r['ledger_url']:
            extra += ' · '+anchor('Follow the evidence in Monitor',r['ledger_url'])
        entries.append('<li id="project-'+escape(r['record_id'], quote=True)+'"><strong>'+escape(r['title'])+'</strong><span>'+escape(r['stage'])+' · '+escape(r['period'])+'</span>'
                       +'<span>'+escape(r['precision'])+' · '+escape(r['place'])+'</span><p>'+escape(r['scope_note'])+'</p>'
                       +anchor(src['organisation'],r['source_url'])+extra+'</li>')
    result = '<section id="projects"><h2>Project evidence in '+escape('the FCT' if state['id']=='fct' else state['name'])+'</h2>'
    if entries:
        result += '<p>Each entry identifies a published milestone or plant listing. One scheme can appear at more than one stage.</p><ul class="atlas-asset-register">'+''.join(entries)+'</ul>'
    else:
        result += '<p>The selected public records contain no named project or plant listing for this profile. An inventory from the state or operators would extend coverage.</p>'
    if state['id']=='bayelsa':
        result += '<div class="atlas-coverage-callout"><h3>Which grant reached a Bayelsa site?</h3><p>REA’s June 2025 Darway award covers six states. All On names Akeddei and Oweikorogha under its own programme. Renewvia’s 2020 facilities belong to an earlier Nigeria Electrification Project. A named site and a payment or commissioning record tied to the REA award would establish its local delivery.</p>'+anchor('Trace the Darway grant in PowerLens Monitor','/bayelsa-grant.html')+' · '+anchor('Check separate Bayelsa project records','/bayelsa-grant.html#local-records')+'</div>'
    return result+'</section>'


def directory(states, registers):
    body = ['<div class="atlas-intro"><div><div class="pl-eyebrow">PowerLens Atlas</div><h1>Where the evidence reaches</h1></div><p>Check which household surveys include a state and which project records you can trace to a place.</p></div>',
            '<section aria-label="Coverage directory"><div class="atlas-coverage-controls" hidden><label for="coverage-query">State or territory<input type="search" id="coverage-query" placeholder="Find a state or Abuja"></label><label for="coverage-sample">2024 survey coverage<select id="coverage-sample"><option value="">All jurisdictions</option><option value="included">Surveyed</option><option value="outside">Outside sample</option></select></label><button id="coverage-clear" type="button" hidden>Clear filters</button><p id="coverage-count" role="status"></p></div>',
            '<div class="atlas-table-scroll" tabindex="0" role="region" aria-label="State coverage directory"><table class="atlas-register-table" id="coverage-directory" aria-label="Survey and project coverage by state"><thead><tr><th scope="col">Jurisdiction</th><th scope="col">2021 MICS</th><th scope="col">2024 energy survey</th><th scope="col">Project evidence</th></tr></thead><tbody>']
    for s in sorted(states,key=lambda v:v['name']):
        title = 'FCT (Abuja)' if s['id']=='fct' else s['name']
        sampled = s['pilot_grid_pct'] is not None
        count = len(registers[s['id']])
        place = anchor(title,'/states/'+s['id']+'.html#coverage')
        assets = anchor(f'{count} '+('record' if count==1 else 'records'),'/states/'+s['id']+'.html#projects')
        body.append(f'<tr data-sample="{"included" if sampled else "outside"}" data-place="{escape(title.lower())}"><th scope="row">{place}</th>'
                    +'<td>'+('Seven surveyed LGAs' if s['partial'] else 'Surveyed')+'</td><td>'+('Surveyed' if sampled else 'Outside sample')+'</td><td>'+assets+'</td></tr>')
    body.append('</tbody></table></div><p id="coverage-empty" hidden>No jurisdictions match these filters.</p></section>'
                '<p>Project counts cover entries in the selected records, including plants, grant announcements and commissioning notices. A count of zero means this register has no entry for that jurisdiction.</p>'
                '<div class="atlas-downloads">'+anchor('Download indicator coverage (CSV)','/data/atlas-coverage.csv')+anchor('Download project records (CSV)','/data/atlas-project-register.csv')+anchor('Open the shared evidence register','/evidence-register.html')+'</div>'
                '<h2>Planning data</h2><p>Nigeria’s Integrated Energy Planning Tool models options for extending electricity access to 2030. Open the original to explore its layers and download conditions.</p>'
                +anchor('SEforALL and Federal Government planning tool','https://nigeria-iep.sdg7energyplanning.org/')+'<script src="/atlas-coverage.js" defer></script>')
    return ''.join(body)
