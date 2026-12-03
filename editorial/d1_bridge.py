"""Reconcile hosted Sites D1 correction exports with the private SQLite newsroom.

Workflow:
1. Export pending/triaged records from /corrections/queue (JSON) and run:
   python manage.py import-d1-queue queue.json --token-file private/review.token
2. Review, approve any needed revision, and close cases in the private desk.
3. Export ready-to-POST closure payloads for /corrections/close:
   python manage.py export-d1-closures closures.json
"""
import json
import re
from pathlib import Path

from store import Problem, audit, now, receive_correction

RECEIPT_RE = re.compile(r"^[a-f0-9]{48}$")


def ensure_bridge_table(db):
    db.execute(
        """CREATE TABLE IF NOT EXISTS d1_correction_bridge (
            d1_receipt TEXT PRIMARY KEY,
            digest TEXT NOT NULL,
            d1_version INTEGER NOT NULL,
            d1_status TEXT NOT NULL,
            imported_at TEXT NOT NULL,
            FOREIGN KEY (digest) REFERENCES corrections(digest)
        )"""
    )


def import_d1_queue(db, user, raw_payload):
    """Import records from a hosted /corrections/queue JSON dump idempotently."""
    ensure_bridge_table(db)
    records = raw_payload.get("records") if isinstance(raw_payload, dict) else raw_payload
    if not isinstance(records, list):
        raise Problem("Expected a D1 queue object with a 'records' list or a JSON list.")
    imported = 0
    updated = 0
    for item in records:
        if not isinstance(item, dict):
            raise Problem("Each D1 queue entry must be an object.")
        receipt = item.get("receipt", "")
        if not isinstance(receipt, str) or not RECEIPT_RE.fullmatch(receipt):
            raise Problem("Each D1 queue entry needs a 48-hex receipt.")
        version = item.get("version", 0)
        if type(version) is not int or version < 0:
            raise Problem("Each D1 queue entry needs a non-negative integer version.")
        status = str(item.get("status", "pending"))
        if status not in ("pending", "triaged", "closed"):
            raise Problem(f"Unsupported D1 correction status: {status}")
        correction = {
            "format": item.get("format", "powerlens-correction-v1"),
            "page": item.get("page", ""),
            "claim": item.get("claim", ""),
            "source": item.get("source", ""),
            "change": item.get("change", ""),
        }
        if item.get("period"):
            correction["period"] = item["period"]
        digest = receive_correction(db, user, correction)
        existing = db.execute(
            "SELECT d1_version, d1_status FROM d1_correction_bridge WHERE d1_receipt=?",
            (receipt,),
        ).fetchone()
        if existing is None:
            db.execute(
                "INSERT INTO d1_correction_bridge(d1_receipt,digest,d1_version,d1_status,imported_at) VALUES(?,?,?,?,?)",
                (receipt, digest, version, status, now()),
            )
            imported += 1
        elif existing["d1_version"] != version or existing["d1_status"] != status:
            db.execute(
                "UPDATE d1_correction_bridge SET d1_version=?, d1_status=? WHERE d1_receipt=?",
                (version, status, receipt),
            )
            updated += 1
    audit(
        db,
        user["actor"],
        "d1-import-queue",
        "d1-corrections",
        f"{imported} new, {updated} updated",
    )
    return {"imported": imported, "updated": updated, "total": len(records)}


def export_d1_closures(db, default_page_prefix="/editorial/"):
    """Produce ready-to-submit /corrections/close payloads for closed bridged cases."""
    ensure_bridge_table(db)
    rows = db.execute(
        """SELECT b.d1_receipt, b.d1_version, b.d1_status, c.digest, c.disposition,
                  c.closed_at, c.revision, r.record_id
           FROM d1_correction_bridge b
           JOIN corrections c ON c.digest = b.digest
           LEFT JOIN revisions r ON r.rev = c.revision
           WHERE c.disposition IS NOT NULL AND b.d1_status != 'closed'
           ORDER BY c.closed_at, b.d1_receipt"""
    ).fetchall()
    closures = []
    for row in rows:
        amended = row["revision"] is not None
        payload = {
            "receipt": row["d1_receipt"],
            "expectedVersion": row["d1_version"],
            "decision": "amended" if amended else "no_change",
            "publicNote": row["disposition"][:500],
        }
        if amended:
            payload["publishedPage"] = default_page_prefix + row["record_id"] + ".html"
        closures.append(
            {
                "endpoint": "/corrections/close",
                "digest": row["digest"],
                "closedAt": row["closed_at"],
                "readyForD1": row["d1_status"] == "triaged",
                "payload": payload,
            }
        )
    return {
        "schemaVersion": 1,
        "generatedAt": now(),
        "count": len(closures),
        "closures": closures,
    }


def write_d1_closures(db, output_path):
    bundle = export_d1_closures(db)
    Path(output_path).write_text(
        json.dumps(bundle, ensure_ascii=False, indent=2) + "\n", encoding="utf-8"
    )
    return bundle
