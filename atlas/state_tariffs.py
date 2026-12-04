"""State electricity regulator tariff orders under the Electricity Act 2023.

research/state-tariff-orders.json holds verified state-regulator end-user orders
(distinct from NERC's federal MYTO orders in research/tariff-orders.json).
This module checks the source, joins it with atlas/regulatory-review.json, and writes
dist/data/state-tariffs.mjs and dist/data/state-tariffs.csv.
"""
import csv
import json
import re
from datetime import date
from decimal import Decimal
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
DIST = ROOT / "dist"
SOURCE = ROOT / "research/state-tariff-orders.json"
REVIEW = ROOT / "atlas/regulatory-review.json"
PRICE = re.compile(r"\d+\.\d\d")
BANDS = set("ABCDE")
CSV_FIELDS = [
    "state", "state_name", "regulator", "utility", "parent_distributor",
    "order_number", "effective", "band", "state_rate_ngn_per_kwh",
    "federal_benchmark_ngn_per_kwh", "difference_ngn_per_kwh",
    "status", "order_url", "nerc_notice_url", "notes", "reviewed",
]


def load():
    source = json.loads(SOURCE.read_text(encoding="utf-8"))
    review = json.loads(REVIEW.read_text(encoding="utf-8"))
    check(source, review)
    return source, review


def check(source, review):
    date.fromisoformat(source["reviewed"])
    regulators = review["state_regulators"]
    seen = set()
    for order in source["orders"]:
        state = order["state"]
        assert state in regulators, f"Unknown state regulator key: {state}"
        assert state not in seen, f"Duplicate state order entry: {state}"
        seen.add(state)
        assert order["authority"] == "state", state
        date.fromisoformat(order["effective"])
        assert order["url"].startswith("https://"), state
        assert order["nerc_notice_url"].startswith("https://"), state
        assert order["transfer_order_url"].startswith("https://"), state
        assert order["rates"], f"{state}: at least one verified band rate is required"
        for band, price in order["rates"].items():
            assert band in BANDS and PRICE.fullmatch(price), f"{state} {band}: {price}"
        if order.get("federal_benchmark_band_a"):
            assert PRICE.fullmatch(order["federal_benchmark_band_a"]), state
        for band in order.get("frozen_bands", []):
            assert band in BANDS, f"{state}: invalid frozen band {band}"


def module_payload(source, review):
    by_state = {order["state"]: order for order in source["orders"]}
    regulators = review["state_regulators"]
    coverage = {}
    for key, info in regulators.items():
        if key in by_state:
            order = by_state[key]
            coverage[key] = {
                "status": "verified",
                "regulator": order["regulator"],
                "utility": order["utility"],
                "parentDistributor": order["parent_distributor"],
                "orderNumber": order["order_number"],
                "title": order["title"],
                "effective": order["effective"],
                "url": order["url"],
                "nercNoticeUrl": order["nerc_notice_url"],
                "transferOrderUrl": order["transfer_order_url"],
                "rates": {band: float(price) for band, price in order["rates"].items()},
                "frozenBands": order.get("frozen_bands", []),
                "federalBenchmarkBandA": float(order["federal_benchmark_band_a"]) if order.get("federal_benchmark_band_a") else None,
                "notes": order["notes"],
                "complianceContact": order.get("compliance_contact", ""),
            }
        else:
            coverage[key] = {
                "status": "transition" if info.get("status") == "order" else "awaiting-primary-order",
                "regulator": info["name"],
                "licensees": info.get("licensees", []),
                "url": info.get("contact") or info.get("order") or review["sources"]["state_directory"],
            }
    return {
        "reviewed": source["reviewed"],
        "orders": {key: val for key, val in coverage.items() if val["status"] == "verified"},
        "coverage": coverage,
    }


def csv_rows(source, review):
    by_state = {order["state"]: order for order in source["orders"]}
    for order in source["orders"]:
        for band, price in order["rates"].items():
            fed = order.get("federal_benchmark_band_a") if band == "A" else ""
            diff = f"{Decimal(price) - Decimal(fed):.2f}" if fed else ""
            yield {
                "state": order["state"],
                "state_name": order["state_name"],
                "regulator": order["regulator"],
                "utility": order["utility"],
                "parent_distributor": order["parent_distributor"],
                "order_number": order["order_number"],
                "effective": order["effective"],
                "band": band,
                "state_rate_ngn_per_kwh": price,
                "federal_benchmark_ngn_per_kwh": fed,
                "difference_ngn_per_kwh": diff,
                "status": "Verified state order",
                "order_url": order["url"],
                "nerc_notice_url": order["nerc_notice_url"],
                "notes": order["notes"],
                "reviewed": source["reviewed"],
            }
    for key, info in review["state_regulators"].items():
        if key in by_state:
            continue
        yield {
            "state": key,
            "state_name": key.replace("-", " ").title(),
            "regulator": info["name"],
            "utility": "; ".join(info.get("licensees", [])),
            "parent_distributor": "",
            "order_number": "",
            "effective": "",
            "band": "",
            "state_rate_ngn_per_kwh": "",
            "federal_benchmark_ngn_per_kwh": "",
            "difference_ngn_per_kwh": "",
            "status": "Transfer order in effect" if info.get("status") == "order" else "Awaiting verified primary state tariff order",
            "order_url": info.get("contact") or info.get("order") or review["sources"]["state_directory"],
            "nerc_notice_url": "",
            "notes": info.get("note", ""),
            "reviewed": source["reviewed"],
        }


def write(source, review):
    built = module_payload(source, review)
    (DIST / "data/state-tariffs.mjs").write_text(
        "// Generated by atlas/state_tariffs.py from research/state-tariff-orders.json.\nexport default "
        + json.dumps(built, ensure_ascii=False, indent=2) + ";\n",
        encoding="utf-8",
        newline="\n",
    )
    with (DIST / "data/state-tariffs.csv").open("w", encoding="utf-8-sig", newline="") as stream:
        writer = csv.DictWriter(stream, fieldnames=CSV_FIELDS, lineterminator="\n")
        writer.writeheader()
        writer.writerows(csv_rows(source, review))


if __name__ == "__main__":
    write(*load())
