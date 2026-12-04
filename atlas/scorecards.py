"""Distributor scorecards from NERC's quarterly reports.

research/disco-quarterly.json names the reports and research/disco-quarterly-prints.csv holds every
figure as NERC printed it. This module checks both, settles which print stands for each quarter and
builds what is published from them: the scorecard on each distributor page, the comparison on the
directory page and dist/data/disco-quarterly.csv.
"""
import csv
import json
import re
from datetime import date
from decimal import Decimal
from html import escape
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
DIST = ROOT / "dist"
SOURCE = ROOT / "research/disco-quarterly.json"
PRINT_FIELDS = ["quarter", "distributor", "measure", "value", "status", "report", "table", "pdf_page", "printed_page"]
CSV_FIELDS = ["quarter", "period_start", "period_end", "distributor", "distributor_slug", "measure", "value", "unit", "status",
              "source_report", "source_table", "source_pdf_page", "source_printed_page", "source_url",
              "first_printed_value", "first_printed_report", "reviewed"]
ELEVEN = ["abuja", "benin", "eko", "enugu", "ibadan", "ikeja", "jos", "kaduna", "kano", "port-harcourt", "yola"]
LABELS = {row.lower().replace(" ", "-"): item["label"]
          for row, item in json.loads((ROOT / "atlas/regulatory-review.json").read_text(encoding="utf-8"))["distributors"].items()}
LABELS.update(aba="Aba Power", all="All distribution companies")
assert list(LABELS)[:11] == ELEVEN
# id: (row label, unit, the first quarter NERC's reports give it on this basis)
MEASURES = {
    "active_registered_customers": ("Active customers", "customers", "2025-Q2"),
    "metered_active_customers": ("Active customers with a meter", "customers", "2025-Q2"),
    "metering_rate_pct": ("Share with a meter (%)", "%", "2025-Q2"),
    "customers_metered_in_quarter": ("Customers metered in the quarter", "customers", "2025-Q1"),
    "energy_offtake_gwh": ("Energy received (GWh)", "GWh", "2025-Q1"),
    "energy_billed_gwh": ("Energy billed (GWh)", "GWh", "2025-Q1"),
    "energy_accounting_efficiency_pct": ("Share of energy billed (%)", "%", "2025-Q1"),
    "billing_efficiency_pct": ("Billing efficiency in naira (%)", "%", "2025-Q2"),
    "total_billings_ngn_billion": ("Bills issued (₦ billion)", "NGN billion", "2025-Q1"),
    "revenue_collected_ngn_billion": ("Cash collected (₦ billion)", "NGN billion", "2025-Q1"),
    "collection_efficiency_pct": ("Share of bills collected (%)", "%", "2025-Q1"),
    "atcc_loss_pct": ("Loss (%)", "%", "2025-Q1"),
    "atcc_loss_target_pct": ("NERC’s loss target (%)", "%", "2025-Q1"),
    "market_invoice_ngn_billion": ("Market invoices (₦ billion)", "NGN billion", "2025-Q1"),
    "market_remittance_ngn_billion": ("Paid to the market (₦ billion)", "NGN billion", "2025-Q1"),
    "market_remittance_performance_pct": ("Share of market invoices paid (%)", "%", "2025-Q1"),
    "complaints_received": ("Complaints to the company", "complaints", "2025-Q1"),
    "forum_appeals_received": ("Appeals before the forum offices", "appeals", "2025-Q1"),
    "forum_appeals_resolved": ("Appeals resolved", "appeals", "2025-Q1"),
    "forum_appeals_pending": ("Appeals pending", "appeals", "2025-Q1"),
    "forum_sittings": ("Forum sittings", "sittings", "2025-Q1"),
}
# Reported for every one of the eleven companies in every quarter from the measure's first.
COMPLETE = [key for key in MEASURES if not key.startswith(("complaints", "forum"))]
GROUPS = (
    ("Meters", ("active_registered_customers", "metered_active_customers", "metering_rate_pct", "customers_metered_in_quarter")),
    ("Energy and money", ("energy_offtake_gwh", "energy_billed_gwh", "energy_accounting_efficiency_pct", "total_billings_ngn_billion",
                          "revenue_collected_ngn_billion", "collection_efficiency_pct", "market_invoice_ngn_billion",
                          "market_remittance_ngn_billion", "market_remittance_performance_pct", "atcc_loss_pct", "atcc_loss_target_pct")),
    ("Complaints and appeals", ("complaints_received", "forum_appeals_received", "forum_appeals_resolved", "forum_appeals_pending", "forum_sittings")),
)
# Percentages drawn as a line. Every company's line uses the same scale, so height can be compared.
LINES = ("metering_rate_pct", "collection_efficiency_pct", "energy_accounting_efficiency_pct", "market_remittance_performance_pct")
SPANS = {"1": ("January", "March", "Jan", "Mar", "01-01", "03-31"), "2": ("April", "June", "Apr", "Jun", "04-01", "06-30"),
         "3": ("July", "September", "Jul", "Sep", "07-01", "09-30"), "4": ("October", "December", "Oct", "Dec", "10-01", "12-31")}
ORDINALS = {"1": "first", "2": "second", "3": "third", "4": "fourth"}
# Statements of NERC's that the page relies on. check() refuses a source without them.
CITED = {"billing-efficiency-basis", "billing-efficiency-definition", "billing-efficiency-vat", "loss-formula", "active-customers", "complaints-2025-q3",
         "complaints-2025-q4", "complaints-2026-q1", "complaints-2026-q2", "complaints-2025-q4-missing", "complaints-2026-q1-missing", "complaints-lagos",
         "forum-role", "forum-received", "forum-resolved", "forum-lagos", "forum-jos", "forum-umuahia", "meters-2026-q1-footnote", "ibadan-energy-revised",
         "remittance", "remittance-dro", "remittance-subsidy", "remittance-full"}
# NERC's own explanation of a changed figure, where a report gives one: (company, measure, quarter) to the statement.
EXPLAINED = {("ibadan", "energy_billed_gwh", "2025-Q4"): "ibadan-energy-revised", ("ibadan", "customers_metered_in_quarter", "2026-Q1"): "meters-2026-q1-footnote",
             ("kano", "customers_metered_in_quarter", "2026-Q1"): "meters-2026-q1-footnote"}
# A forum office NERC's reports say it closed, shown on the page of the company whose row listed it.
CLOSED = {"jos": ("forum-jos", "Jos", "Plateau State"), "enugu": ("forum-umuahia", "Umuahia", "Abia State")}


def span(quarter):
    year, number = quarter.split("-Q")
    return f"{SPANS[number][0]} to {SPANS[number][1]} {year}"


def short(quarter):
    year, number = quarter.split("-Q")
    return f"{SPANS[number][2]}–{SPANS[number][3]} {year}"


def bounds(quarter):
    year, number = quarter.split("-Q")
    return f"{year}-{SPANS[number][4]}", f"{year}-{SPANS[number][5]}"


def day(value):
    return date.fromisoformat(value).strftime("%d %B %Y").lstrip("0")


def report_name(quarter):
    year, number = quarter.split("-Q")
    return f"{ORDINALS[number]}-quarter {year} report"


def load():
    source = json.loads(SOURCE.read_text(encoding="utf-8"))
    with (ROOT / source["prints"]).open(encoding="utf-8", newline="") as stream:
        reader = csv.DictReader(stream)
        assert reader.fieldnames == PRINT_FIELDS, "Unexpected columns in " + source["prints"]
        source["table"] = [{**row, "pdf_page": int(row["pdf_page"]), "printed_page": int(row["printed_page"])} for row in reader]
    check(source)
    return source


def check(source):
    """Refuse a source that could not have been read from the reports it names."""
    date.fromisoformat(source["retrieved"])
    quarters = [report["quarter"] for report in source["reports"]]
    assert quarters == sorted(set(quarters)) and len(quarters) >= 5, "List each report once, oldest first"
    pages = {}
    for report in source["reports"]:
        assert re.fullmatch(r"20\d\d-Q[1-4]", report["quarter"]), report["quarter"]
        assert report["url"].startswith("https://nerc.gov.ng/wp-content/uploads/") and report["url"].endswith("/" + report["file"]), report["quarter"]
        assert re.fullmatch(r"[0-9a-f]{64}", report["sha256"]) and report["pages"] > 0, report["quarter"]
        pages[report["quarter"]] = report["pages"]
    offsets, seen, said = {}, set(), {}
    for row in source["table"]:
        where = " ".join(str(row[name]) for name in PRINT_FIELDS)
        assert row["quarter"] in pages and row["report"] in pages and row["quarter"] <= row["report"], where + ": a report cannot print a later quarter"
        assert row["distributor"] in LABELS and row["measure"] in MEASURES, where
        assert row["quarter"] >= MEASURES[row["measure"]][2], where + ": before the measure's first quarter"
        assert re.fullmatch(r"\d+(\.\d\d)?", row["value"]), where + ": a figure as printed, without separators"
        assert ("." in row["value"]) == (MEASURES[row["measure"]][1] in ("%", "GWh", "NGN billion")), where + ": check the decimals"
        assert re.fullmatch(r"Table \d+|Appendix [IVX]+", row["table"]) and 1 <= row["pdf_page"] <= pages[row["report"]], where
        assert offsets.setdefault(row["report"], row["pdf_page"] - row["printed_page"]) == row["pdf_page"] - row["printed_page"], where + ": check the page numbers"
        assert row["status"] in ("", "not-available") and (not row["status"] or (row["measure"], row["value"]) == ("complaints_received", "0")), where
        key = tuple(row[name] for name in ("quarter", "distributor", "measure", "report", "table"))
        assert key not in seen, where + ": listed twice"
        seen.add(key)
        assert said.setdefault(key[:4], row["value"]) == row["value"], where + ": one report prints two figures"
    own = {(row["quarter"], row["distributor"], row["measure"]) for row in source["table"] if row["quarter"] == row["report"]}
    for measure in COMPLETE:
        for quarter in quarters:
            for slug in ELEVEN + ["all"]:
                assert quarter < MEASURES[measure][2] or (quarter, slug, measure) in own, f"{quarter} {slug} {measure}: no figure from the quarter's own report"
    counted = {(row["quarter"], row["distributor"]) for row in source["table"] if row["measure"] == "forum_sittings" and row["distributor"] != "all"}
    named = {(quarter, slug) for quarter, offices in source["forum_offices"].items() for slug in offices}
    assert counted == named, "Name the forum offices wherever appeals are counted: " + str(sorted(counted ^ named))
    for item in source["statements"]:
        assert item["report"] in pages and 1 <= item["pdf_page"] <= pages[item["report"]] and item["text"].strip(), item["id"]
        assert item["pdf_page"] - item["printed_page"] == offsets[item["report"]], item["id"] + ": check the page numbers"
    ids = [item["id"] for item in source["statements"]]
    assert len(set(ids)) == len(ids) and CITED <= set(ids), "Statements the page cites are missing: " + str(sorted(CITED - set(ids)))
    assert all(Decimal(row["value"]) <= 100 for row in source["table"] if row["measure"].startswith("atcc")), "A loss above 100% does not fit the meter"
    for quarter, item in source["complaints_left_out"].items():
        assert quarter in pages and item["statement"] in ids and len(set(item["states"])) == len(item["states"]) > 0, quarter
        said = next(each for each in source["statements"] if each["id"] == item["statement"])
        assert said["report"] == quarter and all(name in said["text"] for name in item["states"]), quarter + ": the list must be the statement's own"
    for item in source["breaks"]:
        assert item["reason"] == "aba-row" and item["distributor"] in ELEVEN and item["after"] in pages
        for measure in item["measures"]:
            listed = {row["quarter"] for row in source["table"] if row["distributor"] == "aba" and row["measure"] == measure}
            assert listed == {quarter for quarter in quarters if MEASURES[measure][2] <= quarter <= item["after"]}, measure + ": the Aba row does not end where the break says"


def settle(source):
    """The print that stands for each company, measure and quarter, with the figures printed before it.

    The newest report to print a quarter stands. Inside one report the main table is cited ahead of an appendix.
    """
    order = {report["quarter"]: index for index, report in enumerate(source["reports"])}
    cells = {}
    for row in source["table"]:
        cells.setdefault((row["distributor"], row["measure"], row["quarter"]), {}).setdefault(row["report"], []).append(row)
    settled = {}
    for key, reports in cells.items():
        chosen = [next((row for row in rows if row["table"].startswith("Table")), rows[0]) for _, rows in sorted(reports.items(), key=lambda item: order[item[0]])]
        history = [row for index, row in enumerate(chosen) if not index or chosen[index - 1]["value"] != row["value"]]
        stands = chosen[-1]
        settled[key] = dict(stands, value=None if stands["status"] else Decimal(stands["value"]), text=stands["value"], history=history)
    return settled


class Book:
    """The settled figures with the helpers the page needs."""

    def __init__(self, source):
        self.source = source
        self.quarters = [report["quarter"] for report in source["reports"]]
        self.latest = self.quarters[-1]
        self.urls = {report["quarter"]: report["url"] for report in source["reports"]}
        self.cells = settle(source)
        self.statements = {item["id"]: item for item in source["statements"]}
        self.scales = {}
        for measure in LINES:
            values = [cell["value"] for (slug, key, _), cell in self.cells.items() if key == measure and slug in ELEVEN and cell["value"] is not None]
            self.scales[measure] = (min(values), max(values))

    def cell(self, slug, measure, quarter):
        return self.cells.get((slug, measure, quarter))

    def value(self, slug, measure, quarter):
        cell = self.cell(slug, measure, quarter)
        return cell["value"] if cell else None

    def year_before(self, quarter):
        index = self.quarters.index(quarter) - 4
        return self.quarters[index] if index >= 0 else None

    def broken(self, slug, measure, quarter):
        """True where NERC's rows changed between the quarter before and this one."""
        return any(item["distributor"] == slug and measure in item["measures"] and self.quarters[self.quarters.index(item["after"]) + 1] == quarter
                   for item in self.source["breaks"])

    def comparable(self, slug, measure, earlier, later):
        between = self.quarters[self.quarters.index(earlier) + 1:self.quarters.index(later) + 1]
        return not any(self.broken(slug, measure, quarter) for quarter in between)

    def page_link(self, cell):
        return self.urls[cell["report"]] + "#page=" + str(cell["pdf_page"])

    def cite(self, key, label):
        item = self.statements[key]
        return link(f"{label}, printed page {item['printed_page']}", self.urls[item["report"]] + "#page=" + str(item["pdf_page"]))


def link(label, url):
    return f'<a href="{escape(url, quote=True)}">{escape(label)}</a>'


def show(text):
    """A figure for the page: separators for whole numbers, the decimals NERC printed for the rest."""
    whole, _, cents = text.partition(".")
    return f"{int(whole):,}" + ("." + cents if cents else "")


def naira(text):
    return "₦" + show(text) + " billion"


def listed(names):
    names = list(names)
    return names[0] if len(names) == 1 else ", ".join(names[:-1]) + " and " + names[-1]


def none(reason):
    return f'<span aria-hidden="true">–</span><span class="atlas-sr">{escape(reason)}</span>'


def stretch(first, last):
    """A run of quarters in words: one quarter, or the first month to the last."""
    if first == last:
        return span(first)
    return f"{SPANS[first[-1]][0]} {first[:4]} to {SPANS[last[-1]][1]} {last[:4]}"


WIDTH, HEIGHT, EDGE = 132, 40, 6


def spark(book, slug, measure, low, high, label):
    """One measure across the quarters as a small line. Each point carries its figure for a pointer."""
    step = (WIDTH - 2 * EDGE) / (len(book.quarters) - 1)
    unit = "%" if MEASURES[measure][1] == "%" else ""
    runs, told = [], []
    for index, quarter in enumerate(book.quarters):
        cell = book.cell(slug, measure, quarter)
        if not cell or cell["value"] is None:
            continue
        share = float((cell["value"] - low) / (high - low)) if high > low else 0.5
        point = (index, round(EDGE + index * step, 1), round(HEIGHT - EDGE - share * (HEIGHT - 2 * EDGE), 1))
        if runs and runs[-1][-1][0] == index - 1 and not book.broken(slug, measure, quarter):
            runs[-1].append(point)
        else:
            runs.append([point])    # a quarter is missing, or NERC's rows changed: the line stops and starts again
        told.append((point, f"{short(quarter)}: {show(cell['text'])}{unit}"))
    last = told[-1][0]
    marks = "".join('<path d="M' + " L".join(f"{x} {y}" for _, x, y in run) + '"/>' for run in runs if len(run) > 1)
    marks += "".join(f'<circle class="score-lone" cx="{run[0][1]}" cy="{run[0][2]}" r="2.5"/>' for run in runs if len(run) == 1 and run[0] != last)
    marks += f'<circle class="score-dot" cx="{last[1]}" cy="{last[2]}" r="4"/>'
    marks += "".join(f'<circle class="score-hit" cx="{x}" cy="{y}" r="9"><title>{escape(words)}</title></circle>' for (_, x, y), words in told)
    spoken = label + ". " + ". ".join(words for _, words in told) + "."
    return (f'<svg class="score-line" viewBox="0 0 {WIDTH} {HEIGHT}" width="{WIDTH}" height="{HEIGHT}" role="img" '
            f'aria-label="{escape(spoken, quote=True)}">{marks}</svg>')


def meter(loss, target):
    """A loss against its target on one scale from 0 to 100%."""
    width, bar = 240, 12
    at = lambda value: round(float(value) / 100 * width, 1)
    return (f'<svg class="score-meter" viewBox="0 0 {width} 32" width="{width}" height="32" role="img" '
            f'aria-label="Loss {loss}% against a target of {target}%, on a scale from 0 to 100%.">'
            f'<rect class="score-track" x="0" y="4" width="{width}" height="{bar}" rx="2"/>'
            f'<rect class="score-fill" x="0" y="4" width="{at(loss)}" height="{bar}" rx="2"><title>Loss {loss}%</title></rect>'
            f'<rect class="score-target" x="{round(at(target) - 1, 1)}" y="0" width="2" height="{bar + 8}"><title>Target {target}%</title></rect>'
            f'<text class="score-tick" x="0" y="30">0</text><text class="score-tick" x="{round(at(target) + 5, 1)}" y="30">target {target}%</text>'
            f'<text class="score-tick" x="{width}" y="30" text-anchor="end">100%</text></svg>')


def earlier(book, slug, measure, unit="%"):
    """The same quarter a year before, where NERC's rows allow the comparison."""
    before = book.year_before(book.latest)
    cell = book.cell(slug, measure, before) if before and before >= MEASURES[measure][2] else None
    if not cell or cell["value"] is None:
        return ""
    if not book.comparable(slug, measure, before, book.latest):
        return " NERC’s rows changed in between, so no year-earlier figure is shown."
    return f" A year earlier: {show(cell['text'])}{unit}."


def tiles(book, slug):
    quarter, before = book.latest, book.quarters[-2]
    text = lambda measure: book.cell(slug, measure, quarter)["text"]
    line = lambda measure, label: spark(book, slug, measure, *book.scales[measure], label)
    most = max(book.value(slug, "customers_metered_in_quarter", each) for each in book.quarters)
    items = [
        ("Customers with a meter", text("metering_rate_pct") + "%", line("metering_rate_pct", "Share of active customers with a meter, by quarter"),
         f"{show(text('metered_active_customers'))} of {show(text('active_registered_customers'))} active customers had a meter at {day(bounds(quarter)[1])}."
         + earlier(book, slug, "metering_rate_pct")),
        ("Customers metered in the quarter", show(text("customers_metered_in_quarter")),
         spark(book, slug, "customers_metered_in_quarter", Decimal(0), most, "Customers metered, by quarter"),
         f"Customers who received a meter from {span(quarter)}." + earlier(book, slug, "customers_metered_in_quarter", "")),
        ("Share of bills collected", text("collection_efficiency_pct") + "%", line("collection_efficiency_pct", "Share of bills collected, by quarter"),
         f"{naira(text('revenue_collected_ngn_billion'))} collected against {naira(text('total_billings_ngn_billion'))} billed." + earlier(book, slug, "collection_efficiency_pct")),
        ("Share of energy billed", text("energy_accounting_efficiency_pct") + "%", line("energy_accounting_efficiency_pct", "Share of energy billed, by quarter"),
         f"{show(text('energy_billed_gwh'))} GWh billed of {show(text('energy_offtake_gwh'))} GWh received." + earlier(book, slug, "energy_accounting_efficiency_pct")),
        ("Share of market invoices paid", text("market_remittance_performance_pct") + "%", line("market_remittance_performance_pct", "Share of market invoices paid, by quarter"),
         f"{naira(text('market_remittance_ngn_billion'))} paid of {naira(text('market_invoice_ngn_billion'))} invoiced by NBET, the bulk power trader, and the Market Operator."
         + earlier(book, slug, "market_remittance_performance_pct")),
        ("Loss against NERC’s target", text("atcc_loss_pct") + "%", meter(text("atcc_loss_pct"), text("atcc_loss_target_pct")),
         f"The share of the electricity received, valued at the approved tariff, that was not billed or not paid for. NERC’s target for {quarter[:4]} is "
         f"{text('atcc_loss_target_pct')}%. In {span(before)} the loss was {book.cell(slug, 'atcc_loss_pct', before)['text']}%."),
    ]
    return '<ul class="score-tiles">' + "".join(
        f'<li><h3>{escape(title)}</h3><p class="score-value">{escape(value)}</p>{chart}<p class="score-note">{escape(note)}</p></li>'
        for title, value, chart, note in items) + '</ul>'


def office_names(printed):
    """The offices in one cell of NERC's table, such as "Abakaliki, Awka & Umuahia 1 &2"."""
    kept = re.sub(r"(\d)\s*&\s*(\d)", "\\1\x00\\2", printed)
    return tuple(name.strip().replace("\x00", " and ") for name in re.split(r",|&|\band\b", kept) if name.strip())


def offices(book, slug):
    """The forum offices NERC's tables count for a company, grouped while the list stays the same."""
    runs = []
    for index, quarter in enumerate(book.quarters):
        printed = book.source["forum_offices"].get(quarter, {}).get(slug)
        if not printed:
            continue
        names = office_names(printed)
        if runs and runs[-1][1] == index - 1 and runs[-1][3] == names:
            runs[-1][1:3] = [index, quarter]
        else:
            runs.append([quarter, index, quarter, names])
    return [(first, last, names) for first, _, last, names in runs]


def complaints(book, slug):
    """What NERC's reports say about complaints and appeals for one company."""
    name, quarter = LABELS[slug], book.latest
    cell = book.cell(slug, "complaints_received", quarter)
    if cell and cell["value"] is not None:
        first = f"{name} received {show(cell['text'])} complaints from customers in {span(quarter)}, by NERC’s count."
    else:
        last = next((each for each in reversed(book.quarters) if book.value(slug, "complaints_received", each) is not None), None)
        first = f"NERC’s {report_name(quarter)} gives no complaint count for {name}."
        if last:
            first += f" The last count it published was {show(book.cell(slug, 'complaints_received', last)['text'])}, for {span(last)}."
    if book.cell(slug, "forum_appeals_received", quarter):
        count = {key: book.cell(slug, "forum_appeals_" + key, quarter)["text"] for key in ("received", "resolved", "pending")}
        sat = book.cell(slug, "forum_sittings", quarter)["text"]
        sittings = {"0": "They held no sitting", "1": "They sat once"}.get(sat, f"They sat {show(sat)} times")
        second = (f"NERC’s forum offices for {name} customers had {show(count['received'])} appeals before them. They resolved {show(count['resolved'])}, "
                  f"and {show(count['pending'])} were pending. {sittings}.")
    else:
        last = next((each for each in reversed(book.quarters) if book.cell(slug, "forum_appeals_received", each)), None)
        second = f"NERC’s {report_name(quarter)} lists no forum office for {name} customers." + (f" Its last listing was for {span(last)}." if last else "")
    runs = offices(book, slug)
    if len(runs) == 1:
        where = f'<p>Forum offices NERC’s tables count for {escape(name)}, {escape(stretch(*runs[0][:2]))}: {escape(listed(runs[0][2]))}.</p>'
    else:
        where = (f'<p>Forum offices NERC’s tables count for {escape(name)}, as the tables name them:</p><ul class="score-offices">'
                 + "".join(f'<li>{escape(stretch(first, last))}: {escape(listed(names))}</li>' for first, last, names in runs) + '</ul>')
    return f'<p>{escape(first)} {escape(second)}</p>' + (where if runs else "")


def table(book, slug):
    """Every figure for one company, quarter by quarter. The newest quarter comes first, where a phone shows it without scrolling."""
    quarters = book.quarters[::-1]
    head = "".join(f'<th scope="col">{escape(short(quarter)[:-5])}<br>{quarter[:4]}</th>' for quarter in quarters)
    body, revised = "", False
    for title, measures in GROUPS:
        body += f'<tr class="score-group"><th scope="colgroup" colspan="{len(quarters) + 1}">{escape(title)}</th></tr>'
        for measure in measures:
            cells = ""
            for quarter in quarters:
                cell = book.cell(slug, measure, quarter)
                if cell is None:
                    cells += f'<td>{none("no figure in the report" if quarter >= MEASURES[measure][2] else "not reported on this basis")}</td>'
                elif cell["value"] is None:
                    cells += f'<td>{none("NERC said the data were not available")}</td>'
                else:
                    changed = len(cell["history"]) > 1
                    revised = revised or changed
                    mark = '<sup class="score-revised"><span aria-hidden="true">†</span><span class="atlas-sr"> changed by NERC in a later report</span></sup>' if changed else ''
                    cells += f'<td>{show(cell["text"])}{mark}</td>'
            body += f'<tr><th scope="row">{escape(MEASURES[measure][0])}</th>{cells}</tr>'
    key = '† NERC changed this figure in a later report. The table shows the newest figure. ' if revised else ''
    return (f'<div class="atlas-table-scroll" role="region" aria-label="{escape(LABELS[slug], quote=True)} results by quarter" tabindex="0">'
            f'<table class="atlas-register-table score-table"><caption>{escape(LABELS[slug])}: figures NERC published for {escape(stretch(book.quarters[0], book.latest))}, newest quarter first</caption>'
            f'<thead><tr><th scope="col">Measure</th>{head}</tr></thead><tbody>{body}</tbody></table></div>'
            f'<p class="score-key">{key}A dash means NERC’s reports give no figure.</p>')


def revisions(book, slug):
    """Each figure NERC changed after first printing it, with the reports in the order they printed it."""
    lines = []
    for _, measures in GROUPS:
        for measure in measures:
            for quarter in book.quarters:
                cell = book.cell(slug, measure, quarter)
                if not cell or len(cell["history"]) < 2:
                    continue
                steps = []
                for index, row in enumerate(cell["history"]):
                    source = link(("Its " if index else "NERC’s ") + report_name(row["report"]), book.urls[row["report"]] + "#page=" + str(row["pdf_page"]))
                    steps.append(f'{source} {"printed" if index < len(cell["history"]) - 1 else "prints"} {show(row["value"])}.')
                why = EXPLAINED.get((slug, measure, quarter))
                if why:
                    steps.append(f'NERC’s note: “{escape(book.statements[why]["text"])}”')
                lines.append(f'<li>{escape(MEASURES[measure][0])}, {escape(span(quarter))}: ' + " ".join(steps) + '</li>')
    return lines


def sources(book, slug):
    """The table and page behind every figure shown for one company, report by report."""
    used = {}
    for (who, measure, _), cell in book.cells.items():
        if who == slug and any(measure in measures for _, measures in GROUPS):
            used.setdefault(cell["report"], set()).add((cell["pdf_page"], cell["table"], cell["printed_page"]))
    items = [f'<li>NERC’s {escape(report_name(quarter))}: ' + " · ".join(
        link(f"{name}, printed page {printed}", book.urls[quarter] + "#page=" + str(page)) for page, name, printed in sorted(used[quarter])) + '</li>'
        for quarter in book.quarters if quarter in used]
    return '<ul>' + "".join(items) + '</ul>'


def left_out(book, name, served):
    """Which of the states a company supplies each report leaves out of its complaint figures, in words."""
    runs = []
    for quarter in book.quarters:
        item = book.source["complaints_left_out"].get(quarter)
        if item:
            names = tuple(sorted(each for each in served if each in item["states"]))
            if runs and runs[-1][2] == names:
                runs[-1][1] = quarter
            else:
                runs.append([quarter, quarter, names])
    if not any(names for _, _, names in runs):
        return f"None of the states {name} supplies is on those lists."
    parts = []
    for first, last, names in runs:
        if first == last:
            parts.append(f"the {report_name(first)} names {listed(names) if names else 'none'}")
        else:
            parts.append(f"the {report_name(first).replace(' report', '')} to {report_name(last).replace(' report', '')} reports name {listed(names) if names else 'none'}")
    return f"Among the states {name} supplies in whole or in part, " + "; ".join(parts) + "."


def cautions(book, slug, served):
    """What a reader needs before comparing quarters. Each note names the page of the report that supports it."""
    name = LABELS[slug]
    targets = {}
    for quarter in book.quarters:
        targets.setdefault(quarter[:4], set()).add(book.cell(slug, "atcc_loss_target_pct", quarter)["text"])
    assert all(len(values) == 1 for values in targets.values()), slug + ": one loss target a year"
    years = sorted(targets)
    target_words = listed(f"{next(iter(targets[year]))}% for {year}" for year in years)
    notes = [
        "The loss figure joins two results: the share of the electricity received that was billed, and the share of the bills that was paid. "
        "Up to its first-quarter 2025 report NERC measured the first in energy. From its second-quarter 2025 report it measures it in naira: "
        "bills issued against the value of the energy received at the approved tariff. From 2026 that tariff is adjusted for VAT. "
        f"NERC’s loss target for {escape(name)} is {target_words}. Loss figures on either side of those changes are not like for like. "
        + book.cite("loss-formula", "Second-quarter 2026 report") + " · " + book.cite("billing-efficiency-definition", "Second-quarter 2026 report") + " · "
        + book.cite("billing-efficiency-basis", "Second-quarter 2025 report") + " · " + book.cite("billing-efficiency-vat", "First-quarter 2026 report"),
        "The counts of active customers and of customers with a meter start in April to June 2025. In April 2025 NERC began counting only active customers: "
        "those who bought units or were billed at least once in twelve months. " + book.cite("active-customers", "Second-quarter 2025 report"),
        "A market invoice is what a company is due to pay for the quarter. NERC says the government undertakes to cover the gap between a cost-reflective tariff "
        "and the approved tariff as a subsidy, and that the generators’ invoice NBET bills to a company is “based on what the allowed DisCo tariffs can cover”. "
        "Companies are expected to pay all of that invoice and all of the Market Operator’s invoice for transmission and administration. "
        + book.cite("remittance-dro", "Second-quarter 2026 report"),
        "Complaint counts do not cover the same places in every quarter. NERC’s third-quarter 2025 report says its complaint figures leave out nine states "
        "whose electricity regulation had moved to a state regulator. Its fourth-quarter 2025 report leaves out fifteen states and its 2026 reports sixteen. "
        + escape(left_out(book, name, served)) + " "
        + book.cite("complaints-2025-q3", "Third-quarter 2025 report") + " · " + book.cite("complaints-2025-q4", "Fourth-quarter 2025 report") + " · "
        + book.cite("complaints-2026-q1", "First-quarter 2026 report") + " · " + book.cite("complaints-2026-q2", "Second-quarter 2026 report"),
        "NERC’s forum offices hear complaints that a company’s customer care unit did not resolve to the customer’s satisfaction. "
        "The appeals counted for a quarter include appeals still open from the quarter before, so one appeal can be counted in more than one quarter. "
        "Appeals resolved leave out appeals that were rejected or withdrawn, so the three counts do not always add up. "
        + book.cite("forum-role", "Second-quarter 2026 report") + " · " + book.cite("forum-received", "Second-quarter 2026 report, Table 18"),
    ]
    gaps = [quarter for quarter in book.quarters if (cell := book.cell(slug, "complaints_received", quarter)) and cell["value"] is None]
    if gaps:
        late = gaps[-1] >= "2026-Q1"
        notes.append(f"NERC said complaint data for {escape(name)} were not available for {listed(span(quarter) for quarter in gaps)}. "
                     + book.cite("complaints-2026-q1-missing" if late else "complaints-2025-q4-missing", ("First-quarter 2026" if late else "Fourth-quarter 2025") + " report"))
    if slug in ("eko", "ikeja"):
        notes.append(f"NERC’s reports give no complaint count for {escape(name)} after June 2025. Its third-quarter 2025 report says it “no longer captures customer complaints "
                     "from Eko and Ikeja DisCos”. Its second-quarter 2025 report says the Ikeja and Eko forum offices were closed after oversight moved to Lagos State. "
                     + book.cite("complaints-lagos", "Third-quarter 2025 report") + " · " + book.cite("forum-lagos", "Second-quarter 2025 report"))
    if slug in CLOSED:
        key, office, state = CLOSED[slug]
        item = book.statements[key]
        notes.append(f"NERC’s {report_name(item['report'])} says the forum office in {office} was closed in {span(item['report'])}, after oversight moved to {state}. "
                     + book.cite(key, report_name(item["report"]).capitalize()))
    for item in book.source["breaks"]:
        if item["distributor"] != slug:
            continue
        after = book.quarters[book.quarters.index(item["after"]) + 1]
        aba = book.cell("aba", "active_registered_customers", item["after"])
        was, now = book.cell(slug, "active_registered_customers", item["after"]), book.cell(slug, "active_registered_customers", after)
        metered = [f"{show(cell['text'])} in {span(quarter)}" for quarter in book.quarters if (cell := book.cell("aba", "customers_metered_in_quarter", quarter))]
        notes.append(f"NERC’s metering tables gave Aba Power its own row until {day(bounds(item['after'])[1])}, when the row showed {show(aba['text'])} active customers. "
                     f"Later tables have no Aba row. {escape(name)}’s count of active customers rose from {show(was['text'])} to {show(now['text'])} in the next quarter. "
                     f"This page does not compare {escape(name)}’s customer and meter counts across that change, and its lines break there. "
                     f"Aba Power’s rows showed customers metered as {listed(metered)}. NERC’s later reports print higher figures for {escape(name)} for those quarters; "
                     "the list of changed figures below gives each. "
                     + link(f"{report_name(item['after']).capitalize()}, {aba['table']}", book.page_link(aba)) + " · "
                     + link(f"{report_name(after).capitalize()}, {now['table']}", book.page_link(now)))
    return notes


def section(book, slug, served):
    """The scorecard block of a distributor page. `served` names the states the company supplies."""
    quarter, first = book.latest, book.quarters[0]
    changed = revisions(book, slug)
    return (f'<section id="scorecard" class="score" aria-labelledby="scorecard-heading"><h2 id="scorecard-heading">How the company is performing</h2>'
            f'<p>NERC publishes each distribution company’s results every quarter. These are the newest, for {escape(span(quarter))}, with every quarter back to '
            f'{SPANS[first[-1]][0]} {first[:4]}. NERC reports them company by company, not state by state.</p>'
            + tiles(book, slug)
            + f'<p class="score-key">Each line runs from {escape(short(first))} to {escape(short(quarter))}, left to right. The four percentage lines use one scale for all eleven companies, '
              'so a higher line is a higher figure. The line for customers metered starts from zero. The table below gives every figure.</p>'
            + '<h3>Complaints and appeals</h3>' + complaints(book, slug)
            + '<h3>Every quarter</h3>' + table(book, slug)
            + '<h3>Before you compare quarters</h3><ul class="score-notes">' + "".join(f'<li>{note}</li>' for note in cautions(book, slug, served)) + '</ul>'
            + ('<details class="score-details"><summary>Figures NERC changed after printing them</summary><ul>' + "".join(changed) + '</ul></details>' if changed else '')
            + '<details class="score-details"><summary>The table and page behind each figure</summary>' + sources(book, slug) + '</details>'
            + '<p>' + link("Compare all 11 companies", "/distributors/#compare") + ' · ' + link("Download every figure (CSV)", "/data/disco-quarterly.csv") + ' · '
            + link("What each column means", "/data-dictionary.html") + f'</p><p class="atlas-meta">Reports read {day(book.source["retrieved"])}.</p></section>')


def trends_script(book):
    """Compact verified 6-quarter JSON payload for client-side DisCo trends, metering pace & complaints."""
    def num(slug, measure, q):
        val = book.value(slug, measure, q)
        return None if val is None else float(val)
    payload = {
        "quarters": list(book.quarters),
        "latest": book.latest,
        "reviewed": book.source["retrieved"],
        "discos": {
            slug: {
                "label": LABELS[slug],
                "active": num(slug, "active_registered_customers", book.latest),
                "metered": num(slug, "metered_active_customers", book.latest),
                "series": {
                    "metering": [num(slug, "metering_rate_pct", q) for q in book.quarters],
                    "meteredInQ": [num(slug, "customers_metered_in_quarter", q) for q in book.quarters],
                    "collection": [num(slug, "collection_efficiency_pct", q) for q in book.quarters],
                    "loss": [num(slug, "atcc_loss_pct", q) for q in book.quarters],
                    "complaints": [num(slug, "complaints_received", q) for q in book.quarters],
                    "appealsReceived": [num(slug, "forum_appeals_received", q) for q in book.quarters],
                    "appealsResolved": [num(slug, "forum_appeals_resolved", q) for q in book.quarters],
                    "appealsPending": [num(slug, "forum_appeals_pending", q) for q in book.quarters],
                },
            }
            for slug in ELEVEN
        },
    }
    raw = json.dumps(payload, separators=(",", ":")).replace("</", "<\\/")
    return f'<script type="application/json" id="disco-trends-data">{raw}</script>'


def comparison(book, path):
    """All eleven companies side by side for the newest quarter. `path` gives a company's page from its slug."""
    quarter, first = book.latest, book.quarters[0]
    columns = (("metering_rate_pct", "Customers with a meter"), ("collection_efficiency_pct", "Bills collected"), ("energy_accounting_efficiency_pct", "Energy billed"),
               ("market_remittance_performance_pct", "Market invoices paid"))
    head = "".join(f'<th scope="col">{escape(title)} (%)</th>' for _, title in columns) + '<th scope="col">Loss (%)</th><th scope="col">Loss target (%)</th>'
    body = ""
    for slug in ELEVEN + ["all"]:
        name = LABELS[slug] if slug != "all" else "All eleven companies"
        cells = "".join(f'<td><span class="score-pair">{book.cell(slug, measure, quarter)["text"]}'
                        f'{spark(book, slug, measure, *book.scales[measure], name + ": " + title.lower() + ", by quarter")}</span></td>' for measure, title in columns)
        cells += f'<td>{book.cell(slug, "atcc_loss_pct", quarter)["text"]}</td><td>{book.cell(slug, "atcc_loss_target_pct", quarter)["text"]}</td>'
        label = link(name, path(slug)) if slug != "all" else name
        body += f'<tr{" class=score-total" if slug == "all" else ""}><th scope="row">{label}</th>{cells}</tr>'
    return (f'<section id="compare" class="score" aria-labelledby="compare-heading"><h2 id="compare-heading">Compare the companies</h2>'
            f'<p>Figures NERC published for {escape(span(quarter))}. Each line shows the quarters from {escape(short(first))} to {escape(short(quarter))}. Lines in one column share a scale, '
            f'so a higher line is a higher figure. The meter lines start in {escape(short(MEASURES["metering_rate_pct"][2]))}. Choose a company for every quarter’s figures '
            'and for what to know before comparing them.</p>'
            f'<div class="atlas-table-scroll" role="region" aria-label="Results of the eleven distribution companies" tabindex="0">'
            f'<table class="atlas-register-table score-compare"><caption>Distribution company results, {escape(span(quarter))}</caption>'
            f'<thead><tr><th scope="col">Company</th>{head}</tr></thead><tbody>{body}</tbody></table></div>'
            '<p class="score-key">Loss is the share of the electricity a company received, valued at the approved tariff, that was not billed or not paid for. '
            'NERC sets each company a target for the year.</p>'
            + '<p>' + link("NERC’s " + report_name(quarter), book.urls[quarter]) + ' · ' + link("Download every quarter (CSV)", "/data/disco-quarterly.csv") + ' · '
            + link("What each column means", "/data-dictionary.html") + f'</p><p class="atlas-meta">Reports read {day(book.source["retrieved"])}.</p>'
            + trends_script(book) + '</section>')


def csv_rows(book):
    order = {quarter: index for index, quarter in enumerate(book.quarters)}
    measures, slugs = list(MEASURES), list(LABELS)
    for (slug, measure, quarter), cell in sorted(book.cells.items(), key=lambda item: (order[item[0][2]], slugs.index(item[0][0]), measures.index(item[0][1]))):
        first = cell["history"][0]
        start, end = bounds(quarter)
        yield dict(quarter=quarter, period_start=start, period_end=end, distributor=LABELS[slug], distributor_slug=slug, measure=measure,
                   value="" if cell["value"] is None else cell["text"], unit=MEASURES[measure][1], status=cell["status"],
                   source_report=cell["report"], source_table=cell["table"], source_pdf_page=cell["pdf_page"], source_printed_page=cell["printed_page"],
                   source_url=book.urls[cell["report"]], first_printed_value=first["value"] if len(cell["history"]) > 1 else "",
                   first_printed_report=first["report"] if len(cell["history"]) > 1 else "", reviewed=book.source["retrieved"])


def write(book):
    with (DIST / "data/disco-quarterly.csv").open("w", encoding="utf-8-sig", newline="") as stream:
        writer = csv.DictWriter(stream, fieldnames=CSV_FIELDS)
        writer.writeheader()
        writer.writerows(csv_rows(book))


if __name__ == "__main__":
    write(Book(load()))
