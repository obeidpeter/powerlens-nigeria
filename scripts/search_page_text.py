"""Add the text readers see on indexable pages to the existing catalogue before compression."""
import json
from html.parser import HTMLParser
from pathlib import Path

DIST = Path(__file__).resolve().parents[1] / "dist"


class PageText(HTMLParser):
    def __init__(self):
        super().__init__()
        self.title = []
        self.heading = []
        self.description = ""
        self.indexable = True
        self.field = None
        self.in_main = False

    def handle_starttag(self, tag, attrs):
        a = dict(attrs)
        if tag == "main":
            self.in_main = True
        if tag == "title":
            self.field = self.title
        if tag == "h1" and self.in_main and not self.heading:
            self.field = self.heading
        if tag == "meta":
            name = a.get("name", "").lower()
            value = a.get("content", "")
            if name == "description":
                self.description = value.strip()
            if a.get("http-equiv", "").lower() == "refresh" or (name in {"robots", "googlebot"} and "noindex" in value.lower()):
                self.indexable = False

    def handle_endtag(self, tag):
        if tag in {"title", "h1"}:
            self.field = None
        if tag == "main":
            self.in_main = False

    def handle_data(self, data):
        if self.field is not None:
            self.field.append(data)


def add_pages(dist=DIST):
    index = dist / "data/catalogue.json"
    catalogue = json.loads(index.read_text())
    records = [r for r in catalogue["records"] if not r.get("pageOnly")]
    indexed = {r["url"]: r for r in records}
    for file in sorted(dist.rglob("*.html")):
        page = PageText()
        page.feed(file.read_text())
        headline = " ".join("".join(page.heading).split())
        if not page.indexable or not headline:
            continue
        path = "/" + file.relative_to(dist).as_posix()
        if path.endswith("/index.html"):
            path = path[:-len("index.html")]
        record = indexed.get(path)
        if record is None:
            project = path.startswith(("/about/building", "/reports/institution-", "/reports/product-", "/reports/release-"))
            record = {"url": path, "title": headline, "description": page.description,
                      "type": "Published page", "topic": "Publication information" if project else "Electricity guide",
                      "collection": "Project materials" if project else "Electricity evidence",
                      "organisation": "PowerLens Nigeria", "geography": "Nigeria", "pageOnly": True}
            records.append(record)
        record["headline"] = headline
        page_title = " ".join("".join(page.title).split()).split(" | ")[0]
        for key, value in (("pageTitle", page_title), ("pageSummary", page.description)):
            if value and value not in (headline, record["title"], record.get("description")):
                record[key] = value
            else:
                record.pop(key, None)
    catalogue["records"] = records
    encoded = json.dumps(catalogue, ensure_ascii=False, separators=(",", ":"))
    if index.read_text() != encoded:
        index.write_text(encoded, encoding='utf-8', newline='\n')


if __name__ == "__main__":
    add_pages()
