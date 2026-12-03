"""Local operator CLI. See README.md for deployment and restore procedures."""

import argparse
import contextlib
import json
import os
import sqlite3
import sys
from pathlib import Path

from d1_bridge import import_d1_queue, write_d1_closures
from intake import import_table, source_records, wb_sync
from release import export
from receiver import make_receiver
from server import make_server
from store import (
    ROLES,
    Problem,
    audit,
    authenticate,
    check_id,
    configure_account,
    connect,
    current_rev,
    initialize,
    submit,
)


def main():
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument(
        "--db", default=os.environ.get("POWERLENS_DB", "private/editorial.sqlite")
    )
    sub = p.add_subparsers(dest="cmd", required=True)
    sub.add_parser("init")
    c = sub.add_parser("issue")
    c.add_argument("actor")
    c.add_argument("role", choices=ROLES)
    c.add_argument(
        "--token-file",
        required=True,
        help="New local file; the secret is never printed.",
    )
    c = sub.add_parser("disable")
    c.add_argument("actor")
    c = sub.add_parser("serve")
    c.add_argument("--port", default=8124, type=int)
    c = sub.add_parser("serve-receipts")
    c.add_argument("--port", default=8125, type=int)
    c.add_argument("--origin", required=True)
    c.add_argument("--token-file", required=True)
    c = sub.add_parser("export")
    c.add_argument("--dist", required=True)
    c.add_argument("--origin", required=True)
    c = sub.add_parser("import")
    c.add_argument("file")
    c.add_argument("--token-file", required=True)
    c = sub.add_parser("queue-wdi-snapshot")
    c.add_argument("file")
    c.add_argument("--token-file", required=True)
    c = sub.add_parser("sync-wdi")
    c.add_argument("--token-file", required=True)
    c = sub.add_parser("backup")
    c.add_argument("file")
    c = sub.add_parser("import-d1-queue")
    c.add_argument("file")
    c.add_argument("--token-file", required=True)
    c = sub.add_parser("export-d1-closures")
    c.add_argument("file")
    sub.add_parser("check")
    args = p.parse_args()
    os.umask(0o077)
    if args.cmd == "init":
        initialize(args.db)
        print("Schema ready.")
        return
    if not Path(args.db).is_file():
        raise Problem("Initialize the database first.")
    if args.cmd == "serve":
        with make_server(args.db, args.port) as srv:
            print(f"Editorial desk at http://127.0.0.1:{srv.server_port}", flush=True)
            srv.serve_forever()
        return
    if args.cmd == "serve-receipts":
        token = Path(args.token_file).read_text().strip()
        with make_receiver(args.db, args.port, token, args.origin) as srv:
            print(f"Reader intake at 127.0.0.1:{srv.server_port}", flush=True)
            srv.serve_forever()
        return
    with contextlib.closing(connect(args.db)) as db, db:
        if args.cmd == "issue":
            flag = os.O_WRONLY | os.O_CREAT | os.O_EXCL
            fd = os.open(args.token_file, flag, 0o600)
            try:
                with os.fdopen(fd, "w") as f:
                    f.write(configure_account(db, args.actor, args.role) + "\n")
                db.commit()
            except BaseException:
                Path(args.token_file).unlink(missing_ok=True)
                raise
            print(f"Issued {args.role} account {args.actor}.")
        elif args.cmd == "disable":
            cur = db.execute(
                "UPDATE accounts SET active=0 WHERE actor=?", (check_id(args.actor),)
            )
            if not cur.rowcount:
                raise Problem("Unknown account.")
            audit(db, "local-operator", "disable", args.actor)
            print("Account disabled.")
        elif args.cmd == "export":
            print("Release", export(db, args.dist, args.origin, Path(args.db).parent))
        elif args.cmd in ("sync-wdi", "queue-wdi-snapshot", "import"):
            user = authenticate(db, Path(args.token_file).read_text().strip())
            if args.cmd == "sync-wdi":
                count = wb_sync(db, user)
            elif args.cmd == "queue-wdi-snapshot":
                if user["role"] not in ("data_manager", "admin"):
                    raise Problem("Data manager required.")
                with open(args.file, "rb") as f:
                    content = f.read(4000001)
                if len(content) > 4000000:
                    raise Problem("Import limit is 4 MB.")
                rows = list(source_records(json.loads(content)))
                db.execute("BEGIN IMMEDIATE")
                count = sum(
                    submit(db, user, r, current_rev(db, r["id"]))[1] for r in rows
                )
                audit(
                    db,
                    user["actor"],
                    "intake-snapshot",
                    "world-bank-ng-access",
                    f"{count} new revisions",
                )
            else:
                with open(args.file, "rb") as f:
                    content = f.read(4000001)
                db.execute("BEGIN IMMEDIATE")
                count = import_table(db, user, args.file, content)
            print(f"{count} revisions queued.")
        elif args.cmd == "backup":
            fd = os.open(args.file, os.O_CREAT | os.O_EXCL | os.O_WRONLY, 0o600)
            os.close(fd)
            try:
                with contextlib.closing(sqlite3.connect(args.file)) as dst:
                    db.backup(dst)
                    if dst.execute("PRAGMA integrity_check").fetchone()[0] != "ok":
                        raise Problem("Backup verification failed.")
            except BaseException:
                Path(args.file).unlink(missing_ok=True)
                raise
            print("Backup integrity verified.")
        elif args.cmd == "import-d1-queue":
            user = authenticate(db, Path(args.token_file).read_text().strip())
            payload = json.loads(Path(args.file).read_text(encoding="utf-8"))
            db.execute("BEGIN IMMEDIATE")
            summary = import_d1_queue(db, user, payload)
            print(
                f"D1 queue synced: {summary['imported']} imported, {summary['updated']} updated ({summary['total']} total)."
            )
        elif args.cmd == "export-d1-closures":
            bundle = write_d1_closures(db, args.file)
            print(f"Exported {bundle['count']} D1 closure payload(s) to {args.file}.")
        elif args.cmd == "check":
            ok = db.execute("PRAGMA integrity_check").fetchone()[0]
            if ok != "ok" or db.execute("PRAGMA foreign_key_check").fetchone():
                raise Problem("Database verification failed.")
            print("Database integrity and references verified.")


if __name__ == "__main__":
    try:
        main()
    except (Problem, OSError, sqlite3.Error, ValueError) as e:
        sys.exit(str(e))
