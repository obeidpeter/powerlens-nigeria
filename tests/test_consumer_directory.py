"""Protect location-specific complaint routes and the regulator/date distinction."""
import csv
import json
import unittest
from decimal import Decimal
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
DIST = ROOT / "dist"


def rows(file):
    with file.open(encoding="utf-8-sig", newline="") as stream:
        return list(csv.DictReader(stream))


class ConsumerPages(unittest.TestCase):
    def test_every_state_has_prerendered_service_and_tools_before_surveys(self):
        atlas = json.loads((DIST / "data/atlas-states.json").read_text())
        lookup = (DIST / "regulators.html").read_text()
        records = rows(DIST / "data/state-regulators.csv")
        self.assertEqual(len(records), 37)
        self.assertEqual(len(set(r["jurisdiction"] for r in records)), 37)
        for state, record in zip(atlas["states"], records):
            page = (DIST / "states" / (state["id"] + ".html")).read_text()
            keys = ["Who supplies you?", "Who regulates your supply?", "How to complain", "Tools you can use here", "Indicator coverage and sources"]
            self.assertEqual(sorted(keys, key=page.index), keys, state["id"])
            self.assertIn('/states/' + state["id"] + '.html#your-electricity', lookup)
            self.assertIn(record["regulator"], page)
            self.assertTrue(all(record[k] for k in ("source", "status_evidence", "contact", "contact_source", "reviewed")))
        self.assertIn('/receipt-check.html', (DIST / "states/fct.html").read_text())

    def test_order_and_completed_transfer_dates_do_not_collide(self):
        by_name = {r["jurisdiction"]: r for r in rows(DIST / "data/state-regulators.csv")}
        self.assertEqual(by_name["Enugu"]["transfer_date"], "2024-10-22")
        self.assertEqual(by_name["Gombe"]["transfer_date"], "")
        self.assertEqual(by_name["Gombe"]["confirmed_by"], "2026-06-30")
        self.assertEqual(by_name["Akwa Ibom"]["transfer_date"], "")
        self.assertIn("completion date unresolved", by_name["Akwa Ibom"]["status"])
        self.assertIn("constitution", (DIST / "states/ogun.html").read_text())
        self.assertIn("Akwa Ibom", (DIST / "regulators.html").read_text())

    def test_company_table_and_profiles_share_source_rows(self):
        brief = (DIST / "intelligence/2026-q2.html").read_text()
        section = brief.split('<section id="distributors"', 1)[1].split("</section>", 1)[0]
        data = rows(DIST / "data/disco-performance-2026-q2.csv")
        self.assertEqual(len(data), 11)
        self.assertEqual(section.count('<th scope="row">'), len(data))
        for entry in data:
            url = '/distributors/' + entry['distribution_company'].lower().replace(' ', '-') + '.html'
            self.assertIn(url, section)
            dossier = (DIST / url.lstrip('/')).read_text()
            self.assertIn("Contact customer care", dossier)
            self.assertIn("/regulators.html", dossier)
            values = [format(Decimal(entry[key]), ".2f") for key in ("billing_ngn_billion", "collections_ngn_billion", "collection_efficiency_pct")]
            self.assertIn("".join(f"<td>{v}</td>" for v in values), section)
            for value in values:
                self.assertIn(value, dossier)


if __name__ == "__main__":
    unittest.main()
