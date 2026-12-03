"""Verification for Edition 27 Python pipelines: state tariffs, grid disturbances,
right-of-reply tracker, and D1-to-SQLite newsroom bridge."""
import contextlib
import copy
import csv
import importlib.util
import json
import sys
import tempfile
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
DIST = ROOT / "dist"
sys.path.insert(0, str(ROOT / "atlas"))
sys.path.insert(0, str(ROOT / "scripts"))
sys.path.insert(0, str(ROOT / "editorial"))

import state_tariffs  # noqa: E402
from d1_bridge import export_d1_closures, import_d1_queue  # noqa: E402
from store import authenticate, close_correction, configure_account, connect, current_rev, initialize, review, submit  # noqa: E402


def load_script(name, path):
    spec = importlib.util.spec_from_file_location(name, path)
    mod = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(mod)
    return mod


grid_mod = load_script("build_grid_disturbances", ROOT / "scripts/build-grid-disturbances.py")


class StateTariffsTests(unittest.TestCase):
    def test_enugu_order_and_published_files_match(self):
        source, review_doc = state_tariffs.load()
        built = state_tariffs.module_payload(source, review_doc)
        self.assertIn("enugu", built["orders"])
        self.assertEqual(built["orders"]["enugu"]["rates"]["A"], 160.40)
        self.assertEqual(built["orders"]["enugu"]["orderNumber"], "EERC/ORDER/2025/004")
        with (DIST / "data/state-tariffs.csv").open(encoding="utf-8-sig", newline="") as f:
            reader = csv.DictReader(f)
            self.assertEqual(reader.fieldnames, state_tariffs.CSV_FIELDS)
            rows = list(reader)
        enugu_row = next(r for r in rows if r["state"] == "enugu")
        self.assertEqual(enugu_row["state_rate_ngn_per_kwh"], "160.40")
        self.assertEqual(enugu_row["difference_ngn_per_kwh"], "-49.10")

    def test_rejects_malformed_state_order(self):
        source, review_doc = state_tariffs.load()
        broken = copy.deepcopy(source)
        broken["orders"][0]["rates"]["A"] = "160.4"
        with self.assertRaises(AssertionError):
            state_tariffs.check(broken, review_doc)


class GridDisturbanceTests(unittest.TestCase):
    def test_quarterly_counts_reconcile_and_files_exist(self):
        data = grid_mod.load()
        self.assertEqual(len(data["quarters"]), 6)
        self.assertEqual(len(data["incidents"]), 4)
        q2_2026 = next(q for q in data["quarters"] if q["quarter"] == "2026-Q2")
        self.assertEqual((q2_2026["total_collapses"], q2_2026["partial_collapses"]), (0, 0))
        html = (DIST / "grid-disturbances.html").read_text(encoding="utf-8")
        self.assertIn("Benin–Onitsha 330 kV", html)
        self.assertIn("/data/grid-disturbances.csv", html)
        with (DIST / "data/grid-disturbances.csv").open(encoding="utf-8-sig", newline="") as f:
            reader = csv.DictReader(f)
            self.assertEqual(reader.fieldnames, grid_mod.CSV_FIELDS)
            self.assertEqual(len(list(reader)), 4)


class RightOfReplyTests(unittest.TestCase):
    def test_all_eighteen_institutions_and_honest_unsent_status_published(self):
        payload = json.loads((DIST / "data/right-of-reply.json").read_text(encoding="utf-8"))
        self.assertEqual(payload["summary"]["organisations"], 18)
        self.assertEqual(payload["summary"]["draftsPrepared"], 18)
        self.assertEqual(payload["summary"]["dispatched"], 0)
        html = (DIST / "right-of-reply.html").read_text(encoding="utf-8")
        self.assertIn("Nigerian Electricity Regulatory Commission", html)
        self.assertIn("Draft prepared — not yet dispatched", html)
        self.assertIn("/data/right-of-reply.csv", html)


class D1BridgeTests(unittest.TestCase):
    def test_idempotent_d1_queue_import_and_closure_export(self):
        with tempfile.TemporaryDirectory() as folder:
            db_path = Path(folder) / "editorial.sqlite"
            initialize(db_path)
            with contextlib.closing(connect(db_path)) as db:
                with db:
                    r_tok = configure_account(db, "bridge-research", "researcher")
                    e_tok = configure_account(db, "bridge-editor", "editor")
                researcher = authenticate(db, r_tok)
                editor = authenticate(db, e_tok)
                queue_dump = {
                    "records": [
                        {
                            "receipt": "a" * 48,
                            "version": 1,
                            "status": "triaged",
                            "format": "powerlens-correction-v1",
                            "page": "/data.html",
                            "claim": "Check Q2 generation figure",
                            "source": "https://nerc.gov.ng/wp-content/uploads/2026/09/2026_Q2_Report.pdf",
                            "change": "Clarify the rounding note.",
                        },
                        {
                            "receipt": "b" * 48,
                            "version": 1,
                            "status": "triaged",
                            "format": "powerlens-correction-v1",
                            "page": "/atlas.html",
                            "claim": "Check Borno sample caveat",
                            "source": "https://nerc.gov.ng/resources/",
                            "change": "Confirm 7-LGA scope.",
                        },
                    ]
                }
                with db:
                    first = import_d1_queue(db, researcher, queue_dump)
                    second = import_d1_queue(db, researcher, queue_dump)
                self.assertEqual((first["imported"], second["imported"]), (2, 0))

                # Approve one revision and close both cases (one amended, one no_change).
                rec = {
                    "id": "q2-gen-note",
                    "kind": "article",
                    "title": "Q2 rounding note",
                    "summary": "Clarifies Q2 generation rounding.",
                    "body": "Verified against NERC Q2 2026 table.",
                    "area": "Nigeria",
                    "scope": "national",
                    "sourceTitle": "NERC Q2 2026 Report",
                    "sourceUrl": "https://nerc.gov.ng/wp-content/uploads/2026/09/2026_Q2_Report.pdf",
                    "reportingPeriod": "2026 Q2",
                    "observedAt": "2026-09-29",
                    "reviewAfter": "2026-12-31",
                    "classification": "Verified official data",
                    "licence": "CC BY 4.0",
                    "data": {},
                }
                with db:
                    rev, _ = submit(db, researcher, rec, current_rev(db, rec["id"]))
                    review(db, editor, rev, "approved", "Verified directly against NERC Q2 PDF.")
                    rows = db.execute("SELECT d1_receipt, digest FROM d1_correction_bridge ORDER BY d1_receipt").fetchall()
                    close_correction(db, editor, rows[0]["digest"], "Published rounding clarification note.", rev)
                    close_correction(db, editor, rows[1]["digest"], "Existing Borno 7-LGA caveat is already accurate.", None)

                bundle = export_d1_closures(db)
                self.assertEqual(bundle["count"], 2)
                by_receipt = {item["payload"]["receipt"]: item for item in bundle["closures"]}
                self.assertEqual(by_receipt["a" * 48]["payload"]["decision"], "amended")
                self.assertEqual(by_receipt["a" * 48]["payload"]["publishedPage"], "/editorial/q2-gen-note.html")
                self.assertEqual(by_receipt["b" * 48]["payload"]["decision"], "no_change")
                self.assertNotIn("publishedPage", by_receipt["b" * 48]["payload"])
                self.assertTrue(all(item["readyForD1"] for item in bundle["closures"]))


if __name__ == "__main__":
    unittest.main()
