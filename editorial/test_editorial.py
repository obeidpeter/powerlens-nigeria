import contextlib
import csv
import datetime as dt
import io
import json
import math
import sqlite3
import tempfile
import threading
import unittest
import xml.etree.ElementTree as ET
import zipfile
from pathlib import Path
from urllib import error, request

from intake import FIELDS, INDICATOR, SOURCE, import_table, wb_sync, xlsx_rows
from release import export
from receiver import make_receiver
from server import Limit, make_server
from store import (
    Problem,
    authenticate,
    close_correction,
    configure_account,
    connect,
    current_rev,
    initialize,
    normalize,
    put_upload,
    receive_correction,
    review,
    submit,
)


def record(**changes):
    r = {
        "id": "sample-stat",
        "kind": "indicator",
        "title": "Fixture observation",
        "summary": "For testing only.",
        "body": "",
        "area": "Nigeria",
        "scope": "national",
        "sourceTitle": SOURCE,
        "sourceUrl": "https://data.worldbank.org/",
        "reportingPeriod": "2023",
        "observedAt": "2024-01-01",
        "reviewAfter": "2025-01-01",
        "classification": "Verified official data",
        "licence": "Test fixture only",
        "data": {
            "value": 10,
            "unit": "%",
            "definition": "Fixture percentage",
            "limitation": "Test fixture only",
        },
    }
    return dict(r, **changes)


def sheet(records):
    buf = io.StringIO()
    w = csv.DictWriter(buf, fieldnames=FIELDS)
    w.writeheader()
    for r in records:
        w.writerow(dict(r, data=json.dumps(r["data"]), base=0))
    return buf.getvalue().encode()


def wb(value=10):
    return [
        {"pages": 1, "total": 1, "lastupdated": "2024-03-01"},
        [
            {
                "countryiso3code": "NGA",
                "indicator": {"id": INDICATOR},
                "date": "2023",
                "value": value,
            }
        ],
    ]


class RepositoryFixture(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        self.root = Path(self.tmp.name)
        self.path = self.root / "state.sqlite"
        initialize(self.path)
        self.db = connect(self.path)
        with self.db:
            self.tokens = {
                actor: configure_account(self.db, actor, role)
                for actor, role in [
                    ("field-research", "researcher"),
                    ("desk-editor", "editor"),
                    ("data-import", "data_manager"),
                    ("host-admin", "admin"),
                ]
            }
        self.a, self.e, self.dm, self.ad = [
            authenticate(self.db, t) for t in self.tokens.values()
        ]

    def tearDown(self):
        self.db.close()
        self.tmp.cleanup()

    def approved(self, r):
        rev, _ = submit(self.db, self.a, r, current_rev(self.db, r["id"]))
        review(self.db, self.e, rev, "approved", "Source confirms the claim.")
        self.db.commit()
        return rev

    def dump(self):
        tag = export(
            self.db, self.root / "dist", "https://powerlens.example.org", self.root
        )
        return tag, json.loads((self.root / "dist/data/editorial.json").read_text())


class RepositoryTests(RepositoryFixture):
    def test_empty_release(self):
        tag, out = self.dump()
        self.assertEqual(out["items"], [])
        self.assertTrue((self.root / "dist/data/releases" / (tag + ".json")).is_file())

    def test_dual_review_dedup_and_release(self):
        with self.db:
            n, _ = submit(self.db, self.a, record(), 0)
            self.assertEqual(submit(self.db, self.a, record(), 0), (n, False))
        self.assertEqual(self.dump()[1]["items"], [])
        with self.assertRaises(Problem):
            review(self.db, self.a, n, "approved", "No.")
        with self.db:
            review(self.db, self.e, n, "approved", "Original checked.")
        public = self.dump()[1]["items"][0]
        self.assertEqual(public["revision"], n)
        self.assertNotIn("author", public)
        self.assertNotIn("note", public)
        self.assertTrue(public["reviewAfter"] < dt.date.today().isoformat())
        with self.db:
            self.assertEqual(submit(self.db, self.a, record(), n), (n, False))

    def test_editor_may_not_self_approve(self):
        rev, _ = submit(self.db, self.e, record(), 0)
        with self.assertRaises(Problem) as p:
            review(self.db, self.e, rev, "approved", "Checked source.")
        self.assertEqual(403, p.exception.status)

    def test_competing_corrections(self):
        n = self.approved(record())
        with self.db:
            a, _ = submit(self.db, self.a, record(title="Revision A"), n)
            b, _ = submit(self.db, self.a, record(title="Revision B"), n)
            review(self.db, self.e, a, "approved", "First correction checked.")
        with self.assertRaises(Problem) as p:
            review(self.db, self.e, b, "approved", "Second correction checked.")
        self.assertEqual(p.exception.status, 409)
        with self.db:
            review(
                self.db, self.e, b, "rejected", "Prior correction already published."
            )
        with self.db:
            restored, _ = submit(self.db, self.a, record(), a)
            review(
                self.db,
                self.e,
                restored,
                "approved",
                "Previous observation independently rechecked.",
            )
        self.assertEqual(self.dump()[1]["items"][0]["revision"], restored)

    def test_switch_kind_or_geography(self):
        self.approved(record())
        with self.assertRaises(Problem):
            submit(self.db, self.a, record(kind="article", data={}), 1)
        with self.assertRaises(Problem):
            normalize(record(scope="fct", area="Abuja"))
        with self.assertRaises(Problem):
            normalize(
                record(
                    kind="layer",
                    scope="plant",
                    area="somewhere",
                    data={"technology": "Hydro", "count": 2},
                )
            )

    def test_indicator_bounds_and_absence(self):
        for value in (101, -1, math.nan, True):
            with self.assertRaises(Problem):
                normalize(record(data=dict(record()["data"], value=value)))
        self.assertIsNone(
            normalize(
                record(
                    classification="Data unavailable",
                    data=dict(record()["data"], value=None),
                )
            )["data"]["value"]
        )

    def test_dashboard_projection_preserves_history_and_sources(self):
        ed_path = self.root / "dist/data/global.json"
        ed_path.parent.mkdir(parents=True)
        old = {
            "indicators": [
                {
                    "id": "sample-stat",
                    "value": 8,
                    "geography": "Nigeria, population",
                    "unit": "%",
                    "sourceId": "prior",
                }
            ],
            "sources": [{"id": "prior"}],
        }
        ed_path.write_text(json.dumps(old))
        n = self.approved(
            record(data=dict(record()["data"], coverage="Nigeria, population"))
        )
        self.dump()
        revised = json.loads(ed_path.read_text())
        i = revised["indicators"][0]
        self.assertEqual(i["value"], 10)
        self.assertEqual(i["sourceId"], "desk-sample-stat-" + str(n))
        self.assertEqual(len(revised["sources"]), 2)
        self.assertTrue(list((ed_path.parent / "releases").glob("global-*.json")))
        self.dump()
        self.assertEqual(json.loads(ed_path.read_text()), revised)
        self.approved(
            record(
                data=dict(record()["data"], coverage="Nigeria, national grid", value=45)
            )
        )
        self.dump()
        self.assertEqual(json.loads(ed_path.read_text()), revised)

    def test_media_feed_and_validation(self):
        d = {
            "format": "audio",
            "assetUrl": "https://fixtures.example.org/test.mp3",
            "mime": "audio/mpeg",
            "bytes": 100,
            "durationSeconds": 50,
            "credits": "Test producer",
            "transcript": "Test transcript",
            "category": "Fixture",
        }
        self.approved(record(id="test-media", kind="media", data=d))
        self.dump()
        feed = ET.parse(self.root / "dist/media/feed.xml")
        self.assertEqual(feed.find("./channel/item/enclosure").attrib["length"], "100")
        with self.assertRaises(Problem):
            normalize(
                record(
                    kind="media",
                    data=dict(
                        d,
                        transcript="",
                        chapters=[{"seconds": 51, "title": "Too late"}],
                    ),
                )
            )

    def test_sponsorship_roles(self):
        r = record(
            kind="sponsor",
            data={
                "placement": "Sponsor notice",
                "disclosure": "Fixture partner",
                "endDate": "2026-12-01",
            },
        )
        for u in [self.dm, self.a]:
            with self.assertRaises(Problem):
                submit(self.db, u, r, 0)
        with self.db:
            n, _ = submit(self.db, self.e, r, 0)
            review(self.db, self.ad, n, "approved", "Placement disclosure verified.")

    def test_upload_and_release(self):
        with self.db:
            doc = put_upload(self.db, self.a, b"Methods and data.")
        r = record(kind="research", data={"attachment": doc})
        self.assertFalse((self.root / "dist/data/reports").exists())
        self.approved(r)
        self.assertEqual(
            self.dump()[1]["items"][0]["data"]["downloadPath"],
            "/data/reports/" + doc + ".txt",
        )
        with self.assertRaises(Problem):
            put_upload(self.db, self.a, b"\x00binary")

    def test_rejected_corrections_never_publish(self):
        with self.db:
            n, _ = submit(self.db, self.a, record(), 0)
            review(self.db, self.e, n, "rejected", "Insufficient source.")
        self.assertEqual(self.dump()[1]["items"], [])

    def test_reader_correction_review(self):
        c = {
            "format": "powerlens-correction-v1",
            "page": "/atlas.html",
            "claim": "Fixture claim",
            "change": "Corrected fixture claim",
            "source": "https://example.org/report",
        }
        with self.db:
            d = receive_correction(self.db, self.a, c)
            self.assertEqual(d, receive_correction(self.db, self.a, c))
        with self.assertRaises(Problem):
            close_correction(self.db, self.a, d, "Reviewed", None)
        n = self.approved(record())
        with self.db:
            close_correction(self.db, self.e, d, "Claim amended and sourced.", n)
        self.assertEqual(
            self.db.execute("SELECT revision FROM corrections").fetchone()[0], n
        )

    def test_import_csv_atomic_and_duplicates(self):
        with self.assertRaises(Problem), self.db:
            import_table(
                self.db, self.dm, "test.csv", sheet([record(), record(id="Bad")])
            )
        self.assertEqual(
            self.db.execute("SELECT count(*) FROM revisions").fetchone()[0], 0
        )
        with self.assertRaises(Problem), self.db:
            import_table(self.db, self.dm, "test.csv", sheet([record(), record()]))
        with self.db:
            self.assertEqual(
                import_table(self.db, self.dm, "test.csv", sheet([record()])), 1
            )
        with self.db:
            self.assertEqual(
                import_table(self.db, self.dm, "test.csv", sheet([record()])), 0
            )

    def test_workbook_values(self):
        def book(cell):
            buf = io.BytesIO()
            with zipfile.ZipFile(buf, "w") as z:
                z.writestr(
                    "xl/worksheets/sheet1.xml",
                    '<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetData><row>'
                    + cell
                    + "</row></sheetData></worksheet>",
                )
            return buf.getvalue()

        self.assertEqual(
            xlsx_rows(book('<c r="B1" t="inlineStr"><is><t>hello</t></is></c>')),
            [["", "hello"]],
        )
        with self.assertRaises(Problem):
            xlsx_rows(book('<c r="A1"><f>1+1</f><v>2</v></c>'))

    def test_source_failure_preserves_published_value(self):
        self.assertEqual(wb_sync(self.db, self.dm, lambda: wb()), 1)
        n = self.db.execute("SELECT rev FROM revisions").fetchone()[0]
        with self.db:
            review(self.db, self.e, n, "approved", "Checked against provider.")
        tag1, p1 = self.dump()
        with self.assertRaises(Problem):
            wb_sync(self.db, self.dm, lambda: wb(None))
        tag2, p2 = self.dump()
        self.assertNotEqual(tag1, tag2)
        self.assertFalse(p2["checks"][0]["ok"])
        self.assertEqual(p1["items"], p2["items"])
        self.assertEqual(wb_sync(self.db, self.dm, lambda: wb()), 0)

    def test_changed_upstream_value_queued_only(self):
        wb_sync(self.db, self.dm, lambda: wb())
        self.assertEqual(wb_sync(self.db, self.dm, lambda: wb(11)), 1)
        self.assertEqual(self.dump()[1]["items"], [])

    def test_wdi_approval_refreshes_chart_archive_and_dashboard_together(self):
        ed = self.root / "dist/data/global.json"
        ed.parent.mkdir(parents=True)
        ed.write_text(json.dumps({
            "asOf":"2024-01-20","sources":[{"id":"wdi-access","title":"Earlier edition"}],
            "indicators":[{"id":"access","geography":"Nigeria, population","unit":"%","value":9,"period":"2023"}],
            "series":[{"id":"access","unit":"%","sourceId":"wdi-access","points":[
                {"period":"2022","value":8,"sourceId":"wdi-access"},{"period":"2023","value":9,"sourceId":"wdi-access"}]}],
        }))
        chart_dir = ed.parent / "chart-editions"
        def latest():
            rev = json.loads((chart_dir / "current.json").read_text())["revision"]
            return json.loads((chart_dir / (rev + ".json")).read_text())["series"][0]["points"][-1]
        wb_sync(self.db, self.dm, lambda: wb(11))
        self.dump()
        self.assertEqual(latest()["value"], 9)
        prior = (chart_dir / "current.json").read_bytes()
        with self.db:
            n = self.db.execute("SELECT rev FROM revisions").fetchone()[0]
            review(self.db,self.e,n,"approved","Source and denominator checked.")
        self.dump()
        revised = json.loads(ed.read_text())
        self.assertEqual(revised["indicators"][0]["value"], 11)
        self.assertEqual(latest()["editorialRevision"], n)
        self.assertTrue((chart_dir / (json.loads(prior)["revision"] + ".json")).exists())
        tag, _ = self.dump()
        self.assertEqual(json.loads(ed.read_text()), revised)
        with self.assertRaises(Problem):
            wb_sync(self.db, self.dm, lambda: wb(None))
        self.assertNotEqual(self.dump()[0], tag)
        self.assertEqual(latest()["value"], 11)

    def test_identity_rotation(self):
        token = self.tokens[self.a["actor"]]
        with self.db:
            configure_account(self.db, self.a["actor"], "researcher")
        with self.assertRaises(Problem):
            authenticate(self.db, token)

    def test_rate_limit(self):
        lim = Limit(2)
        self.assertTrue(lim.allow("peer"))
        self.assertTrue(lim.allow("peer"))
        self.assertFalse(lim.allow("peer"))


class ApiTests(RepositoryFixture):
    def test_receipt_decision_and_backup_roundtrip(self):
        form = {
            "format":"powerlens-correction-v1","page":"/data.html","period":"2023",
            "claim":"Test observation","source":"https://example.org/evidence",
            "change":"Revise the test observation.",
        }
        site = "https://example.org"
        with make_receiver(self.path, 0, self.tokens["field-research"], site) as srv:
            thread = threading.Thread(target=srv.serve_forever, daemon=True)
            thread.start()
            endpoint = "http://127.0.0.1:" + str(srv.server_port)

            def call(path, item=None, origin=site, key="a" * 32):
                req = request.Request(endpoint + path, data=None if item is None else json.dumps(item).encode(),
                    headers={"Content-Type":"application/json","Origin":origin,"Idempotency-Key":key})
                try:
                    with request.urlopen(req, timeout=3) as res:
                        return res.status, json.load(res)
                except error.HTTPError as err:
                    return err.code, json.load(err)

            try:
                self.assertEqual(call("/data/correction-channel.json"), (200, {"enabled":True}))
                self.assertEqual(call("/api/revisions")[0], 404)
                self.assertEqual(call("/corrections/intake", form, "https://other.example")[0], 403)
                code, acknowledgment = call("/corrections/intake", form)
                self.assertEqual(code, 201)
                self.assertEqual(call("/corrections/intake", form), (200, acknowledgment))
                self.assertEqual(call("/corrections/intake", dict(form, period="2024"))[0], 409)
                self.assertEqual(self.db.execute("SELECT count(*) FROM corrections").fetchone()[0], 1)
                receipt_path = "/corrections/receipt/" + acknowledgment["receipt"]
                self.assertIsNone(call(receipt_path)[1]["closedAt"])
                n = self.approved(record())
                digest = self.db.execute("SELECT digest FROM corrections").fetchone()[0]
                with self.db:
                    close_correction(self.db,self.e,digest,"Private review note.",n)
                status = call(receipt_path)[1]
                self.assertEqual(status["revision"],n)
                self.assertEqual(status["recordId"],"sample-stat")
                self.assertIsNotNone(status["closedAt"])
                self.assertEqual(set(status),{"revision","recordId","receivedAt","closedAt"})
                orig_tag, _ = self.dump()
                recovered = self.root / "recovered.sqlite"
                with contextlib.closing(sqlite3.connect(recovered)) as dest:
                    self.db.backup(dest)
                with contextlib.closing(connect(recovered)) as restored:
                    self.assertEqual(restored.execute("PRAGMA integrity_check").fetchone()[0], "ok")
                    self.assertEqual(restored.execute("SELECT receipt FROM correction_receipts").fetchone()[0], acknowledgment["receipt"])
                    self.assertEqual(export(restored,self.root / "restore-site",site,self.root),orig_tag)
                with self.db:
                    self.db.execute("UPDATE accounts SET active=0 WHERE actor=?", (self.a["actor"],))
                self.assertEqual(call("/corrections/intake",form)[0],401)
            finally:
                srv.shutdown()
                thread.join()

    def test_receipts_migrate_existing_database(self):
        with self.db:
            self.db.execute("DROP TABLE correction_receipts")
            self.db.execute("PRAGMA user_version=1")
        initialize(self.path)
        initialize(self.path)
        self.assertEqual(self.db.execute("PRAGMA user_version").fetchone()[0], 2)
        self.assertEqual(self.db.execute("SELECT count(*) FROM accounts").fetchone()[0], 4)

    # Inherit test utilities, running the API exercise separately.
    def test_http_staff_flow(self):
        with make_server(self.path, 0) as srv:
            thread = threading.Thread(target=srv.serve_forever, daemon=True)
            thread.start()
            origin = "http://127.0.0.1:" + str(srv.server_port)

            def call(path, actor=None, data=None):
                hdr = {"Content-Type": "application/json"}
                if actor:
                    hdr["Authorization"] = "Bearer " + self.tokens[actor]
                req = request.Request(
                    origin + path,
                    headers=hdr,
                    data=None if data is None else json.dumps(data).encode(),
                )
                try:
                    with request.urlopen(req, timeout=3) as r:
                        return r.status, json.load(r)
                except error.HTTPError as e:
                    return e.code, json.load(e)

            try:
                self.assertEqual(call("/api/revisions")[0], 401)
                self.assertEqual(call("/api/accounts", "field-research")[0], 403)
                with request.urlopen(origin + "/") as page:
                    self.assertIn(
                        "frame-ancestors", page.headers["Content-Security-Policy"]
                    )
                code, r = call(
                    "/api/drafts", "field-research", {"base": 0, "record": record()}
                )
                self.assertEqual(code, 200)
                rev = r["revision"]
                self.assertEqual(
                    call(
                        "/api/review",
                        "desk-editor",
                        {
                            "revision": rev,
                            "decision": "approved",
                            "note": "Source dated and units checked.",
                        },
                    )[0],
                    200,
                )
                self.assertEqual(call("/api/revisions?pending=1", "desk-editor")[1], [])
                self.assertEqual(
                    call("/api/revisions?id=sample-stat", "desk-editor")[1][0][
                        "result"
                    ],
                    "approved",
                )
                self.assertEqual(self.dump()[1]["items"][0]["revision"], rev)
            finally:
                srv.shutdown()
                thread.join()


if __name__ == "__main__":
    unittest.main()
