"""Render the homepage from the same published observations used by the chart archive."""
from datetime import date
from html import escape
from urllib.parse import urlencode

from publish_chart_editions import chart_release


HEADLINES = (
    ("generation", "Average grid generation", "MW"),
    ("metered", "Active customers metered", "%"),
    ("access", "People with electricity access", "%"),
    ("collections", "Collected by distributors", "bn"),
)

HERO_PICTURE = (
    '<picture class="grid-lead-visual">'
    '<source media="(max-width: 640px)" type="image/avif" srcset="/assets/grid-dark/hero-mobile-440.avif 440w, /assets/grid-dark/hero-mobile.avif 760w" sizes="100vw">'
    '<source media="(max-width: 640px)" srcset="/assets/grid-dark/hero-mobile-440.webp 440w, /assets/grid-dark/hero-mobile.webp 760w" sizes="100vw">'
    '<source type="image/avif" srcset="/assets/grid-dark/hero-960.avif 960w, /assets/grid-dark/hero.avif 1536w" sizes="(max-width: 930px) 57vw, 63vw">'
    '<img src="/assets/grid-dark/hero.webp" srcset="/assets/grid-dark/hero-960.webp 960w, /assets/grid-dark/hero.webp 1536w" '
    'sizes="(max-width: 930px) 57vw, 63vw" width="1536" height="1024" fetchpriority="high" '
    'alt="Illustration of transmission pylons and power lines against a blue dusk sky."></picture>'
)


def indicator_strip(national, *, compact=False):
    rows = {row["id"]: row for row in national["indicators"]}
    sources = {source["id"]: source for source in national["sources"]}
    _, manifest = chart_release(national)
    cards = []
    for key, label, unit in HEADLINES:
        row = rows[key]
        source = sources[row["sourceId"]]
        trend = manifest["homeTrends"][key]
        publisher = source["organisation"]
        if publisher.endswith("(NERC)"):
            publisher = "NERC"
        value = ("₦" if key == "collections" else "") + f'{row["value"]:,}'
        gap = "" if unit == "%" else " "
        trend_link = ""
        if trend.get("series"):
            query = urlencode({"series": trend["series"], "range": "recent", "edition": manifest["revision"]})
            trend_link = f' <a href="/chart.html?{escape(query)}" aria-label="View trend for {escape(label)}">View trend</a>'
        detail = ""
        if not compact:
            reviewed = date.fromisoformat((row.get("reviewedAt") or row["updated"])[:10])
            correction = urlencode({
                "page": "/#indicator-" + key, "claim": f'{label}: {value}{gap}{unit} · {row["period"]}',
                "period": row["period"], "source": source["url"],
            })
            detail = (
                f'<details class="pl-source pl-indicator-review" data-review-indicator="{key}">'
                f'<summary>Reviewed <time datetime="{reviewed.isoformat()}">{reviewed.day} {reviewed:%b %Y}</time></summary>'
                f'<p>{escape(row["definition"])}</p><a class="pl-correct-figure" href="/corrections.html?{escape(correction)}">Suggest a correction</a></details>'
            )
        cards.append(
            f'<div class="pl-stat" id="indicator-{key}"><strong>{value}{gap}<small>{unit}</small></strong><b>{escape(label)}</b>'
            f'<p class="pl-indicator-trend"><span>{escape(trend["comparison"])}</span>{trend_link}</p>'
            f'<a class="pl-indicator-source" href="{escape(source["url"])}">{escape(publisher)} · {escape(row["period"])}</a>{detail}</div>'
        )
    day = date.fromisoformat(national["asOf"][:10])
    directory = ' · <a href="/check.html">All 26 indicators &amp; sources →</a>' if compact else ""
    return (
        '<section class="pl-strip" aria-label="National indicators"><div class="pl-sectionline"><b>National indicators</b>'
        f'<span>Editorial review · {day.day} {day:%b %Y}{directory}</span></div><div class="pl-statgrid">'
        + "".join(cards) + "</div></section>"
    )
