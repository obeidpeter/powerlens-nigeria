"""Loopback-only editorial API and administration UI."""

import collections
import contextlib
import http.server
import json
import sqlite3
import threading
import time
from urllib.parse import parse_qs, urlsplit

from intake import FIELDS, MAX, import_table
from store import (
    HERE,
    Problem,
    authenticate,
    close_correction,
    connect,
    put_upload,
    receive_correction,
    review,
    submit,
)


class Limit:
    def __init__(self, capacity=90):
        self.capacity = capacity
        self.buckets = {}
        self.lock = threading.Lock()

    def allow(self, key):
        with self.lock:
            tick = time.monotonic()
            for k in list(self.buckets):
                b = self.buckets[k]
                while b and b[0] <= tick - 60:
                    b.popleft()
                if not b:
                    del self.buckets[k]
            bucket = self.buckets.setdefault(key, collections.deque())
            if len(bucket) >= self.capacity:
                return False
            bucket.append(tick)
            return True


class Handler(http.server.BaseHTTPRequestHandler):
    server_version = "PowerLensEditorial"
    sys_version = ""

    def setup(self):
        super().setup()
        self.connection.settimeout(15)

    def log_message(self, *args):
        # Application actions are recorded by actor in SQLite without bearer values.
        pass

    def send(self, status, mime, data):
        self.send_response(status)
        for k, v in {
            "Content-Type": mime,
            "Content-Length": str(len(data)),
            "Cache-Control": "no-store",
            "Referrer-Policy": "no-referrer",
            "X-Content-Type-Options": "nosniff",
            "X-Frame-Options": "DENY",
            "Content-Security-Policy": "default-src 'self'; base-uri 'none'; frame-ancestors 'none'; object-src 'none'; form-action 'none'; img-src 'self'; connect-src 'self'",
        }.items():
            self.send_header(k, v)
        if status == 429:
            self.send_header("Retry-After", "60")
        self.end_headers()
        self.wfile.write(data)

    def reply(self, data, status=200):
        self.send(
            status,
            "application/json; charset=utf-8",
            (json.dumps(data, ensure_ascii=False) + "\n").encode(),
        )

    def raw(self, maxlen):
        if self.headers.get("Transfer-Encoding"):
            raise Problem("Use Content-Length.", 411)
        try:
            size = int(self.headers["Content-Length"])
        except (TypeError, ValueError):
            raise Problem("Content length required.", 411)
        if size < 0 or size > maxlen:
            raise Problem("Payload too large.", 413)
        content = self.rfile.read(size)
        if len(content) != size:
            raise Problem("Incomplete request.")
        return content

    def do_GET(self):
        self.handle_safe()

    def do_POST(self):
        self.handle_safe()

    def handle_safe(self):
        try:
            self.dispatch()
        except Problem as e:
            self.reply({"error": str(e)}, e.status)
        except TimeoutError:
            self.reply({"error": "Request deadline exceeded."}, 408)
        except (ValueError, TypeError, AttributeError, RecursionError):
            self.reply({"error": "Check request fields."}, 400)
        except sqlite3.OperationalError:
            self.reply({"error": "The repository is busy or unavailable."}, 503)
        except (ConnectionResetError, BrokenPipeError):
            return

    def dispatch(self):
        if not self.server.limits.allow(self.client_address[0]):
            raise Problem("Please wait before retrying.", 429)
        path = urlsplit(self.path).path
        resources = {
            "/": ("index.html", "text/html; charset=utf-8"),
            "/admin.js": ("admin.js", "application/javascript; charset=utf-8"),
            "/admin.css": ("admin.css", "text/css; charset=utf-8"),
        }
        if self.command == "GET" and path in resources:
            f, mime = resources[path]
            return self.send(200, mime, (HERE / "admin" / f).read_bytes())
        if self.command == "GET" and path == "/import-template.csv":
            return self.send(
                200, "text/csv; charset=utf-8", (",".join(FIELDS) + "\n").encode()
            )
        if not path.startswith("/api/"):
            raise Problem("Route unavailable.", 404)
        with contextlib.closing(connect(self.server.path)) as db, db:
            auth = self.headers.get("Authorization", "")
            user = authenticate(db, auth[7:] if auth.startswith("Bearer ") else "")
            if self.command == "GET":
                return self.read_api(db, user, path)
            if path == "/api/upload":
                if self.headers.get_content_type() != "text/plain":
                    raise Problem("Upload a UTF-8 text report.", 415)
                content = self.raw(250000)
                db.execute("BEGIN IMMEDIATE")
                result = {"attachment": put_upload(db, user, content)}
            elif path == "/api/import":
                content = self.raw(MAX)
                db.execute("BEGIN IMMEDIATE")
                result = {
                    "queued": import_table(
                        db, user, self.headers.get("X-File-Name", ""), content
                    )
                }
            else:
                if self.headers.get_content_type() != "application/json":
                    raise Problem("Send application/json.", 415)
                obj = json.loads(self.raw(230000))
                if not isinstance(obj, dict):
                    raise Problem("Expected an object.")
                db.execute("BEGIN IMMEDIATE")
                if path == "/api/drafts":
                    revision, created = submit(
                        db, user, obj.get("record"), obj.get("base")
                    )
                    result = {"revision": revision, "created": created}
                elif path == "/api/review":
                    if type(obj.get("revision")) != int:
                        raise Problem("Expected revision number.")
                    review(
                        db, user, obj["revision"], obj.get("decision"), obj.get("note")
                    )
                    result = {"decision": obj["decision"]}
                elif path == "/api/restore":
                    if type(obj.get("revision")) != int:
                        raise Problem("Expected revision number.")
                    prior = db.execute(
                        "SELECT r.payload FROM revisions r JOIN decisions d USING(rev) WHERE rev=? AND d.result='approved'",
                        (obj["revision"],),
                    ).fetchone()
                    if not prior:
                        raise Problem("Approved revision unavailable.", 404)
                    revision, created = submit(
                        db, user, json.loads(prior[0]), obj.get("base")
                    )
                    result = {"revision": revision, "created": created}
                elif path == "/api/corrections":
                    result = {"received": receive_correction(db, user, obj)}
                elif path == "/api/close-correction":
                    close_correction(
                        db,
                        user,
                        obj.get("digest"),
                        obj.get("note"),
                        obj.get("revision"),
                    )
                    result = {"closed": True}
                else:
                    raise Problem("Route unavailable.", 404)
            db.commit()
            self.reply(result, 200)

    def read_api(self, db, user, path):
        q = parse_qs(urlsplit(self.path).query)
        offset = int(q.get("offset", ["0"])[0])
        if not 0 <= offset <= 1000000:
            raise Problem("Check offset.")
        params = (offset,)
        if path == "/api/me":
            return self.reply(user)
        if path == "/api/revisions":
            filters = ""
            values = []
            if "id" in q:
                filters += " AND r.record_id=?"
                values.append(q["id"][0])
            if q.get("pending") == ["1"]:
                filters += " AND d.rev IS NULL"
            sql = (
                """SELECT r.rev,r.base,r.author,r.created_at,r.payload,d.result,d.reviewer,d.note,d.decided_at,COALESCE(c.rev,0) AS current
            FROM revisions r LEFT JOIN decisions d USING(rev) LEFT JOIN current_release c ON c.record_id=r.record_id
            WHERE 1=1"""
                + filters
                + " ORDER BY r.rev DESC LIMIT 50 OFFSET ?"
            )
            records = []
            for r in db.execute(sql, (*values, offset)):
                item = dict(r)
                item["record"] = json.loads(item.pop("payload"))
                records.append(item)
            return self.reply(records)
        if path == "/api/corrections":
            values = []
            for r in db.execute(
                "SELECT * FROM corrections ORDER BY received_at DESC LIMIT 50 OFFSET ?",
                params,
            ):
                item = dict(r)
                item["request"] = json.loads(item.pop("payload"))
                values.append(item)
            return self.reply(values)
        queries = {
            "/api/checks": "SELECT * FROM sync_runs ORDER BY run DESC",
            "/api/audit": "SELECT * FROM audit ORDER BY event DESC",
            "/api/accounts": "SELECT actor,role,active,created_at FROM accounts ORDER BY actor",
        }
        if path not in queries:
            raise Problem("Route unavailable.", 404)
        if path in ("/api/audit", "/api/accounts") and user["role"] != "admin":
            raise Problem("Administrator required.", 403)
        return self.reply(
            [dict(r) for r in db.execute(queries[path] + " LIMIT 50 OFFSET ?", params)]
        )


def make_server(path, port):
    server = http.server.ThreadingHTTPServer(("127.0.0.1", port), Handler)
    server.path = path
    server.limits = Limit()
    return server
