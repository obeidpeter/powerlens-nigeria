"""Check the complete public reading-page register and the episode offered to podcast apps."""
import json
import struct
import unittest
import xml.etree.ElementTree as ET
from html.parser import HTMLParser
from pathlib import Path
from urllib.parse import urlsplit

DIST = Path(__file__).resolve().parents[1] / "dist"


class Head(HTMLParser):
    def __init__(self):
        super().__init__()
        self.meta = {}
        self.canonical = []

    def handle_starttag(self, tag, attrs):
        a = dict(attrs)
        if tag == "meta":
            key = a.get("property") or a.get("name")
            self.meta.setdefault(key, []).append(a.get("content"))
        if tag == "link" and a.get("rel") == "canonical":
            self.canonical.append(a["href"])


class PublicPreviews(unittest.TestCase):
    def test_every_sitemap_page_offers_one_canonical_and_one_complete_card(self):
        for loc in ET.parse(DIST / "sitemap.xml").iterfind(".//{*}loc"):
            with self.subTest(url=loc.text):
                name = urlsplit(loc.text).path.lstrip("/")
                path = DIST / (name + "index.html" if not name or name.endswith("/") else name)
                head = Head()
                head.feed(path.read_text().split("</head>")[0])
                self.assertEqual(head.canonical, [loc.text])
                self.assertEqual(head.meta.get("og:url"), [loc.text])
                for tag in ("og:title", "og:description", "og:image", "og:image:alt", "twitter:title",
                            "twitter:description", "twitter:image", "twitter:image:alt"):
                    self.assertEqual(len(head.meta[tag]), 1, tag)
                    self.assertTrue(head.meta[tag][0].strip(), tag)
                image = urlsplit(head.meta["og:image"][0])
                self.assertEqual(image.netloc, urlsplit(loc.text).netloc)
                self.assertTrue((DIST / image.path[1:]).is_file())

    def test_podcast_feed_has_public_cover_and_the_declared_media_bytes_and_duration(self):
        ns = {"itunes": "http://www.itunes.com/dtds/podcast-1.0.dtd"}
        channel = ET.parse(DIST / "media/feed.xml").find("channel")
        for tag in ["title", "language", "itunes:author", "itunes:explicit", "itunes:type"]:
            self.assertTrue(channel.findtext(tag, namespaces=ns))
        self.assertTrue(channel.find("itunes:category", ns).get("text"))
        cover = DIST / urlsplit(channel.find("itunes:image", ns).get("href")).path[1:]
        raw = cover.read_bytes()
        self.assertEqual(raw[:3], b"\xff\xd8\xff")
        frames = [raw.find(b"\xff"+bytes([marker])) for marker in (0xc0,0xc2)]
        frame = min(i for i in frames if i >= 0)
        self.assertEqual(struct.unpack(">HHB", raw[frame+5:frame+10]), (3000,3000,3))
        episodes = {e["path"]:e for e in json.loads((DIST / "media/editions.json").read_text())["episodes"]}
        identifiers = set()
        for item in channel.findall("item"):
            guid = item.findtext("guid")
            self.assertNotIn(guid, identifiers)
            identifiers.add(guid)
            self.assertTrue(item.findtext("pubDate"))
            self.assertTrue(item.findtext("{http://purl.org/rss/1.0/modules/content/}encoded"))
            enclosure = item.find("enclosure")
            self.assertIsNotNone(enclosure)
            if urlsplit(guid).path in episodes:
                episode = episodes[urlsplit(guid).path]
                self.assertEqual(int(item.findtext("itunes:duration", namespaces=ns)), round(episode["duration"]))
                self.assertEqual(int(enclosure.get("length")), (DIST / episode["audio"][1:]).stat().st_size)
                self.assertEqual(urlsplit(enclosure.get("url")).path, episode["audio"])
                self.assertEqual(enclosure.get("type"), "audio/mpeg")
        self.assertTrue(all(any(urlsplit(guid).path == route for guid in identifiers) for route in episodes))
