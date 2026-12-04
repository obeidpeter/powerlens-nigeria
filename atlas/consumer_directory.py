"""Render consumer routes from the reviewed NERC directory and the existing Atlas."""
import csv
import json
from datetime import date, timedelta
from decimal import Decimal
from html import escape
from pathlib import Path

import energy_caps
import scorecards
import tariffs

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
TARIFFS = tariffs.load()
PRICED = {row["key"]: row for row in TARIFFS["distributors"]}
NEXT_REVIEW = (date.fromisoformat(REVIEWED) + timedelta(days=31)).isoformat()


def link(label, url):
    return f'<a href="{escape(url, quote=True)}">{escape(label)}</a>'


def distro_slug(name):
    return name.lower().replace(" ", "-")


def distro_path(name):
    return "/distributors/" + distro_slug(name) + ".html"


def place_name(state):
    return "Federal Capital Territory (Abuja)" if state["id"] == "fct" else state["name"]


def pretty_date(value):
    return date.fromisoformat(value).strftime("%d %B %Y").lstrip("0")


def in_transition(key):
    """A transfer order is in force and this review holds no record that the handover is complete."""
    return REGULATORS.get(key, {}).get("status") == "order"


def order_status(item, reviewed=REVIEWED):
    """State the order's own completion deadline, and say so once a review falls after it."""
    due = pretty_date(item["deadline"])
    if reviewed > item["deadline"]:
        return "Transfer order deadline of " + due + " has passed; completion not confirmed"
    return "Transfer order in effect; completion due by " + due


def order_summary(item):
    return (f'NERC’s order took effect on {pretty_date(item["effective"])} and requires all transfers to be completed by '
            f'{pretty_date(item["deadline"])}. {item["order_note"]} This review found no dated completion record.')


def route(state):
    key = state["id"]
    item = REGULATORS.get(key)
    if not item:
        status = "Federal jurisdiction" if key == "fct" else "No completed state transfer identified in this review"
        return dict(name=FEDERAL, status=status, date="", contact=SOURCES["nerc_forums"],
                    source=SOURCES["federal_complaints"] if key == "fct" else SOURCES["orders"], evidence=SOURCES["state_directory"])
    if in_transition(key):
        return dict(item, status=order_status(item), date="", evidence=item["order"], source=item["order"], forum=SOURCES["nerc_forums"])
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


def regulated_since(row):
    """When the state regulator took over, as far as NERC’s records date it."""
    value = row["date"]
    if value.startswith("by "):
        return "since " + pretty_date(value[3:]) + " or earlier"
    return "since " + pretty_date(value) if value else ""


def scope_of(key, row):
    return "transition" if in_transition(key) else "federal" if row["name"] == FEDERAL else "state"


def operator_links(state, contacts=False):
    links = []
    for label in state["distributors"]:
        if label.startswith("Aba Power"):
            links.append(link("Aba Power (ring-fenced area)", REVIEW["aba_contact"]))
        else:
            name = LABELS[label]
            links.append(link(label, COMPANIES[name]["contact"] if contacts else distro_path(name)))
    return " · ".join(links)


def licensees(state):
    """Distribution companies NERC lists with operations in a state that has its own regulator."""
    return REGULATORS.get(state["id"], {}).get("licensees", [])


def evidence_html(notes):
    return "".join(f'<p>{escape(note["text"])} {link(note["label"], note["url"])}</p>' for note in notes)


def licensee_source():
    return link("NERC Annual Report 2025, Table 10", SOURCES["licensees"])


def licensee_paragraph(state):
    """One sourced sentence naming the state-licensed companies. Empty where NERC lists none."""
    names = licensees(state)
    if not names:
        return ""
    listed = "this as the distribution company" if len(names) == 1 else "these as the distribution companies"
    return (f'<p>NERC’s 2025 annual report lists {listed} with operations in {escape(place_name(state))} '
            f'under the state regulator. {licensee_source()}</p>')


def supplier_html(state, areas_url=None):
    """Answer “who supplies me?”. State-licensed companies lead where NERC lists them.

    `areas_url` selects the fuller wording and operating-area source used on state profiles.
    """
    names = licensees(state)
    operators = operator_links(state)
    if not names:
        if areas_url:
            return (f'<p>{operators}</p>\n<p>Check the supplier or state subsidiary printed on your bill. These are documented grid operating areas. '
                    f'A street, estate or mini-grid can have its own operator. {link("NERC operating areas", areas_url)}</p>')
        return f'<p>{operators}</p><p>Match the supplier or subsidiary to the name printed on your bill.</p>'
    lead = ('<p>' + " · ".join(f'<strong>{escape(name)}</strong>' for name in names) + '</p>' + licensee_paragraph(state)
            + evidence_html(REGULATORS[state["id"]].get("licensee_evidence", []))
            + f'<p>Named in NERC’s operating-area records · {operators}</p>')
    if areas_url:
        return (lead + '\n<p>Your bill may carry an older or a newer company name. Check which one is printed on it. '
                f'A street, estate or mini-grid can have its own operator. {link("NERC operating areas", areas_url)}</p>')
    return lead + '<p>Your bill may carry an older or a newer company name. Match the one printed on it.</p>'


def company_notes(state):
    """Cautions recorded against a supplier’s customer-care link."""
    return [COMPANIES[LABELS[label]]["contact_note"] for label in state["distributors"]
            if label in LABELS and COMPANIES[LABELS[label]].get("contact_note")]


def care_notes(state):
    notes = []
    if licensees(state):
        notes.append("These links belong to the distributors in NERC’s operating-area records. "
                     "If your bill names a state-licensed company and gives another contact, use the contact on your bill.")
    return notes + company_notes(state)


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
            note=regulator.get("contact_note", ""), forum=regulator.get("forum", ""), licensees=licensees(state),
            scope=scope_of(key, regulator), transferred=regulator["date"]
        )
        if regulator.get("complaint_evidence"):
            jurisdictions[key]["complaint_evidence"] = regulator["complaint_evidence"]
    return dict(reviewed=REVIEWED, directory=SOURCES["state_directory"], licensees_source=SOURCES["licensees"],
                suppliers=operators, states=jurisdictions)


def regulator_contact(row):
    parts = []
    if row.get("email"):
        parts.append(link(row["email"], "mailto:" + row["email"]))
    if row.get("phone"):
        parts.append(escape(row["phone"]))
    if row.get("contact"):
        parts.append(link("Regulator contact" if row["name"] != FEDERAL else "Find a NERC forum office", row["contact"]))
    if row.get("forum"):
        parts.append(link("Find a NERC forum office", row["forum"]))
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
    if in_transition(state["id"]):
        follow = "If unresolved, ask the supplier which office handles escalation until the transfer is complete. NERC’s forum offices are the federal route."
    elif row["name"] == FEDERAL:
        follow = "If it remains unresolved under federal oversight, take the reference to the appropriate NERC forum."
    else:
        follow = "If unresolved, escalate the complaint to the state regulator."
    guidance = f'<p>{first}</p>{complaint_evidence_html(row)}' if row.get("complaint_evidence") else f'<p>{first} {follow}</p>'
    cautions = "".join(f'<p>{escape(note)}</p>' for note in care_notes(state))
    return f'{guidance}<p>Supplier customer care · {operator_links(state, contacts=True)}</p>{cautions}<p>{regulator_contact(row)}</p>'


def everyday_tools():
    return [link("Log your supply hours", "/supply-diary.html"), link("Split a shared-meter payment", "/shared-meter.html"),
            link("Compare rental electricity costs", "/before-you-rent.html"), link("Plan a shop’s power", "/service-window.html")]


def format_tool_block(primary, secondary):
    head = '<p class="atlas-tools-primary">' + ' · '.join(primary) + '</p>'
    if not secondary:
        return head
    return (
        head
        + f'<details class="atlas-more-tools"><summary>More tools for this place ({len(secondary)})</summary>'
        + '<p>' + ' · '.join(secondary) + '</p></details>'
    )


def tools_for_state(key):
    """Show the four highest-intent tools upfront and fold the rest into a clean drawer."""
    codes = [row["code"] for row in TARIFFS["distributors"] if key in row["orders"][-1]["scope"]["states"]]
    primary = [link("Find my feeder, cap & tariff", f"/feeder-finder.html?state={key}")]
    if key == "fct":
        primary.append(link("Check an Abuja prepaid receipt", "/receipt-check.html"))
    elif len(codes) == 1:
        primary.append(link(("Check an " if codes[0][0] in "AEIO" else "Check a ") + codes[0] + " prepaid receipt", "/receipt-check.html"))
    elif codes:
        primary.append(link("Check a prepaid receipt", "/receipt-check.html"))
    primary.append(link("Check an estimated bill", "/estimated-bill.html"))
    primary.append(link("Was my disconnection unlawful?", f"/disconnection-check.html?state={key}"))
    extra = everyday_tools()
    if len(primary) < 4:
        primary.append(extra.pop(0))
    secondary = [
        link("Prepaid meter trouble & debt", f"/meter-trouble.html?state={key}"),
        link("How to get a meter (MAP / MAF)", f"/get-a-meter.html?state={key}"),
        link("Generator vs. solar household check", f"/household-power.html?state={key}"),
        *extra,
        link("State electricity market status", "/state-markets.html"),
    ]
    return format_tool_block(primary, secondary)


def tools_for_distributor(slug):
    primary = [link("Find my feeder, cap & tariff", f"/feeder-finder.html?supplier={slug}")]
    if slug in PRICED:
        name = PRICED[slug]["name"]
        primary.append(link(("Check an " if name[0] in "AEIO" else "Check a ") + name + " prepaid receipt", "/receipt-check.html"))
    primary.append(link("Check an estimated bill", "/estimated-bill.html"))
    primary.append(link("Was my disconnection unlawful?", f"/disconnection-check.html?supplier={slug}"))
    extra = everyday_tools()
    if len(primary) < 4:
        primary.append(extra.pop(0))
    secondary = [
        link("Prepaid meter trouble & debt", f"/meter-trouble.html?supplier={slug}"),
        link("How to get a meter (MAP / MAF)", f"/get-a-meter.html?supplier={slug}"),
        link("Generator vs. solar household check", "/household-power.html"),
        *extra,
    ]
    return format_tool_block(primary, secondary)


def tariff_block(slug, areas):
    """Approved prices for a distributor page, with each served state’s regulator for the cautions."""
    if slug not in PRICED:
        return ""
    places = []
    for state in areas:
        row = route(state)
        places.append(dict(key=state["id"], name=place_name(state), regulator=row["name"], since=regulated_since(row), scope=scope_of(state["id"], row)))
    return tariffs.section(PRICED[slug], places, TARIFFS["reviewed"])


def service_block(state, sources):
    row = route(state)
    key = state["id"]
    evidence = link("NERC transfer record", row["source"]) if key in REGULATORS else link("NERC consumer guidance" if key == "fct" else "NERC orders index", row["source"])
    route_guide = SOURCES["state_complaints"] if key in REGULATORS and not in_transition(key) else SOURCES["federal_complaints"]
    text = f'''<section id="your-electricity" class="place-service" aria-labelledby="place-service-heading"><h2 id="place-service-heading">Your electricity</h2>
<h3>Who supplies you?</h3>{supplier_html(state, sources["distribution"]["url"])}
<h3>Who regulates your supply?</h3><p><strong>{escape(row["name"])}</strong> · {escape(date_label(row))}. {evidence}</p>'''
    if in_transition(key):
        text += '<p>' + escape(order_summary(REGULATORS[key])) + '</p>'
    elif key == "gombe":
        text += '<p>The original order set a July deadline. The ' + link("Q2 completion record", row["evidence"]) + ' lists Gombe by the end of June.</p>'
    elif key in REGULATORS:
        text += '<p>' + link("NERC’s confirmed transition date", row["evidence"]) + '</p>'
    elif key != "fct":
        text += '<p>Use the federal route for unresolved complaints unless the supplier identifies a later state transfer order for your service area.</p>'
    text += f'''<h3>How to complain</h3>{complaint_route(state, row)}
<p>{link("Make a printable complaint record", "/complaint-record.html")} · {link("Official complaint procedure", route_guide)} · {link("Look up another state", "/regulators.html")}</p>
<h3>Tools you can use here</h3>{tools_for_state(key)}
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
    tariffs.write(TARIFFS)
    energy_caps.write(energy_caps.load())
    results = scorecards.Book(scorecards.load())
    scorecards.write(results)
    payload = json.dumps(complaint_routes(states), ensure_ascii=False, indent=2)
    (DIST / "data/complaint-routes.mjs").write_text("// Generated from the reviewed Atlas consumer directory.\nexport default " + payload + ";\n")
    state_rows = []
    export = []
    for state in states:
        key = state["id"]
        row = route(state)
        state_link = link(place_name(state), f'/states/{key}.html#your-electricity')
        issue = "Start with the supplier on your bill."
        if in_transition(key):
            issue += " Ask which office handles escalation until the transfer is complete."
        named = licensees(state)
        licensed = f'<small>State-licensed · {escape(" · ".join(named))}</small>' if named else ""
        cautions = "".join(f'<small>{escape(note)}</small>' for note in company_notes(state))
        state_rows.append(f'''<tr id="{key}" data-place="{escape((place_name(state) + ' ' + key).lower())}" data-scope="{scope_of(key, row)}"><th scope="row">{state_link}</th>
<td>{escape(row["name"])}<small>{escape(date_label(row))}</small><small>{link("Source", row["source"])}</small></td>
<td>{issue}{complaint_evidence_html(row)}{licensed}<small>{operator_links(state, contacts=True)}</small>{cautions}<small>{regulator_contact(row)}</small></td></tr>''')
        export.append(dict(jurisdiction=place_name(state), distributor=" | ".join(state["distributors"]), regulator=row["name"],
                           status=row["status"], transfer_date=row["date"] if not row["date"].startswith("by ") else "",
                           confirmed_by=row["date"][3:] if row["date"].startswith("by ") else "", source=row["source"], status_evidence=row["evidence"],
                           contact=row.get("email") or row.get("phone") or row.get("contact") or row.get("contact_note"),
                           contact_source=row.get("contact") or SOURCES["state_directory"], reviewed=REVIEWED, next_review_due=NEXT_REVIEW,
                           complaint_guidance=" | ".join(note["text"] for note in row.get("complaint_evidence", [])),
                           complaint_guidance_sources=" | ".join(note["url"] for note in row.get("complaint_evidence", [])),
                           state_licensees=" | ".join(named), state_licensees_source=SOURCES["licensees"] if named else ""))
    orders = " ".join(f'The {place_name(s)} order took effect on {pretty_date(REGULATORS[s["id"]]["effective"])} and sets '
                      f'{pretty_date(REGULATORS[s["id"]]["deadline"])} as the deadline for completing the transfer.'
                      for s in states if in_transition(s["id"]))
    lookup = f'''<div class="atlas-intro"><div><div class="pl-eyebrow">State electricity markets</div><h1>Who regulates my electricity?</h1></div></div>
<p>Find your state or the FCT, identify the supplier on your bill and keep your complaint reference. Each entry shows where to take an unresolved local complaint. {link("Keep a printable complaint record", "/complaint-record.html")}</p>
<div class="atlas-coverage-controls" id="regulator-search" hidden><label for="state-filter">Find a state or Abuja<input type="search" id="state-filter" autocomplete="off"></label><span id="state-count" role="status"></span><div class="reg-scope-pills" id="reg-scope-pills" role="group" aria-label="Filter by jurisdiction status" hidden></div></div>
<div class="atlas-table-scroll" role="region" aria-label="Regulators for 36 states and the FCT" tabindex="0"><table class="atlas-register-table"><caption>Local supply and complaint contacts · Checked {pretty_date(REVIEWED)}</caption>
<thead><tr><th scope="col">Place</th><th scope="col">Regulator and transfer evidence</th><th scope="col">Complaint route</th></tr></thead><tbody>{''.join(state_rows)}</tbody></table></div>
<p id="state-empty" hidden>No place matches. Try a state name or Abuja.</p>
<h2>How to read the dates</h2><p>NERC’s July contact directory names 16 transitioned states. Its December meeting reports 17 without naming the additional state. {escape(orders)} Where a dated completion record is missing, the register shows what the source establishes. No transfer date is inferred from an order’s publication date.</p>
<p>{link("NERC state regulator directory", SOURCES["state_directory"])} · {link("December update", SOURCES["december"])} · {link("Akwa Ibom transfer order", REGULATORS["akwa-ibom"]["order"])}</p>
<h2>How to read the company names</h2><p>Names marked state-licensed come from Table 10 of NERC’s 2025 annual report, which pairs each company with its state regulator. The table does not say which older distributor a company replaced. The linked names are the distributors in NERC’s operating-area records, with their customer-care pages. A bill can carry either name. {licensee_source()}</p>
<p>State oversight covers intrastate supply. NERC retains its remit for interstate and national-system operations. Next monthly review of transfer orders due {pretty_date(NEXT_REVIEW)}.</p>
<div class="atlas-downloads">{link("Download regulator register (CSV)", "/data/state-regulators.csv")}{link("Find a distributor", "/distributors/")}</div><script defer src="/regulators.js"></script>'''
    (DIST / "regulators.html").write_text(layout("Who regulates my electricity?", "State and federal electricity complaint routes for Nigeria’s 36 states and the FCT.", lookup, "regulators"))
    with (DIST / "data/state-regulators.csv").open("w", encoding="utf-8-sig", newline="") as f:
        writer = csv.DictWriter(f, fieldnames=list(export[0]))
        writer.writeheader()
        writer.writerows(export)

    out = DIST / "distributors"
    out.mkdir(exist_ok=True)
    directory = (
        '<h1>Electricity distributors</h1><p>Choose the name on your bill to find customer care and compare the company’s quarterly figures. A state subsidiary or a separately licensed supplier may handle service at your address. '
        'In a state with its own regulator, the bill may carry a newer state-licensed company’s name. ' + link("Find the names for your state", "/regulators.html") + '</p>'
        '<div class="disco-dir-filter" id="disco-dir-bar" hidden>'
        '<label for="disco-dir-filter">Find your DisCo by state or company<input type="search" id="disco-dir-filter" placeholder="e.g. Lagos, Edo, Plateau, Abuja, Ikeja" autocomplete="off"></label>'
        '<p id="disco-dir-count" class="atlas-meta" role="status" aria-live="polite"></p></div>'
        '<div class="disco-dir-grid">'
    )
    for row in finance_rows():
        key = row["distribution_company"]
        company = COMPANIES[key]
        title = company["label"]
        slug = distro_slug(key)
        areas = [s for s in states if title in s["distributors"]]
        assert areas
        area_names = ", ".join(place_name(s) for s in areas)
        profiles = ' · '.join(link(place_name(s), f'/states/{s["id"]}.html#your-electricity') for s in areas)
        terms = escape(f"{title} {key} {slug} {area_names}".lower(), quote=True)
        directory += (
            f'<article class="disco-dir-card" data-disco-terms="{terms}">'
            f'<h2>{link(title, distro_path(key))}</h2>'
            f'<p class="disco-dir-states">{escape(area_names)}</p>'
            f'<p class="disco-dir-links">{link("Profile & tariffs", distro_path(key))} · {link("Follow the Naira", "/money-flow.html?entity=" + slug)}</p>'
            '</article>'
        )
        licensed = ""
        with_licensees = [s for s in areas if licensees(s)]
        if with_licensees:
            items = "".join('<li>' + link(place_name(s), '/states/' + s["id"] + '.html#your-electricity') + ' · ' + escape(" · ".join(licensees(s))) + '</li>'
                            for s in with_licensees)
            licensed = ('<h3>State-licensed companies in these places</h3><p>NERC’s 2025 annual report lists these distribution companies with operations in states that have their own regulator. '
                        'A bill there may carry the newer name. The table does not say which older distributor a company replaced. ' + licensee_source() + '</p><ul>' + items + '</ul>'
                        + "".join(evidence_html(REGULATORS[s["id"]].get("licensee_evidence", [])) for s in with_licensees))
        caution = f'<p>{escape(company["contact_note"])}</p>' if company.get("contact_note") else ""
        body = f'''<div class="atlas-intro"><div><div class="pl-eyebrow">Electricity distributors</div><h1>{escape(title)}</h1></div></div><h2>Where the network operates</h2><p>{profiles}</p><p>Select your place for your regulator and escalation route. A state can contain several operators. Check the supplier or local subsidiary on your bill. {link("Source for operating areas", sources["distribution"]["url"])}</p>{licensed}
<h2>Contact customer care</h2><p>Report the billing or supply issue to the operator on your bill and keep the reference for follow-up. {link(title + " customer care", company["contact"])} · {link("Check your regulator", "/regulators.html")} · {link("Keep a complaint record", "/complaint-record.html")}</p>{caution}
{tariff_block(slug, areas)}
<h2>Tools for customers</h2>{tools_for_distributor(slug)}
{scorecards.section(results, slug, [s["name"] for s in areas])}
<p>{link("Trace " + title + " money & energy flows", "/money-flow.html?entity=" + slug)} · {link("Data brief: bills and collections, April–June 2026", "/intelligence/2026-q2.html#distributors")} · {link("Distributor directory", "/distributors/")}</p>'''
        (DIST / distro_path(key).lstrip("/")).write_text(layout(title + " customer guide", "Customer care, supply areas, prices, tools and quarterly results for " + title + ".", body, "distributors", subpage=True))
    directory += '</div>' + scorecards.comparison(results, lambda slug: "/distributors/" + slug + ".html")
    compare_head = '<link rel="stylesheet" href="/disco-compare.css"><link rel="stylesheet" href="/fact-card.css"><script type="module" src="/disco-compare.mjs"></script>'
    (out / "index.html").write_text(layout("Electricity distributors", "Find your electricity supplier, its customer care and how its quarterly results compare.", directory, "distributors", head=compare_head), encoding="utf-8", newline="\n")
