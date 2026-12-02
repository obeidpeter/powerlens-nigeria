"""Build the public figure register and its machine-readable download."""
import csv
import json
from datetime import date
from decimal import Decimal
from html import escape as e
from pathlib import Path

DIST = Path(__file__).resolve().parents[1] / "dist"
DATA = DIST / "data/intelligence"
register = json.loads((DATA / "figure-revisions.json").read_text())
status_labels = {"revised": "NERC confirmed a revision", "unchanged": "Same published value", "rounded": "Rounded in the highlights"}
filter_labels = {"revised": "Confirmed revisions", "unchanged": "Unchanged values", "rounded": "Rounding"}

def publication(locator):
    loc = register["locators"][locator]
    edition = register["editions"][loc["edition"]]
    return {**loc, **edition, "href": f'{edition["url"]}#page={loc["page"]}'}

def formatted(value, unit):
    amount = f"{Decimal(value):,f}"
    if unit == "₦bn":
        return "₦" + amount + "bn"
    if unit == "%":
        return amount + "%"
    return amount + " " + unit

def version(row, key):
    side = row[key]
    src = publication(side["source"])
    human_date = date.fromisoformat(src["published"]).strftime("%-d %B %Y")
    label = "Earlier publication" if key == "earlier" else "Later publication"
    return (f'<div class="rev-version"><p class="rev-side-label">{label}</p>'
            f'<strong>{e(formatted(side["value"], row["unit"]))}</strong><p>{e(src["label"])} · '
            f'<time datetime="{src["published"]}">{human_date}</time></p>'
            f'<a href="{e(src["href"])}">{e(src["locator"])}</a></div>')

def card(row, first):
    delta = Decimal(row["later"]["value"]) - Decimal(row["earlier"]["value"])
    finding = status_labels[row["status"]]
    if row["status"] == "revised":
        prefix = "+" if delta > 0 else "−"
        finding += " · " + prefix + formatted(abs(delta), row["unit"])
    note = e(row["note"])
    if evidence := row.get("evidence"):
        src = publication(evidence)
        note += f' <a href="{e(src["href"])}">Read NERC’s note, PDF p. {src["page"]}</a>.'
    if first:
        note += (' <a href="https://nerc.gov.ng/wp-content/uploads/2026/09/2026_Q2_Report.pdf#page=64">'
                 'Table 16</a> separately records 350,270 customers metered in April–June 2026.')
    return (f'<details class="rev-card" id="{e(row["id"])}" data-period="{e(row["period"])}" '
            f'data-status="{e(row["status"])}"{" open" if first else ""}><summary><span>'
            f'<strong>{e(row["title"])}</strong><small>{e(row["geography"])} · {e(register["periods"][row["period"]])}</small>'
            f'</span><span class="rev-status">{e(finding)}</span></summary>'
            f'<div class="rev-detail"><div class="rev-versions">{version(row,"earlier")}{version(row,"later")}</div>'
            f'<p>{note}</p><p class="rev-basis"><b>What is counted</b> · {e(row["basis"])}</p>'
            f'<a class="rev-permalink" href="#{e(row["id"])}">Link to this comparison</a></div></details>')

def render_page():
    cards = "\n".join(card(x, n == 0) for n, x in enumerate(register["records"]))
    period_options = "".join(f'<option value="{key}">{value}</option>' for key,value in register["periods"].items())
    status_options = "".join(f'<option value="{key}">{value}</option>' for key,value in filter_labels.items())
    return f'''<!doctype html>
<html lang="en-NG"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>What changed in the official figures? | PowerLens Intelligence</title>
<meta name="description" content="Compare NERC’s earlier and later figures for the same reporting period. Check confirmed meter and billing revisions, rounding and unchanged numbers against the original tables.">
<link rel="canonical" href="https://powerlens-nigeria.mossy-gleam-3974.chatgpt.site/figure-revisions.html">
<meta name="theme-color" content="#091321"><link rel="icon" href="/assets/mark.svg"><link rel="stylesheet" href="/style.css">
<link rel="stylesheet" href="/reader-tools.css"><link rel="stylesheet" href="/figure-revisions.css"><script defer src="/shell.js"></script><script type="module" src="/figure-revisions.mjs"></script>
</head><body data-page="intelligence"><main id="content" class="pl-wrap reader-tool rev-page">
<header class="rev-head"><a href="/intelligence.html">PowerLens Intelligence</a><h1>What changed in the official figures?</h1>
<p>NERC first reported 357,495 customers metered in early 2026. Its next report raised the count for those same three months to 426,985. Read the two tables side by side.</p></header>
<section aria-labelledby="register-heading"><h2 id="register-heading">Compare the published figures</h2>
<p>Open a row for the values, publication dates, measurement basis and original pages. Each pair covers one reporting period.</p>
<form class="rev-filters" hidden aria-label="Filter the register"><label>Reporting period<select name="period"><option value="">All periods</option>{period_options}</select></label>
<label>Type of change<select name="status"><option value="">All changes</option>{status_options}</select></label><button type="reset">Clear filters</button></form>
<p class="rev-count" role="status" id="rev-count">{len(register["records"])} comparisons</p>
<div id="revision-register">{cards}</div></section>
<section class="rev-method" aria-labelledby="method-heading"><h2 id="method-heading">How to read a revision</h2>
<p>Match the reporting dates, distributor territory, unit and measurement basis first. For a rate, match its numerator and denominator too. The publication date tells you when the regulator released that version.</p>
<p>A confirmed revision needs an explicit note from NERC. An unchanged pair repeats a figure at the same precision. For a rounding entry, the later publication shows fewer digits with matching underlying amounts. Figures for different quarters belong in a trend analysis.</p>
<p>This register covers selected observations in three quarterly reports and one highlights edition. Each source link opens the cited PDF page. NERC lists its publication dates in the <a href="https://nerc.gov.ng/resource-category/nerc-reports/">official reports index</a>.</p>
<p>Reviewed <time datetime="{register["reviewed"]}">2 December 2026</time>. <a href="/data/intelligence/figure-revisions.csv" download>Download the register (CSV)</a> · <a href="/data/intelligence/figure-revisions.json" download>Download source records (JSON)</a></p>
<p><a href="/intelligence/2026-q2.html">Read the quarterly finance investigation</a> · <a href="/evidence-register.html">Explore the evidence register</a></p></section>
</main></body></html>'''

def write_csv():
    keys = ["id","reporting_period","measure","geography","unit","measurement_basis","status"]
    source_columns = ["edition","published","locator","url","printed_value"]
    with (DATA / "figure-revisions.csv").open("w", newline="", encoding="utf-8") as out:
        writer = csv.writer(out)
        writer.writerow(keys + [k+"_"+s for k in ["earlier","later"] for s in source_columns] + ["finding", "publisher_note_url", "reviewed"])
        for row in register["records"]:
            cols = [row["id"],row["period"],row["title"],row["geography"],row["unit"],row["basis"],row["status"]]
            for key in ["earlier","later"]:
                item = row[key]
                src = publication(item["source"])
                cols += [src["label"],src["published"],src["locator"],src["href"],item["value"]]
            note_url = publication(row["evidence"])["href"] if "evidence" in row else ""
            writer.writerow(cols + [row["note"],note_url,register["reviewed"]])

if __name__ == "__main__":
    (DIST / "figure-revisions.html").write_text(render_page())
    write_csv()
