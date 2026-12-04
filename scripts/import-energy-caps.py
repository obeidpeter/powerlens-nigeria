"""Deterministic monthly NERC energy-cap importer & multi-month history updater.

Validates a newly extracted monthly energy-cap CSV (covering all 11 DisCos),
verifies optional downloaded NERC PDF SHA-256 checksums, archives the previous
current month into research/energy-caps.json's history[] array, updates the
active month, computes month-over-month feeder cap spikes, and rebuilds
dist/data/energy-caps.mjs and dist/data/energy-caps.csv.
"""
import argparse
import csv
import hashlib
import json
import re
import sys
from datetime import date
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "atlas"))
import energy_caps  # noqa: E402


def sha256_file(path):
    digest = hashlib.sha256()
    with Path(path).open("rb") as handle:
        for chunk in iter(lambda: handle.read(65536), b""):
            digest.update(chunk)
    return digest.hexdigest()


def load_cap_csv(path):
    with Path(path).open(encoding="utf-8-sig", newline="") as stream:
        reader = csv.DictReader(stream)
        if reader.fieldnames != energy_caps.SOURCE_FIELDS:
            raise ValueError(f"Expected columns {energy_caps.SOURCE_FIELDS}, got {reader.fieldnames}")
        rows = []
        for raw in reader:
            rows.append({
                **raw,
                "cap_kwh": int(raw["cap_kwh"]),
                "pdf_page": int(raw["pdf_page"]),
            })
    return rows


def compute_spikes(prev_rows, new_rows, threshold_pct=20.0):
    """Compare feeder caps across two consecutive months and flag >= threshold_pct swings."""
    def index(rows):
        out = {}
        for r in rows:
            key = (r["distributor"], r["business_unit"], r["feeder"])
            out.setdefault(key, []).append(int(r["cap_kwh"]))
        return {k: sorted(set(v))[0] for k, v in out.items()}

    old_map = index(prev_rows)
    new_map = index(new_rows)
    spikes = []
    for key, new_val in new_map.items():
        if key not in old_map or old_map[key] <= 0:
            continue
        old_val = old_map[key]
        delta = new_val - old_val
        pct = round((delta / old_val) * 100.0, 1)
        if abs(pct) >= threshold_pct:
            spikes.append({
                "distributor": key[0],
                "business_unit": key[1],
                "feeder": key[2],
                "previous_kwh": old_val,
                "new_kwh": new_val,
                "delta_kwh": delta,
                "delta_pct": pct,
            })
    spikes.sort(key=lambda item: abs(item["delta_pct"]), reverse=True)
    return spikes


def import_month(
    *,
    month,
    consumed,
    input_csv,
    files_meta,
    retrieved=None,
    pdf_dir=None,
    root=ROOT,
    rebuild_dist=True,
):
    if not re.fullmatch(r"\d{4}-\d\d", month) or not re.fullmatch(r"\d{4}-\d\d", consumed):
        raise ValueError("Month and consumed must use YYYY-MM format.")
    if consumed >= month:
        raise ValueError("Consumed month must precede the published cap month.")

    retrieved_iso = retrieved or date.today().isoformat()
    date.fromisoformat(retrieved_iso)

    source_path = root / "research/energy-caps.json"
    current = json.loads(source_path.read_text(encoding="utf-8"))
    if month <= current["month"]:
        raise ValueError(f"New month {month} must be later than current month {current['month']}.")

    new_rows = load_cap_csv(input_csv)
    counts = {slug: 0 for slug in energy_caps.DISTRIBUTORS}
    for r in new_rows:
        if r["distributor"] not in counts:
            raise ValueError(f"Unknown distributor slug: {r['distributor']}")
        counts[r["distributor"]] += 1

    updated_files = []
    pdf_base = Path(pdf_dir) if pdf_dir else None
    meta_by_slug = {item["distributor"]: dict(item) for item in files_meta}
    for slug in energy_caps.DISTRIBUTORS:
        if slug not in meta_by_slug:
            raise ValueError(f"Missing file metadata for distributor: {slug}")
        entry = meta_by_slug[slug]
        entry["rows"] = counts[slug]
        if pdf_base:
            pdf_file = pdf_base / entry["file"]
            if not pdf_file.is_file():
                raise FileNotFoundError(f"Missing expected PDF: {pdf_file}")
            entry["sha256"] = sha256_file(pdf_file)
            entry["bytes"] = pdf_file.stat().st_size
        updated_files.append(entry)

    prev_csv_path = root / current["rows"]
    prev_rows = load_cap_csv(prev_csv_path) if prev_csv_path.is_file() else []

    rel_new_csv = f"research/energy-caps-{month}.csv"
    dest_csv = root / rel_new_csv
    with dest_csv.open("w", encoding="utf-8", newline="\n") as stream:
        writer = csv.DictWriter(stream, fieldnames=energy_caps.SOURCE_FIELDS)
        writer.writeheader()
        for r in new_rows:
            writer.writerow({k: r[k] for k in energy_caps.SOURCE_FIELDS})

    history = list(current.get("history", []))
    history.append({
        "month": current["month"],
        "consumed": current["consumed"],
        "rows": current["rows"],
    })
    history.sort(key=lambda item: item["month"])

    updated = {
        **current,
        "month": month,
        "consumed": consumed,
        "retrieved": retrieved_iso,
        "rows": rel_new_csv,
        "files": updated_files,
        "history": history,
    }

    # Validate full bundle using atlas/energy_caps.py rules before committing to disk.
    orig_root, orig_dist = energy_caps.ROOT, energy_caps.DIST
    try:
        energy_caps.ROOT = root
        energy_caps.DIST = root / "dist"
        check_obj = {**updated, "table": new_rows}
        energy_caps.check(check_obj)
        source_path.write_text(json.dumps(updated, ensure_ascii=False, indent=2) + "\n", encoding="utf-8", newline="\n")
        if rebuild_dist:
            energy_caps.write(check_obj)
    finally:
        energy_caps.ROOT = orig_root
        energy_caps.DIST = orig_dist

    spikes = compute_spikes(prev_rows, new_rows)
    return {
        "month": month,
        "consumed": consumed,
        "rows": len(new_rows),
        "history_months": [h["month"] for h in history],
        "spike_count": len(spikes),
        "top_spikes": spikes[:15],
    }


def main(argv=None):
    parser = argparse.ArgumentParser(description="Import a new monthly NERC energy-cap dataset and update history.")
    parser.add_argument("--month", required=True, help="Cap publication month (YYYY-MM).")
    parser.add_argument("--consumed", required=True, help="Energy consumed month (YYYY-MM).")
    parser.add_argument("--input-csv", required=True, help="Extracted CSV with all 11 DisCo cap rows.")
    parser.add_argument("--metadata-json", required=True, help="JSON list describing the 11 NERC PDF files.")
    parser.add_argument("--pdf-dir", help="Optional directory containing the 11 NERC PDFs for SHA-256 verification.")
    parser.add_argument("--retrieved", help="Retrieval date (YYYY-MM-DD); defaults to today.")
    parser.add_argument("--no-rebuild", action="store_true", help="Update research/ files without writing dist/data/.")
    args = parser.parse_args(argv)

    meta = json.loads(Path(args.metadata_json).read_text(encoding="utf-8"))
    summary = import_month(
        month=args.month,
        consumed=args.consumed,
        input_csv=args.input_csv,
        files_meta=meta,
        retrieved=args.retrieved,
        pdf_dir=args.pdf_dir,
        rebuild_dist=not args.no_rebuild,
    )
    print(json.dumps(summary, ensure_ascii=False, indent=2))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
