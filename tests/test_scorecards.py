"""Keep the distributor scorecards, the comparison and the download identical to the figures read from NERC's reports."""
import copy
import csv
import json
import re
import sys
import unittest
from decimal import Decimal
from html import unescape
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
DIST = ROOT / "dist"
sys.path.insert(0, str(ROOT / "atlas"))
import scorecards  # noqa: E402

SOURCE = scorecards.load()
BOOK = scorecards.Book(SOURCE)
SHOWN = [measure for _, measures in scorecards.GROUPS for measure in measures]


def page(slug):
    return (DIST / "distributors" / (slug + ".html")).read_text(encoding="utf-8")


def card(slug):
    return page(slug).split('<section id="scorecard"', 1)[1].split("</section>", 1)[0]


def words(html):
    return unescape(re.sub(r"<[^>]+>", "", html))


def cells(row):
    """The text of each data cell in a table row, without the mark for a changed figure or the hidden words."""
    found = []
    for cell in re.findall(r"<td>(.*?)</td>", row, re.S):
        cell = re.sub(r'<sup class="score-revised">.*?</sup>', "", cell, flags=re.S)
        cell = re.sub(r'<span class="atlas-sr">.*?</span>', "", cell, flags=re.S)
        cell = re.sub(r"<svg.*?</svg>", "", cell, flags=re.S)
        found.append(words(cell).strip())
    return found


def without(source, **match):
    """A copy of the source with one printed row removed."""
    changed = copy.deepcopy(source)
    kept = [row for row in changed["table"] if any(str(row[key]) != str(value) for key, value in match.items())]
    assert len(kept) == len(changed["table"]) - 1, match
    changed["table"] = kept
    return changed


class Source(unittest.TestCase):
    """What the checks accept as a reading of the reports."""

    def test_the_committed_source_passes(self):
        self.assertEqual([report["quarter"] for report in SOURCE["reports"]], ["2025-Q1", "2025-Q2", "2025-Q3", "2025-Q4", "2026-Q1", "2026-Q2"])
        self.assertEqual(len({report["sha256"] for report in SOURCE["reports"]}), 6)
        self.assertTrue(scorecards.CITED <= {item["id"] for item in SOURCE["statements"]})

    def test_a_report_cannot_print_a_quarter_after_its_own(self):
        changed = copy.deepcopy(SOURCE)
        row = next(row for row in changed["table"] if row["quarter"] == "2026-Q2")
        row["report"] = "2026-Q1"
        with self.assertRaisesRegex(AssertionError, "later quarter"):
            scorecards.check(changed)

    def test_one_report_cannot_print_two_figures_for_a_cell(self):
        changed = copy.deepcopy(SOURCE)
        first = next(row for row in changed["table"] if row["table"].startswith("Appendix") and row["quarter"] == row["report"] == "2025-Q4" and row["distributor"] == "abuja")
        first["value"] = str(int(first["value"]) + 1)
        with self.assertRaisesRegex(AssertionError, "two figures"):
            scorecards.check(changed)

    def test_every_company_needs_a_figure_from_the_quarters_own_report(self):
        changed = without(SOURCE, quarter="2026-Q2", report="2026-Q2", distributor="yola", measure="collection_efficiency_pct")
        with self.assertRaisesRegex(AssertionError, "2026-Q2 yola collection_efficiency_pct"):
            scorecards.check(changed)

    def test_a_figure_must_keep_its_printed_form(self):
        for value in ("83.5", "1,403,657", "-3.10", ""):
            changed = copy.deepcopy(SOURCE)
            next(row for row in changed["table"] if row["measure"] == "collection_efficiency_pct")["value"] = value
            with self.assertRaises(AssertionError, msg=value):
                scorecards.check(changed)

    def test_a_page_number_must_fit_the_report(self):
        changed = copy.deepcopy(SOURCE)
        changed["table"][0]["pdf_page"] += 1
        with self.assertRaisesRegex(AssertionError, "page numbers"):
            scorecards.check(changed)

    def test_a_report_must_come_from_nerc(self):
        changed = copy.deepcopy(SOURCE)
        changed["reports"][0]["url"] = "https://example.org/" + changed["reports"][0]["file"]
        with self.assertRaises(AssertionError):
            scorecards.check(changed)

    def test_a_statement_the_page_cites_cannot_go_missing(self):
        changed = copy.deepcopy(SOURCE)
        changed["statements"] = [item for item in changed["statements"] if item["id"] != "active-customers"]
        with self.assertRaisesRegex(AssertionError, "active-customers"):
            scorecards.check(changed)

    def test_only_a_noted_complaints_zero_can_be_marked_not_available(self):
        changed = copy.deepcopy(SOURCE)
        next(row for row in changed["table"] if row["measure"] == "energy_billed_gwh")["status"] = "not-available"
        with self.assertRaises(AssertionError):
            scorecards.check(changed)

    def test_states_left_out_of_complaints_are_the_statements_own(self):
        for quarter, item in SOURCE["complaints_left_out"].items():
            said = next(each for each in SOURCE["statements"] if each["id"] == item["statement"])
            count = {9: "nine (9)", 15: "fifteen (15)", 16: "sixteen (16)"}[len(item["states"])]
            self.assertIn(count, said["text"], quarter)
        changed = copy.deepcopy(SOURCE)
        changed["complaints_left_out"]["2026-Q2"]["states"].append("Kano")
        with self.assertRaisesRegex(AssertionError, "statement's own"):
            scorecards.check(changed)

    def test_the_declared_break_must_match_the_aba_rows(self):
        changed = copy.deepcopy(SOURCE)
        changed["breaks"][0]["after"] = "2025-Q4"
        with self.assertRaisesRegex(AssertionError, "Aba row"):
            scorecards.check(changed)


class Settled(unittest.TestCase):
    """Which printed figure stands when reports disagree."""

    def test_the_newest_report_stands_and_the_first_print_is_kept(self):
        cell = BOOK.cell("abuja", "customers_metered_in_quarter", "2025-Q1")
        self.assertEqual((cell["text"], cell["report"], cell["history"][0]["value"], cell["history"][0]["report"]), ("25260", "2026-Q1", "25400", "2025-Q1"))
        steps = BOOK.cell("enugu", "customers_metered_in_quarter", "2025-Q2")["history"]
        self.assertEqual([(row["report"], row["value"]) for row in steps], [("2025-Q2", "17457"), ("2025-Q3", "18761"), ("2025-Q4", "36157")])

    def test_an_unchanged_figure_has_one_step(self):
        cell = BOOK.cell("abuja", "collection_efficiency_pct", "2026-Q1")
        self.assertEqual(len(cell["history"]), 1)
        self.assertEqual(cell["report"], "2026-Q2")     # the newest report that prints it

    def test_a_main_table_is_cited_ahead_of_an_appendix(self):
        for (slug, measure, quarter), cell in BOOK.cells.items():
            prints = [row for row in SOURCE["table"] if (row["distributor"], row["measure"], row["quarter"], row["report"]) == (slug, measure, quarter, cell["report"])]
            if any(row["table"].startswith("Table") for row in prints):
                self.assertTrue(cell["table"].startswith("Table"), (slug, measure, quarter))

    def test_a_figure_nerc_could_not_give_has_no_value(self):
        gaps = sorted((quarter, slug) for (slug, measure, quarter), cell in BOOK.cells.items() if cell["value"] is None)
        self.assertEqual(gaps, [("2025-Q4", "enugu"), ("2025-Q4", "ibadan"), ("2025-Q4", "port-harcourt"), ("2026-Q1", "ibadan")])

    def test_ratios_follow_from_the_printed_amounts(self):
        for slug in scorecards.ELEVEN:
            for quarter in BOOK.quarters:
                billed, collected = BOOK.value(slug, "total_billings_ngn_billion", quarter), BOOK.value(slug, "revenue_collected_ngn_billion", quarter)
                self.assertLess(abs(collected / billed * 100 - BOOK.value(slug, "collection_efficiency_pct", quarter)), Decimal("0.05"), (slug, quarter))
                received, energy = BOOK.value(slug, "energy_offtake_gwh", quarter), BOOK.value(slug, "energy_billed_gwh", quarter)
                self.assertLess(abs(energy / received * 100 - BOOK.value(slug, "energy_accounting_efficiency_pct", quarter)), Decimal("0.05"), (slug, quarter))
                if quarter >= "2025-Q2":
                    active, metered = BOOK.value(slug, "active_registered_customers", quarter), BOOK.value(slug, "metered_active_customers", quarter)
                    self.assertLess(abs(metered / active * 100 - BOOK.value(slug, "metering_rate_pct", quarter)), Decimal("0.01"), (slug, quarter))


class Download(unittest.TestCase):
    def test_the_csv_is_the_settled_source(self):
        with (DIST / "data/disco-quarterly.csv").open(encoding="utf-8-sig", newline="") as stream:
            reader = csv.DictReader(stream)
            self.assertEqual(reader.fieldnames, scorecards.CSV_FIELDS)
            published = list(reader)
        expected = [{key: str(value) for key, value in row.items()} for row in scorecards.csv_rows(BOOK)]
        self.assertEqual(published, expected)
        self.assertEqual(len(published), len(BOOK.cells))

    def test_each_row_names_a_page_of_a_listed_report(self):
        urls = {report["quarter"]: report["url"] for report in SOURCE["reports"]}
        for row in scorecards.csv_rows(BOOK):
            self.assertEqual(row["source_url"], urls[row["source_report"]])
            self.assertEqual(bool(row["first_printed_value"]), bool(row["first_printed_report"]))
            self.assertEqual(row["value"] == "", row["status"] == "not-available")

    def test_the_newest_quarter_agrees_with_the_quarter_dataset(self):
        pairs = (("billing_ngn_billion", "total_billings_ngn_billion"), ("collections_ngn_billion", "revenue_collected_ngn_billion"),
                 ("collection_efficiency_pct", "collection_efficiency_pct"), ("actual_atcc_loss_pct", "atcc_loss_pct"), ("allowed_atcc_loss_pct", "atcc_loss_target_pct"),
                 ("active_customer_accounts", "active_registered_customers"), ("metered_active_accounts", "metered_active_customers"), ("metering_rate_pct", "metering_rate_pct"))
        with (DIST / "data/disco-performance-2026-q2.csv").open(encoding="utf-8-sig", newline="") as stream:
            rows = list(csv.DictReader(stream))
        self.assertEqual(len(rows), 11)
        for row in rows:
            slug = row["distribution_company"].lower().replace(" ", "-")
            for column, measure in pairs:
                self.assertEqual(Decimal(row[column]), BOOK.value(slug, measure, "2026-Q2"), (slug, column))


class Pages(unittest.TestCase):
    def test_every_company_page_carries_its_scorecard(self):
        for slug in scorecards.ELEVEN:
            html = card(slug)
            for measure, unit in (("metering_rate_pct", "%"), ("collection_efficiency_pct", "%"), ("energy_accounting_efficiency_pct", "%"),
                                  ("market_remittance_performance_pct", "%"), ("atcc_loss_pct", "%")):
                self.assertIn(f'<p class="score-value">{BOOK.cell(slug, measure, "2026-Q2")["text"]}{unit}</p>', html, (slug, measure))
            self.assertIn(f'<p class="score-value">{int(BOOK.cell(slug, "customers_metered_in_quarter", "2026-Q2")["text"]):,}</p>', html, slug)
            self.assertEqual(html.count('class="score-line"'), 5, slug)
            self.assertEqual(html.count('class="score-meter"'), 1, slug)

    def test_the_table_shows_the_settled_figure_in_every_cell(self):
        quarters = BOOK.quarters[::-1]
        for slug in scorecards.ELEVEN:
            table = card(slug).split('<table class="atlas-register-table score-table">', 1)[1].split("</table>", 1)[0]
            heads = [words(cell) for cell in re.findall(r'<th scope="col">(.*?)</th>', table)][1:]
            self.assertEqual(heads, [scorecards.short(quarter).replace(" ", "") for quarter in quarters], slug)
            rows = {words(label): cells(rest) for label, rest in re.findall(r'<tr><th scope="row">(.*?)</th>(.*?)</tr>', table, re.S)}
            self.assertEqual(list(rows), [scorecards.MEASURES[measure][0] for measure in SHOWN], slug)
            for measure in SHOWN:
                expected = []
                for quarter in quarters:
                    cell = BOOK.cell(slug, measure, quarter)
                    expected.append("–" if cell is None or cell["value"] is None else scorecards.show(cell["text"]))
                self.assertEqual(rows[scorecards.MEASURES[measure][0]], expected, (slug, measure))

    def test_a_changed_figure_is_marked_and_listed_with_both_prints(self):
        html = card("abuja")
        self.assertIn('25,260<sup class="score-revised">', html)
        listing = words(html.split("Figures NERC changed after printing them", 1)[1].split("</details>", 1)[0])
        self.assertIn("Customers metered in the quarter, January to March 2025: NERC’s first-quarter 2025 report printed 25,400. Its second-quarter 2025 report prints 25,260.", listing)
        for slug in scorecards.ELEVEN:
            html = card(slug)
            changed = sum(len(cell["history"]) > 1 for (who, measure, _), cell in BOOK.cells.items() if who == slug and measure in SHOWN)
            self.assertEqual(html.count('<sup class="score-revised">'), changed, slug)
            listing = html.split("Figures NERC changed after printing them", 1)[1].split("</details>", 1)[0] if changed else ""
            self.assertEqual(listing.count("<li>"), changed, slug)

    def test_a_line_breaks_where_nercs_rows_changed(self):
        def paths(slug):
            return card(slug).split('aria-label="Share of active customers with a meter', 1)[1].split("</svg>", 1)[0].count("<path")
        self.assertEqual(paths("enugu"), 2)
        self.assertEqual(paths("abuja"), 1)
        self.assertIn("NERC’s rows changed in between, so no year-earlier figure is shown.", card("enugu"))
        self.assertNotIn("NERC’s rows changed", card("abuja"))

    def test_lines_in_one_measure_share_a_scale(self):
        for measure in scorecards.LINES:
            low, high = BOOK.scales[measure]
            ends = []
            for slug in scorecards.ELEVEN:
                svg = scorecards.spark(BOOK, slug, measure, low, high, "x")
                height = float(re.search(r'<circle class="score-dot" cx="[\d.]+" cy="([\d.]+)"', svg)[1])
                self.assertTrue(scorecards.EDGE <= height <= scorecards.HEIGHT - scorecards.EDGE, (slug, measure))
                ends.append((BOOK.value(slug, measure, BOOK.latest), height))
            ends.sort()
            self.assertEqual([height for _, height in ends], sorted((height for _, height in ends), reverse=True), measure)

    def test_every_point_of_a_line_names_its_quarter_and_figure(self):
        svg = scorecards.spark(BOOK, "abuja", "collection_efficiency_pct", *BOOK.scales["collection_efficiency_pct"], "Share of bills collected, by quarter")
        titles = re.findall(r"<title>(.*?)</title>", svg)
        self.assertEqual(titles, [f"{scorecards.short(quarter)}: {BOOK.cell('abuja', 'collection_efficiency_pct', quarter)['text']}%" for quarter in BOOK.quarters])
        self.assertIn('role="img" aria-label="Share of bills collected, by quarter. Jan–Mar 2025: ', svg)

    def test_quoted_words_are_nercs_own(self):
        said = " ".join(item["text"] for item in SOURCE["statements"])
        for slug in scorecards.ELEVEN:
            for quote in re.findall(r"“([^”]+)”", words(card(slug))):
                self.assertIn(quote, said, (slug, quote))

    def test_each_note_cites_the_page_of_its_statement(self):
        pages = {item["id"]: item for item in SOURCE["statements"]}
        urls = {report["quarter"]: report["url"] for report in SOURCE["reports"]}
        html = card("ibadan")
        for key in ("loss-formula", "billing-efficiency-definition", "billing-efficiency-basis", "billing-efficiency-vat", "active-customers", "complaints-2025-q3",
                    "complaints-2025-q4", "complaints-2026-q1", "complaints-2026-q2", "forum-role", "forum-received", "complaints-2026-q1-missing",
                    "remittance-dro"):
            item = pages[key]
            self.assertIn(f'href="{urls[item["report"]]}#page={item["pdf_page"]}"', html, key)
        self.assertIn(f'#page={pages["forum-jos"]["pdf_page"]}"', card("jos"))
        self.assertIn(f'#page={pages["forum-umuahia"]["pdf_page"]}"', card("enugu"))
        self.assertIn(f'#page={pages["forum-lagos"]["pdf_page"]}"', card("eko"))
        self.assertIn(f'#page={pages["complaints-lagos"]["pdf_page"]}"', card("ikeja"))

    def test_the_market_invoice_is_explained_in_nercs_terms(self):
        said = {item["id"]: item for item in SOURCE["statements"]}
        # The four sentences the note rests on sit on one page of the newest report.
        self.assertEqual({(said[key]["report"], said[key]["pdf_page"]) for key in ("remittance", "remittance-dro", "remittance-subsidy", "remittance-full")},
                         {(BOOK.latest, said["remittance-dro"]["pdf_page"])})
        for slug in scorecards.ELEVEN:
            text = words(card(slug))
            self.assertIn("the generators’ invoice NBET bills to a company is “based on what the allowed DisCo tariffs can cover”", text, slug)
            self.assertNotIn("older bills", text, slug)
            self.assertIn("NERC reports them company by company, not state by state.", text, slug)

    def test_complaint_coverage_names_the_states_a_company_supplies(self):
        self.assertIn("Among the states Abuja DisCo supplies in whole or in part, the third-quarter 2025 report names Kogi; "
                      "the fourth-quarter 2025 to second-quarter 2026 reports name Kogi, Nasarawa and Niger.", words(card("abuja")))
        self.assertIn("None of the states Kaduna DisCo supplies is on those lists.", words(card("kaduna")))
        states = {state["name"] for state in json.loads((DIST / "data/atlas-states.json").read_text(encoding="utf-8"))["states"]}
        for item in SOURCE["complaints_left_out"].values():
            self.assertTrue(set(item["states"]) <= states)

    def test_missing_complaint_counts_are_explained(self):
        self.assertIn("NERC said complaint data for Ibadan DisCo were not available for October to December 2025 and January to March 2026.", words(card("ibadan")))
        self.assertIn("NERC’s second-quarter 2026 report gives no complaint count for Eko DisCo. The last count it published was 40,882, for April to June 2025.", words(card("eko")))
        self.assertNotIn("were not available", words(card("abuja")))

    def test_the_aba_row_is_stated_as_printed(self):
        text = words(card("enugu"))
        self.assertIn("NERC’s metering tables gave Aba Power its own row until 30 September 2025, when the row showed 175,586 active customers.", text)
        self.assertIn("rose from 1,456,347 to 1,641,569 in the next quarter", text)
        for slug in scorecards.ELEVEN:
            if slug != "enugu":
                self.assertNotIn("Aba Power", card(slug), slug)

    def test_sources_list_every_table_behind_the_page(self):
        html = card("kano").split("The table and page behind each figure", 1)[1].split("</details>", 1)[0]
        used = {(cell["report"], cell["table"], cell["pdf_page"]) for (slug, measure, _), cell in BOOK.cells.items() if slug == "kano" and measure in SHOWN}
        urls = {report["quarter"]: report["url"] for report in SOURCE["reports"]}
        for report, table, number in used:
            self.assertRegex(html, re.escape(f'href="{urls[report]}#page={number}">{table}, printed page '))
        self.assertEqual(html.count("<a "), len(used))

    def test_the_directory_compares_all_eleven(self):
        html = (DIST / "distributors/index.html").read_text(encoding="utf-8").split('<section id="compare"', 1)[1].split("</section>", 1)[0]
        rows = re.findall(r'<tr(?: class=score-total)?><th scope="row">(.*?)</th>(.*?)</tr>', html, re.S)
        self.assertEqual([words(label) for label, _ in rows], [scorecards.LABELS[slug] for slug in scorecards.ELEVEN] + ["All eleven companies"])
        measures = ("metering_rate_pct", "collection_efficiency_pct", "energy_accounting_efficiency_pct", "market_remittance_performance_pct", "atcc_loss_pct", "atcc_loss_target_pct")
        for slug, (label, rest) in zip(scorecards.ELEVEN + ["all"], rows):
            self.assertEqual(cells(rest), [BOOK.cell(slug, measure, "2026-Q2")["text"] for measure in measures], slug)
            if slug != "all":
                self.assertIn(f'href="/distributors/{slug}.html"', label)
        self.assertEqual(html.count('class="score-line"'), 48)


if __name__ == "__main__":
    unittest.main()
