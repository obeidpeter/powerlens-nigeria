"""Check the static link cards as a crawler without a JavaScript runtime."""
from html.parser import HTMLParser
from pathlib import Path
from urllib.parse import urlsplit
import runpy
import unittest

from PIL import Image

ROOT = Path(__file__).resolve().parents[1]
cards = runpy.run_path(str(ROOT / 'scripts/feature-share-cards.py'))


class Metadata(HTMLParser):
    def __init__(self):
        super().__init__()
        self.tags = {}
        self.canonical = None

    def handle_starttag(self, tag, attributes):
        attrs = dict(attributes)
        if tag == 'meta':
            name = attrs.get('property') or attrs.get('name')
            self.tags.setdefault(name, []).append(attrs.get('content'))
        if tag == 'link' and attrs.get('rel') == 'canonical':
            self.canonical = attrs['href']


class ShareCardTests(unittest.TestCase):
    def test_each_published_feature_has_one_distinct_social_image(self):
        image_urls = set()
        for card in cards['CARDS']:
            with self.subTest(page=card.page):
                document = (ROOT / 'dist' / card.page).read_text()
                head = Metadata()
                head.feed(document.partition('</head>')[0])
                for name in ('og:title','og:description','og:type','og:url','og:image','og:image:alt',
                             'og:image:type','og:image:width','og:image:height','twitter:card',
                             'twitter:title','twitter:description','twitter:image','twitter:image:alt'):
                    self.assertEqual(len(head.tags.get(name, [])), 1, name)
                    self.assertTrue(head.tags[name][0], name)
                self.assertEqual(head.tags['og:url'], [head.canonical])
                self.assertEqual(head.tags['twitter:card'], ['summary_large_image'])
                for key in ('title', 'description', 'image'):
                    self.assertEqual(head.tags['og:'+key], head.tags['twitter:'+key])
                url = head.tags['og:image'][0]
                parsed = urlsplit(url)
                self.assertEqual(parsed.scheme, 'https')
                self.assertEqual(parsed.netloc, urlsplit(head.canonical).netloc)
                self.assertNotIn(url, image_urls)
                image_urls.add(url)
                with Image.open(ROOT / 'dist' / parsed.path.lstrip('/')) as artwork:
                    self.assertEqual(artwork.format, 'JPEG')
                    self.assertEqual(artwork.size, (1200, 630))
                self.assertEqual(head.tags['og:image:type'], ['image/jpeg'])
                self.assertEqual(head.tags['og:image:width'], ['1200'])
                self.assertEqual(head.tags['og:image:height'], ['630'])
        self.assertEqual(len(image_urls), 6)

    def test_rebuild_consumes_old_tags_without_duplicating_or_changing_body(self):
        card = cards['CARDS'][0]
        before = ('<html><head><title>Receipt &amp; units</title><meta name="description" content="Naira &amp; kWh">'
                  '<link rel="canonical" href="https://example.test/receipt-check.html">'
                  '<meta property="og:image" content="/old.webp"></head><body>Reader content</body></html>')
        finish = cards['with_preview']
        rebuilt = finish(before, card)
        self.assertEqual(rebuilt.partition('</head>')[2], before.partition('</head>')[2])
        self.assertEqual(finish(rebuilt, card), rebuilt)
        self.assertEqual(rebuilt.count('property="og:image"'), 1)
        self.assertNotIn('old.webp', rebuilt)
        self.assertIn('content="Receipt &amp; units"', rebuilt)


if __name__ == '__main__':
    unittest.main()
