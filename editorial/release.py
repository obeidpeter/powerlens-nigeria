"""Build approved JSON, RSS, text downloads and immutable release snapshots."""

import contextlib
import datetime as dt
try:
    import fcntl
except ImportError:  # Windows
    fcntl = None
    import msvcrt
import hashlib
import json
import os
import subprocess
import sys
import tempfile
import xml.etree.ElementTree as ET
from email.utils import format_datetime
from html import escape
from pathlib import Path

from publication import apply_indicators, html_page
from store import HERE, Problem, now, safe_url


@contextlib.contextmanager
def _exclusive_lock(path):
    with path.open("a+b") as lf:
        if fcntl is not None:
            fcntl.flock(lf, fcntl.LOCK_EX)
            try:
                yield lf
            finally:
                fcntl.flock(lf, fcntl.LOCK_UN)
        else:
            lf.seek(0)
            msvcrt.locking(lf.fileno(), msvcrt.LK_LOCK, 1)
            try:
                yield lf
            finally:
                lf.seek(0)
                msvcrt.locking(lf.fileno(), msvcrt.LK_UNLCK, 1)


def atomic(path, contents):
    path.parent.mkdir(parents=True, exist_ok=True)
    staged = None
    try:
        with tempfile.NamedTemporaryFile(dir=path.parent, delete=False) as f:
            staged = Path(f.name)
            f.write(contents)
            f.flush()
            os.fsync(f.fileno())
        os.chmod(staged, 0o644)
        os.replace(staged, path)
    except BaseException:
        if staged is not None:
            staged.unlink(missing_ok=True)
        raise


def rss(items, origin, editions=()):
    itunes = "http://www.itunes.com/dtds/podcast-1.0.dtd"
    atom = "http://www.w3.org/2005/Atom"
    ET.register_namespace("itunes", itunes)
    ET.register_namespace("atom", atom)
    content = "http://purl.org/rss/1.0/modules/content/"
    ET.register_namespace("content", content)
    channel = ET.Element("channel")
    cover = origin + "/media/show-cover.jpg"
    title = "PowerLens Nigeria"
    for key, val in (
        ("title", title), ("link", origin + "/media.html"),
        ("description", "Reporting on Nigerian electricity through recorded explainers, evidence and transcripts. The metering edition uses synthetic narration."),
        ("language", "en-NG"), (f"{{{itunes}}}author", title),
        (f"{{{itunes}}}type", "episodic"), (f"{{{itunes}}}explicit", "false"),
    ):
        ET.SubElement(channel, key).text = val
    ET.SubElement(channel, f"{{{itunes}}}category", text="News")
    ET.SubElement(channel, f"{{{itunes}}}image", href=cover)
    ET.SubElement(channel, f"{{{atom}}}link", href=origin + "/media/feed.xml", rel="self", type="application/rss+xml")
    image = ET.SubElement(channel, "image")
    for key, val in (("title", title), ("url", cover), ("link", origin + "/media.html")):
        ET.SubElement(image, key).text = val
    published = []
    for record in items:
        if record["kind"] != "media" or record["data"]["format"] == "youtube":
            continue
        media = record["data"]
        published.append((record["reviewedAt"], record["title"], record["summary"],
                          origin + "/editorial/" + record["id"] + ".html",
                          (media["assetUrl"], media["bytes"], media["mime"]), media["durationSeconds"], media.get("transcript", "")))
    for edition in editions:
        published.append((edition["publishedAt"], edition["title"], edition["summary"],
                          origin + edition["path"], (origin + edition["audio"], edition["bytes"], "audio/mpeg"), edition["duration"], edition.get("transcript", "")))
    for stamp, title, summary, page, enclosure, duration, transcript in sorted(
        published, key=lambda item: dt.datetime.fromisoformat(item[0]), reverse=True
    ):
        item = ET.SubElement(channel, "item")
        for key, val in (
            ("title", title), ("link", page), ("description", summary), ("guid", page),
            ("pubDate", format_datetime(dt.datetime.fromisoformat(stamp))),
            (f"{{{itunes}}}duration", str(round(duration))), (f"{{{itunes}}}episodeType", "full"),
        ):
            ET.SubElement(item, key).text = val
        paragraphs = [summary, *transcript.split("\n\n")]
        ET.SubElement(item, f"{{{content}}}encoded").text = "".join(f"<p>{escape(p)}</p>" for p in paragraphs if p.strip())
        url, length, mime = enclosure
        ET.SubElement(item, "enclosure", url=url, length=str(length), type=mime)
    feed = ET.Element("rss", version="2.0")
    feed.append(channel)
    return ET.tostring(feed, encoding="utf-8", xml_declaration=True)


def export(db, target, origin, lockdir):
    from urllib.parse import urlsplit

    safe_url(origin)
    parts = urlsplit(origin)
    if parts.path not in ("", "/") or parts.query or parts.fragment:
        raise Problem("Use a site origin without path, query or fragment.")
    origin = origin.rstrip("/")
    target, lockdir = Path(target), Path(lockdir)
    lockdir.mkdir(parents=True, exist_ok=True)
    lock = lockdir / "release.lock"
    with _exclusive_lock(lock):
        db.execute("BEGIN")
        try:
            items = []
            sql = """SELECT r.payload,r.rev,d.decided_at,d.note FROM current_release c JOIN revisions r ON c.rev=r.rev
              JOIN decisions d ON r.rev=d.rev ORDER BY d.decided_at DESC,r.rev DESC"""
            for row in db.execute(sql):
                item = json.loads(row["payload"])
                item["revision"] = row["rev"]
                item["reviewedAt"] = row["decided_at"]
                textid = item["data"].get("attachment")
                if textid:
                    content = db.execute(
                        "SELECT contents FROM uploads WHERE digest=?", (textid,)
                    ).fetchone()[0]
                    atomic(target / "data" / "reports" / (textid + ".txt"), content)
                    item["data"]["downloadPath"] = "/data/reports/" + textid + ".txt"
                items.append(item)
            checks = [
                {
                    "source": r["source"],
                    "checkedAt": r["checked_at"],
                    "ok": bool(r["ok"]),
                }
                for r in db.execute(
                    "SELECT * FROM sync_runs s WHERE run=(SELECT MAX(run) FROM sync_runs x WHERE x.source=s.source) ORDER BY source"
                )
            ]
        finally:
            db.rollback()
        encoded = json.dumps(
            {"items": items, "checks": checks}, sort_keys=True, ensure_ascii=False
        ).encode()
        tag = hashlib.sha256(encoded).hexdigest()[:20]
        path = target / "data" / "releases" / (tag + ".json")
        if path.exists():
            raw = path.read_bytes()
        else:
            data = {
                "schemaVersion": 1,
                "release": tag,
                "generatedAt": now(),
                "checks": checks,
                "items": items,
            }
            raw = (json.dumps(data, ensure_ascii=False, indent=2) + "\n").encode()
            atomic(path, raw)
        for item in items:
            atomic(
                target / "editorial" / (item["id"] + ".html"), html_page(item, origin)
            )
        edition_path = target / "data" / "global.json"
        if edition_path.is_file():
            original = edition_path.read_bytes()
            edition = json.loads(original)
            if apply_indicators(edition, items):
                prior = hashlib.sha256(original).hexdigest()[:20]
                atomic(
                    target / "data" / "releases" / ("global-" + prior + ".json"),
                    original,
                )
                atomic(
                    edition_path,
                    (json.dumps(edition, ensure_ascii=False, indent=2) + "\n").encode(),
                )
            if "asOf" in edition and edition.get("series") and edition.get("sources"):
                # Also reconcile an interrupted earlier export before publishing its manifest.
                subprocess.run([sys.executable, str(HERE.parent / "scripts/publish_chart_editions.py"),
                                "--dist", str(target)], check=True, stdout=subprocess.DEVNULL)
        catalogue = target / "media" / "editions.json"
        built_editions = json.loads(catalogue.read_text())["episodes"] if catalogue.is_file() else []
        atomic(target / "media" / "feed.xml", rss(items, origin, built_editions))
        atomic(target / "data" / "editorial.json", raw)
        return tag
