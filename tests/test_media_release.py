import json
import re
from html import unescape
import sys
import unittest
import xml.etree.ElementTree as ET
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
DIST = ROOT / "dist"
sys.path.insert(0, str(ROOT / "editorial"))
from release import rss


class MeteringRelease(unittest.TestCase):
    def setUp(self):
        self.edition = json.loads((DIST / "media/editions.json").read_text())["episodes"][0]
        self.page = (DIST / self.edition["path"].lstrip("/")).read_text()

    def test_playable_assets_with_transcript_and_captions(self):
        for ext in ("mp3", "mp4", "vtt", "txt"):
            path = DIST / "media" / ("metering-rollout." + ext)
            self.assertTrue(path.stat().st_size > 50)
            self.assertIn(path.name, self.page)
        audio = DIST / self.edition["audio"].lstrip("/")
        self.assertEqual(audio.stat().st_size, self.edition["bytes"])
        self.assertIn("ftyp", (DIST / "media/metering-rollout.mp4").read_bytes()[:32].decode("latin1"))
        self.assertGreater(self.edition["duration"], 30)
        captions = (DIST / "media/metering-rollout.vtt").read_text().rstrip().split("\n\n")[1:]
        self.assertEqual(self.edition["transcript"], "\n\n".join(cue.split("\n",1)[1] for cue in captions))
        def seconds(stamp):
            h,m,s = stamp.split(":")
            return int(h)*3600+int(m)*60+float(s)
        marks = [[seconds(t) for t in c.split("\n")[0].split(" --> ")] for c in captions]
        self.assertTrue(all(start < end for start,end in marks))
        self.assertTrue(all(marks[i][1] == marks[i+1][0] for i in range(len(marks)-1)))
        self.assertAlmostEqual(marks[-1][1], self.edition["duration"], places=1)
        self.assertIn("synthetic voice",self.page)
        for item in self.edition["chapters"]:
            self.assertIn(f'data-seek="{item["seconds"]}"',self.page)

    def test_transcript_seeks_match_captions_in_both_players(self):
        captions = (DIST / "media/metering-rollout.vtt").read_text().strip().split("\n\n")[1:]
        expected = []
        for cue in captions:
            timings, text = cue.split("\n", 1)
            hours, minutes, seconds = timings.split(" --> ", 1)[0].split(":")
            expected.append((int(hours)*3600 + int(minutes)*60 + float(seconds), text))
        for page in [self.page, (DIST / "media.html").read_text()]:
            transcript = re.search(r'<ol class="recording-passages">(.*?)</ol>', page, re.S).group(1)
            cues = re.findall(r'data-seek="([\d.]+)"[^>]*>.*?</button><p>(.*?)</p>', transcript, re.S)
            self.assertEqual([(float(start), unescape(text)) for start, text in cues], expected)
            for dest in ["chapters", "transcript", "sources"]:
                self.assertIn(f'href="#{dest}"', page)
                self.assertEqual(page.count(f'id="{dest}"'), 1)
            self.assertIn(self.edition["sourceUrl"], page)
            self.assertIn('src="/media/chapters.js"', page)
            for local in re.findall(r'(?:src|poster)="(/media/[^"]+)"', page):
                self.assertTrue((DIST / local.lstrip("/")).is_file(), local)

    def test_release_is_in_feed_after_editorial_export(self):
        origin = "https://powerlens-test.example"
        tree = ET.fromstring(rss([],origin,[self.edition]))
        enclosure = tree.find("./channel/item/enclosure")
        self.assertEqual(enclosure.attrib, {"url":origin+self.edition["audio"],"length":str(self.edition["bytes"]),"type":"audio/mpeg"})
        deployed = ET.parse(DIST/"media/feed.xml")
        enclosure = deployed.find("./channel/item/enclosure")
        self.assertEqual(enclosure.get("length"),str(self.edition["bytes"]))
        self.assertTrue(enclosure.get("url").endswith(self.edition["audio"]))
        self.assertIn(self.edition["path"],(DIST/"media.html").read_text())


if __name__ == "__main__":
    unittest.main()
