"""Keep the pages that help readers follow and reuse PowerLens in step with the files they describe."""
import csv
import json
import re
import sys
import tempfile
import unittest
from html import unescape
from pathlib import Path
from unittest import mock
from xml.etree import ElementTree as ET

ROOT = Path(__file__).resolve().parents[1]
DIST = ROOT / "dist"
sys.path.insert(0, str(ROOT / "scripts"))
sys.path.insert(0, str(ROOT / "atlas"))
import reader_feeds  # noqa: E402
import reuse_pages  # noqa: E402
import scorecards  # noqa: E402

DICTIONARY = json.loads((ROOT / "research/data-dictionary.json").read_text(encoding="utf-8"))["datasets"]
ENTRIES = {entry["file"]: entry for entry in DICTIONARY}
ATOM = "{http://www.w3.org/2005/Atom}"
STAMP = re.compile(r"\d{4}-\d\d-\d\dT\d\d:\d\d:\d\dZ")


def header(name):
    with (DIST / "data" / name).open(encoding="utf-8-sig", newline="") as stream:
        return next(csv.reader(stream))


def local(path):
    """The file in dist that serves a site path."""
    path = path.split("#", 1)[0]
    return DIST / (path.lstrip("/") + "index.html" if path.endswith("/") else path.lstrip("/"))


def words(html):
    return unescape(re.sub(r"<[^>]+>", "", html))


class Dictionary(unittest.TestCase):
    def test_every_download_is_described_column_for_column(self):
        downloads = sorted(path.name for path in (DIST / "data").glob("*.csv"))
        self.assertEqual(sorted(ENTRIES), downloads)
        self.assertEqual(len(ENTRIES), len(DICTIONARY), "A file is described twice")
        for name, entry in ENTRIES.items():
            self.assertEqual([column for column, _ in entry["columns"]], header(name), name)

    def test_each_description_is_complete(self):
        for name, entry in ENTRIES.items():
            for key in ("title", "summary", "row", "coverage", "page"):
                self.assertTrue(entry[key].strip(), (name, key))
            self.assertTrue(local(entry["page"]).is_file(), (name, entry["page"]))
            for column, meaning in entry["columns"]:
                self.assertTrue(meaning.strip().endswith("."), (name, column))
            for label, url in entry["sources"]:
                self.assertTrue(label.strip() and (url.startswith("https://") or local(url).is_file()), (name, url))

    def test_no_source_address_is_a_guess(self):
        # Every outside address in the dictionary is one a research file or a published page already records.
        known = (ROOT / "research/disco-quarterly.json").read_text(encoding="utf-8") + (ROOT / "research/energy-caps.json").read_text(encoding="utf-8")
        for name in ("disco-quarterly.csv", "energy-caps.csv"):
            for _, url in ENTRIES[name]["sources"]:
                self.assertIn('"' + url + '"', known, (name, url))

    def test_the_quarterly_download_names_the_reports_that_were_read(self):
        source = json.loads((ROOT / "research/disco-quarterly.json").read_text(encoding="utf-8"))
        self.assertEqual([url for _, url in ENTRIES["disco-quarterly.csv"]["sources"]], [report["url"] for report in source["reports"]])

    def test_every_measure_code_is_explained(self):
        codes = ENTRIES["disco-quarterly.csv"]["codes"]
        self.assertEqual(codes["column"], "measure")
        self.assertEqual([code for code, _ in codes["values"]], list(scorecards.MEASURES))
        with (DIST / "data/disco-quarterly.csv").open(encoding="utf-8-sig", newline="") as stream:
            rows = list(csv.DictReader(stream))
        self.assertEqual({row["measure"] for row in rows}, set(scorecards.MEASURES))
        units = {row["unit"] for row in rows}
        told = next(meaning for column, meaning in ENTRIES["disco-quarterly.csv"]["columns"] if column == "unit")
        for unit in units:
            self.assertIn(unit, told)

    def test_the_page_lists_every_download(self):
        html = (DIST / "data-dictionary.html").read_text(encoding="utf-8")
        for name, entry in ENTRIES.items():
            anchor = name.removesuffix(".csv")
            self.assertIn(f'<section id="{anchor}">', html, name)
            section = html.split(f'<section id="{anchor}">', 1)[1].split("</section>", 1)[0].replace("<wbr>", "")
            self.assertIn(f'<a download href="/data/{name}">', section)
            with (DIST / "data" / name).open(encoding="utf-8-sig", newline="") as stream:
                count = sum(1 for _ in csv.reader(stream)) - 1
            self.assertIn(f"{count:,} rows", section, name)
            for column, meaning in entry["columns"]:
                self.assertIn(f"<code>{column}</code>", section, (name, column))
                self.assertIn(meaning, words(section), (name, column))
            for code, meaning in entry.get("codes", {}).get("values", []):
                self.assertIn(f"<code>{code}</code>", section, (name, code))

    def test_dataset_labels_for_search_engines_parse(self):
        html = (DIST / "data-dictionary.html").read_text(encoding="utf-8")
        found = re.search(r'<script type="application/ld\+json">(.*?)</script>', html, re.S)
        graph = json.loads(found[1].replace("<\\/", "</"))["@graph"]
        origin = reader_feeds.site_origin()
        self.assertEqual([item["distribution"][0]["contentUrl"] for item in graph], [origin + "/data/" + entry["file"] for entry in DICTIONARY])
        chosen = reuse_pages.licence()
        for item, entry in zip(graph, DICTIONARY):
            self.assertEqual(item["@type"], "Dataset")
            self.assertEqual(item["name"], entry["title"])
            self.assertEqual(item["variableMeasured"], [column for column, _ in entry["columns"]])
            self.assertEqual(item.get("license"), chosen["url"] if chosen else None)
            self.assertEqual(item.get("isBasedOn", []), [url for _, url in entry["sources"] if url.startswith("https://")])


class Feeds(unittest.TestCase):
    def read(self, key):
        path = reader_feeds.FEEDS[key][0]
        root = ET.parse(DIST / path.lstrip("/")).getroot()
        self.assertEqual(root.tag, ATOM + "feed")
        return path, root

    def test_each_feed_is_a_well_formed_atom_feed(self):
        origin = reader_feeds.site_origin()
        for key in ("changes", "promises"):
            path, root = self.read(key)
            self.assertEqual(root.findtext(ATOM + "id"), origin + path)
            links = {link.get("rel"): link.get("href") for link in root.findall(ATOM + "link")}
            self.assertEqual(links["self"], origin + path)
            self.assertEqual(links["alternate"], origin + reader_feeds.FEEDS[key][3])
            self.assertTrue(local(reader_feeds.FEEDS[key][3]).is_file())
            self.assertRegex(root.findtext(ATOM + "updated"), STAMP)
            entries = root.findall(ATOM + "entry")
            self.assertGreater(len(entries), 0, key)
            ids = [entry.findtext(ATOM + "id") for entry in entries]
            self.assertEqual(len(set(ids)), len(ids), key)
            for entry in entries:
                self.assertTrue(entry.findtext(ATOM + "title").strip() and entry.findtext(ATOM + "summary").strip())
                self.assertRegex(entry.findtext(ATOM + "updated"), STAMP)
                href = entry.find(ATOM + "link").get("href")
                self.assertTrue(href.startswith(origin + "/"), href)
                self.assertTrue(local(href[len(origin):]).is_file(), href)
            stamps = [entry.findtext(ATOM + "updated") for entry in entries]
            self.assertEqual(stamps, sorted(stamps, reverse=True), key + ": newest entry first")

    def test_the_changes_feed_follows_the_edition_history(self):
        editions = json.loads((ROOT / "release/edition-history.json").read_text(encoding="utf-8"))["editions"]
        _, root = self.read("changes")
        entries = root.findall(ATOM + "entry")
        self.assertEqual([entry.findtext(ATOM + "title") for entry in entries], ["Edition " + str(row["edition"]) for row in editions])
        self.assertEqual(root.findtext(ATOM + "updated"), editions[0]["sourceRevisionAt"])
        page = (DIST / "changes.html").read_text(encoding="utf-8")
        for entry in entries:
            self.assertIn('id="' + entry.findtext(ATOM + "id").split("#", 1)[1] + '"', page)

    def test_feeds_state_the_licence_on_file(self):
        chosen = reuse_pages.licence()
        for key in ("changes", "promises"):
            _, root = self.read(key)
            links = [link.get("href") for link in root.findall(ATOM + "link") if link.get("rel") == "license"]
            if chosen:
                self.assertEqual(links, [chosen["url"]], key)
                self.assertIn(chosen["short"], root.findtext(ATOM + "rights"), key)
            else:
                self.assertEqual((links, root.findtext(ATOM + "rights")), ([], None), key)
        origin = reader_feeds.site_origin()
        bare = reader_feeds.changes(origin)
        self.assertIsNone(bare.find(ATOM + "rights"))
        named = reader_feeds.changes(origin, dict(name="Example Licence", short="EX 1.0", url="https://example.org/licence", summary="Reuse with credit."))
        self.assertEqual(named.findtext(ATOM + "rights"), "PowerLens Nigeria text, published under the Example Licence licence (EX 1.0).")

    def test_pages_announce_their_feeds(self):
        for route, keys in (("index.html", ("changes", "promises")), ("changes.html", ("changes",)), ("monitor-ledger.html", ("promises",)),
                            ("follow.html", ("changes", "promises", "corrections"))):
            head = (DIST / route).read_text(encoding="utf-8").split("</head>", 1)[0]
            for key in keys:
                self.assertIn(f'<link rel="alternate" type="application/atom+xml" title="{reader_feeds.FEEDS[key][1]}" href="{reader_feeds.FEEDS[key][0]}">', unescape(head), (route, key))


class Follow(unittest.TestCase):
    def test_the_page_names_each_feed_and_download(self):
        html = (DIST / "follow.html").read_text(encoding="utf-8")
        for key, (path, *_rest) in reader_feeds.FEEDS.items():
            self.assertIn(f'href="{path}"', html, key)
            if key != "corrections":     # the Worker serves that one from the editorial queue
                self.assertTrue(local(path).is_file(), path)
        self.assertIn(f'href="{reuse_pages.PODCAST[0]}"', html)
        self.assertTrue(local(reuse_pages.PODCAST[0]).is_file())
        for name in ENTRIES:
            self.assertIn(f'href="/data-dictionary.html#{name.removesuffix(".csv")}"', html, name)

    def test_pages_state_the_licence_on_file(self):
        statement = reuse_pages.licence_statement()
        for route in ("follow.html", "data-dictionary.html"):
            self.assertIn(statement, (DIST / route).read_text(encoding="utf-8"), route)

    def test_no_licence_is_claimed_until_one_is_chosen(self):
        with tempfile.TemporaryDirectory() as folder:
            (Path(folder) / "release").mkdir()
            target = Path(folder) / "release/licence.json"
            with mock.patch.object(reuse_pages, "ROOT", Path(folder)):
                target.write_text(json.dumps(dict(name="", short="", url="", summary="")))
                self.assertIsNone(reuse_pages.licence())
                self.assertIn("has yet to be published", reuse_pages.licence_statement())
                self.assertNotIn('rel="license"', reuse_pages.licence_statement())
                target.write_text(json.dumps(dict(name="Example Licence", short="", url="", summary="")))
                with self.assertRaises(ValueError):
                    reuse_pages.licence()
                target.write_text(json.dumps(dict(name="Example Licence", short="EX 1.0", url="http://example.org/licence", summary="Reuse with credit.")))
                with self.assertRaises(ValueError):
                    reuse_pages.licence()
                target.write_text(json.dumps(dict(name="Example Licence", short="EX 1.0", url="https://example.org/licence", summary="Reuse with credit.")))
                statement = reuse_pages.licence_statement()
                self.assertIn('<a rel="license" href="https://example.org/licence">Example Licence</a>', statement)
                self.assertIn("use the terms supplied by that publisher", statement)


if __name__ == "__main__":
    unittest.main()
