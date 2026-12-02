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


def player_html():
    records = json.loads((MEDIA / "editions.json").read_text())["episodes"]
    record = next(item for item in records if item["id"] == SLUG)
    chapters = []
    for chapter in record["chapters"]:
        seconds = chapter["seconds"]
        title = escape(chapter["title"])
        chapters.append(f'<li><button type="button" data-seek="{seconds}" data-title="{title}"><time>{clock(seconds)}</time><span>{title}</span></button></li>')

    passages = []
    cues = (MEDIA / f"{SLUG}.vtt").read_text().strip().split("\n\n")[1:]
    for cue in cues:
        timing, narration = cue.split("\n", 1)
        seconds = start_seconds(timing)
        stamp = clock(seconds)
        button = f'<button type="button" data-seek="{seconds:.3f}" data-title="Passage at {stamp}" aria-label="Play passage at {stamp}"><time>{stamp}</time></button>'
        passages.append(f'<li>{button}<p>{escape(narration)}</p></li>')

    return fill_template((TEMPLATES / "player.html").read_text(), {
        "TITLE": escape(record["title"]), "SUMMARY": escape(record["summary"]),
        "URL": "/media/" + SLUG, "SOURCE": escape(record["sourceUrl"], quote=True),
        "DURATION": clock(record["duration"]), "SECONDS": str(record["duration"]),
        "CHAPTERS": "\n".join(chapters), "TRANSCRIPT": "\n".join(passages),
    })


def write_edition(origin, title, summary):
    page = fill_template((TEMPLATES / "metering-page.html").read_text(), {
        "TITLE": escape(title), "SUMMARY": escape(summary, quote=True),
        "ORIGIN": origin, "URL": "/media/" + SLUG, "PLAYER": player_html(),
    })
    (MEDIA / (SLUG + ".html")).write_text(page)
