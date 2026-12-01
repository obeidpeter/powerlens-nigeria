"""Archive national chart observations and their sources. Keep prior files for existing links."""
import argparse
import hashlib
import json
import tempfile
from pathlib import Path


def encoded(data):
    return (json.dumps(data, sort_keys=True, ensure_ascii=False, separators=(",", ":")) + "\n").encode()


def atomic_write(path, data):
    with tempfile.NamedTemporaryFile(dir=path.parent, delete=False) as staging:
        temporary = Path(staging.name)
        try:
            staging.write(data)
            staging.flush()
            temporary.chmod(0o644)
            temporary.replace(path)
        finally:
            temporary.unlink(missing_ok=True)


def publish_dist(dist, check=False):
    national = json.loads((dist / "data/global.json").read_text())
    series = national["series"]
    used = {s["sourceId"] for s in series}
    used.update(p["sourceId"] for s in series for p in s["points"])
    sources = [s for s in national["sources"] if s["id"] in used]
    snapshot = encoded({"asOf": national["asOf"], "series": series, "sources": sources})
    revision = hashlib.sha256(snapshot).hexdigest()[:20]
    directory = dist / "data/chart-editions"
    archive = directory / (revision + ".json")
    current = directory / "current.json"
    manifest = encoded({"revision": revision})
    if check:
        if not archive.exists() or archive.read_bytes() != snapshot or not current.exists() or current.read_bytes() != manifest:
            raise SystemExit("National chart archive needs refreshing. Run python scripts/publish_chart_editions.py.")
    else:
        directory.mkdir(parents=True, exist_ok=True)
        if archive.exists() and archive.read_bytes() != snapshot:
            raise ValueError("Existing national chart archive does not match its revision.")
        if not archive.exists():
            atomic_write(archive, snapshot)
        atomic_write(current, manifest)
    return revision


def publish(root, check=False):
    return publish_dist(root / "dist", check)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--check", action="store_true")
    parser.add_argument("--dist", type=Path, default=Path(__file__).resolve().parents[1] / "dist",
                        help="Static edition directory containing data/global.json")
    args = parser.parse_args()
    print("National chart edition", publish_dist(args.dist, args.check))
