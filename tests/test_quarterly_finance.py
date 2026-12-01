import csv
import sys
import tempfile
import unittest
from decimal import Decimal
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "editorial"))
import nerc_quarterly as intake
from store import Problem, authenticate, configure_account, connect, initialize


class QuarterlyFinance(unittest.TestCase):
    def test_figures_and_missing_payment(self):
        with (ROOT / "dist/data/intelligence/quarterly-finance-2026-q2.csv").open() as f:
            rows = list(csv.DictReader(f))
        q2 = {row["id"].removeprefix("nerc-finance-").removesuffix("-2026-q2"): row for row in rows if row["period"] == "2026 Q2"}
        self.assertEqual(len(rows), len({r["id"] for r in rows}))
        self.assertEqual(len(q2), 13)
        value = lambda key: Decimal(q2[key]["value"])
        self.assertEqual(round(100 * value("collected") / value("billed-value"), 2), Decimal("81.06"))
        self.assertEqual(value("supplier-invoice") - value("supplier-paid"), Decimal("24.94"))
        self.assertEqual(value("subsidy-due") + value("nbet-invoice"), Decimal("647.72"))
        self.assertEqual(q2["subsidy-paid"]["status"], "Unverified")
        self.assertEqual(q2["subsidy-paid"]["value"], "")
        for row in rows:
            self.assertIn("#page=", row["source_url"])
        article = (ROOT / "dist/intelligence/2026-q2.html").read_text()
        for row in q2.values():
            self.assertIn('id="' + row["id"] + '"', article)
        self.assertIn("₦24.94 billion", article)

    def test_new_revised_and_incomplete_pdf(self):
        with tempfile.TemporaryDirectory() as folder:
            path = Path(folder) / "edition.sqlite"
            initialize(path)
            db = connect(path)
            with db:
                token = configure_account(db, "qa-data", "data_manager")
            user = authenticate(db, token)
            pdf = b"%PDF-1.4\nfixture\n%%EOF\n"
            index = b'<h6>NERC Third Quarter 2026 Report Highlights</h6><a href="/highlights.pdf">View</a><h6>NERC Second Quarter 2026 Report</h6><a href="/q2.pdf">View</a>'

            def fetch(url, limit):
                if url == intake.INDEX:
                    return index
                self.assertEqual(url, "https://nerc.gov.ng/q2.pdf")
                return pdf

            self.assertEqual(intake.check(db, user, fetch), 1)
            self.assertEqual(intake.check(db, user, fetch), 0)
            pdf = b"%PDF-1.5\nrevision\n%%EOF"
            self.assertEqual(intake.check(db, user, fetch), 1)
            pdf = b"%PDF-truncated"
            with self.assertRaises(Problem):
                intake.check(db, user, fetch)
            self.assertEqual(db.execute("SELECT count(*) FROM revisions").fetchone()[0], 2)
            self.assertEqual(db.execute("SELECT count(*) FROM decisions").fetchone()[0], 0)
            self.assertEqual(db.execute("SELECT ok FROM sync_runs ORDER BY run DESC LIMIT 1").fetchone()[0], 0)
            local = Path(folder) / "report.pdf"
            local.write_bytes(b"%PDF-1.7\nnew quarter fixture\n%%EOF")
            snapshot = (local, "2026-Q3", "https://nerc.gov.ng/q3.pdf")
            self.assertEqual(intake.check(db, user, snapshot=snapshot), 1)
            self.assertEqual(intake.check(db, user, snapshot=snapshot), 0)
            self.assertEqual(db.execute("SELECT count(*) FROM decisions").fetchone()[0], 0)
            db.close()


if __name__ == "__main__":
    unittest.main()
