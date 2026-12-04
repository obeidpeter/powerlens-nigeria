"""Keep dist/data/catalogue.json synchronized with flagships.py and public CSV downloads
even on environments without Pandoc installed."""
import json
from pathlib import Path

from flagships import library_entries

ROOT = Path(__file__).resolve().parents[1]
DIST = ROOT / "dist"
CATALOGUE = DIST / "data/catalogue.json"


def sync():
    data = json.loads(CATALOGUE.read_text(encoding="utf-8"))
    records = list(data.get("records", []))
    by_url = {row["url"]: idx for idx, row in enumerate(records)}

    for entry in library_entries():
        url = entry["url"]
        if url not in by_url:
            by_url[url] = len(records)
            records.append({"collection": "Electricity evidence", **entry})

    for path in sorted((DIST / "data").glob("*.csv")):
        url = "/data/" + path.name
        if url not in by_url:
            by_url[url] = len(records)
            records.append({
                "collection": "Electricity evidence",
                "title": path.stem.replace("-", " ").title(),
                "topic": "State atlas" if "atlas" in path.name else "Sector research",
                "type": "Dataset",
                "url": url,
                "date": "2026-12-03",
                "organisation": "PowerLens Nigeria",
                "geography": "Nigeria",
                "description": "Machine-readable source observations, classifications or coverage notes.",
            })

    for row in records:
        if not row.get("collection"):
            row["collection"] = "Electricity evidence"

    data["records"] = records
    CATALOGUE.write_text(
        json.dumps(data, ensure_ascii=False, separators=(",", ":")) + "\n",
        encoding="utf-8",
        newline="\n",
    )


if __name__ == "__main__":
    sync()
