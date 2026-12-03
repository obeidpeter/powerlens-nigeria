"""Editorial repository. SQLite transactions keep revisions and review decisions together."""

import contextlib
import datetime as dt
import hashlib
import json
import math
import os
import re
import secrets
import sqlite3
from pathlib import Path
from urllib.parse import urlsplit

HERE = Path(__file__).resolve().parent
ROLES = ("admin", "editor", "researcher", "data_manager")
KINDS = (
    "article",
    "indicator",
    "state",
    "layer",
    "tracker",
    "research",
    "media",
    "sponsor",
    "chart",
)
ID = re.compile(r"[a-z][a-z0-9-]{1,95}\Z")
HEX = re.compile("[a-f0-9]{64}\\Z")
SCOPES = (
    "national",
    "state",
    "fct",
    "lga",
    "disco",
    "plant",
    "international",
    "regional",
)
STATES = {
    "Abia",
    "Adamawa",
    "Akwa Ibom",
    "Anambra",
    "Bauchi",
    "Bayelsa",
    "Benue",
    "Borno",
    "Cross River",
    "Delta",
    "Ebonyi",
    "Edo",
    "Ekiti",
    "Enugu",
    "Federal Capital Territory",
    "Gombe",
    "Imo",
    "Jigawa",
    "Kaduna",
    "Kano",
    "Katsina",
    "Kebbi",
    "Kogi",
    "Kwara",
    "Lagos",
    "Nasarawa",
    "Niger",
    "Ogun",
    "Ondo",
    "Osun",
    "Oyo",
    "Plateau",
    "Rivers",
    "Sokoto",
    "Taraba",
    "Yobe",
    "Zamfara",
}
STATUSES = (
    "Announced",
    "Approved",
    "Funding confirmed",
    "Procurement underway",
    "In progress",
    "Completed",
    "Operational",
    "Delayed",
    "Cancelled",
    "Status unverified",
)
CLASSES = (
    "Verified official data",
    "Independently corroborated information",
    "Third-party estimate",
    "Calculated estimate",
    "Modelled scenario",
    "Policy proposal",
    "Data unavailable",
)


class Problem(Exception):
    def __init__(self, message, status=400):
        self.status = status
        super().__init__(message)


def now():
    return dt.datetime.now(dt.UTC).isoformat(timespec="seconds").replace("+00:00", "Z")


def connect(path):
    db = sqlite3.connect(str(path), timeout=8)
    db.row_factory = sqlite3.Row
    db.execute("PRAGMA foreign_keys=ON")
    return db


def initialize(path):
    p = Path(path)
    p.parent.mkdir(parents=True, exist_ok=True)
    with contextlib.closing(connect(p)) as db:
        with db:
            db.execute("PRAGMA journal_mode=WAL")
            v = db.execute("PRAGMA user_version").fetchone()[0]
            if v not in (0, 1, 2):
                raise Problem(f"Unsupported schema {v}")
            for target in range(v + 1, 3):
                db.executescript(
                    "BEGIN IMMEDIATE;\n"
                    + (HERE / f"migrations/{target:03d}.sql").read_text()
                    + "\nCOMMIT;"
                )
    os.chmod(p, 0o600)


def audit(db, actor, action, subject, detail=""):
    db.execute(
        "INSERT INTO audit(timestamp,actor,action,subject,detail) VALUES(?,?,?,?,?)",
        (now(), actor, action, subject, detail),
    )


def check_id(value):
    if type(value) is not str or not ID.fullmatch(value):
        raise Problem("Use a lowercase identifier such as national-access.")
    return value


def strval(obj, key, limit, optional=False):
    val = obj.get(key, "")
    if (
        not isinstance(val, str)
        or len(val) > limit
        or (not optional and not val.strip())
        or "\x00" in val
    ):
        raise Problem(f"Check {key} (text, up to {limit} characters).")
    return val.strip()


def safe_url(val):
    if (
        not isinstance(val, str)
        or len(val) > 2048
        or any(c.isspace() or ord(c) < 32 or c == "\\" for c in val)
    ):
        raise Problem("Enter an absolute HTTPS URL.")
    try:
        url = urlsplit(val)
        if (
            url.scheme != "https"
            or not url.hostname
            or url.username
            or url.password
            or url.port not in (443, None)
        ):
            raise ValueError()
    except ValueError:
        raise Problem("Enter an absolute HTTPS URL.")
    return val


def valid_date(val):
    try:
        date = dt.date.fromisoformat(val)
        if date.isoformat() != val:
            raise ValueError()
    except (ValueError, TypeError):
        raise Problem("Dates must be YYYY-MM-DD.")
    return date


def number(obj, key, minimum=None, maximum=None, integer=False):
    n = obj.get(key)
    if (
        type(n) not in (int, float)
        or not math.isfinite(n)
        or (integer and type(n) != int)
        or (minimum is not None and n < minimum)
        or (maximum is not None and n > maximum)
    ):
        raise Problem(f"Check numeric field {key}.")
    return n


def enum(obj, key, allowed):
    val = obj.get(key)
    if type(val) is not str or val not in allowed:
        raise Problem(f"{key} must be one of: {', '.join(allowed)}.")
    return val


def configure_account(db, actor, role):
    check_id(actor)
    if role not in ROLES:
        raise Problem("Unknown role.")
    token = secrets.token_urlsafe(48)
    digest = hashlib.sha256(token.encode()).hexdigest()
    db.execute(
        "INSERT INTO accounts VALUES(?,?,?,1,?) ON CONFLICT(actor) DO UPDATE SET role=excluded.role,token_hash=excluded.token_hash,active=1",
        (actor, role, digest, now()),
    )
    audit(db, "local-operator", "issue-or-rotate", actor, role)
    return token


def authenticate(db, token):
    if not isinstance(token, str) or len(token) != 64:
        raise Problem("Sign in with your account token.", 401)
    digest = hashlib.sha256(token.encode()).hexdigest()
    row = db.execute(
        "SELECT actor,role FROM accounts WHERE token_hash=? AND active=1", (digest,)
    ).fetchone()
    if row is None:
        raise Problem("Sign in with your account token.", 401)
    return dict(row)


def normalize(obj):
    if not isinstance(obj, dict):
        raise Problem("Expected a record object.")
    fields = {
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
    }
    if set(obj) - fields:
        raise Problem("Unexpected record field.")
    out = {
        k: strval(obj, k, n, opt)
        for k, n, opt in [
            ("title", 180, False),
            ("summary", 1900, False),
            ("body", 70000, True),
            ("area", 160, False),
            ("sourceTitle", 320, False),
            ("reportingPeriod", 120, False),
            ("licence", 440, False),
        ]
    }
    out["id"] = check_id(obj.get("id"))
    out["kind"] = enum(obj, "kind", KINDS)
    out["scope"] = enum(obj, "scope", SCOPES)
    out["classification"] = enum(obj, "classification", CLASSES)
    out["sourceUrl"] = safe_url(obj.get("sourceUrl"))
    observed = valid_date(obj.get("observedAt"))
    expires = valid_date(obj.get("reviewAfter"))
    if observed > dt.datetime.now(dt.UTC).date() or expires < observed:
        raise Problem("Check the observation and review dates.")
    out.update(observedAt=observed.isoformat(), reviewAfter=expires.isoformat())
    if out["scope"] == "national" and out["area"] != "Nigeria":
        raise Problem("National scope uses Nigeria.")
    if out["scope"] == "state" and (
        out["area"] not in STATES or out["area"] == "Federal Capital Territory"
    ):
        raise Problem("Use the full state name.")
    if out["scope"] == "fct" and out["area"] != "Federal Capital Territory":
        raise Problem("Use Federal Capital Territory for fct.")
    d = obj.get("data", {})
    if not isinstance(d, dict) or len(json.dumps(d)) > 110000:
        raise Problem("Check data object and size.")
    k = out["kind"]
    spec = {
        "article": (),
        "state": (),
        "layer": ("technology", "count"),
        "tracker": ("owner", "status", "deadline"),
        "research": ("attachment", "fileUrl"),
        "sponsor": ("placement", "disclosure", "endDate"),
        "indicator": ("value", "unit", "definition", "limitation", "coverage"),
        "chart": ("unit", "points", "definition"),
        "media": (
            "format",
            "assetUrl",
            "mime",
            "bytes",
            "transcript",
            "chapters",
            "credits",
            "youtubeId",
            "durationSeconds",
            "category",
            "guests",
            "relatedUrls",
        ),
    }
    if set(d) - set(spec[k]):
        raise Problem("Unexpected field in kind-specific data.")
    if k == "indicator":
        if "coverage" in d:
            strval(d, "coverage", 180)
        if out["classification"] == "Data unavailable":
            if d.get("value") is not None:
                raise Problem("Unavailable observations use a null value.")
        else:
            number(d, "value")
        for f in ("unit", "definition", "limitation"):
            strval(d, f, 580)
        if d.get("unit") == "%" and d.get("value") is not None:
            number(d, "value", 0, 100)
    if k == "state" and out["scope"] not in ("state", "fct"):
        raise Problem("State profiles require a state or FCT.")
    if k == "layer":
        if out["scope"] not in ("state", "fct", "regional", "national"):
            raise Problem("Layers use regional aggregation.")
        strval(d, "technology", 120)
        number(d, "count", 0, integer=True)
    if k == "tracker":
        enum(d, "status", STATUSES)
        strval(d, "owner", 220)
        strval(d, "deadline", 120)
    if k == "research":
        if "attachment" in d and (
            type(d["attachment"]) != str or not HEX.fullmatch(d["attachment"])
        ):
            raise Problem("Invalid upload id.")
        if "fileUrl" in d:
            safe_url(d["fileUrl"])
    if k == "chart":
        for f in ("unit", "definition"):
            strval(d, f, 580)
        points = d.get("points")
        if not isinstance(points, list) or not 1 <= len(points) <= 200:
            raise Problem("Provide 1–200 chart points.")
        periods = set()
        for p in points:
            if not isinstance(p, dict) or set(p) != {"period", "value"}:
                raise Problem("Use period/value chart points.")
            period = strval(p, "period", 120)
            number(p, "value")
            if period in periods:
                raise Problem("Duplicate chart period.")
            periods.add(period)
    if k == "sponsor":
        strval(d, "disclosure", 250)
        strval(d, "placement", 180)
        valid_date(d.get("endDate"))
    if k == "media":
        fmt = enum(d, "format", ("audio", "video", "youtube"))
        strval(d, "transcript", 70000)
        strval(d, "credits", 350)
        strval(d, "category", 160)
        seconds = number(d, "durationSeconds", 1, 86400, True)
        if fmt == "youtube":
            if not re.fullmatch("[A-Za-z0-9_-]{11}", str(d.get("youtubeId", ""))):
                raise Problem("Check YouTube video ID.")
            if any(f in d for f in ("assetUrl", "mime", "bytes")):
                raise Problem("Use the YouTube ID for this format.")
        else:
            safe_url(d.get("assetUrl"))
            enum(
                d,
                "mime",
                ("audio/mpeg", "audio/mp4", "audio/ogg")
                if fmt == "audio"
                else ("video/mp4", "video/webm"),
            )
            number(d, "bytes", 1, 20000000000, True)
        prev = -1
        chapters = d.get("chapters", [])
        if not isinstance(chapters, list) or len(chapters) > 100:
            raise Problem("Check chapter list.")
        for ch in chapters:
            if not isinstance(ch, dict):
                raise Problem("Check chapter format.")
            s = number(ch, "seconds", 0, seconds, True)
            strval(ch, "title", 160)
            if s <= prev:
                raise Problem("Chapters require increasing start times.")
            prev = s
        guests = d.get("guests", [])
        if not isinstance(guests, list) or len(guests) > 15:
            raise Problem("Check guest profiles.")
        for g in guests:
            if type(g) is not dict or set(g) != {"name", "bio"}:
                raise Problem("Use name and bio for guests.")
            strval(g, "name", 120)
            strval(g, "bio", 900)
        urls = d.get("relatedUrls", [])
        if type(urls) != list or len(urls) > 20:
            raise Problem("Check related links.")
        for url in urls:
            safe_url(url)
    out["data"] = d
    return out


def current_rev(db, rid):
    row = db.execute(
        "SELECT rev FROM current_release WHERE record_id=?", (rid,)
    ).fetchone()
    return row[0] if row else 0


def submit(db, user, record, base):
    payload = normalize(record)
    rid, kind = payload["id"], payload["kind"]
    if user["role"] == "data_manager" and kind not in (
        "chart",
        "indicator",
        "state",
        "layer",
        "tracker",
        "research",
    ):
        raise Problem("Role cannot submit this content type.", 403)
    if kind == "sponsor" and user["role"] not in ("editor", "admin"):
        raise Problem("Only editors and administrators can submit sponsorship.", 403)
    if type(base) != int or base != current_rev(db, rid):
        raise Problem("The approved record changed. Load its current revision.", 409)
    if (
        kind == "research"
        and "attachment" in payload["data"]
        and not db.execute(
            "SELECT 1 FROM uploads WHERE digest=?", (payload["data"]["attachment"],)
        ).fetchone()
    ):
        raise Problem("Upload is missing.")
    encoded = json.dumps(payload, sort_keys=True, ensure_ascii=False, allow_nan=False)
    digest = hashlib.sha256(encoded.encode()).hexdigest()
    repeat = db.execute(
        """SELECT r.rev,d.result FROM revisions r LEFT JOIN decisions d USING(rev)
        WHERE record_id=? AND fingerprint=? AND ((base=? AND d.rev IS NULL) OR r.rev=?) ORDER BY rev DESC LIMIT 1""",
        (rid, digest, base, base),
    ).fetchone()
    if repeat:
        return repeat[0], False
    prior = db.execute(
        "SELECT payload FROM revisions WHERE record_id=? LIMIT 1", (rid,)
    ).fetchone()
    if prior and json.loads(prior[0])["kind"] != kind:
        raise Problem("A record ID cannot change its content type.")
    rev = db.execute(
        "INSERT INTO revisions(record_id,base,payload,fingerprint,author,created_at) VALUES(?,?,?,?,?,?)",
        (rid, base, encoded, digest, user["actor"], now()),
    ).lastrowid
    audit(db, user["actor"], "submit", rid, str(rev))
    return rev, True


def review(db, user, rev, result, note):
    if user["role"] not in ("admin", "editor"):
        raise Problem("Editor role required.", 403)
    if (
        result not in ("approved", "rejected")
        or not isinstance(note, str)
        or not (3 <= len(note.strip()) <= 900)
    ):
        raise Problem("Provide a decision and review note.")
    row = db.execute(
        "SELECT r.*,d.result FROM revisions r LEFT JOIN decisions d USING(rev) WHERE r.rev=?",
        (rev,),
    ).fetchone()
    if row is None:
        raise Problem("Revision is missing.", 404)
    if row["author"] == user["actor"]:
        raise Problem("A second person must review this submission.", 403)
    if row["result"]:
        raise Problem("This review already has a decision.", 409)
    if result == "approved" and row["base"] != current_rev(db, row["record_id"]):
        raise Problem("A newer revision was approved. Resubmit against it.", 409)
    db.execute(
        "INSERT INTO decisions VALUES(?,?,?,?,?)",
        (rev, result, user["actor"], note.strip(), now()),
    )
    if result == "approved":
        db.execute(
            "INSERT INTO current_release VALUES(?,?) ON CONFLICT(record_id) DO UPDATE SET rev=excluded.rev",
            (row["record_id"], rev),
        )
    audit(db, user["actor"], result, row["record_id"], str(rev))


def put_upload(db, user, contents):
    if not (1 <= len(contents) <= 250000):
        raise Problem("Text report limit is 250 KB.")
    try:
        contents.decode("utf-8")
    except UnicodeDecodeError:
        raise Problem("Use a UTF-8 text or Markdown report.")
    if b"\x00" in contents:
        raise Problem("Report contains a NUL byte.")
    digest = hashlib.sha256(contents).hexdigest()
    db.execute(
        "INSERT OR IGNORE INTO uploads VALUES(?,?,?,?)",
        (digest, contents, user["actor"], now()),
    )
    audit(db, user["actor"], "stage-report", digest)
    return digest


def receive_correction(db, user, c):
    if (
        not isinstance(c, dict)
        or set(c) - {"period"} != {"format", "page", "claim", "source", "change"}
        or c["format"] != "powerlens-correction-v1"
    ):
        raise Problem("Use a PowerLens correction file.")
    if (
        not isinstance(c["page"], str)
        or not re.fullmatch(r"/[\w./#?=%&-]{0,320}", c["page"])
        or c["page"].startswith("//")
    ):
        raise Problem("Check page path.")
    for f in ("claim", "change"):
        strval(c, f, 1800)
    if "period" in c:
        strval(c, "period", 140, optional=True)
    safe_url(c["source"])
    payload = json.dumps(c, sort_keys=True, ensure_ascii=False)
    key = hashlib.sha256(payload.encode()).hexdigest()
    cur = db.execute(
        "INSERT OR IGNORE INTO corrections(digest,payload,received_at,imported_by) VALUES(?,?,?,?)",
        (key, payload, now(), user["actor"]),
    )
    if cur.rowcount:
        audit(db, user["actor"], "receive-correction", key)
    return key


def close_correction(db, user, key, note, revision):
    if user["role"] not in ("admin", "editor"):
        raise Problem("Editor role required.", 403)
    if not isinstance(note, str) or len(note.strip()) < 5 or len(note) > 900:
        raise Problem("Enter a reasoned disposition.")
    if revision is not None and (
        type(revision) != int
        or not db.execute(
            "SELECT 1 FROM decisions WHERE rev=? AND result='approved'", (revision,)
        ).fetchone()
    ):
        raise Problem("Reference an approved revision.")
    cur = db.execute(
        "UPDATE corrections SET disposition=?,reviewer=?,closed_at=?,revision=? WHERE digest=? AND disposition IS NULL",
        (note, user["actor"], now(), revision, key),
    )
    if not cur.rowcount:
        raise Problem("Correction missing or closed.", 409)
    audit(db, user["actor"], "close-correction", key, str(revision or "no revision"))
