"""Emit the text-only fallback used by readers, search engines and assistive software."""
from html import escape
from pathlib import Path
import json
from consumer_directory import licensee_paragraph, render_directories, service_block
from navigation import atlas_nav
from profile_evidence import coverage_rows, project_rows, inventory_section, evidence_table, directory as coverage_directory, write_rows
ROOT=Path(__file__).resolve().parents[1]
DIST=ROOT/'dist'
data=json.loads((DIST/'data'/'atlas-states.json').read_text())
settlements=json.loads((DIST/'data'/'atlas-settlements.json').read_text())['states']
sources={s['id']:s for s in data['sources']}
out=DIST/'states';out.mkdir(exist_ok=True)
def tag(s): return escape(str(s),quote=True)
def ref(id):
 s=sources[id];return f'<a href="{tag(s["url"])}">{tag(s["organisation"])}</a>'
def p(text,source=None):return f'<p>{tag(text)}'+(' '+ref(source) if source else '')+'</p>'
def layout(title,desc,body,section,*,state=None,subpage=False,head=''):
 return f'''<!doctype html><html lang="en-NG"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>{tag(title)} | PowerLens Nigeria</title><meta name="description" content="{tag(desc)}"><link rel="stylesheet" href="/style.css"><link rel="stylesheet" href="/atlas.css"><script defer src="/shell.js"></script>{head}</head><body><main id="content" class="pl-wrap atlas-wrap atlas-state-text">{atlas_nav(section, state, subpage)}{body}</main></body></html>'''
all_coverage = []
all_projects = []
registers = {}
for s in data['states']:
 records = coverage_rows(s, sources, data['reviewed'], settlements[s['id']])
 projects = project_rows(s, sources, data['reviewed'])
 all_coverage.extend(records)
 all_projects.extend(projects)
 registers[s['id']] = projects
 n=s['name']; title='FCT (Abuja)' if s['id']=='fct' else n
 content=f'<div class="atlas-intro"><div><div class="pl-eyebrow">{tag(s["zone"])}</div><h1>{tag(title)}</h1></div></div>'
 content+='<nav class="atlas-profile-nav" aria-label="In this state profile"><strong>On this page</strong><a href="#your-electricity">Local supply</a><a href="#electricity-at-home">Household electricity</a><a href="#projects">Project evidence</a><a href="#coverage">Indicator coverage</a></nav>'
 content+=service_block(s, sources)
 content+='<h2>What we know about this place</h2>'
 content+=evidence_table(records,sources)+'<script defer src="/atlas-coverage.js"></script>'
 content+='<h2 id="electricity-at-home">Electricity at home</h2>'
 if s['partial']: content+='<p class="atlas-warning">Borno’s MICS interview coverage was limited to seven LGAs. The 2021 estimates below refer to those areas. A whole-state estimate is unavailable from this table.</p>'
 values=[('Household members with access, 2021',f'{s["member_access_pct"]:.1f}%'),('Households reporting a grid connection, 2021',f'{s["hh_grid_pct"]:.1f}%'),('Households reporting off-grid electricity, 2021',f'{s["hh_offgrid_pct"]:.1f}%'),('Households reporting no electricity, 2021',f'{s["hh_none_pct"]:.1f}%'),('Households with an unknown or missing response, 2021',f'{s["hh_missing_pct"]:.1f}%')]
 content+='<dl>'+''.join(f'<dt>{tag(a)}</dt><dd>{tag(v)}</dd>' for a,v in values)+'</dl>'+p('The first row counts people. The remaining four categories count households and round independently. Access says little about how many hours power was available.','mics')
 if s['pilot_grid_pct'] is not None:
  content+='<h3>2024 residential energy survey</h3>'+p(f'In this separate survey, {s["pilot_grid_pct"]:.1f}% of dwellings reported a national grid connection. Among connected homes, {s["pilot_supply_pct"]:.1f}% had received some power in the previous 30 days. Among homes with supply, {s["pilot_estimated_billing_pct"]:.1f}% reported estimated billing. Interviews ran from 19 April to 5 May 2024.','pilot')
 else:content+=p('The selected NBS 2024 residential energy survey covered nine states. This jurisdiction was outside the sample.','pilot')
 content+='<h2>Population and geography</h2>'+p(f'The 2006 census counted {s["census_people"]:,} residents. The historical density is approximately {s["census_density"]:,.1f} residents per square kilometre, using the published administrative area.','census')+p(f'The reference boundary contains {s["lga_count"]} '+('area councils.' if s['id']=='fct' else 'local government areas.'),'boundary')
 classes=settlements[s['id']];total=sum(v['area_km2'] for v in classes.values())
 content+=p('Among mapped settlement blocks wholly inside the generalised state boundary, '+', '.join(f'{100*v["area_km2"]/total:.1f}% of their combined area is classified as {k.lower()}' for k,v in classes.items())+'. These proportions describe the shape of settlement land. Adapted under CC BY-SA 4.0.','settlements')
 content+='<h2>Distribution and the state market</h2>'+p('The reviewed operating-area records identify '+', '.join(s['distributors'])+'. A named company can cover only part of the state. State subsidiaries may manage local customer service.','distribution')+licensee_paragraph(s)
 if s['id']=='abia':content+=p('Aba Power occupies a separately licensed ring-fenced franchise within Abia.','aba')
 if s['id'] in ('ogun','lagos'):content+=p('Eko identifies southern Lagos and the Agbara area of Ogun in its service territory.','eko')

 content+='<h2>Generation and infrastructure</h2>'
 if s['selected_plants']:
  content+=p('The following grid plants appear in the selected December 2024 register. The ratings refer to installed nameplate capacity. Power injected into the interconnected grid can serve customers in other states.','generation')
  content+='<ul>'+''.join(f'<li>{tag(x["name"])} · {tag(x["fuel"])} · {x["mw"]:,} MW</li>' for x in s['selected_plants'])+'</ul>'
 else:content+=p('The selected 2024 grid-plant records do not provide a verified entry here. Other captive, embedded or off-grid plants may exist.','generation')
 content+=inventory_section(s,projects,sources)
 content+=p(f'Modelled annual photovoltaic yield across valid land cells averages {s["pvout_year"]:,} kWh per installed kWp. The calculation uses the 1994–2018 resource model. Roof angle, local shading and storage sizing affect an individual installation.','solar')
 if s['id']=='bayelsa':
  content+='<nav class="story-related" aria-label="Bayelsa electricity stories"><strong>Bayelsa electricity stories</strong><a href="/stories/grant.html">Follow the documented mini-grid grant</a><a href="/stories/fish.html">Test a Yenagoa cold-room scenario</a></nav>'
 if s['id']=='fct':
  content+='<nav class="story-related" aria-label="Abuja electricity scenarios"><strong>Abuja electricity scenarios</strong><a href="/stories/gudu.html">Compare outage responses in Gudu</a><a href="/stories/hours.html">Compare two trading days</a></nav>'
 content+='<h2>Questions for local investment planning</h2>'
 if s['partial']:
  issue='Commission a geographically representative survey of served and unserved communities before estimating a statewide connection programme. Keep sampling exclusions visible.'
 elif s['member_access_pct']<50:
  issue='Update the locations and needs of unserved households, then compare grid extension costs with stand-alone solar and mini-grids. Establish a minimum service level and the cost of maintaining it.'
 elif s['member_access_pct']>=80:
  issue='Measure outage duration and voltage quality for households and small businesses. A high access share makes continuity and billing experience especially important to investigate.'
 else:issue='Separate connection requests from interruptions among existing customers. Their remedies and financing needs are different. Ask markets, schools and clinics to document service hours before choosing upgrades.'
 content+=p(issue)
 if len(s['distributors'])>1:content+=p('Identify the responsible operator for each prospective pilot site before seeking reimbursement, interconnection or customer complaint data. Several operating areas overlap this jurisdiction.')
 if any(x['layer']=='mini' for x in s['projects']):content+=p('For the documented mini-grid work, obtain customer connections, metered sales, tariff history, uptime and maintenance finance before using the project as a replication benchmark.')
 if s['selected_plants']:content+=p('Audit distribution service independently of the presence of local generation. A power station in the state does not establish that residents receive its output.')
 content+=p('These are planning proposals. Local demand surveys, land rights, engineering studies, finance and customer affordability must be established before procurement.')
 content+='<h2>What is missing</h2>'
 content+='<details><summary>Indicators awaiting verification</summary><ul>'+''.join(f'<li><b>{tag(k)}</b>. {tag(v)}</li>' for k,v in data['gaps'].items())+'</ul></details>'
 content+=f'<div class="atlas-downloads"><a href="/data/atlas-state-indicators.csv">Download state comparisons</a><a href="/data/atlas-lga/{s["id"]}.geojson">Download local boundaries</a><a href="/corrections.html">Suggest a correction</a></div><p class="atlas-meta">Evidence reviewed 1 December 2026. Each indicator retains its own reporting period.</p>'
 (out/(s['id']+'.html')).write_text(layout(title+' electricity profile','Electricity access, distribution, modelled solar potential and documented project milestones in '+n+'.',content,'profiles',state=s['id'],subpage=True))
write_rows(DIST/'data'/'atlas-coverage.csv', all_coverage)
write_rows(DIST/'data'/'atlas-project-register.csv', all_projects)
(DIST/'atlas-coverage.html').write_text(layout('Atlas coverage directory', 'Compare survey coverage and project evidence across all 36 states and the FCT.', coverage_directory(data['states'], registers), 'coverage'))
render_directories(data['states'], layout, sources)
directory='''<header class="atlas-intro atlas-directory-intro"><h1>State profiles</h1><p>Browse all 36 states and the FCT by geopolitical zone. Each profile covers local supply, survey figures and documented projects.</p></header>
<div class="atlas-coverage-controls" id="profile-search" hidden><label for="state-filter">Find a state or the FCT<input type="search" id="state-filter" placeholder="State name, FCT or Abuja" autocomplete="off"></label><span id="state-count" role="status"></span></div>
<p id="state-empty" hidden>No matching place. Try another name or clear the search.</p><div class="atlas-zone-grid">'''
for zone in sorted({s['zone'] for s in data['states']}):
 directory+='<section class="atlas-zone" data-place-group><h2>'+tag(zone)+'</h2><ul>'
 for s in sorted((s for s in data['states'] if s['zone']==zone), key=lambda s:s['name']):
  label='Federal Capital Territory (Abuja)' if s['id']=='fct' else s['name']
  directory+=f'<li data-place="{tag(label+" "+s["id"])}"><a href="/states/{tag(s["id"])}.html">{tag(label)}</a></li>'
 directory+='</ul></section>'
directory+='</div><script defer src="/regulators.js"></script>'
(out/'index.html').write_text(layout('State electricity profiles','Browse electricity profiles for every Nigerian state and the FCT.',directory,'profiles'))
