"""Render the finance edition from its reviewed, downloadable observations."""
import csv
import sys
from decimal import Decimal, ROUND_HALF_UP
from html import escape
from flagships import LEAD_IMAGES
from pathlib import Path
from urllib.parse import urlencode

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "atlas"))
from consumer_directory import finance_table

DIST = ROOT / "dist"
ORIGIN = "https://powerlens-nigeria.mossy-gleam-3974.chatgpt.site"
CSV = "/data/intelligence/quarterly-finance-2026-q2.csv"
BRIEF = "/intelligence/2026-q2.html"
NERC = "https://nerc.gov.ng/wp-content/uploads/2026/09/2026_Q2_Report.pdf"
WORLD_BANK = "https://documents1.worldbank.org/curated/en/099092126102525246/pdf/P179687-de38219d-5a05-444d-aab6-4f339dcb4e99.pdf"
with (DIST / CSV.lstrip("/")).open(encoding="utf-8") as source:
    observations = {row["id"]: row for row in csv.DictReader(source)}


def observation(key, quarter=2):
    return observations[f"nerc-finance-{key}-2026-q{quarter}"]


def amount(key, quarter=2):
    return Decimal(observation(key, quarter)["value"])


def number(value):
    return f"{value.quantize(Decimal('.01'), rounding=ROUND_HALF_UP):,.2f}"


def percent(numerator, denominator, quarter=2):
    return number(100 * amount(numerator, quarter) / amount(denominator, quarter))


def source_link(row):
    return f'<a href="{escape(row["source_url"])}">{escape(row["locator"])}</a>'


def compare(keys, caption):
    rows = []
    for key in keys:
        cur = observation(key)
        prev = observation(key, 1)
        if cur["value"] and prev["value"]:
            q1, q2 = amount(key, 1), amount(key, 2)
            difference = q2 - q1
            before, after = number(q1), number(q2)
            change = ("+" if difference > 0 else "−" if difference < 0 else "") + number(abs(difference))
        else:
            before = after = "Unverified"
            change = "Unknown"
        unit = "₦bn" if cur["unit"] == "NGN billion" else cur["unit"]
        rows.append(f'<tr id="{cur["id"]}"><th scope="row">{escape(cur["metric"])} <small>({unit})</small></th>'
                    f'<td>{before}</td><td>{after}</td><td>{change}</td><td>{source_link(cur)}</td></tr>')
    return (f'<div class="fi-table" role="region" aria-label="{escape(caption)}" tabindex="0"><table><caption>{escape(caption)}</caption>'
            '<thead><tr><th scope="col">Measure</th><th scope="col">Q1 2026</th><th scope="col">Q2 2026</th>'
            '<th scope="col">Change</th><th scope="col">NERC report</th></tr></thead><tbody>' + "".join(rows) + "</tbody></table></div>")


def waterfall():
    bars = []
    base = amount("received-value")
    for key, label in (("received-value","Value at allowed tariff"),("billed-value","Customer bills"),("collected","Customer cash")):
        relative = number(100 * amount(key) / base)
        bars.append(f'<div class="fi-bar"><span>{label}</span><strong>₦{relative}</strong>'
                    f'<div class="fi-track" aria-hidden="true"><i style="width:{relative}%"></i></div></div>')
    return '<figure class="fi-water"><figcaption>For every ₦100 of electricity valued at the allowed tariff</figcaption>' + "".join(bars) + '<p>Q2 2026 · All 11 reporting distributors · Amounts scaled to the same starting value.</p></figure>'


def finance_cover(hub=False):
    billed = number(amount("billed-value"))
    collected = number(amount("collected"))
    rate = percent("collected", "billed-value")
    if hub:
        name = "PowerLens Intelligence"
        art = ("finance-relay-panel", "Electrical relays and wiring inside a control cabinet.", 214, 930)
        onward = f'<a class="fi-onward" href="{BRIEF}">Read the quarterly data brief</a>'
    else:
        name = '<a href="/intelligence.html">PowerLens Intelligence</a>'
        asset, alt = LEAD_IMAGES["intelligence"]
        art = (asset, alt, 960, 540)
        onward = ""
    headline = 'Bills fell. <span>Cash collections rose.</span>'
    heading = (f'<h1>PowerLens Intelligence</h1><h2 class="fi-feature-heading">{headline}</h2>' if hub else f'<h1>{headline}</h1>')
    kicker = '<strong>Section overview</strong><span>Featured quarterly finance brief</span>' if hub else f'<strong>{name}</strong><span>Quarterly finance brief</span>'
    image, alt, width, height = art
    return f"""<div class="fi-cover{' fi-hub-cover' if hub else ' fi-article-cover'}">
<header class="fi-cover-header"><p class="fi-kicker">{kicker}</p>
{heading}
<p class="fi-scope">April–June 2026 <span>11 reporting distributors</span></p></header>
<dl class="fi-metrics" aria-label="Customer accounts in billions of naira">
<div><dt>Billed</dt><dd>₦{billed}<small>bn</small></dd></div>
<div><dt>Collected</dt><dd>₦{collected}<small>bn</small></dd></div></dl>
<div class="fi-method">
<details open><summary>How collection efficiency is calculated</summary>
<div class="fi-method-body"><p class="fi-equation">₦{collected}bn ÷ ₦{billed}bn × 100 = <strong>{rate}%</strong></p>
<p>Cash collected during the quarter divided by bills issued during the same quarter. Receipts may include payments on older bills.</p>
<p class="fi-citation">NERC Q2 report · Bills, {source_link(observation("billed-value"))} · Collections, {source_link(observation("collected"))}</p></div></details>
<div class="fi-tools"><a class="pl-primary" href="{NERC}">Open source report</a>
<a class="pl-secondary" href="{CSV}" download>Download data (CSV)</a>{onward}</div></div>
<figure class="fi-art"><img src="/assets/grid-dark/{image}.webp" alt="{escape(alt, quote=True)}" width="{width}" height="{height}" decoding="async"><figcaption>Illustration</figcaption></figure>
</div>"""


def render(page, title, description, content):
    path = DIST / page.lstrip("/")
    path.parent.mkdir(exist_ok=True)
    image = "finance-relay-panel" if page == "/intelligence.html" else LEAD_IMAGES["intelligence"][0]
    path.write_text(f"""<!doctype html><html lang="en-NG"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="theme-color" content="#091321"><title>{escape(title)} | PowerLens Nigeria</title><meta name="description" content="{escape(description, quote=True)}"><link rel="canonical" href="{ORIGIN}{page}"><meta property="og:title" content="{escape(title, quote=True)}"><meta property="og:description" content="{escape(description, quote=True)}"><meta property="og:image" content="{ORIGIN}/assets/grid-dark/{image}.webp"><link rel="icon" href="/assets/mark.svg"><link rel="stylesheet" href="/style.css"><link rel="stylesheet" href="/intelligence.css"><script defer src="/shell.js"></script></head>
<body data-page="intelligence"><noscript><nav aria-label="Site navigation"><a href="/">PowerLens home</a> · <a href="/intelligence.html">Intelligence</a> · <a href="/library.html">Library</a></nav></noscript><main class="pl-wrap pl-page fi-page" id="content">{content}</main></body></html>""", encoding="utf-8")


def build_hub():
    render("/intelligence.html", "PowerLens Intelligence", "Published electricity numbers, quarterly finance briefs, grid collapse records and state market trackers for Nigeria.", f"""
{finance_cover(hub=True)}
<section class="fi-pulse-bar" aria-labelledby="fi-pulse-heading"><div class="fi-pulse-bar-head"><div><h2 id="fi-pulse-heading">Published numbers, ledgers &amp; interactive data</h2><p>Check the four national indicators, follow naira flows across all 11 DisCos, or trace any figure to its primary NERC report.</p></div></div>
<nav class="fi-pulse-links" aria-label="Intelligence destinations"><a href="/check.html">Published numbers &amp; 4 indicators →</a><a href="/money-flow.html">Follow the Naira</a><a href="/data.html">26-indicator Data Centre</a><a href="/chart.html">Interactive charts</a><a href="/grid-disturbances.html">Grid collapse ledger</a><a href="/state-markets.html">State electricity markets</a><a href="/figure-revisions.html">Figure revisions</a><a href="/headlines.html">Headline fact-checks</a><a href="/evidence-register.html">Source register</a><a href="/reports/">Research library</a></nav></section>
<section class="fi-paths" aria-label="Explore the evidence"><article><h2>Compare the numbers</h2><p>Check reporting dates, units and definitions for national generation, electricity access and metering.</p><a href="/check.html">Published numbers</a> · <a href="/data.html">Data centre</a> · <a href="/chart.html">Charts</a></article>
<article><h2>Check a revision</h2><p>Read earlier and later official values for the same period alongside the regulator’s notes.</p><a href="/figure-revisions.html">See which figures changed</a></article>
<article><h2>Test a headline</h2><p>See how month-end metering coverage can rise while the pace of new installations falls.</p><a href="/headlines.html#meters">Compare the two claims</a></article>
<article><h2>Trace a grant</h2><p>The World Bank recorded US$115.66 million disbursed on DARES credit IDA‑74660 by September 2026. A site-level payment needs its own record.</p><a href="/bayelsa-grant.html">Follow the Bayelsa award</a> · <a href="{WORLD_BANK}">World Bank, section 7.2</a></article></section>
<p class="fi-source"><a href="/evidence-register.html">Shared source register</a> · <a href="/reports/research-financial-flows.html">Read the research on financial flows</a></p>""")


def build_brief():
    quarter_gap = number(amount("billed-value") - amount("collected"))
    wholesale_gap = number(amount("supplier-invoice") - amount("supplier-paid"))
    context = urlencode({"page": BRIEF, "period":"2026 Q2","source":NERC,"claim":"Quarterly electricity finance brief"})
    render(BRIEF, "Bills fell. Cash collections rose.", "Reproduce the April–June 2026 electricity billing, collection, remittance and subsidy figures in NERC’s national report.", f"""
{finance_cover()}
<p class="fi-dates">NERC report published <time datetime="2026-09-29">29 September 2026</time> · PowerLens review <time datetime="2026-12-01">1 December 2026</time></p>
<nav class="fi-jump" aria-label="In this investigation"><a href="#falling-bills">Electricity and bills</a><a href="#distributors">Compare distributors</a><a href="#supplier-payments">Supplier payments</a><a href="#subsidy">Federal obligation</a><a href="#downloads">Downloads</a></nav>
<section id="falling-bills"><h2>What changed between quarters?</h2><p>Distributors received less energy and billed fewer gigawatt-hours. Their customer bills fell by ₦{number(amount('billed-value',1)-amount('billed-value'))} billion. Cash collected rose by ₦{number(amount('collected')-amount('collected',1))} billion. The accounts cover the full distributor territories. An Abuja DisCo result, for example, covers customers beyond the FCT.</p>
{waterfall()}
{compare(['energy-in','energy-out','received-value','billed-value','collected'], 'Energy and customer accounts across 11 distribution companies')}
<details class="fi-calcs" open><summary>Reproduce the three ratios</summary><dl>
<dt>Share of received energy billed</dt><dd>{number(amount('energy-out'))} GWh ÷ {number(amount('energy-in'))} GWh × 100 = <b>{percent('energy-out','energy-in')}%</b>.</dd>
<dt>Share of regulated value billed</dt><dd>₦{number(amount('billed-value'))}bn ÷ ₦{number(amount('received-value'))}bn × 100 = <b>{percent('billed-value','received-value')}%</b>.</dd>
<dt>Cash collected against bills issued</dt><dd>₦{number(amount('collected'))}bn ÷ ₦{number(amount('billed-value'))}bn × 100 = <b>{percent('collected','billed-value')}%</b>, up from {percent('collected','billed-value',1)}% in Q1.</dd></dl></details>
<p>The ₦{quarter_gap} billion difference between bills and cash compares flows recorded during the quarter. Customers can pay earlier bills. Measuring unpaid Q2 bills requires matching receipts to the dates of the invoices they settled.</p></section>
{finance_table()}
<section id="supplier-payments"><h2>How much travelled upstream?</h2><p>The distributors also owe money for generation and for transmission and market services. Nigerian Bulk Electricity Trading (NBET) and the Market Operator invoice these amounts. The quarterly report records ₦{number(amount('supplier-paid'))} billion remitted against ₦{number(amount('supplier-invoice'))} billion invoiced.</p>
{compare(['nbet-invoice','nbet-paid','mo-invoice','mo-paid','supplier-invoice','supplier-paid'], 'Wholesale obligations and actual distributor remittances')}
<p><b>₦{wholesale_gap} billion remained on the combined Q2 invoice.</b> Dividing the combined remittance by the combined obligation gives {percent('supplier-paid','supplier-invoice')}%. NERC rounds component amounts and totals independently. For Q1, the published components sum to ₦396.22 billion and the published total is ₦396.23 billion.</p>
<p>Comparing customer collections with upstream payments alone cannot establish a distributor’s profit. That calculation needs expenses, approved network costs, debt movements and the timing of receipts.</p></section>
<section id="subsidy"><h2>Who is responsible for the tariff shortfall?</h2><p>The government assumed ₦{number(amount('subsidy-due'))} billion of the generation bill. Combined with distributors’ adjusted ₦{number(amount('nbet-invoice'))} billion obligation to NBET, that accounts for the ₦{number(amount('subsidy-due')+amount('nbet-invoice'))} billion generation invoice.</p>
{compare(['subsidy-due','subsidy-paid'], 'Federal share of generation obligations and evidence of settlement')}
<p>To establish how much the government actually paid specifically for these quarters, the next record would be a dated treasury transfer or NBET settlement account identifying the covered invoices. An empty payment field in the download means the amount is unverified.</p></section>
<section id="downloads"><h2>Reproduce this edition</h2><p>The two-quarter CSV has one row per observation with a permanent ID, geography, unit, source date, review date and exact report locator. The distributor download provides the Q2 company-level rows. Use the official aggregate when rounded rows differ.</p>
<ul class="fi-links"><li><a href="{CSV}" download>Download the two-quarter observations (CSV)</a></li><li><a href="/data/disco-performance-2026-q2.csv" download>Download the 11 distributor records (CSV)</a></li><li><a href="{NERC}">Open NERC’s full second-quarter report</a></li><li><a href="/chart.html?series=collections-month">Explore the monthly collections series</a></li><li><a href="/evidence-register.html">Inspect the shared source register</a></li></ul>
<p class="fi-source"><a href="/corrections.html?{escape(context,quote=True)}">Submit a correction to this brief</a></p></section>
""")


if __name__ == "__main__":
    build_hub()
    build_brief()
