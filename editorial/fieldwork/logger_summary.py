"""Summarise private logger coverage by site, source and local day; never impute gaps."""
import argparse
import csv
from collections import defaultdict
from datetime import date, datetime, time, timedelta, timezone
from decimal import Decimal, InvalidOperation
from pathlib import Path

LAGOS = timezone(timedelta(hours=1))
SOURCES = {"public_grid", "isolated_minigrid", "generator", "solar_battery", "mixed_or_unknown"}
COLUMNS = ("site_code", "local_date", "supply_source", "interval_start", "interval_end",
           "observed_minutes", "energised_minutes", "evidence_id", "measurement_method")


def summaries(rows):
    groups = defaultdict(list)
    for number, row in enumerate(rows, 2):
        try:
            if set(row) != set(COLUMNS) or any(not (row[c] or "").strip() for c in COLUMNS):
                raise ValueError("complete each input field")
            day = date.fromisoformat(row["local_date"])
            start, end = (datetime.fromisoformat(row[field]) for field in ("interval_start","interval_end"))
            if any(v.utcoffset() != timedelta(hours=1) for v in (start, end)):
                raise ValueError("record each timestamp with Nigeria’s +01:00 offset")
            midnight = datetime.combine(day, time.min, LAGOS)
            if not midnight <= start < end <= midnight + timedelta(days=1):
                raise ValueError("split measurements at local midnight")
            observed, energised = (Decimal(row[k]) for k in ("observed_minutes","energised_minutes"))
            elapsed = Decimal(str((end-start).total_seconds()))/60
            if not all(v.is_finite() for v in (observed, energised)) or not 0 <= energised <= observed <= elapsed:
                raise ValueError("minutes energised must fit inside the observed coverage and interval")
            if observed == 0:
                raise ValueError("no measurements in this interval; record a coverage gap instead")
            if row["supply_source"] not in SOURCES:
                raise ValueError("identify the documented supply source or use mixed_or_unknown")
            key = row["site_code"],day.isoformat(),row["supply_source"]
            groups[key].append((start,end,observed,energised))
        except (ValueError, InvalidOperation) as exc:
            raise ValueError(f"CSV row {number}: {exc}") from exc
    result=[]
    for (site,day,source), intervals in sorted(groups.items()):
        intervals.sort()
        if any(right[0] < left[1] for left,right in zip(intervals,intervals[1:])):
            raise ValueError(f"Overlapping {source} intervals for {site} on {day}")
        observed = sum(i[2] for i in intervals)
        energised = sum(i[3] for i in intervals)
        result.append(dict(site_code=site,local_date=day,supply_source=source,
                           observed_hours=round(observed/60,3),energised_hours=round(energised/60,3),
                           uncovered_hours=round((1440-observed)/60,3)))
    return result


def main():
    import sys
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument("input",type=Path)
    args=parser.parse_args()
    with args.input.open(encoding="utf-8-sig", newline="") as stream:
        reader=csv.DictReader(stream)
        if list(reader.fieldnames or []) != list(COLUMNS):
            parser.error("use the columns in logger-observations.csv")
        try:
            results=summaries(reader)
        except ValueError as exc:
            parser.error(str(exc))
    out=csv.DictWriter(sys.stdout,fieldnames=["site_code","local_date","supply_source","observed_hours","energised_hours","uncovered_hours"])
    out.writeheader()
    out.writerows(results)


if __name__ == "__main__":
    main()
