"""Protect location-specific complaint routes and the regulator/date distinction."""
import csv
import json
import sys
import unittest
from decimal import Decimal
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
DIST = ROOT / "dist"
sys.path.insert(0, str(ROOT / "atlas"))
from consumer_directory import order_status  # noqa: E402

REVIEW = json.loads((ROOT / "atlas/regulatory-review.json").read_text())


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
        self.assertEqual(by_name["Akwa Ibom"]["status"], "Transfer order in effect; completion due by 17 February 2027")
        self.assertIn("constitution", (DIST / "states/ogun.html").read_text())
        self.assertIn("Akwa Ibom", (DIST / "regulators.html").read_text())

    def test_akwa_ibom_gives_the_order_dates_as_printed(self):
        """Order NERC/2026/087 took effect on 18 August 2026. Its orders are lettered A to I, and I sets 17 February 2027."""
        item = REVIEW["state_regulators"]["akwa-ibom"]
        self.assertEqual((item["effective"], item["deadline"]), ("2026-08-18", "2027-02-17"))
        self.assertTrue(item["order"].endswith("#page=7"))
        profile = (DIST / "states/akwa-ibom.html").read_text()
        local = profile.split('<section id="your-electricity"')[1].split("</section>")[0]
        lookup = (DIST / "regulators.html").read_text()
        row = lookup.split('<tr id="akwa-ibom"')[1].split("</tr>")[0]
        panel = (DIST / "atlas.html").read_text().split('<template id="atlas-service-akwa-ibom">')[1].split("</template>")[0]
        generated = (DIST / "data/complaint-routes.mjs").read_text()
        self.assertNotIn("reglerservices", generated)
        routes = json.dumps(json.loads(generated.split("export default ", 1)[1].rstrip().rstrip(";"))["states"]["akwa-ibom"], ensure_ascii=False)
        for content in (local, row, panel, routes):
            self.assertIn("completion due by 17 February 2027", content)
            for wrong in ("8(f)", "February 2026", "inconsistent", "date unresolved", "reglerservices"):
                self.assertNotIn(wrong, content)
        for content in (local, lookup.split("<h2>How to read the dates</h2>")[1]):
            self.assertIn("took effect on 18 August 2026", content)
            self.assertIn("17 February 2027", content)
        self.assertNotIn("inconsistent", lookup)
        # The commission has no listed contact yet, so each route offers the federal forum offices.
        for content in (local.split("<h3>How to complain</h3>")[1], row, panel.split("How do I complain?")[1]):
            self.assertIn(REVIEW["sources"]["nerc_forums"], content)
            self.assertIn(item["contact_note"], content)

    def test_order_status_says_when_a_review_falls_after_the_deadline(self):
        item = {"deadline": "2027-02-17"}
        self.assertEqual(order_status(item, "2027-02-17"), "Transfer order in effect; completion due by 17 February 2027")
        self.assertEqual(order_status(item, "2027-02-18"), "Transfer order deadline of 17 February 2027 has passed; completion not confirmed")

    def test_state_licensed_companies_follow_the_nerc_table(self):
        """NERC Annual Report 2025, Table 10 names 19 companies across 15 states with their own regulator."""
        named = {key: item["licensees"] for key, item in REVIEW["state_regulators"].items() if item.get("licensees")}
        self.assertEqual(len(named), 15)
        self.assertEqual(sum(len(names) for names in named.values()), 19)
        self.assertEqual(named["lagos"], ["Excel Electricity Distribution Limited", "IE Energy Lagos Limited"])
        self.assertEqual(named["enugu"], ["Main Power Electricity Distribution Limited"])
        self.assertTrue({"gombe", "akwa-ibom"}.isdisjoint(named))
        source = REVIEW["sources"]["licensees"]
        atlas = (DIST / "atlas.html").read_text()
        lookup = (DIST / "regulators.html").read_text()
        exported = {r["jurisdiction"]: r for r in rows(DIST / "data/state-regulators.csv")}
        states = {s["id"]: s for s in json.loads((DIST / "data/atlas-states.json").read_text())["states"]}
        for key, names in named.items():
            profile = (DIST / "states" / (key + ".html")).read_text()
            supply = profile.split("<h3>Who supplies you?</h3>")[1].split("<h3>")[0]
            panel = atlas.split(f'<template id="atlas-service-{key}">')[1].split("</template>")[0].split("Who regulates my supply?")[0]
            for content in (supply, panel):
                self.assertIn(source, content, key)
                # The licensed names lead. The operating-area names follow under their own label.
                self.assertLess(content.index(names[0]), content.index("Named in NERC’s operating-area records"), key)
                for name in names:
                    self.assertIn("<strong>" + name + "</strong>", content, key)
            self.assertIn("State-licensed · " + " · ".join(names), lookup.split(f'<tr id="{key}"')[1].split("</tr>")[0])
            self.assertIn("use the contact on your bill", profile.split("<h3>How to complain</h3>")[1].split("<h3>")[0], key)
            self.assertEqual(exported[states[key]["name"]]["state_licensees"].split(" | "), names)
            self.assertEqual(exported[states[key]["name"]]["state_licensees_source"], source)
        for name in ("Gombe", "Akwa Ibom", "Kano", "Federal Capital Territory (Abuja)"):
            self.assertEqual((exported[name]["state_licensees"], exported[name]["state_licensees_source"]), ("", ""))
        self.assertNotIn("State-licensed ·", lookup.split('<tr id="kano"')[1].split("</tr>")[0])
        # Lagos carries its own regulator's statement about the older companies, on the profile and both distributor pages.
        statement = REVIEW["state_regulators"]["lagos"]["licensee_evidence"][0]
        self.assertIn("ceased to exist as distribution licensees", statement["text"])
        for file in ("states/lagos.html", "distributors/eko.html", "distributors/ikeja.html"):
            page = (DIST / file).read_text()
            self.assertIn(statement["text"], page, file)
            self.assertIn(statement["url"], page, file)
        enugu = (DIST / "distributors/enugu.html").read_text().split("State-licensed companies in these places")[1].split("<h2>")[0]
        for name in ("NewEra", "FirstPower", "Main Power", "Transpower"):
            self.assertIn(name, enugu)
        self.assertNotIn("State-licensed companies in these places", (DIST / "distributors/kano.html").read_text())

    def test_supplier_links_lead_to_contact_or_complaint_pages(self):
        companies = REVIEW["distributors"]
        self.assertEqual(len(companies), 11)
        for name, company in companies.items():
            self.assertRegex(company["contact"], r"^https://[a-z0-9.-]+/", name)
            for wrong in ("career", "faq"):
                self.assertNotIn(wrong, company["contact"].lower(), name)
        self.assertEqual(companies["Enugu"]["contact"], "https://enugudisco.com/index.php/contact-us/eedc-customer-complaint")
        self.assertEqual(companies["Jos"]["contact"], "https://jedplc.com/contact-us.php")
        # The www host of Port Harcourt DisCo refuses secure connections. The bare domain answers.
        self.assertEqual(companies["Port Harcourt"]["contact"], "https://phed.com.ng/contact/")
        caution = companies["Port Harcourt"]["contact_note"]
        self.assertIn("0700 2255 7433", caution)
        atlas = (DIST / "atlas.html").read_text()
        served = [s["id"] for s in json.loads((DIST / "data/atlas-states.json").read_text())["states"] if "Port Harcourt DisCo" in s["distributors"]]
        self.assertEqual(sorted(served), ["akwa-ibom", "bayelsa", "cross-river", "rivers"])
        pages = ["distributors/port-harcourt.html", "regulators.html"] + ["states/" + key + ".html" for key in served]
        for file in pages:
            page = (DIST / file).read_text()
            self.assertIn(caution, page, file)
            self.assertNotIn("www.phed.com.ng", page, file)
        for key in served:
            self.assertIn(caution, atlas.split(f'<template id="atlas-service-{key}">')[1].split("</template>")[0], key)
        self.assertNotIn(caution, (DIST / "states/kano.html").read_text())

    def test_ogun_places_both_dated_sources_with_escalation(self):
        notices = json.loads((ROOT / "atlas/regulatory-review.json").read_text())["state_regulators"]["ogun"]["complaint_evidence"]
        profile = (DIST / "states/ogun.html").read_text().split("<h3>How to complain</h3>")[1].split("<h3>")[0]
        lookup = (DIST / "regulators.html").read_text().split('<tr id="ogun"')[1].split("</tr>")[0]
        panel = (DIST / "atlas.html").read_text().split('<template id="atlas-service-ogun">')[1].split("</template>")[0].split("How do I complain?")[1]
        self.assertEqual(len(notices), 2)
        for content in (profile, lookup, panel):
            self.assertIn("supplier on your bill", content)
            self.assertLess(content.index("supplier on your bill"), content.index("2 November 2026"))
            self.assertLess(content.index("2 November 2026"), content.index("1 December 2026"))
            for notice in notices:
                self.assertIn(notice["text"], content)
                self.assertIn(notice["url"], content)
        exported = next(row for row in rows(DIST / "data/state-regulators.csv") if row["jurisdiction"] == "Ogun")
        self.assertEqual(exported["transfer_date"], "2025-06-23")
        self.assertEqual(exported["complaint_guidance_sources"].split(" | "), [n["url"] for n in notices])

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
