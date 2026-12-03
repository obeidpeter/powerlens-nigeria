"""End-user tariffs for every distributor, from NERC's tariff orders.

research/tariff-orders.json holds each order's table as printed. This module checks that
file and builds everything published from it: the table on each distributor page,
dist/data/distributor-tariffs.csv, and dist/data/tariffs.mjs for the receipt check and
the planners.
"""
import calendar
import csv
import json
import re
from datetime import date
from html import escape
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
DIST = ROOT / "dist"
SOURCE = ROOT / "research/tariff-orders.json"
BANDS = "ABCDE"
CLASS = re.compile(r"Lifeline|[A-E] – (?:Non-MD|MD1|MD2|MD2 Special)")
PRICE = re.compile(r"\d+\.\d\d")
CSV_FIELDS = ["distributor", "distributor_slug", "tariff_class", "band", "period", "period_start", "period_end",
              "naira_per_kwh", "order_number", "order_effective", "order_url", "table_page", "note", "reviewed"]


def load():
    source = json.loads(SOURCE.read_text())
    check(source)
    return source


def check(source):
    """Refuse a source file whose tables could not have been read from an order."""
    date.fromisoformat(source["reviewed"])
    keys = [row["key"] for row in source["distributors"]]
    assert len(keys) == len(set(keys)), "A distributor appears twice"
    for row in source["distributors"]:
        months = [order["month"] for order in row["orders"]]
        assert months == sorted(set(months)), row["key"] + ": list each order once, oldest first"
        for order in row["orders"]:
            where = row["key"] + " " + order["month"]
            assert order["effective"] == order["month"] + "-01", where + ": an order belongs to the month it takes effect"
            assert order["url"].startswith("https://nerc.gov.ng/") and re.fullmatch(r"[0-9a-f]{64}", order["sha256"]), where
            assert re.fullmatch(r"ORDER/NERC/\d{4}/\d{3}", order["number"]), where
            columns = order["table"]["columns"]
            assert all(a["from"] <= a["until"] for a in columns) and all(a["until"] < b["from"] for a, b in zip(columns, columns[1:])), where
            assert columns[-1]["until"] == order["month"], where + ": the last column ends in the order's own month"
            labels = [label for label, _ in order["table"]["rows"]]
            assert len(labels) == len(set(labels)) and all(CLASS.fullmatch(label) for label in labels), where
            for _, prices in order["table"]["rows"]:
                assert len(prices) == len(columns) and all(PRICE.fullmatch(price) for price in prices), where
            assert order["scope"]["states"], where


def slug_states(source):
    """State keys named by each distributor's newest order."""
    return {row["key"]: row["orders"][-1]["scope"]["states"] for row in source["distributors"]}


def month_name(month):
    return date.fromisoformat(month + "-01").strftime("%B %Y")


def short_number(order):
    return order["number"].removeprefix("ORDER/")


def order_label(row, order):
    """How a reader can find the order. A misprinted number is named as printed."""
    if order.get("numberNote"):
        return f'{month_name(order["month"])} NERC order for {row["code"]} (printed number {short_number(order)})'
    return f'{month_name(order["month"])} NERC order {short_number(order)}'


def table_link(order):
    return order["url"] + "#page=" + str(order["table"]["page"])


def next_month(month):
    year, number = map(int, month.split("-"))
    return f"{year + 1}-01" if number == 12 else f"{year}-{number + 1:02d}"


def months(first, last):
    month = first
    while month <= last:
        yield month
        month = next_month(month)


def month_end(month):
    year, number = map(int, month.split("-"))
    return f"{month}-{calendar.monthrange(year, number)[1]:02d}"


def column(order, month):
    return next((index for index, item in enumerate(order["table"]["columns"]) if item["from"] <= month <= item["until"]), None)


def settled(row, month):
    """The table to cite for a month and the non-MD price it settles for each band.

    The order issued for that month is cited where this file holds it. Any other month is read
    from the newest order's historical column. A price there counts only where every earlier
    order printed the same price for the month, or as its last price when its table ends sooner.
    A band the tables leave open is None, with the reason in the second mapping.
    """
    orders = row["orders"]
    own = next((order for order in orders if order["month"] == month), None)
    cited = own or orders[-1]
    at = column(cited, month)
    if at is None:
        return None
    rates, gaps = {}, {}
    for band in BANDS:
        label = band + " – Non-MD"
        prices = dict(cited["table"]["rows"]).get(label)
        if prices is None:
            rates[band], gaps[band] = None, "absent"
            continue
        agreed = True
        for other in ([] if own else orders[:-1]):
            theirs = dict(other["table"]["rows"]).get(label)
            index = column(other, month)
            if index is None and month > other["table"]["columns"][-1]["until"]:
                index = -1
            agreed = agreed and theirs is not None and index is not None and theirs[index] == prices[at]
        rates[band] = prices[at] if agreed else None
        if not agreed:
            gaps[band] = "unsettled"
    return dict(order=orders.index(cited), historical=not own, rates=rates, gaps=gaps)


def periods(row):
    """Runs of months that share one cited table and one set of settled prices."""
    first = min(order["table"]["columns"][0]["from"] for order in row["orders"])
    runs = []
    for month in months(first, row["orders"][-1]["month"]):
        found = settled(row, month)
        if not found:
            continue
        follows = runs and next_month(runs[-1]["until"][:7]) == month and all(runs[-1][key] == found[key] for key in found)
        if follows:
            runs[-1]["until"] = month_end(month)
        else:
            runs.append({"from": month + "-01", "until": month_end(month), **found})
    return runs


# The supply diary restates these duties in plain words. Each phrase must still be in the order it cites.
DUTIES = (("measure", "hours of supply per day over one month"),
          ("publish", "rolling 7–day average daily hours of supply on each Band A feeder no later than 10:00 am of the next day"),
          ("explain", "on the next day by 10.00 am, publish on its website an explanation of the reasons for the failure"),
          ("downgrade", "seven (7) consecutive days, the feeder shall be automatically downgraded to the recorded level of supply"))
DIRECTIONS = (("downgrade", "shall downgrade the Band A feeders"),
              ("compensation", "for failure to deliver up to 20 hours of average supply but more than 18 hours of average supply"))


def first_page(value):
    return int(re.match(r"\d+", str(value))[0])


def service_terms(row):
    """What the newest order says about service levels, reduced to the facts the supply diary states."""
    order = row["orders"][-1]
    service = order.get("service")
    if not service:
        return None
    for key, phrase in DUTIES:
        assert phrase in service[key]["text"], f'{row["key"]}: the {key} paragraph no longer reads as the supply diary describes it'
    assert re.search(r"consecutive two days|two consecutive days", service["explain"]["text"]), row["key"]
    assert service["bandHours"]["hours"] == {"A": 20, "B": 16, "C": 12, "D": 8, "E": 4}, row["key"]
    directions = service.get("directions", {})
    told = " ".join(text for _, text in directions.get("items", []))
    span = re.search(r"feeder performance report for (\d+)(?:st|nd|rd|th) – (\d+)(?:st|nd|rd|th) of (\w+ \d{4})", directions.get("text", ""))
    return dict(label=order_label(row, order), url=order["url"], month=order["month"], measurePage=first_page(service["measure"]["page"]),
                dutiesPage=first_page(service["publish"]["page"]), ordered=[kind for kind, phrase in DIRECTIONS if phrase in told],
                directionsPage=first_page(directions["page"]) if directions else None, period=f"{span[1]} to {span[2]} {span[3]}" if span else "",
                bandsPage=service["bandHours"]["page"], feedersPage=service.get("feeders", {}).get("page"), note=order.get("fileNote", ""))


def module(source):
    """The data the browser tools read: one entry per distributor, prices as numbers."""
    distributors = {}
    for row in source["distributors"]:
        orders = [dict(month=order["month"], label=order_label(row, order), source=table_link(order)) for order in row["orders"]]
        runs = [{**run, "rates": {band: None if price is None else float(price) for band, price in run["rates"].items()}} for run in periods(row)]
        distributors[row["key"]] = dict(name=row["name"], code=row["code"], company=row["company"],
                                        states=row["orders"][-1]["scope"]["states"], orders=orders, periods=runs, service=service_terms(row))
    return dict(reviewed=source["reviewed"], distributors=distributors)


def csv_rows(source):
    for row in source["distributors"]:
        for order in row["orders"]:
            for label, prices in order["table"]["rows"]:
                for item, price in zip(order["table"]["columns"], prices):
                    yield dict(distributor=row["company"], distributor_slug=row["key"], tariff_class=label,
                               band="" if label == "Lifeline" else label[0], period=item["label"], period_start=item["from"] + "-01",
                               period_end=month_end(item["until"]), naira_per_kwh=price,
                               order_number=order["number"], order_effective=order["effective"], order_url=order["url"],
                               table_page=order["table"]["page"], note=order.get("numberNote", ""), reviewed=source["reviewed"])


def link(label, url):
    return f'<a href="{escape(url, quote=True)}">{escape(label)}</a>'


def listed(names):
    names = list(names)
    return names[0] if len(names) == 1 else ", ".join(names[:-1]) + " and " + names[-1]


def differences(row):
    """Classes whose price in the newest order's own month differs from the order before it."""
    if len(row["orders"]) < 2:
        return None
    older, newest = row["orders"][-2], row["orders"][-1]
    before, now = dict(older["table"]["rows"]), dict(newest["table"]["rows"])
    changed = [f"{label} ({before[label][-1]} to {now[label][-1]})" for label in now if label in before and before[label][-1] != now[label][-1]]
    return older, changed


def section(row, places, reviewed):
    """The tariff block of a distributor page.

    `places` describes each state the company serves, in page order:
    key, name, regulator, since (a phrase such as "since 3 February 2026") and scope (federal, state or transition).
    """
    newest = row["orders"][-1]
    table = newest["table"]
    head = "".join(f'<th scope="col">{escape(item["label"])}</th>' for item in table["columns"])
    body = "".join('<tr><th scope="row">' + escape(label) + '</th>' + "".join(f'<td>{price}</td>' for price in prices) + '</tr>'
                   for label, prices in table["rows"])
    named = [place for place in places if place["key"] in newest["scope"]["states"]]
    left_out = [place for place in places if place["key"] not in newest["scope"]["states"]]
    assert len(named) == len(newest["scope"]["states"]), row["key"] + ": the order names a state missing from this company's page"
    text = (f'<h2 id="tariffs">Approved prices per unit</h2><p>NERC’s {month_name(newest["month"])} order for {escape(row["company"])} approves these prices '
            f'in naira per kilowatt-hour. Your bill or receipt names your tariff class. The last column is the price now in force.</p>'
            f'<div class="atlas-table-scroll" role="region" aria-label="Approved prices for {escape(row["code"], quote=True)} customers" tabindex="0">'
            f'<table class="atlas-register-table atlas-tariff-table"><caption>Table 3 of the {month_name(newest["month"])} order, as printed</caption>'
            f'<thead><tr><th scope="col">Tariff class</th>{head}</tr></thead><tbody>{body}</tbody></table></div>')
    if not any(label.startswith("E ") for label, _ in table["rows"]):
        text += '<p>The table prints no Band E prices.</p>'
    text += ('<p>Bands follow the minimum hours of supply a day: A 20, B 16, C 12, D 8 and E 4. Non-MD is a single-phase or three-phase connection. '
             'MD1 is a low-voltage maximum-demand connection and MD2 one at 11 or 33 kV. Lifeline is for use of no more than 50 kWh a month. '
             + link(f'Appendix 1, page {newest["service"]["bandHours"]["page"]}', newest["url"] + "#page=" + str(newest["service"]["bandHours"]["page"])) + '</p>')
    compared = differences(row)
    if compared:
        older, changed = compared
        text += (f'<p>The prices now in force match the {month_name(older["month"])} order for every class.</p>' if not changed else
                 f'<p>Changed since the {month_name(older["month"])} order: {escape("; ".join(changed))}.</p>')
    text += (f'<h3>Where these prices apply</h3><p>The order sets prices for customers in {escape(listed(in_place(place["name"]) for place in named))}'
             f'{" only" if left_out else ""}. ' + link("Order, paragraph " + str(newest["scope"]["paragraph"]), newest["url"]) + '</p>')
    own = [place for place in named if place["scope"] == "state"]
    if own:
        text += ('<p>' + " ".join(f'NERC’s records show {escape(place["regulator"])} has regulated electricity in {escape(place["name"])} {escape(place["since"])}.' for place in own)
                 + f' A state regulator can approve a different price. Ask {escape(row["code"])} which tariff order it applied. ' + link("Find your regulator", "/regulators.html") + '</p>')
    moving = [place for place in named if place["scope"] == "transition"]
    if moving:
        text += ('<p>' + " ".join(f'NERC has ordered the transfer of oversight in {escape(place["name"])} to {escape(place["regulator"])}.' for place in moving)
                 + ' ' + link("Follow the transfer", "/regulators.html") + '</p>')
    if left_out:
        text += ('<p>' + " ".join(f'The order does not name {escape(place["name"])}, where {escape(place["regulator"])} is the regulator.' for place in left_out)
                 + ' Ask the supplier on your bill for the approved price there.</p>')
    notes = [newest[key] for key in ("numberNote", "fileNote") if newest.get(key)]
    if notes:
        text += '<p>' + escape(" ".join(notes)) + '</p>'
    older_links = [link(order_label(row, order), table_link(order)) for order in row["orders"][:-1]]
    text += ('<p>' + link(order_label(row, newest) + ", Table 3, page " + str(table["page"]), table_link(newest)) + ' · '
             + "".join(item + ' · ' for item in older_links) + link("Check a prepaid receipt against these prices", "/receipt-check.html") + ' · '
             + link("Download every distributor’s table (CSV)", "/data/distributor-tariffs.csv") + f'</p><p class="atlas-meta">Tables read {pretty(reviewed)}.</p>')
    return text


def in_place(name):
    """A state name as it reads after "in"."""
    return "the " + name if name.startswith("Federal ") else name


def pretty(value):
    return date.fromisoformat(value).strftime("%d %B %Y").lstrip("0")


def write(source):
    built = module(source)
    compact = lambda value: json.dumps(value, ensure_ascii=False, separators=(",", ":"))
    lines = ",\n".join("  " + compact(key) + ":" + compact(row) for key, row in built["distributors"].items())
    (DIST / "data/tariffs.mjs").write_text("// Generated by atlas/tariffs.py from research/tariff-orders.json.\nexport default {\n \"reviewed\":"
                                           + compact(built["reviewed"]) + ",\n \"distributors\":{\n" + lines + "\n }\n};\n")
    with (DIST / "data/distributor-tariffs.csv").open("w", encoding="utf-8-sig", newline="") as stream:
        writer = csv.DictWriter(stream, fieldnames=CSV_FIELDS)
        writer.writeheader()
        writer.writerows(csv_rows(source))
