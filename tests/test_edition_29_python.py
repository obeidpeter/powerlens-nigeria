"""Verification tests for Edition 29: Follow the Naira verified money-flow dataset."""
import csv
import importlib.util
import json
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
DIST = ROOT / "dist"


def load_builder():
    spec = importlib.util.spec_from_file_location("build_money_flow", ROOT / "scripts/build-money-flow.py")
    mod = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(mod)
    return mod


money_flow = load_builder()


class MoneyFlowDatasetTests(unittest.TestCase):
    def test_q2_2026_national_accounting_identities_match_nerc_report_to_the_kobo(self):
        payload = money_flow.build()
        self.assertEqual(len(payload["quarters"]), 6)
        self.assertEqual(len(payload["entities"]), 12)
        self.assertEqual(len(payload["records"]), 72)

        q2 = next(r for r in payload["records"] if r["quarter"] == "2026-Q2" and r["entity_slug"] == "all")
        self.assertEqual(q2["energy_generated_gwh"], 8784.93)
        self.assertEqual(q2["transmission_loss_pct"], 8.44)
        self.assertEqual(q2["energy_offtake_gwh"], 6982.32)
        self.assertEqual(q2["energy_billed_gwh"], 5812.31)
        self.assertEqual(q2["energy_unbilled_gwh"], 1170.01)

        self.assertEqual(q2["regulatory_value_ngn_billion"], 946.57)
        self.assertEqual(q2["total_billings_ngn_billion"], 744.67)
        self.assertEqual(q2["unbilled_value_gap_ngn_billion"], 201.9)
        self.assertEqual(q2["revenue_collected_ngn_billion"], 603.64)
        self.assertEqual(q2["uncollected_bills_gap_ngn_billion"], 141.03)
        self.assertEqual(q2["market_invoice_ngn_billion"], 410.38)
        self.assertEqual(q2["market_remittance_ngn_billion"], 385.44)
        self.assertEqual(q2["unpaid_market_invoice_ngn_billion"], 24.94)
        self.assertEqual(q2["retained_escrow_residual_ngn_billion"], 218.2)
        self.assertEqual(q2["nbet_invoice_ngn_billion"], 326.46)
        self.assertEqual(q2["nbet_paid_ngn_billion"], 306.62)
        self.assertEqual(q2["mo_invoice_ngn_billion"], 83.92)
        self.assertEqual(q2["mo_paid_ngn_billion"], 78.82)
        self.assertEqual(q2["federal_subsidy_obligation_ngn_billion"], 321.26)
        self.assertEqual(q2["federal_subsidy_cash_status"], "Unverified")

    def test_zero_fabrication_rules_leave_unpublished_fields_empty(self):
        payload = money_flow.build()
        # Q1 2025 used energy-based billing efficiency, so regulatory_value_ngn_billion must remain None.
        q1_2025 = next(r for r in payload["records"] if r["quarter"] == "2025-Q1" and r["entity_slug"] == "all")
        self.assertIsNone(q1_2025["regulatory_value_ngn_billion"])
        self.assertIsNone(q1_2025["federal_subsidy_obligation_ngn_billion"])
        self.assertIsNone(q1_2025["nbet_paid_ngn_billion"])
        # Individual DisCos must not carry fabricated federal subsidy allocations.
        abuja_q2 = next(r for r in payload["records"] if r["quarter"] == "2026-Q2" and r["entity_slug"] == "abuja")
        self.assertIsNone(abuja_q2["federal_subsidy_obligation_ngn_billion"])
        self.assertIsNotNone(abuja_q2["regulatory_value_ngn_billion"])

    def test_published_csv_json_and_html_exist_and_align(self):
        self.assertTrue((DIST / "money-flow.html").is_file())
        self.assertTrue((DIST / "data/money-flow.json").is_file())
        self.assertTrue((DIST / "data/money-flow.mjs").is_file())
        with (DIST / "data/money-flow.csv").open(encoding="utf-8-sig", newline="") as f:
            rows = list(csv.DictReader(f))
        self.assertEqual(len(rows), 72)
        parsed = json.loads((DIST / "data/money-flow.json").read_text(encoding="utf-8"))
        self.assertEqual(len(parsed["records"]), 72)


if __name__ == "__main__":
    unittest.main()
