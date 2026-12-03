"""Build the Atlas service drawer and its low-data administrative locator."""
from html import escape
from pathlib import Path
from xml.etree import ElementTree as ET
import json
import re
import sys

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "atlas"))
from consumer_directory import (FEDERAL, REVIEWED, SOURCES, complaint_route, date_label, link,
                                operator_links, pretty_date, route)
from navigation import atlas_nav
DIST = ROOT / "dist"
START = '<!--atlas-reader-feature-->'
END = '<!--/atlas-reader-feature-->'


def locator(states):
    preview = ET.parse(DIST / "data/atlas-preview.svg").getroot()
    names = {state["name"]: state["id"] for state in states}
    paths = []
    for path in preview.findall("{*}path"):
        title = path.findtext("{*}title")
        paths.append(f'<path id="{names[title]}" d="{escape(path.attrib["d"])}"><title>{escape(title)}</title></path>')
    if len(paths) != len(states):
        raise ValueError("Atlas locator needs one reviewed shape per jurisdiction.")
    # The existing survey map owns these paths. This locator omits its data colours.
    svg = ('<svg xmlns="http://www.w3.org/2000/svg" viewBox="' + preview.attrib["viewBox"] + '" role="img">'
           '<title>Jurisdictions of Nigeria</title><desc>State and FCT boundaries from OSGOF, Ehealth, UNCS, OCHA Nigeria and OCHA FIS, via HDX. CC BY 3.0 IGO, adapted by PowerLens Nigeria. The selected jurisdiction is highlighted.</desc>'
           '<style>path{fill:#0f3441;stroke:#5a8996;stroke-width:1.15;fill-rule:evenodd}path:target{fill:#ffc05b;stroke:#fff1cf;stroke-width:2}</style>'
           + ''.join(paths) + '</svg>\n')
    target = DIST / "data/atlas-locator.svg"
    if not target.exists() or target.read_text() != svg:
        target.write_text(svg)


def reader_panel(state):
    key = state["id"]
    row = route(state)
    title = 'Electricity in the FCT' if key == 'fct' else 'Electricity in ' + state['name']
    supplier = '<p>' + operator_links(state) + '</p><p>Match the supplier or subsidiary to the name printed on your bill.</p>'
    regulator = ('<p><strong>' + escape(row['name']) + '</strong></p><p>' + escape(date_label(row))
                 + '. ' + link('Jurisdiction source', row['source']) + '</p>')
    procedure = SOURCES['federal_complaints'] if row['name'] == FEDERAL or key == 'akwa-ibom' else SOURCES['state_complaints']
    complaint = (complaint_route(state, row) + '<p>' + link('Prepare a complaint record', '/complaint-record.html')
                 + ' · ' + link('Official complaint procedure', procedure) + '</p>')
    disclosures = ''.join('<details><summary>' + question + '</summary><div>' + body + '</div></details>'
                          for question, body in [('Who supplies me?', supplier), ('Who regulates my supply?', regulator), ('How do I complain?', complaint)])
    return (f'<h2>{escape(title)}</h2><div class="atlas-service-questions">{disclosures}</div>'
            f'<a class="atlas-profile-action" href="/states/{key}.html">Read the {escape("FCT" if key == "fct" else state["name"])} profile</a>')


def markup(states):
    fct = next(state for state in states if state['id'] == 'fct')
    options = ''.join(f'<option value="{s["id"]}"' + (' selected' if s["id"] == "fct" else '') + '>' +
                      escape('FCT (Abuja)' if s["id"] == "fct" else s["name"]) + '</option>' for s in states)
    templates = ''.join(f'<template id="atlas-service-{s["id"]}">{reader_panel(s)}</template>' for s in states if s["id"] != 'fct')
    return START + atlas_nav('guide', 'fct') + f'''<header class="atlas-place-bar" id="local-guide"><div><h1>PowerLens Atlas</h1>
<p>Find your electricity supplier, regulator and complaint route.</p></div>
<label hidden id="atlas-place-control" for="atlas-place-picker">Choose a state or the FCT<select id="atlas-place-picker">{options}</select></label></header>
<section class="atlas-place-feature" id="atlas-place-feature" aria-label="Local electricity guide">
<figure class="atlas-place-landscape"><div id="atlas-place-visual"><noscript><img src="/data/atlas-locator.svg#fct" width="660" height="520" alt="Federal Capital Territory highlighted within Nigeria"></noscript></div>
<figcaption id="atlas-place-caption">Starting profile · Federal Capital Territory</figcaption></figure>
<article class="atlas-place-drawer"><div id="atlas-place-skyline"></div><div id="atlas-place-services">{reader_panel(fct)}</div></article></section>
<template id="atlas-terrain-picture"><img src="/assets/feature-edition/abuja-terrain.webp" width="1006" height="804" alt="Illustrated aerial view of the Abuja landscape"></template>
<template id="atlas-skyline-picture"><figure><img src="/assets/feature-edition/abuja-skyline.webp" width="659" height="345" alt="Illustrated Abuja skyline at dusk with a transmission tower"><figcaption>AI illustration · Abuja skyline</figcaption></figure></template>
{templates}
<section id="national-map" aria-labelledby="national-map-title" class="atlas-national-intro"><h2 id="national-map-title">Explore the national map</h2>
<p>Choose a map layer, then select a state to see the evidence for that place.</p>
<p class="atlas-data-credit">Consumer routes reviewed {pretty_date(REVIEWED)}. {link("Source for administrative boundaries", "https://data.humdata.org/dataset/cod-ab-nga")} · {link("CC BY 3.0 IGO", "https://creativecommons.org/licenses/by/3.0/igo/")}</p></section>''' + END


def apply_atlas_feature(src):
    states = json.loads((DIST / 'data/atlas-states.json').read_text())['states']
    locator(states)
    feature = markup(states)
    if START in src:
        src = re.sub(re.escape(START) + '.*?' + re.escape(END), lambda _: feature, src, count=1, flags=re.S)
    else:
        src, count = re.subn(r'<nav class="atlas-view-nav".*?</nav>\s*<header class="atlas-intro">.*?</header>',
                              lambda _: feature, src, count=1, flags=re.S)
        if count != 1:
            raise ValueError("Missing Atlas explore-page header for the local electricity guide.")
    if 'grid-after-dark-feature' not in re.search(r'<body\b[^>]*>', src)[0]:
        src = re.sub(r'<body>', '<body class="grid-after-dark-feature">', src, count=1)
    for asset in ['feature-edition.css', 'atlas-place.css']:
        if 'href="/' + asset + '"' not in src:
            src = src.replace('</head>', '<link rel="stylesheet" href="/' + asset + '"></head>', 1)
    if 'src="/atlas-place.js"' not in src:
        src = src.replace('</head>', '<script defer src="/atlas-place.js"></script></head>', 1)
    return src


def comparison_picker(states, survey_url):
    def access_value(state):
        if state['partial']:
            return 'Partial sample (seven local government areas)'
        value = state.get('member_access_pct')
        return f'{value:.1f}%' if value is not None else 'Unavailable'

    by_id = {s["id"]: s for s in states}
    first, second = by_id["lagos"], by_id["bayelsa"]
    default_reading = "   |   ".join(s["name"] + " · " + access_value(s) for s in (first, second))

    def options(selected, include_access=False):
        return ''.join(f'<option value="{s["id"]}"' + (f' data-access="{access_value(s)}"' if include_access else '') + (' selected' if s['id'] == selected else '') + '>'
                       + escape('FCT (Abuja)' if s['id'] == 'fct' else s['name']) + '</option>' for s in states)

    return f'''<section id="comparison-start" class="atlas-pair-start" aria-labelledby="pair-heading">
<h2 id="pair-heading" class="atlas-sr">Choose two places</h2>
<div class="atlas-pickers" id="pair-pickers">
<label for="state">First state or FCT</label><select id="state" disabled>{options('lagos', include_access=True)}</select>
<label for="pair-state">Compare with</label><select id="pair-state" disabled>{options('bayelsa')}</select></div>
<div class="atlas-quick-reading"><h2>Electricity access in 2021</h2>
<p id="pair-quick-result" role="status" aria-atomic="true">{escape(default_reading)}</p>
<p>Share of people living in a household with electricity. The survey did not measure hours of supply. <a href="{escape(survey_url, quote=True)}">NBS and UNICEF survey, table SR.2.1</a></p></div>
<nav class="atlas-pair-links" id="pair-profiles" aria-label="Open state profiles">
<a class="atlas-profile-link" href="/states/lagos.html">Lagos profile</a>
<a class="atlas-profile-link" href="/states/bayelsa.html">Bayelsa profile</a></nav></section>'''


def apply_comparison_picker(src):
    dataset = json.loads((DIST / 'data/atlas-states.json').read_text())
    survey_url = next(s['url'] for s in dataset['sources'] if s['id'] == 'mics')
    return re.sub(
        r'<!--atlas-pair-start-->.*?<!--/atlas-pair-start-->',
        lambda _: '<!--atlas-pair-start-->' + comparison_picker(dataset['states'], survey_url) + '<!--/atlas-pair-start-->',
        src, count=1, flags=re.S)
