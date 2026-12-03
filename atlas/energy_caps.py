"""NERC's monthly energy caps for unmetered customers.

research/energy-caps.json describes the files NERC published for one month and
research/energy-caps-<month>.csv holds every printed row. This module checks both and builds
what is published from them: dist/data/energy-caps.mjs for the estimated-bill check and
dist/data/energy-caps.csv for download.
"""
import csv
import json
import re
from datetime import date
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
DIST = ROOT / "dist"
SOURCE = ROOT / "research/energy-caps.json"
SOURCE_FIELDS = ["distributor", "state_as_printed", "business_unit", "feeder", "cap_kwh", "pdf_page"]
CSV_FIELDS = ["distributor_slug", "state_as_printed", "business_unit", "feeder", "cap_kwh", "cap_month", "energy_consumed_month",
              "source_url", "source_page", "reviewed"]
DISTRIBUTORS = ["abuja", "benin", "eko", "enugu", "ibadan", "ikeja", "jos", "kaduna", "kano", "port-harcourt", "yola"]


def state_key(printed):
    """The atlas key for a state as NERC prints it."""
    return printed.lower().replace(" ", "-")


def load():
    source = json.loads(SOURCE.read_text(encoding="utf-8"))
    with (ROOT / source["rows"]).open(encoding="utf-8", newline="") as stream:
        reader = csv.DictReader(stream)
        assert reader.fieldnames == SOURCE_FIELDS, "Unexpected columns in " + source["rows"]
        source["table"] = [{**row, "cap_kwh": int(row["cap_kwh"]), "pdf_page": int(row["pdf_page"])} for row in reader]
    check(source)
    return source


def check(source):
    """Refuse rows that could not have been read from the files the source names."""
    date.fromisoformat(source["retrieved"])
    assert re.fullmatch(r"\d{4}-\d\d", source["month"]) and re.fullmatch(r"\d{4}-\d\d", source["consumed"])
    assert source["consumed"] < source["month"], "A cap is published after the month it covers"
    assert source["index"].startswith("https://nerc.gov.ng/")
    files = {item["distributor"]: item for item in source["files"]}
    assert list(files) == DISTRIBUTORS, "One file for each of the eleven distributors, in order"
    states = {state["id"] for state in json.loads((DIST / "data/atlas-states.json").read_text(encoding="utf-8"))["states"]}
    seen = {key: 0 for key in files}
    last_page = dict(seen)
    for row in source["table"]:
        item = files.get(row["distributor"])
        where = " ".join(str(row[name]) for name in SOURCE_FIELDS[:4])
        assert item, where + ": no file is recorded for this distributor"
        assert state_key(row["state_as_printed"]) in states, where + ": unknown state"
        for name in ("state_as_printed", "business_unit", "feeder"):
            assert row[name] and row[name] == " ".join(row[name].split()), where + ": tidy the spacing of " + name
        assert 0 < row["cap_kwh"] < 100000, where + ": check the cap"
        assert last_page[row["distributor"]] <= row["pdf_page"] <= item["pages"], where + ": rows follow the order of the file"
        last_page[row["distributor"]] = row["pdf_page"]
        seen[row["distributor"]] += 1
    for key, item in files.items():
        assert seen[key] == item["rows"] > 0, key + ": the file records " + str(item["rows"]) + " rows, the table holds " + str(seen[key])
        assert item["url"].startswith("https://nerc.gov.ng/wp-content/uploads/") and item["url"].endswith("/" + item["file"]), key
        assert re.fullmatch(r"[0-9a-f]{64}", item["sha256"]), key
        assert "Monthly Energy Cap" in item["heading"] and "NERC/307/2022" in item["order_line"], key
    if source.get("history"):
        months = [entry["month"] for entry in source["history"]]
        assert months == sorted(set(months)), "List historical cap months once, oldest first"
        for entry in source["history"]:
            assert re.fullmatch(r"\d{4}-\d\d", entry["month"]) and entry["month"] < source["month"]
            assert re.fullmatch(r"\d{4}-\d\d", entry["consumed"]) and entry["consumed"] < entry["month"]
            assert (ROOT / entry["rows"]).is_file(), entry["rows"] + ": missing historical cap table"


def module(source):
    """The data the estimated-bill check reads. A feeder NERC lists more than once keeps every cap, in the order printed."""
    files = {}
    for item in source["files"]:
        groups = {}
        for row in source["table"]:
            if row["distributor"] != item["distributor"]:
                continue
            feeders = groups.setdefault((row["state_as_printed"], row["business_unit"]), {})
            feeders.setdefault(row["feeder"], [row["pdf_page"]]).append(row["cap_kwh"])
        files[item["distributor"]] = dict(
            url=item["url"], heading=item["heading"], rows=item["rows"],
            states=list(dict.fromkeys(state_key(state) for state, _ in groups)),
            groups=[[state, unit, [[feeder, *values] for feeder, values in feeders.items()]] for (state, unit), feeders in groups.items()])
    out = dict(month=source["month"], consumed=source["consumed"], reviewed=source["retrieved"], index=source["index"], files=files)
    if source.get("history"):
        history = []
        for entry in source["history"]:
            with (ROOT / entry["rows"]).open(encoding="utf-8", newline="") as stream:
                rows = list(csv.DictReader(stream))
            by_key = {}
            for row in rows:
                by_key.setdefault((row["distributor"], row["business_unit"], row["feeder"]), []).append(int(row["cap_kwh"]))
            history.append(dict(month=entry["month"], consumed=entry["consumed"], caps={
                "|".join(k): sorted(set(v)) for k, v in by_key.items()
            }))
        out["history"] = history
    return out


def csv_rows(source):
    urls = {item["distributor"]: item["url"] for item in source["files"]}
    for row in source["table"]:
        yield dict(distributor_slug=row["distributor"], state_as_printed=row["state_as_printed"], business_unit=row["business_unit"],
                   feeder=row["feeder"], cap_kwh=row["cap_kwh"], cap_month=source["month"], energy_consumed_month=source["consumed"],
                   source_url=urls[row["distributor"]], source_page=row["pdf_page"], reviewed=source["retrieved"])


def write(source):
    built = module(source)
    compact = lambda value: json.dumps(value, ensure_ascii=False, separators=(",", ":"))
    head = {key: value for key, value in built.items() if key != "files"}
    lines = []
    for key, item in built["files"].items():
        groups = ",\n".join("    " + compact(group) for group in item["groups"])
        rest = {name: value for name, value in item.items() if name != "groups"}
        lines.append("  " + compact(key) + ":{" + compact(rest)[1:-1] + ",\"groups\":[\n" + groups + "\n  ]}")
    (DIST / "data/energy-caps.mjs").write_text(
        "// Generated by atlas/energy_caps.py from research/energy-caps.json and its table of rows.\nexport default {\n "
        + compact(head)[1:-1] + ",\n \"files\":{\n" + ",\n".join(lines) + "\n }\n};\n", encoding="utf-8")
    with (DIST / "data/energy-caps.csv").open("w", encoding="utf-8-sig", newline="") as stream:
        writer = csv.DictWriter(stream, fieldnames=CSV_FIELDS)
        writer.writeheader()
        writer.writerows(csv_rows(source))


if __name__ == "__main__":
    write(load())
