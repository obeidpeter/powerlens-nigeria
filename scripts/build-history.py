from collections import defaultdict
from html import escape
from pathlib import Path
from urllib.parse import urlencode
import csv
import json
import re

ROOT = Path(__file__).resolve().parents[1]
DIST = ROOT / "dist"
ORIGIN = "https://powerlens-nigeria.mossy-gleam-3974.chatgpt.site"
TRACKS = ("Policy", "Finance", "Infrastructure", "Service")
CHAPTER_DIR = DIST / "history"


def anchor(url, label, extra=""):
    return f'<a href="{escape(url, quote=True)}"{extra}>{escape(label)}</a>'


def source_line(s):
    return f'<p class="hy-source">{anchor(s["url"], s["title"])} <span>· {escape(s["publisher"])} · {escape(s["date"])}</span></p>'


def build_register():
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
    (DIST / "data/history-records.json").write_text(json.dumps(data, ensure_ascii=False, indent=2) + "\n")
    return data


def wrapper(url, title, desc, body):
    htitle = escape(title)
    descr = escape(desc, quote=True)
    return f'''<!doctype html>
<html lang="en-NG"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>{htitle} | PowerLens History</title><meta name="description" content="{descr}"><link rel="canonical" href="{ORIGIN}{url}">
<meta name="theme-color" content="#173f34"><meta property="og:title" content="{htitle}"><meta property="og:description" content="{descr}">
<link rel="icon" href="/assets/mark.svg"><link rel="stylesheet" href="/style.css"><link rel="stylesheet" href="/history/chapters.css"><script defer src="/shell.js"></script></head>
<body data-page="history-chapter"><noscript><nav><a href="/">Overview</a> · <a href="/history.html">PowerLens History</a> · <a href="/library.html">Library</a></nav></noscript>
<main class="pl-wrap pl-page hy-page" id="content">{body}</main></body></html>'''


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
<details><summary>Read the yearly values</summary><table><thead><tr><th scope="col">Year</th><th scope="col">Population with access</th></tr></thead><tbody>{"".join(rows)}</tbody></table></details>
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
    chapter_sources = f'<a href="/data/history-records.json" download>Download the history evidence register (JSON)</a>'
    correction = "/corrections.html?" + urlencode({"page":ch["url"],"claim":ch["name"] + " electricity history","period":ch["period"]})
    return f'''<p class="hy-crumb">{anchor("/history.html","PowerLens History")} / Administration chapter</p>
<header><p class="pl-eyebrow">{escape(ch["name"])} · {escape(ch["period"])}</p><h1>{escape(ch["title"])}</h1><p class="pl-deck">{escape(ch["intro"])}</p></header>
<nav class="hy-tabs" aria-label="Evidence tracks">{track_nav}</nav>
<div class="hy-chapter-layout"><div>{"".join(groups_html)}</div><aside>{access_chart(ch, access, data["sources"]["wdi-access"])}
<section class="hy-gap"><h2>What the record leaves open</h2><p>{escape(ch["gap"])}</p>{cross_link}</section></aside></div>
{project_box}{chapter_nav(data["chapters"], ch["id"])}
<p class="hy-links">{chapter_sources} · {anchor(correction,"Suggest a correction")}</p>'''


def project_body(project, data):
    chapters = {ch["id"]:ch for ch in data["chapters"]}
    stages = []
    for row in project["stages"]:
        ch = chapters[row["chapter"]]
        rec = next(r for r in ch["records"] if r["id"] == row["record"])
        stages.append(f'''<li><span class="hy-stage-date">{escape(rec["date"])}<small>{anchor(rec["url"],ch["name"])}</small></span>
        <div><p class="hy-small">{escape(rec["kind"])}</p><h2>{escape(rec["title"])}</h2><p>{escape(rec["body"])}</p>{source_line(data["sources"][rec["source"]])}</div></li>''')
    return f'''<p class="hy-crumb">{anchor("/history.html","PowerLens History")} / Project history</p>
<header><p class="pl-eyebrow">Hydroelectricity · Niger State</p><h1>{escape(project["title"])}</h1><p class="pl-deck">{escape(project["intro"])}</p></header>
<ol class="hy-trail">{"".join(stages)}</ol>
<aside class="hy-gap"><h2>Where did the power go?</h2><p>The national grid connects customers in many states. Zungeru’s generation figures establish output at the plant. Local supply hours would need dated observations from a named feeder or customer. Final project expenditure would need reconciled payment records.</p><p>{anchor("/states/niger.html","Explore Niger State in the Atlas")}</p></aside>
{chapter_nav(data["chapters"])}<p class="hy-links">{anchor("/data/history-records.json","Download the project and chapter records (JSON)", " download")} · {anchor("/corrections.html?" + urlencode({"page":project["url"],"claim":project["title"]}),"Suggest a correction")}</p>'''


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
    panel = f'''<!--history-chapters:start--><section class="hy-hub" aria-labelledby="hy-chapter-title"><h2 id="hy-chapter-title">Read by administration</h2>
{chapter_nav(data["chapters"])}{project_link(project)}
<section class="hy-themes"><h2>Follow a theme across administrations</h2>{"".join(tracks)}</section></section>
<h2 class="hy-timeline-head">Timeline of sector reforms</h2><!--history-chapters:end-->'''
    target = DIST / "history.html"
    html = target.read_text()
    html = re.sub(r"<!--history-chapters:start-->.*?<!--history-chapters:end-->", "", html, flags=re.S)
    before = '<div id="controls">'
    if before not in html:
        raise ValueError("History exploration controls missing")
    html = html.replace(before, panel + before, 1)
    css = '<link rel="stylesheet" href="/history/chapters.css">'
    if css not in html:
        html = html.replace("</head>", css + "</head>", 1)
    html = html.replace('<div class="pl-eyebrow">History of reform</div>', '<div class="pl-eyebrow">PowerLens History</div>', 1)
    target.write_text(html)


def main():
    CHAPTER_DIR.mkdir(exist_ok=True)
    data = build_register()
    with (DIST / "data/wdi-access.csv").open() as f:
        access = {int(row["year"]):row for row in csv.DictReader(f)}
    project = data["projects"][0]
    for ch in data["chapters"]:
        page = wrapper(ch["url"], ch["name"] + " · " + ch["title"], ch["intro"], chapter_body(ch, data, access, project))
        (CHAPTER_DIR / (ch["id"] + ".html")).write_text(page)
    (CHAPTER_DIR / (project["id"] + ".html")).write_text(wrapper(project["url"], project["title"], project["intro"], project_body(project,data)))
    update_hub(data)


if __name__ == "__main__":
    main()
