"""Source freshness & link-rot watchdog for PowerLens Nigeria.

Checks review-due dates across PowerLens's primary regulatory registers and
optionally performs respectful HTTP HEAD/GET verification of official NERC/SERC
source URLs. Produces JSON or Markdown reports suitable for GitHub Actions Issues.
"""
import argparse
import csv
import json
import sys
from datetime import date
from pathlib import Path
from urllib.error import HTTPError, URLError
from urllib.request import Request, urlopen

ROOT = Path(__file__).resolve().parents[1]
DIST = ROOT / "dist"


def collect_review_items(root=ROOT):
    """Collect dated review schedules from primary PowerLens datasets."""
    items = []
    reg_csv = root / "dist/data/state-regulators.csv"
    if reg_csv.is_file():
        with reg_csv.open(encoding="utf-8-sig", newline="") as stream:
            rows = list(csv.DictReader(stream))
        due_dates = sorted({r.get("next_review_due", "") for r in rows if r.get("next_review_due")})
        for due in due_dates:
            count = sum(1 for r in rows if r.get("next_review_due") == due)
            items.append({
                "dataset": "State regulators directory (dist/data/state-regulators.csv)",
                "due_date": due,
                "detail": f"{count} jurisdiction records due for monthly NERC/SERC transfer review.",
            })

    review_json = root / "atlas/regulatory-review.json"
    if review_json.is_file():
        data = json.loads(review_json.read_text(encoding="utf-8"))
        for slug, info in (data.get("state_regulators") or {}).items():
            if info.get("status") == "order" and info.get("deadline"):
                items.append({
                    "dataset": f"State transfer deadline ({slug})",
                    "due_date": info["deadline"],
                    "detail": f"{info.get('name', slug)} transfer order completion deadline ({info['deadline']}).",
                })

    caps_json = root / "research/energy-caps.json"
    if caps_json.is_file():
        caps = json.loads(caps_json.read_text(encoding="utf-8"))
        # Monthly NERC caps normally refresh the following month.
        ym = caps.get("month", "")
        if len(ym) == 7 and ym[4] == "-":
            year, month = int(ym[:4]), int(ym[5:7])
            next_year, next_month = (year + 1, 1) if month == 12 else (year, month + 1)
            items.append({
                "dataset": "NERC monthly unmetered energy caps (research/energy-caps.json)",
                "due_date": f"{next_year:04d}-{next_month:02d}-15",
                "detail": f"Current cap table covers {ym}; check NERC portal for {next_year:04d}-{next_month:02d} PDFs.",
            })

    return items


def collect_source_urls(root=ROOT):
    """Collect deduplicated official HTTPS source URLs across primary registers."""
    urls = set()
    reg_csv = root / "dist/data/state-regulators.csv"
    if reg_csv.is_file():
        with reg_csv.open(encoding="utf-8-sig", newline="") as stream:
            for row in csv.DictReader(stream):
                for key in ("source", "status_evidence", "contact_source"):
                    val = (row.get(key) or "").split("#", 1)[0].strip()
                    if val.startswith("https://"):
                        urls.add(val)
    tariffs_json = root / "research/state-tariff-orders.json"
    if tariffs_json.is_file():
        data = json.loads(tariffs_json.read_text(encoding="utf-8"))
        for order in data.get("orders", []):
            for key in ("url", "nerc_notice_url"):
                val = (order.get(key) or "").split("#", 1)[0].strip()
                if val.startswith("https://"):
                    urls.add(val)
    caps_json = root / "research/energy-caps.json"
    if caps_json.is_file():
        data = json.loads(caps_json.read_text(encoding="utf-8"))
        if data.get("index", "").startswith("https://"):
            urls.add(data["index"])
        for f in data.get("files", []):
            if f.get("url", "").startswith("https://"):
                urls.add(f["url"])
    return sorted(urls)


def probe_url(url, timeout=15):
    headers = {"User-Agent": "PowerLens-Nigeria-Source-Watchdog/1.0 (+https://github.com/obeidpeter/powerlens-nigeria)"}
    for method in ("HEAD", "GET"):
        req = Request(url, headers=headers, method=method)
        try:
            with urlopen(req, timeout=timeout) as resp:
                code = getattr(resp, "status", 200)
                return {"url": url, "ok": 200 <= code < 400, "status": code, "error": ""}
        except HTTPError as err:
            if method == "HEAD" and err.code in (403, 405, 501):
                continue
            return {"url": url, "ok": False, "status": err.code, "error": str(err.reason)}
        except (URLError, TimeoutError, OSError) as err:
            return {"url": url, "ok": False, "status": 0, "error": str(err)}
    return {"url": url, "ok": False, "status": 0, "error": "No response"}


def audit(root=ROOT, today=None, check_urls=False, timeout=15, max_urls=None):
    today_date = date.fromisoformat(today) if today else date.today()
    items = collect_review_items(root)
    overdue = []
    upcoming = []
    for item in items:
        due = date.fromisoformat(item["due_date"])
        delta = (due - today_date).days
        entry = {**item, "days_until_due": delta}
        if delta <= 0:
            overdue.append(entry)
        elif delta <= 14:
            upcoming.append(entry)

    broken_urls = []
    checked_count = 0
    if check_urls:
        urls = collect_source_urls(root)
        if max_urls is not None:
            urls = urls[:max_urls]
        for url in urls:
            checked_count += 1
            res = probe_url(url, timeout=timeout)
            if not res["ok"]:
                broken_urls.append(res)

    return {
        "checked_on": today_date.isoformat(),
        "overdue_reviews": overdue,
        "upcoming_reviews": upcoming,
        "urls_checked": checked_count,
        "broken_urls": broken_urls,
        "has_issues": bool(overdue or broken_urls),
    }


def format_markdown(report):
    lines = [
        f"## PowerLens Source Freshness & Link-Rot Watchdog ({report['checked_on']})",
        "",
        f"- **Overdue editorial reviews:** {len(report['overdue_reviews'])}",
        f"- **Upcoming reviews (next 14 days):** {len(report['upcoming_reviews'])}",
        f"- **Official source URLs checked:** {report['urls_checked']}",
        f"- **Broken / unreachable URLs:** {len(report['broken_urls'])}",
        "",
    ]
    if report["overdue_reviews"]:
        lines.append("### Overdue Reviews")
        for item in report["overdue_reviews"]:
            lines.append(f"- **{item['dataset']}** — due `{item['due_date']}` ({abs(item['days_until_due'])} day(s) past due): {item['detail']}")
        lines.append("")
    if report["upcoming_reviews"]:
        lines.append("### Upcoming Reviews (within 14 days)")
        for item in report["upcoming_reviews"]:
            lines.append(f"- **{item['dataset']}** — due `{item['due_date']}` (in {item['days_until_due']} day(s)): {item['detail']}")
        lines.append("")
    if report["broken_urls"]:
        lines.append("### Broken or Unreachable Source URLs")
        for item in report["broken_urls"]:
            lines.append(f"- `{item['status'] or 'ERR'}` {item['url']} — {item['error']}")
        lines.append("")
    if not report["has_issues"] and not report["upcoming_reviews"]:
        lines.append("All scheduled reviews are current and no broken source links were detected.")
    return "\n".join(lines) + "\n"


def main(argv=None):
    parser = argparse.ArgumentParser(description="Check PowerLens editorial review schedules and source URL health.")
    parser.add_argument("--today", help="Reference date (YYYY-MM-DD); defaults to today.")
    parser.add_argument("--check-urls", action="store_true", help="Perform live HTTP checks against official source URLs.")
    parser.add_argument("--timeout", type=int, default=15, help="Per-URL timeout in seconds.")
    parser.add_argument("--max-urls", type=int, help="Limit number of URLs probed.")
    parser.add_argument("--format", choices=("json", "markdown"), default="markdown")
    parser.add_argument("--out", help="Optional path to write the report.")
    parser.add_argument("--fail-on-issues", action="store_true", help="Exit with code 1 if overdue reviews or broken links are found.")
    args = parser.parse_args(argv)

    report = audit(today=args.today, check_urls=args.check_urls, timeout=args.timeout, max_urls=args.max_urls)
    rendered = json.dumps(report, ensure_ascii=False, indent=2) + "\n" if args.format == "json" else format_markdown(report)
    if args.out:
        Path(args.out).write_text(rendered, encoding="utf-8", newline="\n")
    else:
        sys.stdout.write(rendered)
    return 1 if (args.fail_on_issues and report["has_issues"]) else 0


if __name__ == "__main__":
    raise SystemExit(main())
