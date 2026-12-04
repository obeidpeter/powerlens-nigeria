"""Build the public Right-of-Reply Tracker from editorial/replies/responses.json and monitor_replies.py."""
import csv
import json
from html import escape
from pathlib import Path

from monitor_replies import ORG, PARTIES, REPLY_REQUESTS, TRACE, read_log

ROOT = Path(__file__).resolve().parents[1]
DIST = ROOT / "dist"
DRAFTS = ROOT / "editorial/replies/drafts"
CSV_FIELDS = [
    "organisation_key", "organisation", "record_id", "record_title", "record_url",
    "question_requested", "draft_prepared", "status", "date_asked", "channel",
    "deadline", "reply_summary",
]


def build():
    ledger = json.loads((DIST / "data/monitor-ledger.json").read_text(encoding="utf-8"))
    claims = {r["id"]: (r["title"], r["url"], r["proofNeeded"]) for r in ledger["records"]} | TRACE
    log = read_log()
    reviewed = ledger["reviewed"]

    rows = []
    by_org = []
    for org_key, org_name in ORG.items():
        draft_exists = (DRAFTS / f"{org_key}.md").is_file()
        org_items = []
        for record_id, parties in PARTIES.items():
            if org_key not in parties:
                continue
            title, url, proof = claims[record_id]
            question = REPLY_REQUESTS.get((record_id, org_key), proof)
            logged = log.get((record_id, org_key))
            status = logged["status"] if logged else ("Draft prepared — not yet dispatched" if draft_exists else "No invitation recorded")
            entry = {
                "organisation_key": org_key,
                "organisation": org_name,
                "record_id": record_id,
                "record_title": title,
                "record_url": url,
                "question_requested": question,
                "draft_prepared": "yes" if draft_exists else "no",
                "status": status,
                "date_asked": logged["dateAsked"] if logged else "",
                "channel": logged["channel"] if logged else "",
                "deadline": logged["deadline"] if logged else "",
                "reply_summary": logged.get("reply", "") if logged else "",
            }
            rows.append(entry)
            org_items.append(entry)
        by_org.append((org_key, org_name, draft_exists, org_items))

    dispatched = sum(1 for r in rows if r["date_asked"])
    replied = sum(1 for r in rows if r["status"] == "Replied")
    no_reply = sum(1 for r in rows if r["status"] in ("Declined", "No reply by deadline"))
    drafts_ready = sum(1 for _, _, exists, _ in by_org if exists)

    payload = {
        "reviewed": reviewed,
        "summary": {
            "organisations": len(ORG),
            "draftsPrepared": drafts_ready,
            "questions": len(rows),
            "dispatched": dispatched,
            "replied": replied,
            "declinedOrNoReply": no_reply,
        },
        "entries": rows,
    }
    (DIST / "data/right-of-reply.json").write_text(
        json.dumps(payload, ensure_ascii=False, indent=2) + "\n", encoding="utf-8", newline="\n"
    )
    with (DIST / "data/right-of-reply.csv").open("w", encoding="utf-8-sig", newline="") as stream:
        writer = csv.DictWriter(stream, fieldnames=CSV_FIELDS, lineterminator="\n")
        writer.writeheader()
        writer.writerows(rows)

    cards = []
    for org_key, org_name, draft_exists, items in by_org:
        org_replied = sum(1 for i in items if i["status"] == "Replied")
        org_sent = sum(1 for i in items if i["date_asked"])
        if org_replied:
            badge = f"{org_replied} replied"
            pill_cls = "pl-pill-ok"
        elif org_sent:
            badge = f"{org_sent} sent, awaiting reply"
            pill_cls = "pl-pill-warn"
        else:
            badge = "Draft letter prepared · awaiting editorial dispatch"
            pill_cls = "pl-pill-muted"
        q_list = "".join(
            f'<li><strong><a href="{escape(item["record_url"], quote=True)}">{escape(item["record_title"])}</a></strong> '
            f'— {escape(item["question_requested"])} '
            f'<span class="pl-source">Status: {escape(item["status"])}'
            + (f' (Asked {escape(item["date_asked"])} via {escape(item["channel"])}, due {escape(item["deadline"])})' if item["date_asked"] else "")
            + (f' · Response: {escape(item["reply_summary"])}' if item["reply_summary"] else "")
            + "</span></li>"
            for item in items
        )
        cards.append(
            f'<article class="pl-entry" id="org-{escape(org_key, quote=True)}">'
            f'<h3>{escape(org_name)}</h3>'
            f'<p class="pl-source">{len(items)} documented question{"s" if len(items) != 1 else ""} · <span class="{pill_cls}">{escape(badge)}</span></p>'
            f'<ul>{q_list}</ul></article>'
        )

    html = f'''<!doctype html>
<html lang="en-NG"><head>
<meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="theme-color" content="#07111f"><title>Right-of-reply tracker | PowerLens Nigeria</title>
<meta name="description" content="Public log of questions prepared for electricity institutions, regulators, lenders and contractors, showing dispatch dates, deadlines and replies received.">
<link rel="icon" href="/assets/mark.svg"><link rel="stylesheet" href="/style.css"><link rel="stylesheet" href="/reader-edition.css"><link rel="stylesheet" href="/reader-display.css">
<script defer src="/shell.js"></script><script src="/reader-display.js" defer></script>
</head><body>
<main id="content" class="pl-wrap pl-page">
<header class="pl-pagehead">
<p class="pl-eyebrow"><a href="/monitor-ledger.html">PowerLens Monitor</a></p>
<h1>Right-of-reply tracker</h1>
<p class="pl-deck">Every institution questioned across PowerLens’s promise tracker and investigations, the specific documents requested, and whether a formal request has been dispatched or answered.</p>
</header>
<section class="pl-strip" aria-label="Right-of-reply summary">
<div class="pl-statgrid">
<div class="pl-stat"><strong>{len(ORG)}</strong><b>Institutions tracked</b><p class="pl-source">{drafts_ready} draft letters prepared</p></div>
<div class="pl-stat"><strong>{len(rows)}</strong><b>Documented questions</b><p class="pl-source">Linked to Monitor &amp; traces</p></div>
<div class="pl-stat"><strong>{dispatched}</strong><b>Requests dispatched</b><p class="pl-source">Recorded in editorial reply log</p></div>
<div class="pl-stat"><strong>{replied}</strong><b>Responses published</b><p class="pl-source">{no_reply} declined or past deadline</p></div>
</div>
</section>
<section>
<h2>Editorial standard</h2>
<p>PowerLens prepares document-specific questions for every regulator, utility, ministry, lender or contractor cited in an accountability trace. A draft letter is never described as “sent” until the newsroom records the contact date, channel and deadline in <code>editorial/replies/responses.json</code>. Once dispatched, responses — and failures to reply by deadline — are published here verbatim with context.</p>
<p><a download href="/data/right-of-reply.csv">Download full question &amp; reply ledger (CSV)</a> · <a download href="/data/right-of-reply.json">Download structured JSON</a> · <a href="/monitor-ledger.html">Open the promise tracker</a></p>
</section>
<section>
<h2>Institutions &amp; questions ({len(ORG)})</h2>
<div class="pl-grid">{"".join(cards)}</div>
</section>
</main>
</body></html>
'''
    (DIST / "right-of-reply.html").write_text(html, encoding="utf-8", newline="\n")


if __name__ == "__main__":
    build()
