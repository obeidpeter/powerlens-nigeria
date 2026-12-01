"""Imports into the review queue. Every source change requires editorial approval."""

import csv
import datetime as dt
import io
import json
import urllib.request
import xml.etree.ElementTree as ET
import zipfile
from pathlib import Path

from store import Problem, current_rev, now, submit, valid_date

SOURCE = "World Bank electricity access (Nigeria)"
INDICATOR = "EG.ELC.ACCS.ZS"
ENDPOINT = (
    "https://api.worldbank.org/v2/country/NGA/indicator/"
    + INDICATOR
    + "?format=json&per_page=100"
)
SOURCE_URL = "https://data.worldbank.org/indicator/" + INDICATOR + "?locations=NG"
MAX = 4000000
FIELDS = (
    "id",
    "kind",
    "title",
    "summary",
    "body",
    "scope",
    "area",
    "sourceTitle",
    "sourceUrl",
    "reportingPeriod",
    "observedAt",
    "reviewAfter",
    "classification",
    "licence",
    "data",
    "base",
)
N = {"s": "http://schemas.openxmlformats.org/spreadsheetml/2006/main"}


def source_records(response):
    if (
        not isinstance(response, list)
        or len(response) != 2
        or not isinstance(response[0], dict)
        or not isinstance(response[1], list)
        or not response[1]
    ):
        raise Problem("Upstream response has no usable records.")
    if response[0].get("pages") != 1 or int(response[0].get("total", -1)) != len(
        response[1]
    ):
        raise Problem("Upstream API returned an incomplete page.")
    observed = valid_date(response[0].get("lastupdated"))
    review = (observed + dt.timedelta(days=455)).isoformat()
    seen = set()
    for row in response[1]:
        if (
            not isinstance(row, dict)
            or row.get("countryiso3code") != "NGA"
            or row.get("indicator", {}).get("id") != INDICATOR
        ):
            raise Problem("Mixed geography or indicator in source response.")
        year = row.get("date", "")
        if (
            type(year) != str
            or not year.isdigit()
            or len(year) != 4
            or year in seen
            or int(year) > observed.year
        ):
            raise Problem("Check source year or duplicate observations.")
        seen.add(year)
        if row.get("value") is None:
            continue
        yield {
            "id": "wb-ng-access-" + year,
            "kind": "indicator",
            "title": "Electricity access in Nigeria, " + year,
            "summary": "Share of Nigeria’s population with access to electricity. This indicator covers grid and eligible off-grid sources.",
            "body": "Read this alongside service hours and affordability. A connection can provide intermittent or expensive supply.",
            "scope": "national",
            "area": "Nigeria",
            "sourceTitle": SOURCE,
            "sourceUrl": SOURCE_URL,
            "reportingPeriod": year,
            "observedAt": observed.isoformat(),
            "reviewAfter": review,
            "classification": "Verified official data",
            "licence": "World Bank WDI / SDG 7.1.1 electrification dataset, CC BY 4.0.",
            "data": {
                "value": row["value"],
                "unit": "%",
                "definition": "Population with electricity access divided by total population. SDG 7.1.1 estimates use surveys, censuses and modelling.",
                "limitation": "National coverage. The indicator does not measure continuity, supply hours or affordability.",
            },
        }


class FixedOriginRedirect(urllib.request.HTTPRedirectHandler):
    def redirect_request(self, req, fp, code, msg, headers, newurl):
        from urllib.parse import urlsplit

        target = urlsplit(newurl)
        if target.scheme != "https" or target.netloc != "api.worldbank.org":
            raise Problem("Upstream redirect requires review.")
        return super().redirect_request(req, fp, code, msg, headers, newurl)


def fetch_wb():
    req = urllib.request.Request(
        ENDPOINT,
        headers={
            "Accept": "application/json",
            "User-Agent": "PowerLens editorial intake/1",
        },
    )
    with urllib.request.build_opener(FixedOriginRedirect()).open(
        req, timeout=20
    ) as res:
        content = res.read(MAX + 1)
        if len(content) > MAX:
            raise Problem("Source response exceeds the import limit.")
        return json.loads(content)


def wb_sync(db, user, fetcher=fetch_wb):
    if user["role"] not in ("data_manager", "admin"):
        raise Problem("A data manager must run automated imports.", 403)
    try:
        rows = list(source_records(fetcher()))
        if not rows:
            raise Problem("No non-null observations were available.")
        db.execute("BEGIN IMMEDIATE")
        added = sum(submit(db, user, r, current_rev(db, r["id"]))[1] for r in rows)
        db.execute(
            "INSERT INTO sync_runs(source,checked_at,ok,queued,message) VALUES(?,?,1,?,?)",
            (SOURCE, now(), added, f"{len(rows)} rows checked"),
        )
        db.commit()
        return added
    except Exception as e:
        db.rollback()
        msg = str(e) if isinstance(e, Problem) else type(e).__name__
        db.execute(
            "INSERT INTO sync_runs(source,checked_at,ok,queued,message) VALUES(?,?,0,0,?)",
            (SOURCE, now(), msg[:250]),
        )
        db.commit()
        raise Problem("Source check failed: " + msg, 502) from e


def xlsx_rows(contents):
    # Read a values-only worksheet without evaluating formulas, links, macros or styles.
    import re

    try:
        z = zipfile.ZipFile(io.BytesIO(contents))
    except zipfile.BadZipFile:
        raise Problem("Invalid XLSX archive.")
    with z:
        if (
            len(z.infolist()) > 300
            or sum(f.file_size for f in z.infolist()) > 10_000_000
        ):
            raise Problem("Workbook is too large.")
        sheets = [
            n for n in z.namelist() if re.fullmatch(r"xl/worksheets/sheet\d+\.xml", n)
        ]
        if len(sheets) != 1:
            raise Problem("Use one values-only worksheet.")

        def xml(path):
            raw = z.read(path)
            if b"<!" in raw:
                raise Problem(
                    "XML declarations with external content are not supported."
                )
            try:
                return ET.fromstring(raw)
            except ET.ParseError:
                raise Problem("Invalid workbook XML.")

        shared = (
            [
                "".join(v.itertext())
                for v in xml("xl/sharedStrings.xml").findall("s:si", N)
            ]
            if "xl/sharedStrings.xml" in z.namelist()
            else []
        )
        rows = []
        for row in xml(sheets[0]).findall(".//s:sheetData/s:row", N):
            values = []
            for cell in row.findall("s:c", N):
                if cell.find("s:f", N) is not None:
                    raise Problem("Paste values before import.")
                addr = re.fullmatch(r"([A-Z]{1,3})[1-9]\d*", cell.get("r", ""))
                if not addr:
                    raise Problem("Unexpected cell address.")
                index = 0
                for c in addr[1]:
                    index = index * 26 + ord(c) - 64
                if index > len(FIELDS) or index <= len(values):
                    raise Problem("Check workbook columns.")
                val = cell.findtext("s:v", "", N)
                if cell.get("t") == "s":
                    try:
                        idx = int(val)
                        if idx < 0:
                            raise ValueError()
                        val = shared[idx]
                    except (ValueError, IndexError):
                        raise Problem("Invalid workbook string index.")
                if cell.get("t") == "inlineStr":
                    val = "".join(t.text or "" for t in cell.findall(".//s:t", N))
                values += [""] * (index - len(values) - 1) + [val]
            if any(values):
                rows.append(values)
        return rows


def import_table(db, user, name, content):
    if len(content) > MAX:
        raise Problem("Import limit is 4 MB.")
    suffix = Path(name).suffix.lower()
    try:
        if suffix == ".xlsx":
            rows = xlsx_rows(content)
        elif suffix in (".csv", ".tsv"):
            rows = list(
                csv.reader(
                    io.StringIO(content.decode("utf-8-sig")),
                    delimiter="\t" if suffix == ".tsv" else ",",
                    strict=True,
                )
            )
        else:
            raise Problem("Use a CSV, TSV or XLSX file.")
    except (UnicodeDecodeError, csv.Error, zipfile.BadZipFile):
        raise Problem("Invalid spreadsheet encoding or quoting.")
    if len(rows) < 2 or len(rows) > 1001:
        raise Problem("Import 1–1,000 records.")
    headers = rows[0]
    if len(set(headers)) != len(headers) or set(headers) != set(FIELDS):
        raise Problem("Use the columns in the import template.")
    count = 0
    seen = set()
    for line, row in enumerate(rows[1:], 2):
        try:
            if len(row) > len(headers):
                raise Problem("Too many cells.")
            obj = dict(zip(headers, row + [""] * (len(headers) - len(row))))
            obj["data"] = json.loads(obj["data"] or "{}")
            base = int(obj.pop("base"))
            if obj["id"] in seen:
                raise Problem("Duplicate record ID in this batch.")
            seen.add(obj["id"])
            count += submit(db, user, obj, base)[1]
        except (ValueError, Problem) as e:
            raise Problem(f"Row {line}: {e}") from e
    return count
