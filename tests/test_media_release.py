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

    def test_feature_player_retains_the_recorded_transcript_and_timecoded_chapters(self):
        from html.parser import HTMLParser
        class Tags(HTMLParser):
            def __init__(self):
                super().__init__(); self.tags = []
            def handle_starttag(self, tag, attrs):
                self.tags.append((tag, dict(attrs)))
        parsed=Tags(); parsed.feed(self.page)
        ids=[attrs["id"] for _,attrs in parsed.tags if "id" in attrs]
        self.assertEqual(len(ids),len(set(ids)))
        for ident in ("released-heading","listen","audio-toggle","audio-position","audio-elapsed",
                      "episode-film-heading","chapters","transcript","sources","episode-current-passage","episode-all-passages"):
            self.assertIn(ident,ids)
        self.assertTrue(any(tag=="audio" and "controls" in a for tag,a in parsed.tags))
        self.assertTrue(any(tag=="details" and a.get("id")=="episode-all-passages" and "open" in a for tag,a in parsed.tags))
        slider=next(a for _,a in parsed.tags if a.get("id")=="audio-position")
        self.assertEqual(float(slider["max"]),self.edition["duration"])
        self.assertIn('1:18',self.page)
        self.assertIn('Synthetic narration',self.page)
        self.assertIn('AI-generated illustration · PowerLens Nigeria',self.page)
        self.assertTrue((DIST/'assets/feature-edition/meter-at-dusk.webp').is_file())
        chapter_positions=[float(a["data-start"]) for tag,a in parsed.tags if tag=="button" and "data-start" in a]
        cues=[float(a["data-seek"]) for tag,a in parsed.tags if tag=="button" and "data-seek" in a and "data-start" not in a]
        self.assertEqual(len(chapter_positions),len(self.edition["chapters"]))
        self.assertTrue(all(start in cues for start in chapter_positions))
        self.assertIn(self.edition["transcript"].split("\n\n")[0],self.page)


if __name__ == "__main__":
    unittest.main()
