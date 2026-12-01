"""Search-friendly canonical pages and projection of explicitly matched national observations."""

from html import escape
from urllib.parse import urlsplit


def html_page(record, origin):
    def e(value):
        return escape(str(value), quote=True)

    title, summary, data = record["title"], record["summary"], record["data"]
    path = "/editorial/" + record["id"] + ".html"
    html = [
        '<!doctype html><html lang="en-NG"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">',
        f'<title>{e(title)} | PowerLens Nigeria</title><meta name="description" content="{e(summary)}"><link rel="canonical" href="{e(origin + path)}">',
        '<link rel="stylesheet" href="/style.css"><script defer src="/shell.js"></script></head><body><main class="pl-wrap pl-page">',
        f'<div class="pl-eyebrow">{e(record["kind"].capitalize())}</div><h1>{e(title)}</h1><p class="pl-deck">{e(summary)}</p>',
        f"<p>{e(record['area'])} · {e(record['reportingPeriod'])} · {e(record['classification'])} · Reviewed {e(record['reviewedAt'][:10])}</p>",
    ]
    if record["body"]:
        html.extend("<p>" + e(p) + "</p>" for p in record["body"].split("\n\n"))
    kind = record["kind"]
    if kind == "indicator":
        html.extend(
            [
                f"<p><strong>{e(data['value']) + ' ' + e(data['unit']) if data['value'] is not None else 'Value unavailable'}</strong></p>",
                f"<p>{e(data['definition'])} {e(data['limitation'])}</p>",
            ]
        )
    if kind == "tracker":
        html.append(
            f"<p>{e(data['owner'])} · {e(data['status'])} · Deadline {e(data['deadline'])}</p>"
        )
    if kind == "layer":
        html.append(
            f"<p>{e(data['count'])} {e(data['technology'])} facilities in this reporting area.</p>"
        )
    if kind == "chart":
        html.append(
            f"<table><caption>{e(data['definition'])}</caption><thead><tr><th>Period</th><th>{e(data['unit'])}</th></tr></thead><tbody>"
        )
        for p in data["points"]:
            html.append(
                f'<tr><th scope="row">{e(p["period"])}</th><td>{e(p["value"])}</td></tr>'
            )
        html.append("</tbody></table>")
    if kind == "sponsor":
        html.append(
            f"<p>Sponsored placement · {e(data['disclosure'])} · Ends {e(data['endDate'])}</p>"
        )
    if kind == "media":
        fmt = data["format"]
        if fmt == "youtube":
            html.append(
                f'<p><a href="https://www.youtube.com/watch?v={e(data["youtubeId"])}">Watch on YouTube</a></p>'
            )
        else:
            html.append(
                f'<{fmt} controls preload="none" aria-label="{e(title)}"><source src="{e(data["assetUrl"])}" type="{e(data["mime"])}"></{fmt}>'
            )
        html.append(f"<p>{e(data['credits'])}</p>")
        for g in data.get("guests", []):
            html.append(f"<h2>{e(g['name'])}</h2><p>{e(g['bio'])}</p>")
        if data.get("chapters"):
            html.append("<h2>Chapters</h2><ol>")
            for c in data["chapters"]:
                html.append(
                    f"<li>{c['seconds'] // 60}:{c['seconds'] % 60:02d} {e(c['title'])}</li>"
                )
            html.append("</ol>")
        html.append("<h2>Transcript</h2>")
        html.extend("<p>" + e(p) + "</p>" for p in data["transcript"].split("\n\n"))
        for u in data.get("relatedUrls", []):
            html.append(
                f'<p><a href="{e(u)}">Supporting material · {e(urlsplit(u).hostname)}</a></p>'
            )
    for key in ["downloadPath", "fileUrl"]:
        if key in data:
            html.append(f'<p><a href="{e(data[key])}">Download research report</a></p>')
    html.append(
        f'<p><a href="{e(record["sourceUrl"])}">{e(record["sourceTitle"])}</a></p><p>{e(record["licence"])} · Revision {record["revision"]} · Review due {e(record["reviewAfter"])}</p>'
    )
    html.append(f'<p class="pl-source" data-review-record="{e(record["id"])}"></p>')
    html.append(
        f'<p><a href="/corrections.html?page={e(path)}">Suggest a correction</a></p></main></body></html>'
    )
    return "".join(html).encode()


def record_source(edition, rec, coverage):
    sid = "desk-" + rec["id"] + "-" + str(rec["revision"])
    sources = edition.get("sources", [])
    if not isinstance(sources, list):
        return None
    if not any(s.get("id") == sid for s in sources):
        sources.append(
            {
                "id": sid,
                "title": rec["sourceTitle"],
                "organisation": urlsplit(rec["sourceUrl"]).hostname,
                "url": rec["sourceUrl"],
                "date": rec["observedAt"],
                "period": rec["reportingPeriod"],
                "geography": coverage,
                "units": rec["data"]["unit"],
                "method": rec["data"]["definition"],
                "limitations": rec["data"]["limitation"],
                "status": rec["classification"],
                "licence": rec["licence"],
                "accessed": rec["reviewedAt"][:10],
            }
        )
    edition["sources"] = sources
    return sid


def project_access_series(edition, items):
    """Project only independently approved Nigeria WDI access records onto the matching annual series."""
    from intake import SOURCE_URL

    series = next((s for s in edition.get("series", []) if s["id"] == "access" and s["unit"] == "%"), None)
    if not series or not series.get("points"):
        return False, None
    points = {p["period"]:p for p in series["points"]}
    earliest = min(points)
    eligible = []
    changed = False
    for rec in items:
        period = rec["reportingPeriod"]
        if (rec["kind"] != "indicator" or rec["scope"] != "national" or rec["area"] != "Nigeria"
                or rec["id"] != "wb-ng-access-" + period or len(period) != 4 or not period.isdigit()
                or period < earliest or rec["sourceUrl"] != SOURCE_URL or rec["data"].get("unit") != "%"
                or rec["data"].get("value") is None):
            continue
        sid = record_source(edition, rec, "Nigeria, population")
        if not sid:
            continue
        point = {"period":period, "value":rec["data"]["value"], "sourceId":sid,
                 "reviewedAt":rec["reviewedAt"], "reviewAfter":rec["reviewAfter"], "editorialRevision":rec["revision"]}
        if points.get(period) != point:
            changed = True
            points[period] = point
        eligible.append(rec)
    if changed:
        series["points"] = [points[period] for period in sorted(points)]
    latest = max(eligible, key=lambda r:r["reportingPeriod"], default=None)
    if latest and latest["reportingPeriod"] == max(points):
        return changed, latest
    return changed, None


def apply_indicators(edition, items):
    """Only same-ID, same-scope, same-unit indicators can replace a national dashboard value."""
    by_id = {
        r["id"]: r
        for r in items
        if r["kind"] == "indicator" and r["scope"] == "national"
    }
    changed, latest = project_access_series(edition, items)
    if latest and "access" not in by_id:
        dashboard_access = next((i for i in edition.get("indicators", []) if i.get("id") == "access"), {})
        if latest["reportingPeriod"] >= dashboard_access.get("period", ""):
            by_id["access"] = dict(latest, data={**latest["data"], "coverage":"Nigeria, population"})
    for i in edition.get("indicators", []):
        rec = by_id.get(i.get("id"))
        if not rec:
            continue
        coverage = rec["data"].get("coverage", rec["area"])
        if (
            i.get("geography", "").casefold() != coverage.casefold()
            or i.get("unit") != rec["data"]["unit"]
            or rec["data"]["value"] is None
        ):
            continue
        if i.get("editorialRevision") == rec["revision"]:
            continue
        sid = record_source(edition, rec, coverage)
        if sid is None:
            continue
        i.update(
            value=rec["data"]["value"],
            period=rec["reportingPeriod"],
            definition=rec["data"]["definition"],
            sourceId=sid,
            editorialRevision=rec["revision"],
            reviewAfter=rec["reviewAfter"],
            reviewedAt=rec["reviewedAt"],
            status=rec["classification"],
            updated=rec["reviewedAt"][:10],
            sourceDate=rec["observedAt"],
        )
        changed = True
    return changed
