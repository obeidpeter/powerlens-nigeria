"""Keep the published tariff tables, download and tool data identical to the transcribed orders."""
import copy
import csv
import json
import re
import sys
import unittest
from html import unescape
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
DIST = ROOT / "dist"
sys.path.insert(0, str(ROOT / "atlas"))
import tariffs  # noqa: E402

SOURCE = tariffs.load()


def order(month, columns, rows):
    return dict(month=month, table=dict(columns=[dict(label=label, **{"from": first, "until": last}) for label, first, last in columns],
                                        rows=[[label, prices] for label, prices in rows.items()]))


class SettledPrices(unittest.TestCase):
    """The rule that decides which printed price a month can rely on."""

    def setUp(self):
        self.company = dict(key="test", orders=[
            order("2025-03", [("a", "2024-01", "2024-06"), ("b", "2024-07", "2025-03")],
                  {"A – Non-MD": ["100.00", "110.00"], "B – Non-MD": ["50.00", "50.00"], "C – Non-MD": ["30.00", "30.00"]}),
            order("2025-09", [("a", "2024-01", "2024-06"), ("b", "2024-08", "2025-09")],
                  {"A – Non-MD": ["100.00", "110.00"], "B – Non-MD": ["50.00", "55.00"], "C – Non-MD": ["30.00", "30.00"]}),
        ])

    def test_an_order_speaks_for_its_own_month(self):
        own = tariffs.settled(self.company, "2025-03")
        self.assertEqual((own["order"], own["historical"]), (0, False))
        self.assertEqual(own["rates"]["B"], "50.00")
        newest = tariffs.settled(self.company, "2025-09")
        self.assertEqual((newest["order"], newest["historical"], newest["rates"]["B"]), (1, False, "55.00"))

    def test_other_months_need_every_table_to_agree(self):
        early = tariffs.settled(self.company, "2024-03")
        self.assertEqual((early["order"], early["historical"]), (1, True))
        self.assertEqual({band: early["rates"][band] for band in "ABC"}, {"A": "100.00", "B": "50.00", "C": "30.00"})
        later = tariffs.settled(self.company, "2025-01")
        self.assertEqual(later["rates"]["A"], "110.00")
        self.assertIsNone(later["rates"]["B"])
        self.assertEqual(later["gaps"]["B"], "unsettled")

    def test_months_after_the_older_table_use_its_last_price_as_the_check(self):
        between = tariffs.settled(self.company, "2025-06")
        self.assertEqual(between["rates"]["A"], "110.00")
        self.assertEqual(between["rates"]["C"], "30.00")
        self.assertIsNone(between["rates"]["B"])

    def test_a_month_no_column_names_and_a_class_no_row_prints_stay_open(self):
        self.assertIsNone(tariffs.settled(self.company, "2024-07"))
        self.assertIsNone(tariffs.settled(self.company, "2023-12"))
        missing = tariffs.settled(self.company, "2025-09")
        self.assertEqual((missing["rates"]["D"], missing["gaps"]["D"], missing["gaps"]["E"]), (None, "absent", "absent"))

    def test_periods_join_only_consecutive_months_with_the_same_answer(self):
        runs = tariffs.periods(self.company)
        self.assertEqual([(run["from"], run["until"]) for run in runs],
                         [("2024-01-01", "2024-06-30"), ("2024-08-01", "2025-02-28"), ("2025-03-01", "2025-03-31"),
                          ("2025-04-01", "2025-08-31"), ("2025-09-01", "2025-09-30")])
        self.assertEqual([run["order"] for run in runs], [1, 1, 0, 1, 1])


class SourceFile(unittest.TestCase):
    def test_eleven_distributors_each_with_a_july_and_a_december_order(self):
        self.assertEqual([row["key"] for row in SOURCE["distributors"]],
                         ["abuja", "benin", "eko", "enugu", "ibadan", "ikeja", "jos", "kaduna", "kano", "port-harcourt", "yola"])
        for row in SOURCE["distributors"]:
            self.assertEqual([item["month"] for item in row["orders"]], ["2026-07", "2026-12"])
            self.assertEqual(row["orders"][0]["scope"]["states"], row["orders"][1]["scope"]["states"])
            for item in row["orders"]:
                self.assertEqual(item["table"]["page"], 7)
                self.assertEqual(item["table"]["rows"][0], ["Lifeline", ["4.00", "4.00", "4.00"]])
                for label, prices in item["table"]["rows"]:
                    if label.startswith("A "):
                        self.assertEqual(prices, ["225.00", "206.80", "209.50"], row["key"] + " " + label)

    def test_states_named_by_an_order_are_states_the_company_serves(self):
        atlas = {state["id"]: state for state in json.loads((DIST / "data/atlas-states.json").read_text())["states"]}
        review = json.loads((ROOT / "atlas/regulatory-review.json").read_text())["distributors"]
        labels = {name.lower().replace(" ", "-"): item["label"] for name, item in review.items()}
        for row in SOURCE["distributors"]:
            for key in row["orders"][-1]["scope"]["states"]:
                self.assertIn(labels[row["key"]], atlas[key]["distributors"], row["key"] + " in " + key)

    def test_a_damaged_table_is_refused(self):
        for damage in (lambda rows: rows[1][1].__setitem__(2, "209.5"), lambda rows: rows[1].__setitem__(0, "A - Non-MD"),
                       lambda rows: rows.append(list(rows[2])), lambda rows: rows[3][1].pop()):
            broken = copy.deepcopy(SOURCE)
            damage(broken["distributors"][0]["orders"][1]["table"]["rows"])
            with self.assertRaises(AssertionError):
                tariffs.check(broken)
        late = copy.deepcopy(SOURCE)
        late["distributors"][0]["orders"][1]["table"]["columns"][-1]["until"] = "2026-11"
        with self.assertRaises(AssertionError):
            tariffs.check(late)

    def test_the_diary_wording_is_tied_to_the_order_text(self):
        for row in SOURCE["distributors"]:
            terms = tariffs.service_terms(row)
            self.assertEqual(terms["month"], "2026-12")
            self.assertTrue(terms["url"].startswith("https://nerc.gov.ng/wp-content/uploads/2026/12/"))
        changed = copy.deepcopy(SOURCE["distributors"][0])
        text = changed["orders"][-1]["service"]["downgrade"]["text"]
        changed["orders"][-1]["service"]["downgrade"]["text"] = text.replace("seven (7) consecutive days", "fourteen (14) consecutive days")
        with self.assertRaises(AssertionError):
            tariffs.service_terms(changed)
        ordered = {row["key"]: tariffs.service_terms(row)["ordered"] for row in SOURCE["distributors"]}
        self.assertEqual(ordered["enugu"], ["downgrade", "compensation"])
        self.assertEqual(ordered["jos"], ["downgrade", "compensation"])
        self.assertEqual((ordered["eko"], ordered["kaduna"]), ([], []))
        self.assertTrue(all(value == ["compensation"] for key, value in ordered.items() if key not in ("enugu", "jos", "eko", "kaduna")))


class PublishedCopies(unittest.TestCase):
    def test_tool_data_is_the_generated_module(self):
        text = (DIST / "data/tariffs.mjs").read_text()
        published = json.loads(text[text.index("export default") + len("export default"):].rstrip().rstrip(";"))
        self.assertEqual(published, json.loads(json.dumps(tariffs.module(SOURCE))))

    def test_download_holds_every_printed_cell_once(self):
        with (DIST / "data/distributor-tariffs.csv").open(encoding="utf-8-sig", newline="") as stream:
            reader = csv.DictReader(stream)
            published = list(reader)
            self.assertEqual(reader.fieldnames, tariffs.CSV_FIELDS)
        expected = [{key: str(value) for key, value in row.items()} for row in tariffs.csv_rows(SOURCE)]
        self.assertEqual(published, expected)
        cells = sum(len(prices) for row in SOURCE["distributors"] for item in row["orders"] for _, prices in item["table"]["rows"])
        self.assertEqual(len(published), cells)
        self.assertEqual(len({(r["distributor_slug"], r["order_effective"], r["tariff_class"], r["period"]) for r in published}), cells)
        misprint = {r["order_number"] for r in published if r["note"]}
        self.assertEqual(misprint, {"ORDER/NERC/2026/122"})
        self.assertTrue(all(r["distributor_slug"] == "benin" for r in published if r["note"]))

    def test_each_distributor_page_prints_its_december_table(self):
        for row in SOURCE["distributors"]:
            page = (DIST / "distributors" / (row["key"] + ".html")).read_text()
            newest = row["orders"][-1]
            table = re.search(r'<table class="atlas-register-table atlas-tariff-table">.*?</table>', page, re.S)[0]
            head = [unescape(cell) for cell in re.findall(r'<th scope="col">([^<]*)</th>', table)]
            self.assertEqual(head, ["Tariff class"] + [item["label"] for item in newest["table"]["columns"]])
            body = [[unescape(label)] + re.findall(r"<td>([^<]*)</td>", cells) for label, cells in re.findall(r'<tr><th scope="row">([^<]*)</th>(.*?)</tr>', table)]
            self.assertEqual(body, [[label] + prices for label, prices in newest["table"]["rows"]], row["key"])
            self.assertIn(newest["url"] + "#page=7", page)
            self.assertIn("/data/distributor-tariffs.csv", page)
            self.assertIn("/receipt-check.html", page)

    def test_pages_say_where_the_prices_apply_and_who_else_regulates(self):
        eko = unescape((DIST / "distributors/eko.html").read_text())
        self.assertIn("The order sets prices for customers in Ogun only.", eko)
        self.assertIn("The order does not name Lagos, where Lagos State Electricity Regulatory Commission is the regulator.", eko)
        self.assertIn("NERC’s records show Ogun State Electricity Regulatory Commission has regulated electricity in Ogun since 23 June 2025.", eko)
        yola = unescape((DIST / "distributors/yola.html").read_text())
        self.assertIn("The table prints no Band E prices.", yola)
        self.assertNotIn("A state regulator can approve a different price", yola)
        self.assertIn("The order sets prices for customers in Adamawa, Borno, Taraba and Yobe.", yola)
        abuja = unescape((DIST / "distributors/abuja.html").read_text())
        self.assertIn("Changed since the July 2026 order: E – Non-MD (33.95 to 32.88); E – MD1 (55.82 to 48.37); E – MD2 (55.82 to 48.37).", abuja)
        benin = unescape((DIST / "distributors/benin.html").read_text())
        self.assertIn("The order prints the number of the Abuja order. NERC’s file name gives 123.", benin)
        enugu = unescape((DIST / "distributors/enugu.html").read_text())
        self.assertIn("The file holds no Enugu feeder list.", enugu)
        gombe = unescape((DIST / "distributors/jos.html").read_text())
        self.assertIn("has regulated electricity in Gombe since 30 June 2026 or earlier.", gombe)
        akwa = unescape((DIST / "distributors/port-harcourt.html").read_text())
        self.assertIn("NERC has ordered the transfer of oversight in Akwa Ibom to", akwa)

    def test_state_pages_offer_the_receipt_check_only_where_an_order_names_the_state(self):
        named = {key for row in SOURCE["distributors"] for key in row["orders"][-1]["scope"]["states"]}
        self.assertEqual(len(named), 30)
        for state in json.loads((DIST / "data/atlas-states.json").read_text())["states"]:
            page = (DIST / "states" / (state["id"] + ".html")).read_text()
            tools = page[page.index("<h3>Tools you can use here</h3>"):page.index("Consumer routes checked")]
            self.assertEqual("/receipt-check.html" in tools, state["id"] in named, state["id"])
            self.assertIn("/supply-diary.html", tools)


if __name__ == "__main__":
    unittest.main()
