"""Build crawler-readable cards for the six Grid After Dark features.

The release uses checked-in JPEGs. Pass --render-images when the artwork changes.
"""
import argparse
from dataclasses import dataclass
from html import escape
from html.parser import HTMLParser
from pathlib import Path
import re
from urllib.parse import urljoin, urlsplit

DIST = Path(__file__).resolve().parents[1] / 'dist'
SIZE = (1200, 630)
OUTPUT = 'assets/share'
START = '<!--feature-share-->'
END = '<!--/feature-share-->'


@dataclass(frozen=True)
class Card:
    page: str
    heading: str
    artwork: str
    alt: str
    kind: str = 'website'


CARDS = (
    Card('receipt-check.html', 'Receipt Check', 'grid-dark/receipt-at-dusk.webp',
         'Illustration of a prepaid receipt held beside an electricity meter.'),
    Card('service-window.html', 'Shop Shift Planner', 'feature-edition/tailor-workbench.webp',
         'Illustration of sewing equipment, an iron and lights in a tailoring workshop.'),
    Card('atlas.html', 'Electricity Atlas', 'feature-edition/abuja-terrain.webp',
         'Illustrated aerial view of the terrain around Abuja.'),
    Card('history/zungeru.html', 'Zungeru hydropower', 'feature-edition/zungeru-dusk.webp',
         'Illustration of Zungeru dam at dusk.', 'article'),
    Card('evidence-register.html', 'Source Register', 'grid-dark/policy-thumb.webp',
         'Illustration of an electrical drawing and a pencil.'),
    Card('media/metering-rollout.html', 'Metering rollout', 'feature-edition/meter-at-dusk.webp',
         'Illustration of an electricity meter on a building at dusk.', 'article'),
)


class Head(HTMLParser):
    def __init__(self):
        super().__init__()
        self.reading_title = False
        self.title = ''
        self.description = ''
        self.canonical = ''

    def handle_starttag(self, tag, attributes):
        attrs = dict(attributes)
        if tag == 'title':
            self.reading_title = True
        elif tag == 'link' and 'canonical' in attrs.get('rel', '').split():
            self.canonical = attrs.get('href', '')
        elif tag == 'meta' and attrs.get('name') == 'description':
            self.description = attrs.get('content', '')

    def handle_data(self, data):
        if self.reading_title:
            self.title += data

    def handle_endtag(self, tag):
        if tag == 'title':
            self.reading_title = False


def image_path(card):
    return f'{OUTPUT}/{Path(card.page).stem}.jpg'


def with_preview(document, card):
    before, close, body = document.partition('</head>')
    info = Head()
    info.feed(before)
    url = urlsplit(info.canonical)
    if not close or not info.title.strip() or not info.description or url.scheme != 'https' or url.path != '/' + card.page:
        raise ValueError(f'Missing title, description or canonical HTTPS address in {card.page}')
    image = urljoin(info.canonical, '/' + image_path(card))
    alt = f'PowerLens Nigeria · {card.heading}. {card.alt}'
    og = {'type': card.kind, 'locale': 'en_NG', 'site_name': 'PowerLens Nigeria',
          'title': info.title.strip(), 'description': info.description, 'url': info.canonical,
          'image': image, 'image:type': 'image/jpeg', 'image:width': str(SIZE[0]),
          'image:height': str(SIZE[1]), 'image:alt': alt}
    twitter = {'card': 'summary_large_image', 'title': og['title'], 'description': info.description,
               'image': image, 'image:alt': alt}

    # The article generators can supply an initial OG title or image. Remove
    # those individual tags as well as our previous block to keep one card.
    before = re.sub(re.escape(START) + '.*?' + re.escape(END), '', before, flags=re.S)
    tags = []
    for attr, prefix, values in [('property', 'og', og), ('name', 'twitter', twitter)]:
        for key, value in values.items():
            name = prefix + ':' + key
            before = re.sub(r'<meta\b(?=[^>]*\b' + attr + r'''=["']''' + re.escape(name) + r'''["'])[^>]*>''',
                            '', before, flags=re.I)
            tags.append(f'<meta {attr}="{name}" content="{escape(value, quote=True)}">')
    return before.rstrip() + '\n' + '\n'.join([START, *tags, END]) + '\n' + close + body


def render_images():
    from PIL import Image, ImageDraw, ImageFont, ImageOps

    font_root = DIST / 'assets'
    brand = ImageFont.truetype(str(font_root / 'inter.woff2'), 29)
    display = ImageFont.truetype(str(font_root / 'barlow-condensed-bold.woff2'), 78)
    (DIST / OUTPUT).mkdir(exist_ok=True)
    for card in CARDS:
        canvas = Image.new('RGB', SIZE, '#07131e')
        with Image.open(font_root / card.artwork) as artwork:
            if card.page == 'service-window.html':
                # The approved panorama is a triptych. Crop each panel separately
                # so the share card retains the sewing machine, iron and bulb.
                edges = (0, 529, 1030, artwork.width)
                for index, (left, right) in enumerate(zip(edges, edges[1:])):
                    panel = artwork.crop((left, 0, right, artwork.height))
                    photo = ImageOps.fit(panel.convert('RGB'), (400, 445), method=Image.Resampling.LANCZOS)
                    canvas.paste(photo, (index * 400, 0))
            else:
                photo = ImageOps.fit(artwork.convert('RGB'), (SIZE[0], 445), method=Image.Resampling.LANCZOS)
                canvas.paste(photo, (0, 0))
        draw = ImageDraw.Draw(canvas)
        draw.rectangle((0, 445, SIZE[0], 449), fill='#56dfeb')
        draw.text((SIZE[0] // 2, 484), 'PowerLens Nigeria', font=brand, anchor='mm', fill='#56dfeb')
        draw.text((SIZE[0] // 2, 558), card.heading, font=display, anchor='mm', fill='#faf2e4')
        canvas.save(DIST / image_path(card), 'JPEG', quality=85, optimize=True)


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--render-images', action='store_true', help='Rebuild the share artwork only.')
    args = parser.parse_args()
    if args.render_images:
        render_images()
    else:
        for card in CARDS:
            if not (DIST / image_path(card)).is_file():
                raise FileNotFoundError(image_path(card))
            path = DIST / card.page
            original = path.read_text()
            new = with_preview(original, card)
            if new != original:
                path.write_text(new)
