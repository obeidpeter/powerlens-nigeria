"""Keep the published energy caps identical to the rows read from NERC's files."""
import copy
import csv
import json
import sys
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
DIST = ROOT / "dist"
sys.path.insert(0, str(ROOT / "atlas"))
import energy_caps  # noqa: E402

SOURCE = energy_caps.load()


class SourceRows(unittest.TestCase):
    def test_every_file_is_named_with_its_checksum_and_row_count(self):
        self.assertEqual([item["distributor"] for item in SOURCE["files"]], energy_caps.DISTRIBUTORS)
        self.assertEqual(sum(item["rows"] for item in SOURCE["files"]), len(SOURCE["table"]))
        self.assertEqual(len(SOURCE["table"]), 2309)
        self.assertEqual((SOURCE["month"], SOURCE["consumed"]), ("2026-12", "2026-11"))
        for item in SOURCE["files"]:
            self.assertTrue(item["heading"].endswith("Monthly Energy Cap (December 2026); Energy Consumed in November 2026"), item["distributor"])
            self.assertEqual(len(item["sha256"]), 64)

    def test_damaged_rows_are_refused(self):
        def broken(change):
            source = copy.deepcopy(SOURCE)
            change(source)
            return source
        damage = [lambda s: s["table"].pop(), lambda s: s["table"][0].__setitem__("cap_kwh", 0), lambda s: s["table"][0].__setitem__("state_as_printed", "ATLANTIS"),
                  lambda s: s["table"][0].__setitem__("feeder", "AT3_H21_PL_PL "), lambda s: s["table"][5].__setitem__("pdf_page", 99),
                  lambda s: s["table"][0].__setitem__("distributor", "lagos"), lambda s: s["files"].pop(), lambda s: s.__setitem__("consumed", "2026-12"),
                  lambda s: s["files"][0].__setitem__("url", "https://example.org/AEDC-Monthly-Energy-Cap-December-2026.pdf")]
        for change in damage:
            with self.assertRaises((AssertionError, KeyError)):
                energy_caps.check(broken(change))

    def test_a_feeder_listed_twice_keeps_both_caps(self):
        garki = [row for row in SOURCE["table"] if row["distributor"] == "abuja" and row["business_unit"] == "GARKI" and row["feeder"] == "KUKWABA_L36_PL_PL"]
        self.assertEqual([row["cap_kwh"] for row in garki], [598, 257])
        built = energy_caps.module(SOURCE)["files"]["abuja"]
        group = next(feeders for state, unit, feeders in built["groups"] if unit == "GARKI")
        self.assertIn(["KUKWABA_L36_PL_PL", 5, 598, 257], group)
        self.assertEqual(built["states"], ["fct", "nasarawa"])


class PublishedCopies(unittest.TestCase):
    def test_tool_data_is_the_generated_module(self):
        text = (DIST / "data/energy-caps.mjs").read_text(encoding="utf-8")
        published = json.loads(text[text.index("export default") + len("export default"):].rstrip().rstrip(";"))
        self.assertEqual(published, json.loads(json.dumps(energy_caps.module(SOURCE))))
        rows = sum(len(feeder) - 2 for item in published["files"].values() for _, _, feeders in item["groups"] for feeder in feeders)
        self.assertEqual(rows, len(SOURCE["table"]))

    def test_download_holds_every_printed_row_in_order(self):
        with (DIST / "data/energy-caps.csv").open(encoding="utf-8-sig", newline="") as stream:
            reader = csv.DictReader(stream)
            published = list(reader)
            self.assertEqual(reader.fieldnames, energy_caps.CSV_FIELDS)
        self.assertEqual(published, [{key: str(value) for key, value in row.items()} for row in energy_caps.csv_rows(SOURCE)])
        self.assertEqual(len(published), len(SOURCE["table"]))
        self.assertEqual({row["source_url"] for row in published}, {item["url"] for item in SOURCE["files"]})

    def test_the_page_names_the_sources_it_quotes(self):
        page = (DIST / "estimated-bill.html").read_text(encoding="utf-8")
        for needle in ("sets the maximum amount of energy that may be billed to an unmetered customer for the respective month",
                       "calculated in accordance with a method approved by the Commission",
                       "shall refund the excess charges to the customer at the next billing cycle",
                       "within a billing cycle of one month",
                       "https://nerc.gov.ng/wp-content/uploads/2026/09/2026_Q2_Report.pdf#page=17",
                       "Customer%20Protection%20Regulations%202023_web.pdf#page=20",
                       SOURCE["index"], "/data/energy-caps.csv", "/complaint-record.html", "/regulators.html"):
            self.assertIn(needle, page)


if __name__ == "__main__":
    unittest.main()
