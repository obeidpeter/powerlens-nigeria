"""Render consumer routes from the reviewed NERC directory and the existing Atlas."""
import csv
import json
from datetime import date, timedelta
from decimal import Decimal
from html import escape
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
DIST = ROOT / "dist"
REVIEW = json.loads((ROOT / "atlas/regulatory-review.json").read_text())
SOURCES = REVIEW["sources"]
REGULATORS = REVIEW["state_regulators"]
COMPANIES = REVIEW["distributors"]
LABELS = {item["label"]: name for name, item in COMPANIES.items()}
FEDERAL = "Nigerian Electricity Regulatory Commission (NERC)"
Q2 = "https://nerc.gov.ng/wp-content/uploads/2026/09/2026_Q2_Report.pdf#page=43"
REVIEWED = REVIEW["reviewed"]
NEXT_REVIEW = (date.fromisoformat(REVIEWED) + timedelta(days=31)).isoformat()


def link(label, url):
    return f'<a href="{escape(url, quote=True)}">{escape(label)}</a>'


def distro_path(name):
    return "/distributors/" + name.lower().replace(" ", "-") + ".html"


def place_name(state):
    return "Federal Capital Territory (Abuja)" if state["id"] == "fct" else state["name"]


def pretty_date(value):
    return date.fromisoformat(value).strftime("%d %B %Y").lstrip("0")


def route(state):
    key = state["id"]
    item = REGULATORS.get(key)
    if not item:
        status = "Federal jurisdiction" if key == "fct" else "No completed state transfer identified in this review"
        return dict(name=FEDERAL, status=status, date="", contact=SOURCES["nerc_forums"],
                    source=SOURCES["federal_complaints"] if key == "fct" else SOURCES["orders"], evidence=SOURCES["state_directory"])
    if item.get("status") == "order":
        return dict(item, status="Transfer order issued; completion date unresolved", date="", evidence=item["order"], source=item["order"])
    assert state["transfer"]["status"] == "Transition confirmed"
    value = state["transfer"]["date"]
    return dict(item, status="State oversight confirmed", date=value,
                source=item["order"], evidence=SOURCES["quarterly" if key == "gombe" else "transitions"])


def date_label(row):
    if not row["date"]:
        return row["status"]
    value = row["date"]
    if value.startswith("by "):
        return "Confirmed by " + pretty_date(value[3:]) + ". Exact handover day unverified"
    return "Oversight transferred " + pretty_date(value)


def operator_links(state, contacts=False):
    links = []
    for label in state["distributors"]:
        if label.startswith("Aba Power"):
            links.append(link("Aba Power (ring-fenced area)", REVIEW["aba_contact"]))
        else:
            name = LABELS[label]
            links.append(link(label, COMPANIES[name]["contact"] if contacts else distro_path(name)))
    return " · ".join(links)


def complaint_routes(states):
    operators = {name.lower().replace(" ", "-"): company for name, company in COMPANIES.items()}
    operators["aba-power"] = dict(label="Aba Power (ring-fenced area)", contact=REVIEW["aba_contact"])
    by_label = {company["label"]: name for name, company in operators.items()}
    jurisdictions = {}
    for state in states:
        regulator = route(state)
        key = state["id"]
        jurisdictions[key] = dict(
            name=place_name(state), suppliers=[by_label[label] for label in state["distributors"]],
            regulator=regulator["name"], status=date_label(regulator), source=regulator["source"],
            contact=regulator.get("contact", ""), email=regulator.get("email", ""), phone=regulator.get("phone", ""),
            note=regulator.get("contact_note", ""),
            scope="transition" if key == "akwa-ibom" else "federal" if regulator["name"] == FEDERAL else "state"
        )
        if regulator.get("complaint_evidence"):
            jurisdictions[key]["complaint_evidence"] = regulator["complaint_evidence"]
    return dict(reviewed=REVIEWED, directory=SOURCES["state_directory"], suppliers=operators, states=jurisdictions)


def regulator_contact(row):
    parts = []
    if row.get("email"):
        parts.append(link(row["email"], "mailto:" + row["email"]))
    if row.get("phone"):
        parts.append(escape(row["phone"]))
    if row.get("contact"):
        parts.append(link("Regulator contact" if row["name"] != FEDERAL else "Find a NERC forum office", row["contact"]))
    if row.get("contact_note"):
        parts.append(escape(row["contact_note"]))
    return " · ".join(parts)


def complaint_evidence_html(row):
    return "".join(
        f'<p>{escape(note["text"])} {link(note["label"], note["url"])}</p>'
        for note in row.get("complaint_evidence", [])
    )


def complaint_route(state, row):
    first = 'Report the issue to the customer care unit of the supplier on your bill. Keep the reference, date and its reply.'
    if state["id"] == "akwa-ibom":
        follow = "If unresolved, ask the supplier and the state commission which office handles your account during transition."
    elif row["name"] == FEDERAL:
        follow = "If it remains unresolved under federal oversight, take the reference to the appropriate NERC forum."
    else:
        follow = "If unresolved, escalate the complaint to the state regulator."
    guidance = f'<p>{first}</p>{complaint_evidence_html(row)}' if row.get("complaint_evidence") else f'<p>{first} {follow}</p>'
    return f'{guidance}<p>Supplier customer care · {operator_links(state, contacts=True)}</p><p>{regulator_contact(row)}</p>'


def tools_for_state(key):
    entries = []
    if key == "fct":
        entries.append(link("Check an Abuja prepaid receipt", "/receipt-check.html"))
    elif key == "nasarawa":
        entries.append(link("Check an AEDC prepaid receipt", "/receipt-check.html"))
    entries.extend((link("Split a shared-meter payment", "/shared-meter.html"), link("Compare rental electricity costs", "/before-you-rent.html"), link("Plan a shop’s power", "/service-window.html")))
    return ' · '.join(entries)


def service_block(state, sources):
    row = route(state)
    key = state["id"]
    evidence = link("NERC transfer record", row["source"]) if key in REGULATORS else link("NERC consumer guidance" if key == "fct" else "NERC orders index", row["source"])
    route_guide = SOURCES["state_complaints"] if key in REGULATORS and key != "akwa-ibom" else SOURCES["federal_complaints"]
    text = f'''<section id="your-electricity" class="place-service" aria-labelledby="place-service-heading"><h2 id="place-service-heading">Your electricity</h2>
<h3>Who supplies you?</h3><p>{operator_links(state)}</p>
<p>Check the supplier or state subsidiary printed on your bill. These are documented grid operating areas. A street, estate or mini-grid can have its own operator. {link("NERC operating areas", sources["distribution"]["url"])}</p>
<h3>Who regulates your supply?</h3><p><strong>{escape(row["name"])}</strong> · {escape(date_label(row))}. {evidence}</p>'''
    if key == "akwa-ibom":
        text += '<p>NERC published the transfer order in August 2026. Paragraph 8(f) prints a completion deadline in February 2026, earlier than the order. A confirmed handover date is still needed.</p>'
    elif key == "gombe":
        text += '<p>The original order set a July deadline. The ' + link("Q2 completion record", row["evidence"]) + ' lists Gombe by the end of June.</p>'
    elif key in REGULATORS:
        text += '<p>' + link("NERC’s confirmed transition date", row["evidence"]) + '</p>'
    elif key != "fct":
        text += '<p>Use the federal route for unresolved complaints unless the supplier identifies a later state transfer order for your service area.</p>'
    text += f'''<h3>How to complain</h3>{complaint_route(state, row)}
<p>{link("Make a printable complaint record", "/complaint-record.html")} · {link("Official complaint procedure", route_guide)} · {link("Look up another state", "/regulators.html")}</p>
<h3>Tools you can use here</h3><p>{tools_for_state(key)}</p>
<p class="atlas-meta">Consumer routes checked {pretty_date(REVIEWED)}.</p></section>'''
    return text


def finance_rows():
    with (DIST / "data/disco-performance-2026-q2.csv").open(encoding="utf-8-sig", newline="") as stream:
        rows = list(csv.DictReader(stream))
    assert {r["distribution_company"] for r in rows} == set(COMPANIES) and len(rows) == len(COMPANIES)
    return rows


def finance_table():
    body = []
    for row in finance_rows():
        name = row["distribution_company"]
        values = "".join(f'<td>{Decimal(row[key]):.2f}</td>' for key in ("billing_ngn_billion", "collections_ngn_billion", "collection_efficiency_pct"))
        body.append(f'<tr><th scope="row">{link(name, distro_path(name))}</th>{values}</tr>')
    return (f'<section id="distributors"><h2>What did each distributor bill and collect?</h2>'
            '<p>April–June 2026. Each row covers the distributor’s reporting territory. Cash received can include payments on older bills. Collection efficiency divides cash received by the value billed during the quarter.</p>'
            '<div class="fi-table" tabindex="0" role="region" aria-label="Customer billing and collections by distributor"><table><caption>Customer billing and collections across 11 distribution companies</caption>'
            '<thead><tr><th scope="col">Distributor</th><th scope="col">Billed (₦bn)</th><th scope="col">Collected (₦bn)</th><th scope="col">Collection efficiency (%)</th></tr></thead><tbody>' + "".join(body) + '</tbody></table></div>'
            '<p>' + link("NERC Q2 report, Table 7, printed page 36", Q2) + ' · ' + link("Download the 11 distributor rows (CSV)", "/data/disco-performance-2026-q2.csv") + f' · Checked {pretty_date(REVIEWED)}.</p></section>')


def render_directories(states, layout, sources):
    payload = json.dumps(complaint_routes(states), ensure_ascii=False, indent=2)
    (DIST / "data/complaint-routes.mjs").write_text("// Generated from the reviewed Atlas consumer directory.\nexport default " + payload + ";\n")
    state_rows = []
    export = []
    for state in states:
        key = state["id"]
        row = route(state)
        state_link = link(place_name(state), f'/states/{key}.html#your-electricity')
        issue = "Read the transfer order before escalating." if key == "akwa-ibom" else "Start with the supplier on your bill."
        state_rows.append(f'''<tr id="{key}" data-place="{escape((place_name(state) + ' ' + key).lower())}"><th scope="row">{state_link}</th>
<td>{escape(row["name"])}<small>{escape(date_label(row))}</small><small>{link("Source", row["source"])}</small></td>
<td>{issue}{complaint_evidence_html(row)}<small>{operator_links(state, contacts=True)}</small><small>{regulator_contact(row)}</small></td></tr>''')
        export.append(dict(jurisdiction=place_name(state), distributor=" | ".join(state["distributors"]), regulator=row["name"],
                           status=row["status"], transfer_date=row["date"] if not row["date"].startswith("by ") else "",
                           confirmed_by=row["date"][3:] if row["date"].startswith("by ") else "", source=row["source"], status_evidence=row["evidence"],
                           contact=row.get("email") or row.get("phone") or row.get("contact") or row.get("contact_note"),
                           contact_source=row.get("contact") or SOURCES["state_directory"], reviewed=REVIEWED, next_review_due=NEXT_REVIEW,
                           complaint_guidance=" | ".join(note["text"] for note in row.get("complaint_evidence", [])),
                           complaint_guidance_sources=" | ".join(note["url"] for note in row.get("complaint_evidence", []))))
    lookup = f'''<div class="atlas-intro"><div><div class="pl-eyebrow">State electricity markets</div><h1>Who regulates my electricity?</h1></div></div>
<p>Find your state or the FCT, identify the supplier on your bill and keep your complaint reference. Each entry shows where to take an unresolved local complaint. {link("Keep a printable complaint record", "/complaint-record.html")}</p>
<div class="atlas-coverage-controls" id="regulator-search" hidden><label for="state-filter">Find a state or Abuja<input type="search" id="state-filter" autocomplete="off"></label><span id="state-count" role="status"></span></div>
<div class="atlas-table-scroll" role="region" aria-label="Regulators for 36 states and the FCT" tabindex="0"><table class="atlas-register-table"><caption>Local supply and complaint contacts · Checked {pretty_date(REVIEWED)}</caption>
<thead><tr><th scope="col">Place</th><th scope="col">Regulator and transfer evidence</th><th scope="col">Complaint route</th></tr></thead><tbody>{''.join(state_rows)}</tbody></table></div>
<p id="state-empty" hidden>No place matches. Try a state name or Abuja.</p>
<h2>How to read the dates</h2><p>NERC’s July contact directory names 16 transitioned states. Its December meeting reports 17 without naming the additional state. The Akwa Ibom order contains an inconsistent completion deadline. Where a dated completion record is missing, the register shows what the source establishes. No transfer date is inferred from an order’s publication date.</p>
<p>{link("NERC state regulator directory", SOURCES["state_directory"])} · {link("December update", SOURCES["december"])} · {link("Akwa Ibom transfer order", REGULATORS["akwa-ibom"]["order"])}</p>
<p>State oversight covers intrastate supply. NERC retains its remit for interstate and national-system operations. Next monthly review of transfer orders due {pretty_date(NEXT_REVIEW)}.</p>
<div class="atlas-downloads">{link("Download regulator register (CSV)", "/data/state-regulators.csv")}{link("Find a distributor", "/distributors/")}</div><script defer src="/regulators.js"></script>'''
    (DIST / "regulators.html").write_text(layout("Who regulates my electricity?", "State and federal electricity complaint routes for Nigeria’s 36 states and the FCT.", lookup, "regulators"))
    with (DIST / "data/state-regulators.csv").open("w", encoding="utf-8-sig", newline="") as f:
        writer = csv.DictWriter(f, fieldnames=list(export[0]))
        writer.writeheader()
        writer.writerows(export)

    out = DIST / "distributors"
    out.mkdir(exist_ok=True)
    directory = '<h1>Electricity distributors</h1><p>Choose the name on your bill to find customer care and compare the company’s quarterly figures. A state subsidiary or a separately licensed supplier may handle service at your address.</p><div class="atlas-downloads">'
    for row in finance_rows():
        key = row["distribution_company"]
        company = COMPANIES[key]
        title = company["label"]
        areas = [s for s in states if title in s["distributors"]]
        assert areas
        profiles = ' · '.join(link(place_name(s), f'/states/{s["id"]}.html#your-electricity') for s in areas)
        directory += link(title, distro_path(key))
        stats = "".join(f'<dt>{label}</dt><dd>{Decimal(row[col]):.2f}{unit}</dd>' for col,label,unit in (
            ("billing_ngn_billion", "Bills issued", " billion naira"), ("collections_ngn_billion", "Cash collected", " billion naira"),
            ("collection_efficiency_pct", "Collection efficiency", "%")))
        body = f'''<div class="atlas-intro"><div><div class="pl-eyebrow">Electricity distributors</div><h1>{escape(title)}</h1></div></div><h2>Where the network operates</h2><p>{profiles}</p><p>Select your place for your regulator and escalation route. A state can contain several operators. Check the supplier or local subsidiary on your bill. {link("Source for operating areas", sources["distribution"]["url"])}</p>
<h2>Contact customer care</h2><p>Report the billing or supply issue to the operator on your bill and keep the reference for follow-up. {link(title + " customer care", company["contact"])} · {link("Check your regulator", "/regulators.html")} · {link("Keep a complaint record", "/complaint-record.html")}</p>
<h2>Tools for customers</h2><p>{tools_for_state("fct" if key == "Abuja" else "")}</p><h2>What the company reported</h2>
<p>April–June 2026 · Whole distributor reporting territory. Cash collected includes payments against older bills. Collection efficiency uses total customer bills as its denominator.</p><dl>{stats}</dl>
<p>{link("NERC Table 7, printed page 36", Q2)} · {link("Compare all 11 distributors", "/intelligence/2026-q2.html#distributors")} · {link("Download the CSV", "/data/disco-performance-2026-q2.csv")}</p><p class="atlas-meta">Checked {pretty_date(REVIEWED)}.</p><p>{link("Distributor directory", "/distributors/")}</p>'''
        (DIST / distro_path(key).lstrip("/")).write_text(layout(title + " customer guide", "Customer care, supply areas, tools and quarterly billings for " + title + ".", body, "distributors", subpage=True))
    (out / "index.html").write_text(layout("Electricity distributors", "Find your electricity supplier and verified customer routes.", directory + '</div>', "distributors"))
