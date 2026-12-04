from collections import defaultdict
from html import escape
from pathlib import Path
from urllib.parse import urlencode
import argparse
import csv
import json
import re

ROOT = Path(__file__).resolve().parents[1]
DIST = ROOT / "dist"
ORIGIN = "https://powerlens-nigeria.mossy-gleam-3974.chatgpt.site"
TRACKS = ("Policy", "Finance", "Infrastructure", "Service")
CHAPTER_DIR = DIST / "history"
ZUNGERU_MILESTONES = {
    "zungeru-contract": ("Construction agreement", "zungeru-construction.webp"),
    "zungeru-concession": ("Operating concession", "zungeru-concession.webp"),
    "zungeru-grid": ("First grid export", "zungeru-export.webp"),
}
RAIL_SCRIPT = '<script defer src="/history/milestones.js"></script>'


def anchor(url, label, extra=""):
    return f'<a href="{escape(url, quote=True)}"{extra}>{escape(label)}</a>'


def source_line(s):
    return f'<p class="hy-source">{anchor(s["url"], s["title"])} <span>· {escape(s["publisher"])} · {escape(s["date"])}</span></p>'


def read_register():
    data = json.loads((ROOT / "research/history-chapters.json").read_text())
    sources = data["sources"]
    with (ROOT / "research/national-source-register.csv").open(encoding="utf-8-sig") as f:
        original_sources = {s["id"]: s for s in csv.DictReader(f)}
    required = {r["source"] for ch in data["chapters"] for r in ch["records"]}
    for key in sorted(required - sources.keys()):
        row = original_sources[key]
        sources[key] = {"title": row["title"], "publisher": row["organisation"], "date": row["date"], "url": row["url"]}
    for ch in data["chapters"]:
        ch["url"] = f'/history/{ch["id"]}.html'
        for rec in ch["records"]:
            rec["url"] = f'{ch["url"]}#{rec["id"]}'
    for project in data["projects"]:
        project["url"] = f'/history/{project["id"]}.html'
    return data


def wrapper(url, title, desc, body):
    htitle = escape(title)
    descr = escape(desc, quote=True)
    is_zungeru = url == "/history/zungeru.html"
    feature_styles = '<link rel="stylesheet" href="/feature-edition.css"><link rel="stylesheet" href="/history/zungeru-feature.css">' if is_zungeru else ''
    page_class = ' hy-cinematic-page' if is_zungeru else ''
    body_class = ' class="grid-after-dark-feature"' if is_zungeru else ''
    return f'''<!doctype html>
<html lang="en-NG"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>{htitle} | PowerLens History</title><meta name="description" content="{descr}"><link rel="canonical" href="{ORIGIN}{url}">
<meta name="theme-color" content="#173f34"><meta property="og:title" content="{htitle}"><meta property="og:description" content="{descr}">
<link rel="icon" href="/assets/mark.svg"><link rel="stylesheet" href="/style.css"><link rel="stylesheet" href="/history/chapters.css">{feature_styles}<script defer src="/shell.js"></script>{RAIL_SCRIPT if 'data-milestone-rail' in body else ''}</head>
<body data-page="history-chapter"{body_class}><noscript><nav aria-label="Site navigation"><a href="/">Overview</a> · <a href="/history.html">PowerLens History</a> · <a href="/library.html">Library</a></nav></noscript>
<main class="pl-wrap pl-page hy-page{page_class}" id="content">{body}</main></body></html>'''


def chapter_nav(chapters, current=None):
    entries = []
    for ch in chapters:
        attrs = ' aria-current="page"' if current == ch["id"] else ""
        entries.append(f'<a href="{ch["url"]}"{attrs}><span>{escape(ch["period"])}</span><strong>{escape(ch["name"])}</strong></a>')
    return '<nav class="hy-chapters" aria-label="Administration chapters">' + "".join(entries) + '</nav>'


def access_chart(ch, access, source):
    start, finish = ch["years"]
    series = [access[year] for year in range(start, finish + 1) if year in access]
    bars = []
    rows = []
    for row in series:
        value = float(row["value"])
        txt = f'{value:.1f}%'
        bars.append(f'<li aria-hidden="true"><span class="hy-bar-space"><i style="height:{value:.2f}%"></i></span><span>{row["year"]}</span></li>')
        rows.append(f'<tr><th scope="row">{row["year"]}</th><td>{txt}</td></tr>')
    return f'''<figure class="hy-figure"><figcaption><strong>Electricity access during the term</strong><span>Share of Nigeria’s population with access, 0–100% scale</span></figcaption>
<div class="hy-plot" aria-hidden="true"><div class="hy-axis"><span>100%</span><span>50%</span><span>0%</span></div><ul class="hy-bars">{"".join(bars)}</ul></div>
<details><summary>Read the yearly values</summary><table aria-label="Population with electricity access during {escape(ch['name'])}’s term"><thead><tr><th scope="col">Year</th><th scope="col">Population with access</th></tr></thead><tbody>{"".join(rows)}</tbody></table></details>
<p class="hy-figure-note">Each value covers a full calendar year. Handover years include parts of two presidential terms. Access can include grid and off-grid electricity.</p>
{source_line(source)}</figure>'''


def record_card(rec, sources):
    return f'''<article class="hy-card" id="{rec["id"]}">
<p class="hy-record-date">{escape(rec["date"])} <span>· {escape(rec["kind"])}</span></p>
<h3>{escape(rec["title"])}</h3><p>{escape(rec["body"])}</p>
<p class="hy-scope">Coverage · {escape(rec["scope"])}</p>{source_line(sources[rec["source"]])}</article>'''


def project_link(project):
    return f'<aside class="hy-project-link"><div><span class="hy-small">Project history · Niger State</span><h2>{anchor(project["url"], project["title"])}</h2></div><p>Trace the construction deal, operating concession and first grid export.</p></aside>'


def chapter_body(ch, data, access, project):
    groups = defaultdict(list)
    for rec in ch["records"]:
        groups[rec["track"]].append(rec)
    track_nav = " ".join(anchor("#track-" + track.lower(), track) for track in TRACKS)
    groups_html = []
    for track in TRACKS:
        cards = "".join(record_card(r, data["sources"]) for r in groups[track])
        groups_html.append(f'<section class="hy-group" id="track-{track.lower()}"><h2>{track}</h2><div>{cards}</div></section>')
    project_box = project_link(project) if ch["id"] in {s["chapter"] for s in project["stages"]} else ""
    cross = {"obasanjo":("/history/yaradua.html#additional-funding","Follow the next NIPP funding decision"),
             "yaradua":("/history/obasanjo.html#initial-funding","Read the original NIPP funding decision"),
             "tinubu":("/bayelsa-grant.html","Follow the Bayelsa mini-grid grant")}.get(ch["id"])
    cross_link = f'<p>{anchor(*cross)}</p>' if cross else ""
    chapter_sources = f'<a href="/data/history-records.json" download>Download the history source register (JSON)</a>'
    correction = "/corrections.html?" + urlencode({"page":ch["url"],"claim":ch["name"] + " electricity history","period":ch["period"]})
    return f'''<p class="hy-crumb">{anchor("/history.html","PowerLens History")} / Administration chapter</p>
<header><p class="pl-eyebrow">{escape(ch["name"])} · {escape(ch["period"])}</p><h1>{escape(ch["title"])}</h1><p class="pl-deck">{escape(ch["intro"])}</p></header>
<nav class="hy-tabs" aria-label="Evidence tracks">{track_nav}</nav>
<div class="hy-chapter-layout"><div>{"".join(groups_html)}</div><aside>{access_chart(ch, access, data["sources"]["wdi-access"])}
<section class="hy-gap"><h2>What the record leaves open</h2><p>{escape(ch["gap"])}</p>{cross_link}</section></aside></div>
{project_box}{chapter_nav(data["chapters"], ch["id"])}
<p class="hy-links">{chapter_sources} · {anchor(correction,"Suggest a correction")}</p>'''


def project_records(project, data):
    chapters = {ch["id"]: ch for ch in data["chapters"]}
    for row in project["stages"]:
        ch = chapters[row["chapter"]]
        rec = next(r for r in ch["records"] if r["id"] == row["record"])
        yield ch, rec, data["sources"][rec["source"]]


def milestone_rail(project, data, cinematic=False):
    first_source = None
    tabs = []
    panels = []
    for chapter, record, source in project_records(project, data):
        key = record["id"]
        if key not in ZUNGERU_MILESTONES:
            continue
        label, art = ZUNGERU_MILESTONES[key]
        date = escape(record["date"])
        panel_id = f"milestone-{key}"
        if first_source is None:
            first_source = source
        if cinematic:
            tabs.append(f'''<a class="hy-milestone hy-hero-stop" id="select-{key}" href="#{panel_id}"><span class="hy-stop-shape"><strong>{escape(label)}</strong></span><span class="hy-stop-date">{date}</span></a>''')
        else:
            tabs.append(f'''<a class="hy-milestone" id="select-{key}" href="#{panel_id}">
<img src="/history/{art}" alt="" width="510" height="377" decoding="async">
<span class="hy-marker" aria-hidden="true"></span><strong>{label}</strong><span class="hy-when">{date}</span></a>''')
        panels.append(f'''<article class="hy-milestone-panel" id="{panel_id}">
<div class="hy-milestone-evidence"><p class="hy-small">{date} · {anchor(record["url"], chapter["name"])}</p>
<h2>{label}</h2><p>{escape(record["body"])}</p></div>
<div class="hy-milestone-source"><p class="hy-doc-org">{escape(source["publisher"])}</p>
<p>{escape(source["title"])} · {escape(source["date"])}</p>
{anchor(source["url"], "Read the source", ' class="hy-source-action" aria-label="Read the source for ' + label.lower() + '"')}</div></article>''')
    if cinematic:
        first, divider, remaining = project["title"].partition(" across ")
        headline = (f'<span>{escape(first + " across")}</span> <span>{escape(remaining)}</span>'
                    if divider else escape(project["title"]))
        source_link = anchor(first_source["url"], "Read the source", ' id="hy-active-source" class="hy-hero-source" aria-label="Read the source for construction agreement"')
        return f'''<section class="hy-cinematic" aria-labelledby="hy-project-title" data-milestone-rail data-first-milestone="select-zungeru-contract">
<div class="hy-hero grid-after-dark-feature">
<img class="hy-dusk" src="/assets/feature-edition/zungeru-dusk.webp" alt="" width="857" height="678" fetchpriority="high" decoding="async">
<header class="hy-hero-copy"><p class="hy-feature-label">{anchor("/history.html","History")}<span>Niger State</span></p>
<h1 id="hy-project-title">{headline}</h1>
<p class="hy-hero-deck">A construction agreement in 2013. A concession decision in 2023. The first export of electricity in 2024. Follow the records behind each step at Nigeria’s Zungeru hydropower plant.</p>
<div class="hy-source-row">{source_link}<span id="hy-active-credit" aria-live="polite">{escape(first_source["publisher"])}</span></div></header>
<p class="hy-stamp">AI-generated editorial illustration · PowerLens</p>
<nav class="hy-rail hy-hero-rail" aria-label="Zungeru project milestones">{"".join(tabs)}</nav></div>
<div class="hy-milestone-panels hy-document-width">{"".join(panels)}</div></section>'''
    return f'''<section class="hy-visual" aria-labelledby="hy-project-title" data-milestone-rail>
<header class="hy-feature-heading"><p class="pl-eyebrow">PowerLens History <span>· Niger State</span></p>
<h2 id="hy-project-title">{escape(project["title"])}</h2></header>
<div class="hy-rail" aria-label="Zungeru project milestones">{"".join(tabs)}</div>
<p class="hy-art-credit">AI-generated hydroelectric illustrations for PowerLens</p>
<div class="hy-milestone-panels">{"".join(panels)}</div></section>'''


def hydro_link():
    return '''<a class="hy-hydro-link" href="/hydropower.html">
<img src="/history/hydropower-cutaway.webp" width="1100" height="520" alt="" loading="lazy">
<span><strong>Inside a hydroelectric station</strong><span>Rotate the cutaway and change the flow through the turbine.</span></span></a>'''


def project_body(project, data):
    stages = []
    for ch, rec, source in project_records(project, data):
        if rec["id"] in ZUNGERU_MILESTONES:
            continue
        stages.append(f'''<li><span class="hy-stage-date">{escape(rec["date"])}<small>{anchor(rec["url"],ch["name"])}</small></span>
        <div><p class="hy-small">{escape(rec["kind"])}</p><h3>{escape(rec["title"])}</h3><p>{escape(rec["body"])}</p>{source_line(source)}</div></li>''')
    return f'''{milestone_rail(project, data, cinematic=True)}
<div class="hy-document-width hy-followup">
{hydro_link()}
<h2 class="hy-further-title">Financing and generation</h2>
<ol class="hy-trail">{"".join(stages)}</ol>
<aside class="hy-gap"><h2>Where did the power go?</h2><p>The national grid connects customers in many states. Zungeru’s generation figures establish output at the plant. Local supply hours would need dated observations from a named feeder or customer. Final project expenditure would need reconciled payment records.</p><p>{anchor("/states/niger.html","Explore Niger State in the Atlas")}</p></aside>
{chapter_nav(data["chapters"])}<p class="hy-links">{anchor("/data/history-records.json","Download the project and chapter records (JSON)", " download")} · {anchor("/corrections.html?" + urlencode({"page":project["url"],"claim":project["title"]}),"Suggest a correction")}</p></div>'''


def update_hub(data):
    project = data["projects"][0]
    tracks = []
    for track in TRACKS:
        entries = []
        for ch in data["chapters"]:
            records = [r for r in ch["records"] if r["track"] == track]
            links = "".join(f'<li><span>{escape(rec["date"])}</span> {anchor(rec["url"],rec["title"])}</li>' for rec in records)
            entries.append(f'<li><strong>{escape(ch["name"])}</strong><ul>{links}</ul></li>')
        tracks.append(f'<details name="hy-theme"><summary>{track}</summary><ol>{"".join(entries)}</ol></details>')
    panel = f'''<!--history-chapters:start--><header class="hy-archive-intro"><p class="pl-eyebrow">PowerLens History</p>
<h1>Nigeria’s electricity history since 1999</h1><p class="pl-deck">Choose a presidency to see what changed in electricity policy, funding, infrastructure and access — or start with plain-language lessons on how the grid works.</p></header>
<aside class="hy-learn-bar" aria-labelledby="hy-learn-heading"><div class="hy-learn-bar-head"><div><h2 id="hy-learn-heading">New to Nigeria’s power sector? Learn the basics</h2><p>Start with eight short lessons or follow the national grid from power station to street transformer.</p></div></div><nav class="hy-learn-links" aria-label="Learning guides and explainers"><a href="/learn.html">8 plain-language lessons →</a><a href="/investigation.html">Why do the lights go out?</a><a href="/stories.html">3D interactive stories</a><a href="/street-mystery.html">Street mystery</a></nav></aside>
<section class="hy-hub" aria-labelledby="hy-chapter-title"><h2 id="hy-chapter-title">Choose a presidency</h2>
{chapter_nav(data["chapters"])}
<nav class="hy-archive-links" aria-label="More ways to explore electricity history"><a href="#hy-timeline">Browse the timeline</a><a href="#hy-themes">Explore by topic</a><a href="{project["url"]}">Follow the Zungeru project</a></nav></section>
{milestone_rail(project, data)}
<p class="hy-full-project">{anchor(project["url"], "Explore Zungeru’s financing and generation records")}</p>
{hydro_link()}
<section class="hy-hub hy-themes" id="hy-themes"><h2>Follow a theme across administrations</h2>{"".join(tracks)}</section>
<h2 id="hy-timeline" class="hy-timeline-head">Timeline of sector reforms</h2><!--history-chapters:end-->'''
    target = DIST / "history.html"
    html = target.read_text()
    # The shared page generator provides the shell and the sector reform explorer.
    # The History edition owns the featured story and archive above that explorer.
    html, count = re.subn(r'(<main\b[^>]*>).*?(?=<div id="controls">)', lambda m: m[1] + panel, html, count=1, flags=re.S)
    if count != 1:
        raise ValueError("History exploration controls missing")
    css = '<link rel="stylesheet" href="/history/chapters.css">'
    if css not in html:
        html = html.replace("</head>", css + "</head>", 1)
    if RAIL_SCRIPT not in html:
        html = html.replace("</head>", RAIL_SCRIPT + "</head>", 1)
    target.write_text(html)


def render_project(project, data):
    path = CHAPTER_DIR / (project["id"] + ".html")
    path.write_text(wrapper(project["url"], project["title"], project["intro"], project_body(project, data)))


def main():
    parser = argparse.ArgumentParser(description="Render the PowerLens History edition.")
    parser.add_argument("--zungeru-only", action="store_true", help="Render the Zungeru project page without updating any other output.")
    args = parser.parse_args()
    CHAPTER_DIR.mkdir(exist_ok=True)
    data = read_register()
    project = next(item for item in data["projects"] if item["id"] == "zungeru")
    if args.zungeru_only:
        render_project(project, data)
        return
    (DIST / "data/history-records.json").write_text(json.dumps(data, ensure_ascii=False, indent=2) + "\n")
    with (DIST / "data/wdi-access.csv").open() as f:
        access = {int(row["year"]):row for row in csv.DictReader(f)}
    for ch in data["chapters"]:
        page = wrapper(ch["url"], ch["name"] + " · " + ch["title"], ch["intro"], chapter_body(ch, data, access, project))
        (CHAPTER_DIR / (ch["id"] + ".html")).write_text(page)
    render_project(project, data)
    update_hub(data)


if __name__ == "__main__":
    main()
