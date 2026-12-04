"""Unit tests for Edition 28 Python generators, watchdog and monthly cap importer."""
import csv
import importlib.util
import json
import shutil
import tempfile
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
DIST = ROOT / "dist"


def load_module(name, rel_path):
    spec = importlib.util.spec_from_file_location(name, ROOT / rel_path)
    mod = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(mod)
    return mod


state_markets = load_module("build_state_markets", "scripts/build-state-markets.py")
freshness = load_module("check_source_freshness", "scripts/check-source-freshness.py")
cap_importer = load_module("import_energy_caps", "scripts/import-energy-caps.py")


class StateMarketsTrackerTests(unittest.TestCase):
    def test_tracker_covers_all_37_jurisdictions_with_verified_milestones(self):
        records = state_markets.build_records()
        self.assertEqual(len(records), 37)
        by_slug = {r["state_slug"]: r for r in records}
        self.assertEqual(by_slug["enugu"]["independent_tariff_order_verified"], "yes")
        self.assertEqual(by_slug["enugu"]["tariff_order_number"], "EERC/ORDER/2025/004")
        self.assertEqual(by_slug["enugu"]["milestones_met"], 5)
        self.assertEqual(by_slug["akwa-ibom"]["stage"], "Transfer order in effect")
        self.assertEqual(by_slug["akwa-ibom"]["public_contact_published"], "no")
        self.assertEqual(by_slug["fct"]["stage"], "Federal jurisdiction (FCT)")
        self.assertEqual(by_slug["fct"]["milestones_met"], 0)
        self.assertTrue((DIST / "state-markets.html").is_file())
        self.assertTrue((DIST / "data/state-markets.csv").is_file())
        self.assertTrue((DIST / "data/state-markets.json").is_file())


class SourceFreshnessWatchdogTests(unittest.TestCase):
    def test_review_date_audit_distinguishes_current_and_overdue_dates(self):
        early = freshness.audit(today="2026-12-04", check_urls=False)
        self.assertFalse(early["has_issues"])
        self.assertEqual(len(early["overdue_reviews"]), 0)

        late = freshness.audit(today="2027-01-20", check_urls=False)
        self.assertTrue(late["has_issues"])
        self.assertGreaterEqual(len(late["overdue_reviews"]), 2)
        md = freshness.format_markdown(late)
        self.assertIn("Overdue Reviews", md)
        self.assertIn("2027-01-03", md)

    def test_collect_source_urls_returns_deduplicated_https_links(self):
        urls = freshness.collect_source_urls()
        self.assertGreater(len(urls), 20)
        self.assertTrue(all(u.startswith("https://") for u in urls))
        self.assertEqual(len(urls), len(set(urls)))


class MonthlyEnergyCapImporterTests(unittest.TestCase):
    def test_import_month_archives_history_checks_pdfs_and_detects_spikes(self):
        with tempfile.TemporaryDirectory() as tmp:
            tmp_root = Path(tmp)
            (tmp_root / "research").mkdir(parents=True)
            (tmp_root / "dist/data").mkdir(parents=True)
            shutil.copy(ROOT / "research/energy-caps.json", tmp_root / "research/energy-caps.json")
            shutil.copy(ROOT / "research/energy-caps-2026-12.csv", tmp_root / "research/energy-caps-2026-12.csv")
            shutil.copy(DIST / "data/atlas-states.json", tmp_root / "dist/data/atlas-states.json")

            current = json.loads((tmp_root / "research/energy-caps.json").read_text(encoding="utf-8"))
            with (tmp_root / "research/energy-caps-2026-12.csv").open(encoding="utf-8", newline="") as f:
                orig_rows = list(csv.DictReader(f))

            # Construct synthetic next-month CSV with a 30% spike on one feeder, and matching PDF files.
            next_rows = [dict(r) for r in orig_rows]
            next_rows[0]["cap_kwh"] = str(int(round(int(next_rows[0]["cap_kwh"]) * 1.35)))
            input_csv = tmp_root / "jan-2027.csv"
            with input_csv.open("w", encoding="utf-8", newline="\n") as f:
                writer = csv.DictWriter(f, fieldnames=list(orig_rows[0].keys()))
                writer.writeheader()
                writer.writerows(next_rows)

            pdf_dir = tmp_root / "pdfs"
            pdf_dir.mkdir()
            next_files = []
            for item in current["files"]:
                new_file = item["file"].replace("December-2026", "January-2027")
                (pdf_dir / new_file).write_bytes(b"%PDF-1.4 synthetic test " + item["distributor"].encode())
                next_files.append({
                    **item,
                    "file": new_file,
                    "url": f"https://nerc.gov.ng/wp-content/uploads/2027/01/{new_file}",
                    "heading": item["heading"].replace("December 2026", "January 2027").replace("November 2026", "December 2026"),
                })

            summary = cap_importer.import_month(
                month="2027-01",
                consumed="2026-12",
                input_csv=input_csv,
                files_meta=next_files,
                retrieved="2027-01-05",
                pdf_dir=pdf_dir,
                root=tmp_root,
                rebuild_dist=True,
            )
            self.assertEqual(summary["month"], "2027-01")
            self.assertEqual(summary["history_months"], ["2026-12"])
            self.assertEqual(summary["spike_count"], 1)
            self.assertGreaterEqual(summary["top_spikes"][0]["delta_pct"], 34.0)

            rebuilt_mjs = (tmp_root / "dist/data/energy-caps.mjs").read_text(encoding="utf-8")
            self.assertIn('"history":[', rebuilt_mjs)
            self.assertIn('"2026-12"', rebuilt_mjs)


if __name__ == "__main__":
    unittest.main()
