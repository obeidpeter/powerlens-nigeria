"""Render the published metering player from its release catalogue and timed captions."""
import json
from html import escape
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
MEDIA = ROOT / "dist/media"
TEMPLATES = ROOT / "institution/media"
SLUG = "metering-rollout"


def clock(seconds):
    return f"{int(seconds)//60}:{int(seconds)%60:02}"


def start_seconds(cue):
    start = cue.split(" --> ", 1)[0]
    hours, minutes, seconds = start.split(":")
    return int(hours) * 3600 + int(minutes) * 60 + float(seconds)


def fill_template(template, values):
    for key, value in values.items():
        template = template.replace("{{" + key + "}}", value)
    return template


def player_html(feature=False):
    records = json.loads((MEDIA / "editions.json").read_text())["episodes"]
    record = next(item for item in records if item["id"] == SLUG)
    cues = (MEDIA / f"{SLUG}.vtt").read_text().strip().split("\n\n")[1:]
    cue_starts = [start_seconds(cue.split("\n", 1)[0]) for cue in cues]
    chapters = []
    for chapter in record["chapters"]:
        seconds = chapter["seconds"]
        title = escape(chapter["title"])
        spoken_start = next((start for start in cue_starts if int(start) == seconds), seconds)
        native = f'<a class="recording-seek-link" href="/media/{SLUG}.mp3#t={spoken_start:.3f}">{clock(seconds)} · {title}</a>'
        chapters.append(f'<li>{native}<button type="button" data-seek="{seconds}" data-start="{spoken_start:.3f}" data-title="{title}"><time>{clock(seconds)}</time><span>{title}</span></button></li>')

    passages = []
    for cue in cues:
        timing, narration = cue.split("\n", 1)
        seconds = start_seconds(timing)
        stamp = clock(seconds)
        button = f'<button type="button" data-seek="{seconds:.3f}" data-title="Passage at {stamp}" aria-label="Play passage at {stamp}"><time>{stamp}</time></button>'
        native = f'<a class="recording-seek-link" href="/media/{SLUG}.mp3#t={seconds:.3f}" aria-label="Listen from {stamp}">{stamp}</a>'
        passages.append(f'<li>{native}{button}<p>{escape(narration)}</p></li>')

    source_table = fill_template((TEMPLATES / "metering-sources.html").read_text(), {"SOURCE": escape(record["sourceUrl"], quote=True)})
    name = "metering-feature.html" if feature else "player.html"
    return fill_template((TEMPLATES / name).read_text(), {
        "TITLE": escape(record["title"]), "SUMMARY": escape(record["summary"]),
        "URL": "/media/" + SLUG, "SOURCE": escape(record["sourceUrl"], quote=True),
        "DURATION": clock(record["duration"]), "SECONDS": str(record["duration"]),
        "CHAPTERS": "\n".join(chapters), "TRANSCRIPT": "\n".join(passages), "SOURCE_TABLE": source_table,
        "OPENING": escape(cues[0].split("\n", 1)[1]),
    })


def write_edition(origin, title, summary):
    page = fill_template((TEMPLATES / "metering-page.html").read_text(), {
        "TITLE": escape(title), "SUMMARY": escape(summary, quote=True),
        "ORIGIN": origin, "URL": "/media/" + SLUG, "PLAYER": player_html(feature=True),
    })
    (MEDIA / (SLUG + ".html")).write_text(page)


if __name__ == "__main__":
    import xml.etree.ElementTree as ET
    from urllib.parse import urlsplit
    import sys
    sys.path.insert(0, str(ROOT / "editorial"))
    from release import rss
    link = ET.parse(MEDIA / "feed.xml").findtext("./channel/link")
    site = urlsplit(link)
    origin = f"{site.scheme}://{site.netloc}"
    editions = json.loads((MEDIA / "editions.json").read_text())["episodes"]
    items = json.loads((ROOT / "dist/data/editorial.json").read_text())["items"]
    record = next(item for item in editions if item["id"] == SLUG)
    write_edition(origin, record["title"], record["summary"])
    (MEDIA / "feed.xml").write_bytes(rss(items, origin, editions))
