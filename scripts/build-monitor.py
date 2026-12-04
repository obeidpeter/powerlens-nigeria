"""Publish the accountability ledger and the Bayelsa case from the reviewed observations."""
import csv
import json
import subprocess
import sys
from html import escape
from monitor_filters import filters, gap_note
from monitor_replies import read_log, reply_rows, reply_html, draft_letters
from pathlib import Path
from urllib.parse import urlencode

ROOT = Path(__file__).resolve().parents[1]
DIST = ROOT / "dist"
DATA = DIST / "data"
REVIEWED = "2026-12-01"
ORIGIN = "https://powerlens-nigeria.mossy-gleam-3974.chatgpt.site"
NATIONAL = "dares-distributed-renewable-access"
AWARD = "darway-six-state-award"
BAYELSA = "bayelsa-dares-allocation"
ALL_ON = "all-on-niger-delta"
local_sources = [
    ("dares-june24", "Earlier four-developer signing notice", "Rural Electrification Agency", "2025-06-24", "https://nep.rea.gov.ng/posts/view.php?slug=News-REA-NEP-Unlocks-Private-Sector-Delivery-with-Four-New-Companies-Under-DARES"),
    ("all-on-akeddei", "All On awards a grant for Akeddei", "All On", "2025-12-11", "https://www.all-on.com/media/media-releases/all-on-awards-dollar532828-grant-to-darway-coast-ltd-for-bayelsa-minigrid-project.html"),
    ("guardian-akeddei", "Installation update from Akeddei", "The Guardian Nigeria", "2026-04-07", "https://guardian.ng/news/solar-mini-grid-sparks-hope-in-bayelsa-community/"),
    ("nerc-mini-register", "Mini-grid permits and registrations", "Nigerian Electricity Regulatory Commission", "Register checked 2026-12-01", "https://nerc.gov.ng/need-help/services/licencees/"),
    ("darway-footprint", "Darway Coast project portfolio", "Darway Coast Nigeria", "Undated · checked 2026-12-01", "https://darwaycoast.com/our-services/our-projects/"),
    ("dares-pim", "DARES project implementation manual", "Rural Electrification Agency", "October 2024 edition", "https://nep.rea.gov.ng/assets/documents/resource-hub/DARES_PIM_Final.pdf#page=44")
]
source_fields = ("id", "title", "publisher", "published", "url")
global_data = json.loads((DATA / "global.json").read_text())
tracker = json.loads((DATA / "tracker-evidence.json").read_text())
sources = {s["id"]: dict(zip(source_fields, (s["id"], s["title"], s["organisation"], s["date"], s["url"]))) for s in global_data["sources"]}
for s in tracker["sources"]:
    publisher, published = ("World Bank", "2023-12-15") if s["id"] == "dares-approval" else ("Rural Electrification Agency", "2025-06-27")
    sources[s["id"]] = {**s, "publisher": publisher, "published": published}
sources.update({s[0]: dict(zip(source_fields, s)) for s in local_sources})


def event(stage, date, source, detail, locator, basis="Reported", value=None, unit=None):
    result = dict(stage=stage, date=date, sourceId=source, detail=detail, locator=locator, basis=basis)
    if value is not None:
        result.update(value=value, unit=unit)
    return result


def record(key, kind, title, geography, owner, question, proof, milestones, parent=None, old=None, revised=None, deadline_source=None):
    return dict(id=key, kind=kind, title=title, geography=geography, owner=owner, parentId=parent,
                originalDeadline=old, revisedDeadline=revised, deadlineSourceId=deadline_source,
                question=question, proofNeeded=proof, milestones=milestones, url="/monitor-ledger.html#" + key)


# Each deadline names what is due. Credit closure and the results horizon are different fields.
questions = {
    NATIONAL: ("How much of the national disbursement reached named awards?", "A grant payment register with developer, amount, date and award reference.", "31 December 2028 · IDA credit closure", None, "dares"),
    "distribution-sector-recovery-program": ("Which installed meters stayed active and reached the correct accounts?", "Installation schedules and dated customer activation or consumption records.", "30 June 2026 · original loan closing", "30 May 2028 · revised loan closing", "disrep-isr"),
    "federal-legacy-power-debt-settlement": ("When did individual creditors receive final payment?", "Redemption records, settlements and dated confirmations from named creditors.", None, None, None),
    "national-compact-universal-electricity-access": ("How many additional people gained qualifying access?", "Population and access observations using a consistent national denominator.", "2030 · universal access objective", None, "compact"),
    "transmission-project-transformer-capacity-target": ("What was the final installed and commissioned transformer rating?", "A closing report reconciling the commissioned total against 9,050 MVA.", None, None, None),
    "enugu-intrastate-regulatory-transfer": ("How did the transfer affect service and complaints?", "Comparable dated service and complaints records from the new regulator.", None, None, None),
    "independent-system-and-market-operation": ("How did system performance change after operational handover?", "Operating records and comparable performance periods before and after handover.", None, None, None),
    "national-metering-coverage": ("How many newly metered accounts receive accurate bills?", "Matched meter activations, active accounts and subsequent billing outcomes.", None, None, None),
}
locations = {
    "dares-approval":"Financing approval announcement", "dares-awards":"Breakdown of developer agreements",
    "dares":"Sections 6.1 and 7.2, results and loan disbursements", "disrep":"Programme approval announcement",
    "disrep-isr":"Section 4, loan disbursements and key dates", "nerc-q2":"Quarterly report, section for this indicator",
    "debt-apr":"Settlement announcement", "debt-oct":"Weekly report, pp. 5–6; Tranches A and B", "wdi-access":"Nigeria, 2024 observation",
    "compact":"National compact, 2030 access target", "netap":"Results table, transformer capacity added",
    "enugu":"Order transferring regulatory oversight", "iso":"Order establishing the system operator",
}
records = []
for item in global_data["tracker"]:
    key = item["id"]
    question, proof, old, revised, deadline_source = questions[key]
    events = [event(m["stage"], m["date"], m["source"], m["detail"], locations[m["source"]]) for m in tracker["milestones"].get(key, [])]
    if key == "national-metering-coverage":
        points = next(s for s in global_data["series"] if s["id"] == "metering")["points"]
        events = [event("Metering coverage", p["period"], p["sourceId"], f'{p["value"]:.2f}% of active distributor accounts had meters at month end.',
                        "Customer metering, national month-end coverage", value=p["value"], unit="% of active accounts") for p in points if p["value"] is not None]
    if key == NATIONAL:
        events[0].update(value=750000000, unit="USD approved credit")
        events[1].update(date="27 June 2025 publication")
        events[2].update(value=115660000, unit="USD disbursed by lender", locator="Section 7.2, loan/credit disbursements")
        events[3].update(value=8217192, unit="people with new or improved electricity service", locator="Section 6.1, progress toward the development objective")
    if key == "distribution-sector-recovery-program":
        events[0].update(value=500000000, unit="USD approved loan")
        events[2].update(value=73630000, unit="USD disbursed by lender")
        events[3].update(value=205486, unit="meters installed in quarter")
    if key == "federal-legacy-power-debt-settlement":
        events[0].update(value=3300000000000, unit="NGN historical claims agreed")
        events[1].update(value=728979000000, unit="NGN bonds issued")
    if key == "national-compact-universal-electricity-access":
        events[0].update(value=62.5, unit="% of national population with electricity access", basis="Estimated")
        events[1]["basis"] = "Target"
    if key == "transmission-project-transformer-capacity-target":
        events[0].update(value=7940, unit="MVA commissioned")
        events[1]["basis"] = "Target"
    r = record(key, "Programme" if key in (NATIONAL, "distribution-sector-recovery-program") else "Commitment", item["title"],
               "Enugu" if key == "enugu-intrastate-regulatory-transfer" else "Nigeria", item["owner"], question, proof, events,
               old=old, revised=revised, deadline_source=deadline_source)
    r.update(currentTarget=item["deadline"], trackerUrl="/tracker.html?item=" + key)
    records.append(r)
records.extend([
    record(AWARD, "Award", "Darway Coast isolated mini-grid award", "Delta, Bayelsa, Imo, Rivers, Abia and Cross River", "REA and Darway Coast Nigeria",
           "Which sites and payments belong to this award?", "The signed schedule and an award-specific record of payment.",
           [event("Signing reported", "24 June 2025 publication", "dares-june24", "REA named Darway among four developers signing grant agreements.", "Opening paragraphs"),
            event("Planned installations", "27 June 2025 publication", "dares-awards", "REA allocated 11 planned mini-grids to Darway’s six-state portfolio.", "Darway Coast entry", "Target", 11, "planned mini-grids"),
            event("Connection target", "27 June 2025 publication", "dares-awards", "REA set a combined target of 12,299 connections across the six states.", "Darway Coast entry", "Target", 12299, "target connections"),
            event("Capacity target", "27 June 2025 publication", "dares-awards", "The combined proposed capacity is 2.3 MW across the award.", "Darway Coast entry", "Target", 2.3, "MW planned")], NATIONAL),
    record(BAYELSA, "State coverage", "Bayelsa share of the Darway DARES award", "Bayelsa", "REA and Darway Coast Nigeria",
           "How many of the 11 sites are in Bayelsa, how much did they receive and when did customers have power?",
           "A Bayelsa site or contract identifier linked to the award, followed by named payment, commissioning and service records.",
           [event("State named in award", "27 June 2025 publication", "dares-awards", "REA includes Bayelsa among the six states. Its Darway entry supplies portfolio totals only.", "Darway Coast entry")], AWARD),
    record(ALL_ON, "Programme", "All On Niger Delta Electrification Project", "Niger Delta", "All On",
           "Which awards and service results belong to each phase?", "A phase-specific award, dated completion evidence and operating records.",
           [event("Second phase announced", "11 December 2025", "all-on-akeddei", "The funder identified Akeddei as its second phase after Oweikorogha.", "Opening paragraphs")]),
    record("akeddei-all-on-grant", "Award", "Akeddei solar hybrid mini-grid grant", "Akeddei, Bayelsa", "All On and Darway Coast",
           "How much was paid to the developer?", "A dated, award-specific transfer or receipt.",
           [event("Grant approved and announced", "Approved June 2025 · announced 11 December 2025", "all-on-akeddei", "All On announced a US$532,828 grant for Akeddei under its Niger Delta programme.", "Opening paragraphs", value=532828, unit="USD grant awarded")], ALL_ON),
    record("akeddei", "Site", "Akeddei solar hybrid mini-grid", "Akeddei, Bayelsa", "Darway Coast",
           "When was this installation commissioned and how much electricity did residents receive?", "A dated commissioning record and customer or operator service logs.",
           [event("Proposed connections", "11 December 2025", "all-on-akeddei", "The funder’s project description estimated 1,058 connections.", "Technical and financial review paragraph", "Target", 1058, "target connections"),
            event("Installation reported", "7 April 2026", "guardian-akeddei", "The Guardian described installation in its final stages and reported Q2 2026 as the commissioning schedule. A dated commissioning record remains outstanding.", "Installation and commissioning paragraphs")],
           "akeddei-all-on-grant", old="End of Q1 2026 · funder’s expected completion", deadline_source="all-on-akeddei"),
    record("ekowe-registration", "Site", "Ekowe mini-grid registration", "Ekowe, Southern Ijaw, Bayelsa", "NERC and Darway Coast Nigeria",
           "What financing and service can be linked to this registration?", "A matched project identifier, financing record and dated service log.",
           [event("Registration approved", "31 March 2022", "nerc-mini-register", "NERC lists Darway Coast’s isolated mini-grid registration for Ekowe.", "Mini-grid 2022–2023 table, row 31")]),
    record("okumbiri-registration", "Site", "Okumbiri mini-grid registration", "Okumbiri, Sagbama, Bayelsa", "NERC and Darway Coast Nigeria",
           "What financing and service can be linked to this registration?", "A matched project identifier, financing record and dated service log.",
           [event("Registration approved", "31 March 2022", "nerc-mini-register", "NERC lists Darway Coast’s isolated mini-grid registration for Okumbiri.", "Mini-grid 2022–2023 table, row 34")]),
    record("toruebeni", "Site", "Toruebeni developer listing", "Toruebeni, Sagbama, Bayelsa", "Darway Coast Nigeria",
           "When did customers receive service and which agreement financed it?", "A dated commissioning or operating record and matching award reference.",
           [event("Developer-listed installation", "Undated · checked 1 December 2026", "darway-footprint", "Darway lists a 100 kWp solar mini-grid at Toruebeni. Its portfolio page gives no observation period for customer supply.", "Bayelsa State Mini-Grid Deployment", "Developer-reported", 100, "kWp listed")])
])
financial_stages = {
    "USD approved credit": "Credit approval",
    "USD approved loan": "Loan approval",
    "USD disbursed by lender": "Lender disbursement",
    "USD grant awarded": "Grant award",
    "NGN historical claims agreed": "Agreed liability",
    "NGN bonds issued": "Bond issuance",
}
reply_log = read_log()
draft_letters(records)
by_id = {r["id"]: r for r in records}
for r in records:
    r["responses"] = reply_rows(r["id"], reply_log)
    if r["id"] == NATIONAL:
        r["deadlineNote"] = "31 December 2028 in both closing-date columns of the World Bank report dated 21 September 2026, section 7.3."
    assert r["parentId"] is None or r["parentId"] in by_id
    for i, m in enumerate(r["milestones"], 1):
        assert m["sourceId"] in sources
        m["id"] = r["id"] + "-m" + str(i)
        if m.get("unit") in financial_stages:
            m["financialStage"] = financial_stages[m["unit"]]
used = {m["sourceId"] for r in records for m in r["milestones"]} | {r["deadlineSourceId"] for r in records if r["deadlineSourceId"]} | {"dares-pim"}
ledger = dict(reviewed=REVIEWED, sources=[s for k, s in sources.items() if k in used], records=records)
(DATA / "monitor-ledger.json").write_text(json.dumps(ledger, ensure_ascii=False, indent=2) + "\n")
csv_fields = "recordId parentId kind title geography owner originalDeadline revisedDeadline deadlineSourceUrl currentTarget milestoneId period stage basis financialStage value unit finding sourceId publisher published sourceUrl locator question proofNeeded reviewed deadlineNote responses".split()
with (DATA / "monitor-ledger.csv").open("w", newline="", encoding="utf-8-sig") as dest:
    writer = csv.DictWriter(dest, fieldnames=csv_fields)
    writer.writeheader()
    for r in records:
        for m in r["milestones"]:
            s = sources[m["sourceId"]]
            writer.writerow({**{k: r.get(k) for k in "parentId kind title geography owner originalDeadline revisedDeadline currentTarget question proofNeeded".split()},
                             "recordId":r["id"], "deadlineSourceUrl":sources.get(r["deadlineSourceId"], {}).get("url"), "milestoneId":m["id"], "period":m["date"], "finding":m["detail"],
                             **{k:m.get(k) for k in "stage basis financialStage value unit sourceId locator".split()}, "sourceUrl":s["url"],
                             "publisher":s["publisher"], "published":s["published"], "reviewed":("2026-12-03" if m["sourceId"]=="debt-oct" else REVIEWED), "deadlineNote":r.get("deadlineNote",""), "responses":json.dumps(r["responses"],ensure_ascii=False,separators=(",",":"))})


def h(text):
    return escape(str(text), quote=True)


def link(text, href):
    return f'<a href="{h(href)}">{h(text)}</a>'


def citation(sid, label=None):
    s = sources[sid]
    return link(label or s["title"], s["url"])


def page(path, title, description, body, scripts=""):
    doc = f'''<!doctype html><html lang="en-NG"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>{h(title)} | PowerLens Nigeria</title><meta name="description" content="{h(description)}"><link rel="canonical" href="{ORIGIN}/{path}"><link rel="icon" href="/assets/mark.svg"><link rel="stylesheet" href="/style.css"><link rel="stylesheet" href="/monitor.css"><script defer src="/shell.js"></script>{scripts}</head><body><noscript><nav class="pl-wrap" aria-label="Site navigation"><a href="/">Home</a> · <a href="/tracker.html">PowerLens Monitor</a></nav></noscript><main class="pl-wrap pl-page monitor" id="content">{body}</main></body></html>'''
    (DIST / path).write_text(doc)


def options(items):
    return "".join(f'<option value="{h(item)}">{h(item)}</option>' for item in sorted(set(items)))


def milestones(r):
    html = []
    for m in r["milestones"]:
        source = sources[m["sourceId"]]
        html.append(f'<li id="{h(m["id"])}"><span>{h(m["date"])} · {h(m["basis"])}</span><strong>{h(m["stage"])}</strong><p>{h(m["detail"])}</p>'
                    f'<p class="mon-source">{citation(m["sourceId"], source["publisher"] + " · " + m["locator"])} <small>Source date · {h(source["published"])}.</small></p></li>')
    return "".join(html)


def render_record(r):
    parent = by_id.get(r["parentId"])
    children = [child for child in records if child["parentId"] == r["id"]]
    relationships = []
    if parent:
        relationships.append("Parent record · " + link(parent["title"], parent["url"]))
    if children:
        relationships.append("Linked records · " + " / ".join(link(child["title"], child["url"]) for child in children))
    money_stages = sorted({m["financialStage"] for m in r["milestones"] if "financialStage" in m})
    details = [("Responsible institution",r["owner"]),("Geography",r["geography"])]
    if r.get("currentTarget"):
        details.append(("Published target or timing",r["currentTarget"]))
    details.extend([("Original deadline", r["originalDeadline"] or "Unverified in this edition"),
                    ("Deadline change", r.get("deadlineNote") or r["revisedDeadline"] or "No documented revision in this edition")])
    metadata = "".join(f"<dt>{h(label)}</dt><dd>{h(content)}</dd>" for label, content in details)
    if r["deadlineSourceId"]:
        metadata += "<dt>Deadline evidence</dt><dd>" + citation(r["deadlineSourceId"]) + "</dd>"
    ref = r["milestones"][-1]
    movement = next((item for item in reversed(r["milestones"]) if item["basis"] != "Target"), ref)
    cparams = urlencode({"page": r["url"], "claim": r["title"], "period": ref["date"], "source": sources[ref["sourceId"]]["url"]})
    actions = [link("Suggest a sourced correction", "/corrections.html?" + cparams)]
    if r.get("trackerUrl"):
        actions.insert(0, link("View commitment and status", r["trackerUrl"]))
    return (f'<article class="mon-record" id="{h(r["id"])}" data-kind="{h(r["kind"])}" data-owner="{h(r["owner"])}" data-geo="{h(r["geography"])}" data-money="{h("|".join(money_stages))}">'
            f'<p class="mon-caption">{h(r["kind"])} · {h(r["geography"])}</p><h2>{h(r["title"])}</h2>'
            + "".join('<p class="mon-related">' + rel + '</p>' for rel in relationships)
            + f'<p class="mon-latest"><strong>Latest documented movement</strong> · {h(movement["date"])} · {h(movement["stage"])}</p>'
            + f'<details><summary>Milestones, deadlines and sources</summary><dl class="mon-meta">{metadata}</dl>'
            + '<ol class="mon-events">' + milestones(r) + '</ol></details>'
            + f'<p><strong>Open question</strong> · {h(r["question"])}</p><p><strong>Evidence needed</strong> · {h(r["proofNeeded"])}</p>'
            + gap_note(r) + reply_html(r['id'], reply_log) + '<div class="mon-links">' + "".join(actions) + '</div></article>')


page("monitor-ledger.html", "PowerLens Monitor · Promise tracker", "Follow programme commitments into awards and site evidence. Download the full dated ledger.",
     f'''<header class="pl-pagehead"><div class="pl-eyebrow">PowerLens Monitor</div><h1>Promise tracker</h1><p class="pl-deck">Follow 16 electricity commitments through their financing, award and delivery records. Each milestone carries its own place, date and source.</p></header>
     <aside class="mon-spotlight" aria-labelledby="mon-spotlight-heading"><div class="mon-spotlight-head"><div><h2 id="mon-spotlight-heading">Featured project traces &amp; accountability</h2><p>Inspect visual grant traces, community follow-ups and right-of-reply records alongside the full ledger below.</p></div></div>
     <nav class="mon-spotlight-links" aria-label="Featured Monitor destinations"><a href="/bayelsa-grant.html">Bayelsa grant trace →</a><a href="/tracker.html">3-stage visual walkthrough</a><a href="/after-the-ribbon.html">Oloibiri: Six months after</a><a href="/right-of-reply.html">Right-of-reply log (18 institutions)</a><a href="/reform-effects.html">Who gains from reform?</a></nav></aside>
     <div class="mon-links"><a download href="/data/monitor-ledger.csv">Download all milestones (CSV)</a> <a download href="/data/monitor-ledger.json">Download linked records (JSON)</a> {link("Source register", "/evidence-register.html")}</div>
     <p class="mon-reading-note">Each money figure belongs to one stage. An appropriation authorises a budget. A release makes funds available. A lender disbursement records what the lender transferred. To establish project spending, match a payment to its recipient and purpose. Adding those stages together would count some money twice.</p>
     {filters(records,sources)}'''
     + "".join(render_record(r) for r in records), '<script type="module" src="/monitor.js"></script>')


def metric(value, label, detail):
    return f'<div><dt>{h(label)}</dt><dd>{h(value)}</dd><p>{h(detail)}</p></div>'


def evidence_block(tag, title, text, named_links):
    return f'<section class="mon-evidence"><p class="mon-caption">{h(tag)}</p><h2>{h(title)}</h2><p>{h(text)}</p><div class="mon-links">{named_links}</div></section>'


def evidence_trail(landing):
    award = by_id[AWARD]
    targets = {m["stage"]: m["value"] for m in award["milestones"] if "value" in m}
    payment = next(m for m in by_id[NATIONAL]["milestones"] if m.get("financialStage") == "Lender disbursement")
    total_millions = f'{payment["value"] / 1000000:,.2f}'
    award_source = sources["dares-awards"]
    stages = [
        dict(key="award", label="Six-state award", subtitle="REA award notice", scope="Darway Coast · Six states",
             heading=f'{targets["Planned installations"]} mini-grids in the award',
             finding=f'REA’s 27 June 2025 notice sets a combined target of {targets["Connection target"]:,} connections and {targets["Capacity target"]} MW. Bayelsa is one of six named states. The notice gives the targets for the whole portfolio.',
             primary=("Open the REA award notice", award_source["url"]),
             secondary=("See the award milestones", award["url"])),
        dict(key="programme", label="Programme disbursement", subtitle="World Bank programme record", scope="Nigeria · National DARES programme",
             heading=f'US${total_millions} million disbursed',
             finding=f'The World Bank’s {payment["date"]} records a lender transfer across the national DARES credits. To trace money to Darway Coast, a separate award-level payment record is needed.',
             primary=("Open the World Bank report", sources[payment["sourceId"]]["url"]),
             secondary=("See the national ledger", by_id[NATIONAL]["url"])),
        dict(key="site", label="Bayelsa site payment", subtitle="Evidence needed", scope="Bayelsa · Individual site",
             heading="Where the evidence stops",
             finding="The reviewed records identify no payment to a named Bayelsa site under this award. A dated transfer and a signed site schedule with the same project reference would establish the amount and recipient.",
             primary=("View the award document", award_source["url"]),
             secondary=("Read the grant payment rules", sources["dares-pim"]["url"])),
    ]
    choices = []
    panels = []
    for stage in stages:
        key = stage['key']
        choices.append(f'<a class="trail-choice" id="choose-{key}" href="#evidence-{key}" data-stage="{key}">'
                       f'<span class="trail-marker" aria-hidden="true"></span><span class="trail-stage-title">{h(stage["label"])}</span>'
                       f'<span class="trail-subtitle">{h(stage["subtitle"])}</span></a>')
        panels.append(f'<section class="trail-panel" id="evidence-{key}" data-stage="{key}" aria-labelledby="heading-{key}">'
                      f'<p class="trail-scope">{h(stage["scope"])}</p><h2 id="heading-{key}">{h(stage["heading"])}</h2>'
                      f'<p>{h(stage["finding"])}</p><div class="trail-actions"><a class="pl-primary" href="{h(stage["primary"][1])}">{h(stage["primary"][0])}</a>'
                      f'{link(*stage["secondary"])}</div></section>')
    if landing:
        art, width, height = "bayelsa-creek", 1200, 504
        alt = "Illustration of a waterway bordered by palms, a house and distribution poles in the Niger Delta."
    else:
        art, width, height = "monitor-lead", 960, 540
        alt = "Illustration of a field engineer checking an electricity connection."
    if landing:
        actions = (link("Read the full trace", "/bayelsa-grant.html")
                   + link("Browse the promise tracker", "/monitor-ledger.html")
                   + '<a download href="/data/monitor-ledger.csv">Download all milestones (CSV)</a>'
                   + link("All electricity commitments", "#tracker-commitments"))
    else:
        actions = link("State evidence profile", "/states/bayelsa.html") + link("Explore the 3D grant story", "/stories/grant.html") + link("Browse the promise tracker", "/monitor-ledger.html")
    heading = ('<p class="trail-kicker">Section overview · Featured project trace</p><h1 id="monitor-case-heading">PowerLens Monitor</h1><h2 class="trail-feature-heading">Which mini-grid grant reached Bayelsa?</h2>' if landing else '<p class="trail-kicker"><a href="/tracker.html">PowerLens Monitor</a><span>Bayelsa trace</span></p><h1 id="monitor-case-heading">Which mini-grid grant reached Bayelsa?</h1>')
    return (f'<section class="mon-workbench" aria-labelledby="monitor-case-heading"><header class="trail-head">{heading}</header>'
            f'<div class="trail-layout" data-evidence-trail><nav class="trail-choices" aria-label="Inspect evidence by scope">{"".join(choices)}</nav>'
            f'<div class="trail-card"><figure class="trail-image"><img src="/assets/grid-dark/{art}.webp" alt="{h(alt)}" width="{width}" height="{height}" decoding="async"><figcaption>Illustration</figcaption></figure>'
            + "".join(panels) + '</div></div>'
            + f'<footer class="trail-footer"><p class="trail-reviewed">Evidence reviewed <time datetime="{REVIEWED}">1 December 2026</time></p><div class="mon-links">{actions}</div></footer></section>')


(ROOT / "research" / "monitor-entry.html").write_text(evidence_trail(landing=True) + "\n")
same = by_id[AWARD]
case = evidence_trail(landing=False) + f'''
<section class="mon-intro"><h2>What the June award covers</h2><dl class="mon-metrics">{metric("11", "Mini-grids planned", "Combined across six states.")}{metric("12,299", "Connections targeted", "Combined across the same award.")}{metric("2.3 MW", "Capacity planned", "Portfolio target stated by REA.")}</dl>
<figure class="mon-award-map"><img src="/assets/grid-dark/bayelsa-award-map.webp" alt="Darway’s REA award names Abia, Bayelsa, Cross River, Delta, Imo and Rivers." width="960" height="592" loading="lazy"><figcaption>Six-state award footprint from REA’s June 2025 announcement. Boundaries by OCHA and OSGOF, <a href="https://creativecommons.org/licenses/by/3.0/igo/" rel="license">CC BY 3.0 IGO</a>.</figcaption></figure>
<p>REA’s 24 June 2025 notice names four developers. Its 27 June breakdown names Bayelsa, Delta, Imo, Rivers, Abia and Cross River for Darway. Both notices describe the same group of agreements. The publications leave the number, cost and operating status of individual Bayelsa sites unresolved.</p><div class="mon-links">{citation("dares-june24", "REA · 24 June notice")}{citation("dares-awards", "REA · 27 June award breakdown")}{link("Inspect the six-state award", same["url"])}</div></section>'''
case += evidence_block("National programme", "US$115.66 million disbursed",
    "The World Bank’s 21 September 2026 loan table records this amount across the DARES credits. The same report counts 8,217,192 people with new or improved electricity services across Nigeria, mainly from standalone solar systems. An award-specific transfer would establish what Darway received.",
    citation("dares", "World Bank · results and loan tables") + link("National programme ledger", by_id[NATIONAL]["url"]) + link("PowerLens Intelligence", "/intelligence.html"))
case += evidence_block("Bayelsa share", "How a local payment could be matched",
    "The DARES award names the state. The published scope contains no local allocation for Darway’s Bayelsa sites. The programme manual describes payment milestones tied to installation, commissioning, connections and consumption. A site schedule and a payment record carrying the same identifier would link a local sum to this award.",
    citation("dares-pim", "REA · grant disbursement milestones") + link("Bayelsa award evidence", by_id[BAYELSA]["url"]))
case += '<section id="local-records" class="mon-intro"><p class="mon-caption">Named local records</p><h2>Akeddei follows a different funding trail</h2>'
case += f'''<p>On 11 December 2025, All On announced a <strong>US$532,828 grant</strong> for a Darway solar hybrid mini-grid at Akeddei under its Niger Delta Electrification Project. The funder expected completion by the end of March 2026. On 7 April, The Guardian reported that installation was under way and commissioning was scheduled for Q2. These documents establish the award and reported installation progress. A receipt, dated commissioning certificate and customer records would answer the payment and service questions.</p><div class="mon-links">{citation("all-on-akeddei", "All On · named Akeddei grant")}{citation("guardian-akeddei", "The Guardian · April site report")}{link("Follow the Akeddei site", by_id["akeddei"]["url"])}</div>
<h3>Other Darway names in Bayelsa</h3><p>NERC recorded isolated mini-grid registrations for Ekowe in Southern Ijaw and Okumbiri in Sagbama on 31 March 2022. Darway’s own undated portfolio also lists a solar mini-grid at Toruebeni. Matching a company and state alone cannot connect these records to the June 2025 DARES award.</p><div class="mon-links">{citation("nerc-mini-register", "NERC · register rows 31 and 34")}{citation("darway-footprint", "Darway · Bayelsa portfolio")}</div></section>
<section class="mon-next"><h2>What would settle the local question?</h2><ol><li>A signed schedule or project reference that names a Bayelsa community under the Darway DARES award.</li><li>A payment record carrying that reference, its amount, currency, date and recipient.</li><li>A dated commissioning document and observed operating or customer supply records for the period claimed.</li></ol><div class="mon-links">{link("Submit documentary evidence", "/corrections.html?" + urlencode(dict(page="/bayelsa-grant.html",claim="Bayelsa site allocation and service under the Darway DARES award",source=sources["dares-awards"]["url"])))}{link("Browse all monitor records", "/monitor-ledger.html")}{link("Read the separate Oloibiri service follow-up", "/after-the-ribbon.html")}{link("Why start these project traces in Bayelsa?", "/about/working-on.html#bayelsa-method")}</div></section>'''
case += reply_html("bayelsa-grant",reply_log)
page("bayelsa-grant.html", "Which mini-grid grant reached Bayelsa?", "Trace Darway’s six-state award, the separately funded Akeddei site and the records needed to establish local service.", case, '<script defer src="/monitor-trail.js"></script>')
subprocess.run([sys.executable, str(ROOT / "scripts" / "pages.py"), "--only", "tracker"], check=True)
