"""Build the State Electricity Market Transition Tracker (Electricity Act 2023).

Derives every milestone strictly from PowerLens's verified state regulator directory
(dist/data/state-regulators.csv) and verified state tariff orders
(research/state-tariff-orders.json), with zero inferred or fabricated milestones.
"""
import csv
import json
from html import escape
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
DIST = ROOT / "dist"
REGULATORS_CSV = DIST / "data/state-regulators.csv"
TARIFF_ORDERS = ROOT / "research/state-tariff-orders.json"
ATLAS_STATES = DIST / "data/atlas-states.json"

CSV_FIELDS = [
    "state_slug", "jurisdiction", "zone", "stage", "regulator",
    "transfer_order_issued", "oversight_completed", "transfer_date", "confirmed_by",
    "state_sub_discos_licensed", "state_licensees", "public_contact_published",
    "independent_tariff_order_verified", "tariff_order_number", "milestones_met",
    "source_url", "reviewed",
]


def is_public_contact(contact):
    text = (contact or "").strip()
    if not text:
        return False
    lower = text.lower()
    if "no working public contact" in lower or "no public contact" in lower or "gives no phone or email" in lower:
        return False
    return True


def build_records():
    atlas = json.loads(ATLAS_STATES.read_text(encoding="utf-8"))
    by_name = {("Federal Capital Territory (Abuja)" if s["id"] == "fct" else s["name"]): s for s in atlas["states"]}
    tariff_data = json.loads(TARIFF_ORDERS.read_text(encoding="utf-8"))
    verified_tariffs = {item["state"]: item for item in tariff_data.get("orders", [])}

    with REGULATORS_CSV.open(encoding="utf-8-sig", newline="") as stream:
        reg_rows = list(csv.DictReader(stream))

    records = []
    for row in reg_rows:
        jurisdiction = row["jurisdiction"]
        atlas_state = by_name[jurisdiction]
        slug = atlas_state["id"]
        status = row["status"]
        is_state = status == "State oversight confirmed"
        is_transition = status.startswith("Transfer order in effect") or "Transfer order deadline" in status
        order_issued = is_state or is_transition
        licensees = [x.strip() for x in (row.get("state_licensees") or "").split("|") if x.strip()]
        has_licensees = bool(licensees)
        has_contact = is_public_contact(row.get("contact", "")) if order_issued else True
        tariff = verified_tariffs.get(slug)
        has_tariff = bool(tariff)

        if has_tariff:
            stage = "Independent state tariff order verified"
        elif is_state:
            stage = "State oversight confirmed"
        elif is_transition:
            stage = "Transfer order in effect"
        elif slug == "fct":
            stage = "Federal jurisdiction (FCT)"
        else:
            stage = "Federal NERC oversight"

        milestones_met = sum([
            1 if order_issued else 0,
            1 if is_state else 0,
            1 if has_licensees else 0,
            1 if (order_issued and has_contact) else 0,
            1 if has_tariff else 0,
        ])

        records.append({
            "state_slug": slug,
            "jurisdiction": jurisdiction,
            "zone": atlas_state["zone"],
            "stage": stage,
            "regulator": row["regulator"],
            "transfer_order_issued": "yes" if order_issued else "no",
            "oversight_completed": "yes" if is_state else "no",
            "transfer_date": row.get("transfer_date", ""),
            "confirmed_by": row.get("confirmed_by", ""),
            "state_sub_discos_licensed": "yes" if has_licensees else "no",
            "state_licensees": "; ".join(licensees),
            "public_contact_published": "yes" if (order_issued and has_contact) else ("n/a-federal" if not order_issued else "no"),
            "independent_tariff_order_verified": "yes" if has_tariff else "no",
            "tariff_order_number": tariff["order_number"] if tariff else "",
            "milestones_met": milestones_met,
            "source_url": row["source"],
            "reviewed": row["reviewed"],
        })
    return records


def write(records):
    reviewed = records[0]["reviewed"] if records else "2026-12-03"
    counts = {
        "total_jurisdictions": len(records),
        "state_oversight_confirmed": sum(1 for r in records if r["oversight_completed"] == "yes"),
        "transfer_in_progress": sum(1 for r in records if r["stage"] == "Transfer order in effect"),
        "state_sub_discos_named": sum(1 for r in records if r["state_sub_discos_licensed"] == "yes"),
        "state_public_contact_active": sum(1 for r in records if r["public_contact_published"] == "yes"),
        "independent_tariff_orders": sum(1 for r in records if r["independent_tariff_order_verified"] == "yes"),
        "federal_nerc_oversight": sum(1 for r in records if r["transfer_order_issued"] == "no"),
    }
    payload = {
        "title": "State electricity market transition tracker (Electricity Act 2023)",
        "reviewed": reviewed,
        "counts": counts,
        "states": records,
    }
    (DIST / "data/state-markets.json").write_text(
        json.dumps(payload, ensure_ascii=False, indent=2) + "\n", encoding="utf-8", newline="\n"
    )
    with (DIST / "data/state-markets.csv").open("w", encoding="utf-8-sig", newline="") as stream:
        writer = csv.DictWriter(stream, fieldnames=CSV_FIELDS, lineterminator="\n")
        writer.writeheader()
        writer.writerows(records)

    def badge(val):
        if val == "yes":
            return '<span class="sm-yes">Yes</span>'
        if val == "no":
            return '<span class="sm-no">No</span>'
        return '<span class="sm-na">NERC</span>'

    rows_html = []
    for r in records:
        when = r["transfer_date"] or (f'by {r["confirmed_by"]}' if r["confirmed_by"] else ("In progress" if r["stage"] == "Transfer order in effect" else "—"))
        filter_key = (
            "tariff" if r["independent_tariff_order_verified"] == "yes"
            else "state" if r["oversight_completed"] == "yes"
            else "transition" if r["transfer_order_issued"] == "yes"
            else "federal"
        )
        missing_contact = "1" if r["public_contact_published"] == "no" else "0"
        rows_html.append(
            f'<tr data-stage="{filter_key}" data-missing-contact="{missing_contact}" data-search="{escape((r["jurisdiction"] + " " + r["zone"] + " " + r["regulator"] + " " + r["state_licensees"]).lower(), quote=True)}">'
            f'<th scope="row"><a href="/states/{escape(r["state_slug"], quote=True)}.html#your-electricity">{escape(r["jurisdiction"])}</a><small>{escape(r["zone"])}</small></th>'
            f'<td><span class="sm-stage sm-stage-{filter_key}">{escape(r["stage"])}</span><small>{escape(when)}</small></td>'
            f'<td>{escape(r["regulator"])}</td>'
            f'<td>{badge(r["transfer_order_issued"])}</td>'
            f'<td>{badge(r["oversight_completed"])}</td>'
            f'<td>{badge(r["state_sub_discos_licensed"])}' + (f'<small>{escape(r["state_licensees"])}</small>' if r["state_licensees"] else '') + '</td>'
            f'<td>{badge(r["public_contact_published"])}</td>'
            f'<td>{badge(r["independent_tariff_order_verified"])}' + (f'<small>{escape(r["tariff_order_number"])}</small>' if r["tariff_order_number"] else '') + '</td>'
            f'<td><strong>{r["milestones_met"]}/5</strong><span class="sm-meter" aria-hidden="true"><span class="sm-meter-fill" style="width:{r["milestones_met"] * 20}%"></span></span></td>'
            f'<td><a href="{escape(r["source_url"], quote=True)}">Source</a></td></tr>'
        )

    html = f'''<!doctype html>
<html lang="en-NG"><head>
<meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="theme-color" content="#07111f"><title>State electricity market transition tracker | PowerLens Nigeria</title>
<meta name="description" content="Track all 36 Nigerian states and the FCT across verified post-Electricity Act 2023 decentralisation milestones: NERC transfer orders, operational commissions, state sub-DisCos, public contacts and independent tariff orders.">
<link rel="icon" href="/assets/mark.svg"><link rel="stylesheet" href="/style.css"><link rel="stylesheet" href="/reader-edition.css"><link rel="stylesheet" href="/reader-display.css"><link rel="stylesheet" href="/state-markets.css"><link rel="stylesheet" href="/fact-card.css">
<script defer src="/shell.js"></script><script src="/reader-display.js" defer></script><script type="module" src="/state-markets.mjs"></script>
</head><body>
<main id="content" class="pl-wrap pl-page sm-page">
<header class="pl-pagehead">
<p class="pl-eyebrow"><a href="/atlas.html">State Atlas &amp; Regulators</a></p>
<h1>State electricity market transition tracker</h1>
<p class="pl-deck">Every Nigerian state and the FCT scored strictly against five verifiable post-Electricity Act 2023 regulatory milestones drawn from NERC transfer orders, NERC’s 2025 Annual Report, SERC contact directories and published state tariff orders.</p>
</header>
<section class="pl-strip" aria-label="State market transition summary">
<div class="pl-statgrid">
<div class="pl-stat"><strong>{counts["state_oversight_confirmed"]}</strong><b>States with confirmed oversight transfer</b><p class="pl-source">+ {counts["transfer_in_progress"]} transfer order in effect</p></div>
<div class="pl-stat"><strong>{counts["state_sub_discos_named"]}</strong><b>States with NERC-listed sub-DisCos</b><p class="pl-source">NERC Annual Report 2025, Table 10</p></div>
<div class="pl-stat"><strong>{counts["state_public_contact_active"]}</strong><b>Transitioning states with public contact</b><p class="pl-source">{counts["state_oversight_confirmed"] + counts["transfer_in_progress"] - counts["state_public_contact_active"]} still lack a listed public contact</p></div>
<div class="pl-stat"><strong>{counts["independent_tariff_orders"]}</strong><b>Verified independent state tariff orders</b><p class="pl-source">Enugu EERC (EERC/ORDER/2025/004)</p></div>
</div>
<div id="sm-fact-card" class="fact-card-bar" hidden data-confirmed="{counts["state_oversight_confirmed"]}" data-transition="{counts["transfer_in_progress"]}" data-subdiscos="{counts["state_sub_discos_named"]}" data-tariffs="{counts["independent_tariff_orders"]}" data-reviewed="{escape(reviewed, quote=True)}"></div>
</section>
<section aria-labelledby="sm-table-heading">
<h2 id="sm-table-heading">36 states and the FCT — milestone matrix</h2>
<div class="sm-controls" id="sm-controls" hidden>
<label>Filter by stage<select id="sm-filter">
<option value="all">All 37 jurisdictions</option>
<option value="state">State oversight confirmed ({counts["state_oversight_confirmed"]})</option>
<option value="transition">Transfer order in effect ({counts["transfer_in_progress"]})</option>
<option value="tariff">Independent tariff order verified ({counts["independent_tariff_orders"]})</option>
<option value="missing-contact">State regulator without listed public contact</option>
<option value="federal">Federal NERC oversight ({counts["federal_nerc_oversight"]})</option>
</select></label>
<label>Search state, zone, regulator or sub-DisCo<input type="search" id="sm-search" placeholder="e.g. Lagos, Enugu, MainPower, South West" autocomplete="off"></label>
<p id="sm-count" role="status" aria-live="polite"></p>
</div>
<div class="pl-report-table" role="region" aria-label="State electricity market milestones" tabindex="0">
<table class="sm-table"><caption>Post-Electricity Act 2023 regulatory milestones · Reviewed {escape(reviewed)}</caption>
<thead><tr>
<th scope="col">Jurisdiction</th><th scope="col">Stage</th><th scope="col">Regulator</th>
<th scope="col">Transfer order</th><th scope="col">Handover done</th><th scope="col">Sub-DisCo licensed</th>
<th scope="col">Public contact</th><th scope="col">Tariff order</th><th scope="col">Score</th><th scope="col">Record</th>
</tr></thead>
<tbody id="sm-tbody">{"".join(rows_html)}</tbody>
</table>
</div>
<p><a download href="/data/state-markets.csv">Download state transition tracker (CSV)</a> · <a download href="/data/state-markets.json">Download structured tracker (JSON)</a> · <a href="/data-dictionary.html#state-markets">Column definitions</a></p>
</section>
<section>
<h2>Methodology &amp; zero-inference rule</h2>
<p>PowerLens marks a milestone as “Yes” only when a verified NERC order, NERC quarterly/annual report, or primary state electricity regulatory commission publication documents it. Where NERC’s directory omits a commission’s email or phone number (such as Edo, Plateau and Akwa Ibom), the tracker flags that contact gap explicitly so residents know to confirm escalation offices in writing.</p>
<p><a href="/regulators.html">Full state regulator directory</a> · <a href="/feeder-finder.html">Find my feeder, cap and tariff</a> · <a href="/corrections.html">Submit a verified state order via Corrections</a></p>
</section>
</main>
</body></html>
'''
    (DIST / "state-markets.html").write_text(html, encoding="utf-8", newline="\n")


if __name__ == "__main__":
    write(build_records())
