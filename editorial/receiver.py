"""Reader intake on its own loopback port. Staff routes are handled by a separate service."""

import contextlib
import http.server
import json
import re
import secrets
from urllib.parse import urlsplit

from server import Handler, Limit
from store import Problem, authenticate, connect, receive_correction, safe_url


class ReaderHandler(Handler):
    def dispatch(self):
        if not self.server.limits.allow(self.client_address[0]):
            raise Problem("Please wait before retrying.", 429)
        path = urlsplit(self.path).path
        with contextlib.closing(connect(self.server.path)) as db, db:
            user = authenticate(db, self.server.token)
            if self.command == "GET" and path == "/data/correction-channel.json":
                return self.reply({"enabled": True})
            if self.command == "POST" and path == "/corrections/intake":
                if self.headers.get("Origin") != self.server.origin:
                    raise Problem("Use the form on the configured site.", 403)
                if self.headers.get_content_type() != "application/json":
                    raise Problem("Send application/json.", 415)
                request_id = self.headers.get("Idempotency-Key", "")
                if not re.fullmatch("[a-f0-9]{32}", request_id):
                    raise Problem("A submission reference is required.")
                record = json.loads(self.raw(24000))
                db.execute("BEGIN IMMEDIATE")
                digest = receive_correction(db, user, record)
                prior = db.execute(
                    "SELECT receipt,digest FROM correction_receipts WHERE request_id=?",
                    (request_id,),
                ).fetchone()
                if prior and prior["digest"] != digest:
                    raise Problem("The submission changed. Start a new submission.", 409)
                receipt = prior["receipt"] if prior else secrets.token_hex(24)
                if not prior:
                    db.execute("INSERT INTO correction_receipts VALUES(?,?,?)",
                               (receipt, request_id, digest))
                db.commit()
                return self.reply({"receipt": receipt}, 200 if prior else 201)
            matched = re.fullmatch(r"/corrections/receipt/([a-f0-9]{48})", path)
            if self.command == "GET" and matched:
                row = db.execute(
                    """SELECT c.received_at,c.closed_at,c.revision,r.record_id
                    FROM correction_receipts t JOIN corrections c ON c.digest=t.digest
                    LEFT JOIN revisions r ON r.rev=c.revision WHERE t.receipt=?""", (matched[1],)
                ).fetchone()
                if not row:
                    raise Problem("Receipt unavailable.", 404)
                return self.reply({
                    "receivedAt":row["received_at"], "closedAt":row["closed_at"],
                    "revision":row["revision"], "recordId":row["record_id"],
                })
            raise Problem("Route unavailable.", 404)


def make_receiver(path, port, token, origin):
    safe_url(origin)
    url = urlsplit(origin)
    if url.path not in ("", "/") or url.query or url.fragment:
        raise Problem("Use the HTTPS site origin without a path.")
    with contextlib.closing(connect(path)) as db, db:
        authenticate(db, token)
        if db.execute("PRAGMA user_version").fetchone()[0] < 2:
            raise Problem("Run manage.py init to add the receipt table to the database.")
    srv = http.server.ThreadingHTTPServer(("127.0.0.1", port), ReaderHandler)
    srv.path, srv.token, srv.origin = path, token, origin.rstrip("/")
    srv.limits = Limit(90)
    return srv
