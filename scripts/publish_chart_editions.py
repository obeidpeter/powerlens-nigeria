"""Archive national chart observations and their sources. Keep prior files for existing links."""
import argparse
import hashlib
import json
import tempfile
from datetime import datetime, timedelta
from decimal import Decimal
from pathlib import Path


def encoded(data):
    return (json.dumps(data, sort_keys=True, ensure_ascii=False, separators=(",", ":")) + "\n").encode()


def atomic_write(path, data):
    temporary = None
    try:
        with tempfile.NamedTemporaryFile(dir=path.parent, delete=False) as staging:
            temporary = Path(staging.name)
            staging.write(data)
            staging.flush()
        temporary.chmod(0o644)
        temporary.replace(path)
    except BaseException:
        if temporary is not None:
            temporary.unlink(missing_ok=True)
        raise


# Associate each headline with the exact national series, geography and precision.
HEADLINE_SERIES = {
    "generation": ("generation-month", "Nigeria, national grid", "MW", 0),
    "metered": ("metering", "Nigeria, successor DisCos", "%", 2),
    "access": ("access", "Nigeria, population", "%", 1),
    "collections": ("collections-month", "Nigeria, successor DisCos", "₦ billion", 2),
}


def headline_trend(row, series, source_ids, geography, unit, precision):
    trend = {field: row.get(field) for field in ("value", "period", "sourceId", "geography", "unit")}
    trend["comparison"] = "Previous comparable figure unavailable."
    if not series or series["unit"] != unit or row.get("unit") != unit or row.get("geography") != geography:
        return trend
    trend["series"] = series["id"]
    period = str(row.get("period", ""))
    if len(period) == 4 and period.isdigit():
        current, previous = period, str(int(period) - 1)
        previous_label = previous
    else:
        for fmt in ("%B %Y", "%b %Y", "%Y-%m"):
            try:
                month = datetime.strptime(period, fmt)
                break
            except ValueError:
                pass
        else:
            return trend
        prior = month - timedelta(days=1)
        current, previous = month.strftime("%Y-%m"), prior.strftime("%Y-%m")
        previous_label = prior.strftime("%b %Y")
    by_period = {point["period"]: point for point in series["points"]}
    now = by_period.get(current, {})
    then = by_period.get(previous, {})
    if (now.get("value") is None or now["value"] != row.get("value")
            or now.get("sourceId") != row.get("sourceId") or now.get("sourceId") not in source_ids
            or then.get("sourceId") not in source_ids or then.get("value") is None):
        return trend
    delta = Decimal(str(now["value"])) - Decimal(str(then["value"]))
    if delta == 0:
        trend["comparison"] = f"No change since {previous_label}."
        return trend
    amount = f"{abs(delta):,.{precision}f}"
    if unit == "%":
        amount += " percentage point" + ("" if abs(delta) == 1 else "s")
    elif unit == "₦ billion":
        amount = f"₦{amount}bn"
    else:
        amount += f" {unit}"
    trend["comparison"] = f"{'Up' if delta > 0 else 'Down'} {amount} from {previous_label}."
    return trend


def chart_release(national):
    series = national["series"]
    used = {s["sourceId"] for s in series}
    used.update(p["sourceId"] for s in series for p in s["points"])
    sources = [s for s in national["sources"] if s["id"] in used]
    snapshot = encoded({"asOf": national["asOf"], "series": series, "sources": sources})
    revision = hashlib.sha256(snapshot).hexdigest()[:20]
    by_id = {item["id"]: item for item in series}
    source_ids = {item["id"] for item in sources}
    trends = {}
    for row in national.get("indicators", []):
        if row.get("id") in HEADLINE_SERIES:
            series_id, geography, unit, precision = HEADLINE_SERIES[row["id"]]
            trends[row["id"]] = headline_trend(row, by_id.get(series_id), source_ids, geography, unit, precision)
    return snapshot, {"revision": revision, "homeTrends": trends}


def publish_dist(dist, check=False):
    national = json.loads((dist / "data/global.json").read_text())
    snapshot, chart_manifest = chart_release(national)
    revision = chart_manifest["revision"]
    directory = dist / "data/chart-editions"
    archive = directory / (revision + ".json")
    current = directory / "current.json"
    manifest = encoded(chart_manifest)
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
