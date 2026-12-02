"""Check that the History edition can be used directly from saved HTML."""
import csv
import json
from html.parser import HTMLParser
from pathlib import Path
from urllib.parse import urlsplit

DIST = Path(__file__).resolve().parents[1] / "dist"


class Page(HTMLParser):
    def __init__(self, path):
        super().__init__()
        self.links = []
        self.ids = set()
        self.text = []
        self.feed(path.read_text())

    def handle_starttag(self, tag, attrs):
        fields = dict(attrs)
        if "id" in fields:
            assert fields["id"] not in self.ids, ("repeated anchor", fields["id"])
            self.ids.add(fields["id"])
        if tag == "a" and fields.get("href"):
            self.links.append(fields["href"])

    def handle_data(self, text):
        self.text.append(text)


def main():
    data = json.loads((DIST / "data/history-records.json").read_text())
    hub = Page(DIST / "history.html")
    project = data["projects"][0]
    trail = Page(DIST / project["url"].lstrip("/"))
    tracks = {"Policy", "Finance", "Infrastructure", "Service"}
    chapters = data["chapters"]
    assert len(chapters) == 5 and {"controls", "results"} <= hub.ids
    assert project["url"] in hub.links
    pages = {}
    with (DIST / "data/wdi-access.csv").open() as f:
        observations = {int(row["year"]): float(row["value"]) for row in csv.DictReader(f)}
    for chapter in chapters:
        path = chapter["url"]
        page = Page(DIST / path.lstrip("/"))
        pages[path] = page
        assert path in hub.links and path in trail.links
        assert all(c["url"] in page.links for c in chapters)
        assert {r["track"] for r in chapter["records"]} == tracks
        for rec in chapter["records"]:
            assert rec["id"] in page.ids and rec["url"] in hub.links
            source = data["sources"][rec["source"]]
            assert source["url"] in page.links and source["date"] and rec["scope"]
        assert all(f"{observations[year]:.1f}%" in " ".join(page.text)
                   for year in range(chapter["years"][0], chapter["years"][1]+1))
    for stage in project["stages"]:
        path = "/history/" + stage["chapter"] + ".html"
        url = path + "#" + stage["record"]
        assert url in trail.links and project["url"] in pages[path].links
        assert stage["record"] in pages[path].ids
    for key in ("zungeru-contract", "zungeru-concession", "zungeru-grid"):
        record = next(r for ch in chapters for r in ch["records"] if r["id"] == key)
        for page in (trail, hub):
            assert "select-" + key in page.ids
            anchor = "milestone-" + key
            assert anchor in page.ids and "#" + anchor in page.links
            assert data["sources"][record["source"]]["url"] in page.links
            assert record["body"] in page.text
    for page in (hub, trail, *pages.values()):
        for link in page.links:
            parsed = urlsplit(link)
            if parsed.path in pages and parsed.fragment:
                assert parsed.fragment in pages[parsed.path].ids
    assert len({s["chapter"] for s in project["stages"]}) == 3
    print("History checked: five chapters, four evidence tracks, annual access values, and three administrations in the Zungeru record.")


if __name__ == "__main__":
    main()
