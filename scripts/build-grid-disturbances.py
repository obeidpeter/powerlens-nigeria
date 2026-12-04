"""Build the National Grid Disturbance & Collapse Ledger page and downloads."""
import csv
import json
from datetime import date
from html import escape
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
DIST = ROOT / "dist"
SOURCE = ROOT / "research/grid-disturbances.json"
CSV_FIELDS = [
    "id", "date", "quarter", "classification", "time_wat", "restored_wat",
    "restoration_minutes", "reported_cause", "source_label", "source_url", "reviewed",
]


def load():
    data = json.loads(SOURCE.read_text(encoding="utf-8"))
    check(data)
    return data


def check(data):
    date.fromisoformat(data["reviewed"])
    quarters = {q["quarter"]: q for q in data["quarters"]}
    seen = set()
    counted = {q: {"Total collapse": 0, "Partial collapse": 0} for q in quarters}
    for row in data["incidents"]:
        assert row["id"] not in seen, row["id"]
        seen.add(row["id"])
        date.fromisoformat(row["date"])
        assert row["quarter"] in quarters, row["quarter"]
        assert row["classification"] in ("Total collapse", "Partial collapse"), row["classification"]
        assert row["source_url"].startswith("https://"), row["id"]
        counted[row["quarter"]][row["classification"]] += 1
    for q, info in quarters.items():
        assert info["source_url"].startswith("https://"), q
        assert counted[q]["Total collapse"] == info["total_collapses"], f"{q}: total collapse count mismatch"
        assert counted[q]["Partial collapse"] == info["partial_collapses"], f"{q}: partial collapse count mismatch"


def write(data):
    (DIST / "data/grid-disturbances.json").write_text(
        json.dumps(data, ensure_ascii=False, indent=2) + "\n", encoding="utf-8", newline="\n"
    )
    with (DIST / "data/grid-disturbances.csv").open("w", encoding="utf-8-sig", newline="") as stream:
        writer = csv.DictWriter(stream, fieldnames=CSV_FIELDS, lineterminator="\n")
        writer.writeheader()
        for row in data["incidents"]:
            writer.writerow({
                "id": row["id"],
                "date": row["date"],
                "quarter": row["quarter"],
                "classification": row["classification"],
                "time_wat": row["time_wat"],
                "restored_wat": row["restored_wat"],
                "restoration_minutes": "" if row["restoration_minutes"] is None else row["restoration_minutes"],
                "reported_cause": row["reported_cause"],
                "source_label": row["source_label"],
                "source_url": row["source_url"],
                "reviewed": data["reviewed"],
            })

    total_incidents = len(data["incidents"])
    total_full = sum(1 for r in data["incidents"] if r["classification"] == "Total collapse")
    total_partial = sum(1 for r in data["incidents"] if r["classification"] == "Partial collapse")
    calm_quarters = sum(1 for q in data["quarters"] if q["total_collapses"] == 0 and q["partial_collapses"] == 0)

    q_rows = "".join(
        f'<tr><th scope="row">{escape(q["quarter"])}</th><td>{escape(q["period"])}</td>'
        f'<td>{q["total_collapses"]}</td><td>{q["partial_collapses"]}</td>'
        f'<td>{escape(q["summary"])}</td>'
        f'<td><a href="{escape(q["source_url"], quote=True)}">{escape(q["source_label"])}</a></td></tr>'
        for q in data["quarters"]
    )
    inc_rows = "".join(
        f'<tr id="{escape(r["id"], quote=True)}"><th scope="row"><time datetime="{escape(r["date"])}">{escape(r["date"])}</time></th>'
        f'<td>{escape(r["quarter"])}</td>'
        f'<td><strong class="{"pl-pill-danger" if r["classification"] == "Total collapse" else "pl-pill-warn"}">{escape(r["classification"])}</strong></td>'
        f'<td>{escape(r["time_wat"] or "Not specified")}</td>'
        f'<td>{escape(str(r["restoration_minutes"]) + " min" if r["restoration_minutes"] is not None else "Not specified in summary")}</td>'
        f'<td>{escape(r["reported_cause"])}</td>'
        f'<td><a href="{escape(r["source_url"], quote=True)}">{escape(r["source_label"])}</a></td></tr>'
        for r in reversed(data["incidents"])
    )
    bench_items = "".join(
        f'<li><strong>{b["year"]}:</strong> {b["total_incidents"]} system collapses recorded. {escape(b["notes"])} '
        f'<a href="{escape(b["source_url"], quote=True)}">{escape(b["source_label"])}</a></li>'
        for b in data["annual_benchmarks"]
    )

    html = f'''<!doctype html>
<html lang="en-NG"><head>
<meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="theme-color" content="#07111f"><title>National grid disturbance ledger | PowerLens Nigeria</title>
<meta name="description" content="Source-backed ledger of Nigeria’s national grid total and partial collapses from NERC quarterly and annual reports (2025 to Q2 2026).">
<link rel="icon" href="/assets/mark.svg"><link rel="stylesheet" href="/style.css"><link rel="stylesheet" href="/reader-edition.css"><link rel="stylesheet" href="/reader-display.css"><link rel="stylesheet" href="/fact-card.css">
<script defer src="/shell.js"></script><script src="/reader-display.js" defer></script><script type="module" src="/grid-card.mjs"></script>
</head><body>
<main id="content" class="pl-wrap pl-page">
<header class="pl-pagehead">
<p class="pl-eyebrow"><a href="/check.html">Numbers &amp; Intelligence</a></p>
<h1>National grid disturbance &amp; collapse ledger</h1>
<p class="pl-deck">Every total and partial national grid collapse recorded in NERC’s quarterly reports from Q1 2025 through Q2 2026, paired with zero-incident quarters and annual benchmarks.</p>
</header>
<section class="pl-strip" aria-label="Grid disturbance summary">
<div class="pl-statgrid">
<div class="pl-stat"><strong>{total_incidents}</strong><b>Recorded collapses (Q1 2025–Q2 2026)</b><p class="pl-source">{total_full} total · {total_partial} partial</p></div>
<div class="pl-stat"><strong>{calm_quarters} of {len(data["quarters"])}</strong><b>Quarters with zero collapses</b><p class="pl-source">Including Q2 2026 (April–June 2026)</p></div>
<div class="pl-stat"><strong>9 → 2</strong><b>Annual collapses (2024 vs. 2025)</b><p class="pl-source">NERC Annual Report 2025</p></div>
<div class="pl-stat"><strong>50 Hz ±0.5%</strong><b>Grid Code frequency band</b><p class="pl-source">Excursions trigger protection trips</p></div>
</div>
<div id="grid-fact-card" class="fact-card-bar" hidden data-total="{total_incidents}" data-full="{total_full}" data-partial="{total_partial}" data-calm="{calm_quarters} of {len(data["quarters"])}" data-reviewed="{escape(data["reviewed"], quote=True)}"></div>
</section>
<section>
<h2>Recorded collapse incidents (newest first)</h2>
<p>A <strong>total collapse</strong> affects the entire interconnected national grid through cascading generator shutdowns; a <strong>partial collapse</strong> trips a distinct section of the transmission network. Zero grid collapses does not mean uninterrupted household supply — local feeder outages, transformer faults and DisCo load shedding occur independently.</p>
<div class="pl-report-table" role="region" aria-label="Recorded grid collapse incidents" tabindex="0">
<table><caption>Documented national grid disturbances, Q1 2025 to Q2 2026</caption>
<thead><tr><th scope="col">Date</th><th scope="col">Quarter</th><th scope="col">Classification</th><th scope="col">Time (WAT)</th><th scope="col">Restoration</th><th scope="col">Documented cause / note</th><th scope="col">Primary source</th></tr></thead>
<tbody>{inc_rows}</tbody>
</table>
</div>
<p><a download href="/data/grid-disturbances.csv">Download grid disturbances (CSV)</a> · <a download href="/data/grid-disturbances.json">Download structured ledger (JSON)</a> · <a href="/data-dictionary.html#grid-disturbances">Column definitions</a></p>
</section>
<section>
<h2>Quarter-by-quarter ledger</h2>
<div class="pl-report-table" role="region" aria-label="Quarterly grid collapse counts" tabindex="0">
<table><caption>Quarterly totals from NERC reports</caption>
<thead><tr><th scope="col">Quarter</th><th scope="col">Months</th><th scope="col">Total collapses</th><th scope="col">Partial collapses</th><th scope="col">Summary</th><th scope="col">Report</th></tr></thead>
<tbody>{q_rows}</tbody>
</table>
</div>
</section>
<section>
<h2>Annual benchmarks &amp; methodology</h2>
<ul>{bench_items}</ul>
<p>{escape(data["method"])} Reviewed <time datetime="{escape(data["reviewed"])}">{escape(data["reviewed"])}</time>.</p>
<p><a href="/intelligence/2026-q2.html">Read the Q2 2026 finance brief</a> · <a href="/supply-diary.html">Log your local supply hours</a> · <a href="/corrections.html">Suggest a correction</a></p>
</section>
</main>
</body></html>
'''
    (DIST / "grid-disturbances.html").write_text(html, encoding="utf-8", newline="\n")


if __name__ == "__main__":
    write(load())
