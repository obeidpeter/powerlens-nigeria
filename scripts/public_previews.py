"""Publish a single HTML link preview and canonical URL for every public reading page."""
import re
from html import escape
from html.parser import HTMLParser
from pathlib import Path
from urllib.parse import urlsplit

from search_page_text import PageText

DIST = Path(__file__).resolve().parents[1] / "dist"
BLOCK = re.compile(r"<!--publication-preview-->.*?<!--/publication-preview-->", re.S)
CANONICAL = re.compile(r"""<link\b(?=[^>]*\brel=["']canonical["'])[^>]*>""", re.I)
SOCIAL = re.compile(r"""<meta\b(?=[^>]*\b(?:property|name)=["'](?:og|twitter):[^"']+["'])[^>]*>""", re.I)


class Metadata(HTMLParser):
    def __init__(self):
        super().__init__()
        self.canonical = ""
        self.tags = {}

    def handle_starttag(self, tag, attrs):
        a = dict(attrs)
        if tag == "link" and "canonical" in a.get("rel", "").split():
            self.canonical = a.get("href", "")
        if tag == "meta":
            self.tags[a.get("property") or a.get("name")] = a.get("content", "")


SECTION_IMAGES = {
    "/history": ("powerlens-history", "PowerLens editorial illustration from the history of Nigeria’s electricity sector."),
    "/intelligence": ("powerlens-intelligence", "PowerLens editorial illustration from the quarterly electricity finance brief."),
    "/grid-disturbances.html": ("powerlens-intelligence", "PowerLens editorial illustration from the quarterly electricity finance brief."),
    "/money-flow.html": ("powerlens-intelligence", "PowerLens editorial illustration from the quarterly electricity finance brief."),
    "/solutions.html": ("powerlens-solutions", "PowerLens editorial illustration of electricity supply options."),
    "/market-power-options.html": ("powerlens-solutions", "PowerLens editorial illustration of electricity supply options."),
    "/reform-effects.html": ("powerlens-reform-effects", "PowerLens illustration from the tenant and tariff reporting guide."),
}


def artwork(path):
    for prefix, (name, alt) in SECTION_IMAGES.items():
        if path == prefix or path.startswith((prefix + "/", prefix + ".")):
            return "/assets/share/" + name + ".jpg", alt
    if path.startswith(("/states/", "/atlas-", "/distributors/")) or path == "/state-markets.html":
        return "/assets/share/nigeria-atlas.jpg", "PowerLens Atlas. Map of Nigeria’s 36 states and the Federal Capital Territory."
    if path in {"/tracker.html", "/monitor-ledger.html", "/bayelsa-grant.html", "/after-the-ribbon.html", "/right-of-reply.html"}:
        return "/assets/share/powerlens-monitor.jpg", "PowerLens Monitor. A field engineer surveys an electricity connection."
    if path == "/media.html":
        return "/media/show-cover.jpg", "PowerLens Nigeria above two transmission pylons at dusk."
    return "/assets/share/powerlens-nigeria.jpg", "PowerLens Nigeria. A transmission line crosses the evening skyline."


def publish():
    main = Metadata()
    main.feed((DIST / "index.html").read_text().split("</head>", 1)[0])
    site = urlsplit(main.canonical)
    if site.scheme != "https" or not site.netloc:
        raise ValueError("Expected the public HTTPS origin on the homepage")
    origin = site.scheme + "://" + site.netloc
    for file in sorted(DIST.rglob("*.html")):
        path = "/" + file.relative_to(DIST).as_posix()
        if path.endswith("/index.html"):
            path = path[:-len("index.html")]
        original = file.read_text()
        head, close, body = original.partition("</head>")
        info = PageText()
        info.feed(head)
        if not close or not info.indexable or "<!--feature-share-->" in head:
            continue
        old = Metadata()
        old.feed(head)
        image, alt = artwork(path)
        title = " ".join("".join(info.title).split())
        desc = info.description or ("Find the original publisher and verified archive copies behind PowerLens source records." if path == "/source-archive-coverage.html" else title)
        if not title or not (DIST / image[1:]).is_file():
            raise ValueError(f"Missing title or artwork on {path}")
        canonical = origin + path
        width, height = (3000, 3000) if image == "/media/show-cover.jpg" else (1200, 630)
        card_type = old.tags.get("og:type") or ("article" if path.startswith(("/reports/", "/states/")) and not path.endswith("/") else "website")
        og = {"type":card_type, "locale":"en_NG", "site_name":"PowerLens Nigeria", "title":title,
              "description":desc, "url":canonical, "image":origin + image, "image:alt":alt,
              "image:type":"image/jpeg", "image:width":str(width), "image:height":str(height)}
        twitter = {"card":"summary_large_image", "title":title, "description":desc, "image":origin+image, "image:alt":alt}
        head = SOCIAL.sub("", CANONICAL.sub("", BLOCK.sub("", head)))
        head = re.sub(r"^[ \t]+$", "", head, flags=re.M).rstrip()
        tags = [f'<link rel="canonical" href="{escape(canonical, quote=True)}">']
        if not info.description:
            head += f'\n<meta name="description" content="{escape(desc, quote=True)}">'
        for attr, prefix, values in (("property", "og", og), ("name", "twitter", twitter)):
            tags.extend(f'<meta {attr}="{prefix}:{k}" content="{escape(v, quote=True)}">' for k, v in values.items())
        document = head + "\n<!--publication-preview-->\n" + "\n".join(tags) + "\n<!--/publication-preview-->\n" + close + body
        if document != original:
            file.write_text(document, encoding='utf-8', newline='\n')


if __name__ == "__main__":
    publish()
