"""Check NERC's latest quarterly report and stage a private source-review draft."""
import argparse
import datetime as dt
import hashlib
import os
import re
import urllib.request
from html.parser import HTMLParser
from pathlib import Path
from urllib.parse import urljoin, urlsplit

from store import Problem, authenticate, connect, current_rev, initialize, now, submit

INDEX = "https://nerc.gov.ng/resource-category/nerc-reports/"
SOURCE = "NERC quarterly finance reports"
ORDINALS = ("first", "second", "third", "fourth")


def official_url(url):
    parsed = urlsplit(url)
    if parsed.scheme != "https" or parsed.netloc != "nerc.gov.ng":
        raise Problem("The report link has moved outside its official source.")
    return url


class OfficialRedirects(urllib.request.HTTPRedirectHandler):
    def redirect_request(self, req, fp, code, msg, headers, target):
        official_url(target)
        return super().redirect_request(req, fp, code, msg, headers, target)


class QuarterlyIndex(HTMLParser):
    def __init__(self):
        super().__init__()
        self.heading = None
        self.period = None
        self.reports = {}

    def handle_starttag(self, tag, attrs):
        if re.fullmatch("h[1-6]", tag):
            self.heading = []
            self.period = None
        if tag == "a" and self.period:
            url = urljoin(INDEX, dict(attrs).get("href", ""))
            if urlsplit(url).path.lower().endswith(".pdf"):
                self.reports.setdefault(self.period, official_url(url))

    def handle_data(self, text):
        if self.heading is not None:
            self.heading.append(text)

    def handle_endtag(self, tag):
        if re.fullmatch("h[1-6]", tag) and self.heading is not None:
            title = " ".join(" ".join(self.heading).split())
            match = re.fullmatch(r"(?:NERC\s+)?(first|second|third|fourth) quarter (20\d\d) report", title, re.I)
            if match:
                self.period = (int(match[2]), ORDINALS.index(match[1].lower()) + 1)
            self.heading = None


def fetch(url, limit):
    req = urllib.request.Request(official_url(url), headers={"User-Agent": "PowerLens source review/1"})
    with urllib.request.build_opener(OfficialRedirects()).open(req, timeout=20) as response:
        content = response.read(limit + 1)
    if len(content) > limit:
        raise Problem("The source file exceeds the configured check size.")
    return content


def latest_report(fetcher):
    index = QuarterlyIndex()
    index.feed(fetcher(INDEX, 2_000_000).decode("utf-8"))
    if not index.reports:
        raise Problem("The report index has no identifiable quarterly PDF.")
    year, quarter = max(index.reports)
    url = index.reports[(year, quarter)]
    return year, quarter, url, fetcher(url, 16_000_000)


def local_report(file, period, url):
    match = re.fullmatch(r"(20\d\d)-Q([1-4])", period)
    official_url(url)
    if not match or not urlsplit(url).path.lower().endswith(".pdf"):
        raise Problem("Supply a quarter such as 2026-Q2 and its official PDF address.")
    with file.open("rb") as source:
        content = source.read(16_000_001)
    if len(content) > 16_000_000:
        raise Problem("The report exceeds the configured check size.")
    return int(match[1]), int(match[2]), url, content


def check(db, user, fetcher=fetch, snapshot=None):
    if user["role"] not in ("admin", "data_manager"):
        raise Problem("A data manager must run source checks.", 403)
    try:
        year, quarter, url, pdf = local_report(*snapshot) if snapshot else latest_report(fetcher)
        period = f"{year}-Q{quarter}"
        if not pdf.startswith(b"%PDF-") or b"%%EOF" not in pdf[-8192:]:
            raise Problem("The report download is incomplete.")
        digest = hashlib.sha256(pdf).hexdigest()
        receipt = f"{period} {digest} {url}"
        db.execute("BEGIN IMMEDIATE")
        last = db.execute("SELECT message FROM sync_runs WHERE source=? AND ok=1 ORDER BY rowid DESC LIMIT 1", (SOURCE,)).fetchone()
        if last and last[0].split()[0] > period:
            raise Problem("The latest listed quarter predates the last source check.")
        queued = 0
        if not last or last[0] != receipt:
            today = dt.datetime.now(dt.timezone.utc).date()
            record_id = f"nerc-quarterly-source-{year}-q{quarter}"
            draft = {
                "id": record_id, "kind": "research", "title": f"NERC quarterly report, Q{quarter} {year}",
                "summary": "Source check for the PowerLens quarterly electricity finance brief.",
                "body": "Open the linked original and verify the document and edition against the fingerprint below. Inspect energy, customer accounts, remittances and tariff support before publishing revised figures. Document fingerprint (SHA-256): " + digest,
                "area": "Nigeria", "scope": "national", "sourceTitle": "Nigerian Electricity Regulatory Commission",
                "sourceUrl": url, "reportingPeriod": period, "observedAt": today.isoformat(),
                "reviewAfter": (today + dt.timedelta(days=90)).isoformat(), "classification": "Verified official data",
                "licence": "Publisher retains report rights. Link to the official report.",
                "data": {"fileUrl": url},
            }
            queued = int(submit(db, user, draft, current_rev(db, record_id))[1])
        db.execute("INSERT INTO sync_runs(source,checked_at,ok,queued,message) VALUES(?,?,1,?,?)", (SOURCE, now(), queued, receipt))
        db.commit()
        return queued
    except Exception as error:
        db.rollback()
        message = str(error) if isinstance(error, Problem) else type(error).__name__
        db.execute("INSERT INTO sync_runs(source,checked_at,ok,queued,message) VALUES(?,?,0,0,?)", (SOURCE, now(), message[:250]))
        db.commit()
        raise Problem("Quarterly source check failed: " + message) from error


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--db", default=os.environ.get("POWERLENS_DB", "private/editorial.sqlite"))
    parser.add_argument("--token-file", type=Path, required=True)
    parser.add_argument("--file", type=Path, help="A copy downloaded from the official PDF address")
    parser.add_argument("--quarter", help="Reporting quarter of the downloaded file, e.g. 2026-Q2")
    parser.add_argument("--source-url", help="Official NERC URL for the downloaded PDF")
    args = parser.parse_args()
    snapshot = (args.file, args.quarter, args.source_url)
    if any(snapshot) and not all(snapshot):
        parser.error("Supply --file, --quarter and --source-url together.")
    initialize(args.db)
    with connect(args.db) as db:
        user = authenticate(db, args.token_file.read_text().strip())
        print(f"{check(db, user, snapshot=snapshot if args.file else None)} source-review draft(s) queued.")
