"""Publish the homepage's render-blocking styles in their original cascade order."""
from hashlib import sha256
from pathlib import Path
import re

DIST = Path(__file__).resolve().parents[1] / "dist"
SHEETS = ("style.css", "discovery.css", "reader-edition.css", "reader-display.css")
LINK = re.compile(r'<link rel="stylesheet" href="/(?:style|discovery|reader-edition|reader-display|assets/home)\.css(?:\?v=[a-f0-9]+)?">')


def build():
    base = (DIST / SHEETS[0]).read_text(encoding="utf-8")
    reading = (DIST / "reading.css").read_text(encoding="utf-8")
    base = base.replace('@import url("/reading.css");', reading, 1)
    combined = "\n".join([base, *((DIST / name).read_text(encoding="utf-8") for name in SHEETS[1:])])
    data = combined.encode("utf-8")
    (DIST / "assets/home.css").write_bytes(data)
    version = sha256(data).hexdigest()[:16]
    home = DIST / "index.html"
    markup = home.read_text(encoding="utf-8")
    first = LINK.search(markup)
    if not first:
        raise ValueError("Homepage is missing its shared stylesheets.")
    link = f'<link rel="stylesheet" href="/assets/home.css?v={version}">'
    head, end, body = markup.partition("</head>")
    head = head[:first.start()] + link + LINK.sub("", head[first.end():])
    # Other page generators insert one link per line. Keep repeated builds byte-identical.
    head = re.sub(r"\n(?:[ \t]*\n)+", "\n", head)
    home.write_text(head + end + body, encoding="utf-8", newline="\n")


if __name__ == "__main__":
    build()
