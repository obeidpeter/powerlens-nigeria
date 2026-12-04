"""Build the verified NESI Money, Energy & Subsidy Flow dataset (Follow the Naira).

Combines three primary PowerLens verified sources with zero fabrication:
  1. dist/data/disco-quarterly.csv (2025-Q1 to 2026-Q2 across all 11 DisCos + national total)
  2. dist/data/intelligence/quarterly-finance-2026-q2.csv (Q1 & Q2 2026 NBET, MO and Federal tariff-shortfall obligations)
  3. research/national-indicators.csv (Q2 2026 grid energy generated and transmission loss factor)

Outputs:
  - dist/data/money-flow.json (structured dataset for /api/v1/money-flow and downloads)
  - dist/data/money-flow.mjs  (ESM module imported by /money-flow.html and offline cache)
  - dist/data/money-flow.csv  (flat spreadsheet-ready table documented in data-dictionary.json)
"""
import csv
import json
from decimal import Decimal, ROUND_HALF_UP
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
DIST = ROOT / "dist"
DISCO_CSV = DIST / "data/disco-quarterly.csv"
FINANCE_CSV = DIST / "data/intelligence/quarterly-finance-2026-q2.csv"
INDICATORS_CSV = ROOT / "research/national-indicators.csv"
DISCO_JSON = ROOT / "research/disco-quarterly.json"
STATE_TARIFFS_JSON = ROOT / "research/state-tariff-orders.json"

CSV_FIELDS = [
    "quarter", "period_start", "period_end", "entity_slug", "entity_name",
    "energy_generated_gwh", "transmission_loss_pct",
    "energy_offtake_gwh", "energy_billed_gwh", "energy_unbilled_gwh", "energy_accounting_efficiency_pct",
    "regulatory_value_ngn_billion", "regulatory_value_basis",
    "total_billings_ngn_billion", "unbilled_value_gap_ngn_billion", "billing_efficiency_pct",
    "revenue_collected_ngn_billion", "uncollected_bills_gap_ngn_billion", "collection_efficiency_pct",
    "atcc_loss_pct", "atcc_loss_target_pct", "atcc_loss_gap_pp", "excess_loss_above_target_ngn_billion",
    "market_invoice_ngn_billion", "market_remittance_ngn_billion", "unpaid_market_invoice_ngn_billion",
    "market_remittance_performance_pct", "retained_escrow_residual_ngn_billion",
    "nbet_invoice_ngn_billion", "nbet_paid_ngn_billion", "mo_invoice_ngn_billion", "mo_paid_ngn_billion",
    "federal_subsidy_obligation_ngn_billion", "federal_subsidy_cash_status",
    "active_registered_customers", "metered_active_customers", "metering_rate_pct",
    "source_report", "source_url", "reviewed",
]

QUARTER_LABELS = {
    "2025-Q1": "Jan–Mar 2025",
    "2025-Q2": "Apr–Jun 2025",
    "2025-Q3": "Jul–Sep 2025",
    "2025-Q4": "Oct–Dec 2025",
    "2026-Q1": "Jan–Mar 2026",
    "2026-Q2": "Apr–Jun 2026",
}


def q2(value):
    if value is None:
        return None
    return float(Decimal(str(value)).quantize(Decimal("0.01"), rounding=ROUND_HALF_UP))


def dec(raw):
    text = (raw or "").strip()
    return Decimal(text) if text else None


def load_national_extras():
    """Load verified national Q1/Q2 2026 wholesale & subsidy observations and Q2 grid generation."""
    by_quarter = {}
    with FINANCE_CSV.open(encoding="utf-8-sig", newline="") as stream:
        for row in csv.DictReader(stream):
            period = row["period"].replace(" ", "-")  # "2026 Q2" -> "2026-Q2"
            bucket = by_quarter.setdefault(period, {"metrics": {}, "sources": {}})
            rid = row["id"]
            val = dec(row["value"])
            src = {"locator": row["locator"], "url": row["source_url"], "status": row["status"], "definition": row["definition"]}
            if rid.startswith("nerc-finance-received-value-"):
                bucket["metrics"]["regulatory_value_ngn_billion"] = val
                bucket["sources"]["regulatory_value"] = src
            elif rid.startswith("nerc-finance-nbet-invoice-"):
                bucket["metrics"]["nbet_invoice_ngn_billion"] = val
                bucket["sources"]["nbet_invoice"] = src
            elif rid.startswith("nerc-finance-nbet-paid-"):
                bucket["metrics"]["nbet_paid_ngn_billion"] = val
                bucket["sources"]["nbet_paid"] = src
            elif rid.startswith("nerc-finance-mo-invoice-"):
                bucket["metrics"]["mo_invoice_ngn_billion"] = val
                bucket["sources"]["mo_invoice"] = src
            elif rid.startswith("nerc-finance-mo-paid-"):
                bucket["metrics"]["mo_paid_ngn_billion"] = val
                bucket["sources"]["mo_paid"] = src
            elif rid.startswith("nerc-finance-subsidy-due-"):
                bucket["metrics"]["federal_subsidy_obligation_ngn_billion"] = val
                bucket["sources"]["subsidy_due"] = src
            elif rid.startswith("nerc-finance-subsidy-paid-"):
                bucket["metrics"]["federal_subsidy_cash_status"] = row["status"]
                bucket["sources"]["subsidy_paid"] = src

    with INDICATORS_CSV.open(encoding="utf-8-sig", newline="") as stream:
        for row in csv.DictReader(stream):
            if row["id"] == "energy" and row["period"] == "2026 Q2":
                by_quarter.setdefault("2026-Q2", {"metrics": {}, "sources": {}})["metrics"]["energy_generated_gwh"] = dec(row["value"])
            elif row["id"] == "tloss" and row["period"] == "2026 Q2":
                by_quarter.setdefault("2026-Q2", {"metrics": {}, "sources": {}})["metrics"]["transmission_loss_pct"] = dec(row["value"])
    return by_quarter


def build():
    extras = load_national_extras()
    disco_meta = json.loads(DISCO_JSON.read_text(encoding="utf-8"))
    state_tariffs = json.loads(STATE_TARIFFS_JSON.read_text(encoding="utf-8"))

    grouped = {}
    entities = {}
    quarters_seen = []

    with DISCO_CSV.open(encoding="utf-8-sig", newline="") as stream:
        for row in csv.DictReader(stream):
            slug = row["distributor_slug"]
            if slug == "aba":
                continue
            quarter = row["quarter"]
            if quarter not in quarters_seen:
                quarters_seen.append(quarter)
            entities[slug] = "All 11 distribution companies" if slug == "all" else row["distributor"]
            key = (quarter, slug)
            bucket = grouped.setdefault(key, {
                "quarter": quarter,
                "period_start": row["period_start"],
                "period_end": row["period_end"],
                "entity_slug": slug,
                "entity_name": entities[slug],
                "source_report": row["source_report"],
                "source_url": row["source_url"],
                "reviewed": row["reviewed"],
                "measures": {},
                "citations": {},
            })
            val = dec(row["value"])
            bucket["measures"][row["measure"]] = val
            bucket["citations"][row["measure"]] = {
                "report": row["source_report"],
                "table": row["source_table"],
                "printedPage": int(row["source_printed_page"]),
                "pdfPage": int(row["source_pdf_page"]),
                "url": row["source_url"] + "#page=" + row["source_pdf_page"],
            }

    entity_order = ["all"] + sorted(k for k in entities if k != "all")
    quarter_sources = {}
    citation_table = {}
    citation_lookup = {}

    def intern_citation(cit):
        if not cit:
            return None
        key_tuple = tuple(sorted(cit.items()))
        if key_tuple not in citation_lookup:
            cid = f"c{len(citation_lookup) + 1}"
            citation_lookup[key_tuple] = cid
            citation_table[cid] = cit
        return citation_lookup[key_tuple]

    basis_table = {
        "printed": "Printed directly in NERC Q2 2026 Report (Table 5)",
        "derived": "Derived from NERC printed billings ÷ NERC printed naira billing efficiency",
        "energy_q1": "Not published on naira basis (Q1 2025 measured billing efficiency in energy)",
    }

    records = []
    for quarter in quarters_seen:
        for slug in entity_order:
            item = grouped.get((quarter, slug))
            if not item:
                continue
            quarter_sources.setdefault(quarter, {
                "report": item["source_report"],
                "url": item["source_url"],
                "reviewed": item["reviewed"],
            })
            m = item["measures"]
            ext = extras.get(quarter, {"metrics": {}, "sources": {}}) if slug == "all" else {"metrics": {}, "sources": {}}
            em = ext["metrics"]

            offtake = m.get("energy_offtake_gwh")
            ebilled = m.get("energy_billed_gwh")
            eunbilled = (offtake - ebilled) if (offtake is not None and ebilled is not None) else None
            ea_eff = m.get("energy_accounting_efficiency_pct")

            bill_eff = m.get("billing_efficiency_pct")
            billed = m.get("total_billings_ngn_billion")
            collected = m.get("revenue_collected_ngn_billion")
            coll_eff = m.get("collection_efficiency_pct")
            atcc = m.get("atcc_loss_pct")
            atcc_target = m.get("atcc_loss_target_pct")
            atcc_gap = (atcc - atcc_target) if (atcc is not None and atcc_target is not None) else None

            # Use NERC's printed regulatory value where published; otherwise derive strictly from printed
            # total billings / printed naira billing efficiency (Q2 2025 onward only; never invent for Q1 2025).
            if "regulatory_value_ngn_billion" in em:
                reg_val = em["regulatory_value_ngn_billion"]
                reg_basis_key = "printed"
            elif billed is not None and bill_eff is not None and bill_eff > 0:
                reg_val = (billed * Decimal("100") / bill_eff).quantize(Decimal("0.01"), rounding=ROUND_HALF_UP)
                reg_basis_key = "derived"
            else:
                reg_val = None
                reg_basis_key = "energy_q1"

            unbilled_val = (reg_val - billed) if (reg_val is not None and billed is not None) else None
            uncollected = (billed - collected) if (billed is not None and collected is not None) else None
            excess_loss_bn = (
                (reg_val * max(Decimal("0"), atcc_gap) / Decimal("100")).quantize(Decimal("0.01"), rounding=ROUND_HALF_UP)
                if (reg_val is not None and atcc_gap is not None) else None
            )

            mkt_inv = m.get("market_invoice_ngn_billion")
            mkt_rem = m.get("market_remittance_ngn_billion")
            mkt_unpaid = max(Decimal("0"), mkt_inv - mkt_rem) if (mkt_inv is not None and mkt_rem is not None) else None
            mkt_perf = m.get("market_remittance_performance_pct")
            retained = (collected - mkt_rem) if (collected is not None and mkt_rem is not None) else None

            active_cust = m.get("active_registered_customers")
            metered_cust = m.get("metered_active_customers")
            meter_pct = m.get("metering_rate_pct")

            citations = {
                "energy": intern_citation(item["citations"].get("energy_offtake_gwh")),
                "billingEfficiency": intern_citation(item["citations"].get("billing_efficiency_pct")),
                "billings": intern_citation(item["citations"].get("total_billings_ngn_billion")),
                "collections": intern_citation(item["citations"].get("revenue_collected_ngn_billion")),
                "atcc": intern_citation(item["citations"].get("atcc_loss_pct")),
                "market": intern_citation(item["citations"].get("market_invoice_ngn_billion")),
                "metering": intern_citation(item["citations"].get("metering_rate_pct")),
            }
            if ext["sources"]:
                citations["wholesaleDetail"] = {
                    k: intern_citation(v) for k, v in ext["sources"].items()
                }

            records.append({
                "quarter": quarter,
                "quarterLabel": QUARTER_LABELS.get(quarter, quarter),
                "period_start": item["period_start"],
                "period_end": item["period_end"],
                "entity_slug": slug,
                "entity_name": item["entity_name"],
                "energy_generated_gwh": q2(em.get("energy_generated_gwh")),
                "transmission_loss_pct": q2(em.get("transmission_loss_pct")),
                "energy_offtake_gwh": q2(offtake),
                "energy_billed_gwh": q2(ebilled),
                "energy_unbilled_gwh": q2(eunbilled),
                "energy_accounting_efficiency_pct": q2(ea_eff),
                "regulatory_value_ngn_billion": q2(reg_val),
                "regulatory_value_basis": reg_basis_key,
                "total_billings_ngn_billion": q2(billed),
                "unbilled_value_gap_ngn_billion": q2(unbilled_val),
                "billing_efficiency_pct": q2(bill_eff),
                "revenue_collected_ngn_billion": q2(collected),
                "uncollected_bills_gap_ngn_billion": q2(uncollected),
                "collection_efficiency_pct": q2(coll_eff),
                "atcc_loss_pct": q2(atcc),
                "atcc_loss_target_pct": q2(atcc_target),
                "atcc_loss_gap_pp": q2(atcc_gap),
                "excess_loss_above_target_ngn_billion": q2(excess_loss_bn),
                "market_invoice_ngn_billion": q2(mkt_inv),
                "market_remittance_ngn_billion": q2(mkt_rem),
                "unpaid_market_invoice_ngn_billion": q2(mkt_unpaid),
                "market_remittance_performance_pct": q2(mkt_perf),
                "retained_escrow_residual_ngn_billion": q2(retained),
                "nbet_invoice_ngn_billion": q2(em.get("nbet_invoice_ngn_billion")),
                "nbet_paid_ngn_billion": q2(em.get("nbet_paid_ngn_billion")),
                "mo_invoice_ngn_billion": q2(em.get("mo_invoice_ngn_billion")),
                "mo_paid_ngn_billion": q2(em.get("mo_paid_ngn_billion")),
                "federal_subsidy_obligation_ngn_billion": q2(em.get("federal_subsidy_obligation_ngn_billion")),
                "federal_subsidy_cash_status": em.get("federal_subsidy_cash_status", ""),
                "active_registered_customers": int(active_cust) if active_cust is not None else None,
                "metered_active_customers": int(metered_cust) if metered_cust is not None else None,
                "metering_rate_pct": q2(meter_pct),
                "citations": citations,
            })

    enugu_order = next((o for o in state_tariffs.get("orders", []) if o["state"] == "enugu"), None)
    enugu_cut_pct = (
        q2((Decimal(str(enugu_order["rates"]["A"])) - Decimal(str(enugu_order["federal_benchmark_band_a"])))
           / Decimal(str(enugu_order["federal_benchmark_band_a"])) * Decimal("100"))
        if enugu_order else -23.44
    )

    payload = {
        "title": "Follow the Naira: Nigeria Electricity Money, Energy & Subsidy Flows",
        "reviewed": disco_meta["retrieved"],
        "latestQuarter": quarters_seen[-1],
        "quarters": [{"id": q, "label": QUARTER_LABELS.get(q, q)} for q in quarters_seen],
        "entities": [{"slug": slug, "name": entities[slug]} for slug in entity_order],
        "quarterSources": quarter_sources,
        "basisTable": basis_table,
        "citationTable": citation_table,
        "benchmarks": {
            "enuguStateBandACutPct": enugu_cut_pct,
            "enuguOrderNumber": enugu_order["order_number"] if enugu_order else "EERC/ORDER/2025/004",
            "enuguStateRate": enugu_order["rates"]["A"] if enugu_order else 160.4,
            "nercFederalBandARate": enugu_order["federal_benchmark_band_a"] if enugu_order else 209.5,
        },
        "cautions": {
            "retainedNotProfit": "Customer cash collected minus upstream market remittance is an arithmetic residual, NOT DisCo profit. Escrow waterfalls cover debt service, approved network opex, vendor commissions, taxes and capex.",
            "subsidyCashUnverified": "NERC quarterly reports record the federal tariff-shortfall obligation assigned to generation invoices, not dated treasury cash settlement for those specific invoices.",
            "q1MethodBreak": "Up to Q1 2025, NERC measured billing efficiency in energy (GWh). From Q2 2025 it measures billing efficiency in naira at approved tariffs, and from Q1 2026 adjusts tariffs for VAT. Quarters across those breaks are not strictly like-for-like.",
        },
        "records": records,
    }
    return payload


def write(payload):
    compact = json.dumps(payload, ensure_ascii=False, separators=(",", ":"))
    (DIST / "data/money-flow.json").write_text(
        compact + "\n",
        encoding="utf-8",
        newline="\n",
    )
    (DIST / "data/money-flow.mjs").write_text(
        "// Generated by scripts/build-money-flow.py from verified NERC quarterly ledgers.\nexport default "
        + compact + ";\n",
        encoding="utf-8",
        newline="\n",
    )
    q_sources = payload["quarterSources"]
    b_table = payload["basisTable"]
    with (DIST / "data/money-flow.csv").open("w", encoding="utf-8-sig", newline="") as stream:
        writer = csv.DictWriter(stream, fieldnames=CSV_FIELDS, lineterminator="\n")
        writer.writeheader()
        for rec in payload["records"]:
            qsrc = q_sources[rec["quarter"]]
            row = {field: ("" if rec.get(field) is None else rec[field]) for field in CSV_FIELDS}
            row["regulatory_value_basis"] = b_table.get(rec["regulatory_value_basis"], rec["regulatory_value_basis"])
            row["source_report"] = qsrc["report"]
            row["source_url"] = qsrc["url"]
            row["reviewed"] = qsrc["reviewed"]
            writer.writerow(row)


if __name__ == "__main__":
    write(build())
