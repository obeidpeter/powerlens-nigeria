"""Produce the original metering film, narration, captions, web edition and podcast feed."""
import json
import math
import subprocess
import sys
import tempfile
import wave
from functools import lru_cache
from array import array
from recording_page import write_edition
from pathlib import Path

from PIL import Image, ImageDraw, ImageFont, ImageOps

ROOT = Path(__file__).resolve().parents[1]
DIST = ROOT / "dist"
MEDIA = DIST / "media"
ORIGIN = "https://powerlens-nigeria.mossy-gleam-3974.chatgpt.site"
SOURCE = "https://nerc.gov.ng/resources/metering-factsheet-for-september-and-october-2026/"
TITLE = "More customers metered. A slower rollout."
SUMMARY = "Nigeria’s metering rate rose as the number of customers newly metered each month fell. Two measures explain how both happened."
SLUG = "metering-rollout"
URL = "/media/" + SLUG
EDITION = "2026-12-01T00:00:00+01:00"
CUES = [
    ("opening", "Nigeria’s meter coverage rose in October. Yet the monthly rollout slowed. How can both be true?"),
    ("opening", "The Nigerian Electricity Regulatory Commission reports two different measures for the same distributors."),
    ("coverage", "First, coverage. At the end of September, 63.99 percent of active customers had a meter."),
    ("coverage", "At the end of October, the share was 64.69 percent. That is a rise of 0.70 percentage points."),
    ("customers", "At that point, about 8.35 million customers had meters, out of 12.91 million active customers."),
    ("deployment", "Now count only the customers newly metered during each month."),
    ("deployment", "Distribution companies metered 162,455 additional customers in September and 144,694 in October."),
    ("difference", "That is 17,761 fewer additions in October. A slower month still added customers to the metered total."),
    ("closing", "Coverage tells you the share with meters on a date. Monthly additions tell you the pace of deployment."),
    ("closing", "To find out how many hours a shop received power, you need its supply records. You can explore that question in the Gudu Market diary on PowerLens Nigeria."),
]
SPOKEN = {"Nigeria’s":"Nigeria's", "63.99":"sixty three point nine nine", "64.69":"sixty four point six nine",
          "0.70":"zero point seven zero", "8.35":"eight point three five", "12.91":"twelve point nine one",
          "162,455":"one hundred sixty two thousand four hundred fifty five",
          "144,694":"one hundred forty four thousand six hundred ninety four",
          "17,761":"seventeen thousand seven hundred sixty one", "PowerLens":"Power Lens"}
CHAPTERS = {"opening":"Two headlines", "coverage":"Month-end coverage", "customers":"Who is counted?",
            "deployment":"The monthly rollout", "difference":"The change in pace", "closing":"What the figures tell us"}
SEPT, OCT = (63.99, 162455), (64.69, 144694)
METERED, ACTIVE = 8352714, 12912114
WIDTH, HEIGHT = 960, 540
CREAM = "#f4f1e7"
INK = "#193f34"
MUTED = "#4d6257"
COPPER = "#a44930"
PALE = "#dce4d7"
RULE = "#b7c7b7"
FONT = DIST / "assets"
SCENE = Image.open(FONT / "scenes/meter-household-2.webp").convert("RGB")


@lru_cache(maxsize=36)
def font(size, bold=False, display=False):
    face = ImageFont.truetype(str(FONT / ("baskervville.woff2" if display else "inter.woff2")), size)
    if display:
        face.set_variation_by_axes([400])
    else:
        face.set_variation_by_axes([min(32, max(14, size)), 620 if bold else 400])
    return face


def wrapped(text, face, width):
    lines = []
    for word in text.split():
        if lines and face.getlength(lines[-1] + " " + word) <= width:
            lines[-1] += " " + word
        else:
            lines.append(word)
    return "\n".join(lines)


def picture(stage, caption="", fraction=1.0):
    im = Image.new("RGB", (WIDTH, HEIGHT), CREAM)
    d = ImageDraw.Draw(im)
    def text(x, y, value, size=25, color=INK, bold=False, display=False):
        for line_number,line in enumerate(value.split("\n")):
            d.text((x,y+line_number*(size+7)), line, font=font(size,bold,display), fill=color, anchor="lt")
    text(42, 25, "PowerLens Nigeria", 27, display=True)
    text(584, 31, "NATIONAL METERING  /  SEP–OCT 2026", 17, MUTED, True)
    d.line((42, 65, 918, 65), RULE, 2)
    if stage in ("opening", "closing"):
        panel = ImageOps.fit(SCENE, (450, 287))
        im.paste(panel, (475,104))
        text(42, 116, "THE METERING ROLLOUT" if stage=="opening" else "READING THE FIGURES", 16, COPPER, True)
        title = "More customers\nmetered.\nA slower rollout." if stage=="opening" else "Coverage\nand pace."
        text(42, 155, title, 49, display=True)
        if stage=="closing":
            text(43, 294, "A month-end share and a count\nof new customers each month.", 21, MUTED)
    elif stage in ("coverage", "deployment"):
        coverage = stage=="coverage"
        text(42, 89, "The share with meters" if coverage else "Customers newly metered", 47, display=True)
        text(43, 157, "Of all active customers at month-end" if coverage else "Count added during the month", 22, MUTED)
        maxval = 100 if coverage else 200000
        plotx, plotw = 218, 530
        for i, (label,val,col) in enumerate((("September",SEPT[0 if coverage else 1],MUTED),("October",OCT[0 if coverage else 1],INK))):
            y=225+i*71
            text(44,y+1,label,24)
            d.rectangle((plotx,y,plotx+plotw,y+28),fill=PALE)
            d.rectangle((plotx,y,plotx+plotw*val/maxval*fraction,y+28),fill=col)
            text(773,y, f"{val:.2f}%" if coverage else f"{val:,}", 24, INK, True)
        text(plotx, 348, "0", 17, MUTED)
        text(670 if coverage else 650, 348, "100%" if coverage else "200,000", 17, MUTED)
    elif stage=="customers":
        text(42,91,"Who is counted?",47,display=True)
        text(43,161,"Active customers across the reporting distributors",21,MUTED)
        text(42,213, "8,352,714",53,INK,True)
        text(478,213, "12,912,114",53,INK,True)
        text(44,290,"customers with meters",23,MUTED)
        text(479,290,"active customers in total",23,MUTED)
        d.rectangle((44,345,899,375),fill=PALE)
        d.rectangle((44,345,44+855*METERED/ACTIVE*fraction,375),fill=INK)
    elif stage=="difference":
        text(42,90,"The change in pace",47,display=True)
        text(43,165,"September additions less October additions",23,MUTED)
        text(41,215,"17,761",76,COPPER,True)
        text(43,315,"fewer customers newly metered in October",26,INK)
    text(43,407, "Source: Nigerian Electricity Regulatory Commission · 26 November 2026", 16, MUTED)
    d.rectangle((0,449,WIDTH,HEIGHT),fill=INK)
    if caption:
        face=font(22)
        body=wrapped(caption,face,880)
        if body.count("\n")>1:
            face=font(20);body=wrapped(caption,face,880)
        for row,line in enumerate(body.split("\n")):
            d.text((43,468+row*26),line,font=face,fill="#fbfbf0",anchor="lt")
    else:
        text(44,482,"Watch the data film   /   PowerLens Media",22,"#f9f8ed")
    return im


def ff(*args):
    subprocess.run(["ffmpeg", "-loglevel", "error", "-nostdin", "-y", *map(str,args)],check=True)


def timestamp(sec):
    ms=round(sec*1000)
    return f"{ms//3600000:02}:{ms//60000%60:02}:{ms//1000%60:02}.{ms%1000:03}"


def render(work):
    cursor = 0
    chapters = []
    cues = []
    frames = []
    previous = None
    with wave.open(str(work/"voice.wav"),"wb") as output:
        output.setnchannels(1);output.setsampwidth(2);output.setframerate(16000)
        for i, (stage, caption) in enumerate(CUES):
            script=caption
            for original, phonetic in SPOKEN.items():script=script.replace(original,phonetic)
            utterance=work/"utterance.txt";utterance.write_text(script)
            clip=work/"utterance.wav"
            ff("-f","lavfi","-i",f"flite=textfile={utterance}:voice=slt","-ac","1","-ar","16000",clip)
            with wave.open(str(clip),"rb") as inp:
                count=inp.getnframes(); pcm=inp.readframes(count)
            start=cursor/16000
            if stage!=previous:chapters.append({"seconds":int(start),"title":CHAPTERS[stage]})
            padding=int(16000*(0.25 if i!=len(CUES)-1 else 0.55))
            output.writeframes(pcm+b"\0"*(2*padding));cursor+=count+padding
            end=cursor/16000
            cues.append((start,end,caption))
            animated=stage!=previous and stage in ("deployment","coverage","customers")
            slices=12 if animated else 1
            for step in range(slices):
                image=work/f"frame-{i:02}-{step:02}.png"
                fraction=1-(1-(step+1)/slices)**2
                picture(stage,caption,fraction).save(image)
                delay=(1/15 if step < slices-1 else end-start-(slices-1)/15)
                frames.append(f"file '{image}'\nduration {delay:.6f}")
            previous=stage
    duration=cursor/16000
    (work/"frames.txt").write_text("\n".join(frames)+f"\nfile '{image}'\n")
    vtt="WEBVTT\n\n"+"\n\n".join(f"{timestamp(s)} --> {timestamp(e)}\n{t}" for s,e,t in cues)+"\n"
    (MEDIA/(SLUG+".vtt")).write_text(vtt)
    ff("-i",work/"voice.wav","-af","loudnorm=I=-16:TP=-1.5:LRA=7","-ar","32000","-c:a","libmp3lame","-b:a","56k",
       "-metadata","title="+TITLE,"-metadata","artist=PowerLens Nigeria",MEDIA/(SLUG+".mp3"))
    ff("-f","concat","-safe","0","-i",work/"frames.txt","-i",work/"voice.wav",
       "-map","0:v:0","-map","1:a:0","-vf","fps=15","-pix_fmt","yuv420p","-c:v","libx264","-preset","medium","-crf","26","-threads","2",
       "-af","loudnorm=I=-16:TP=-1.5:LRA=7","-c:a","aac","-ar","32000","-b:a","48k","-t",f"{duration:.5f}","-movflags","+faststart",
       MEDIA/(SLUG+".mp4"))
    picture("opening").save(MEDIA/(SLUG+"-poster.webp"),quality=84)
    return chapters,duration


def render_waveform():
    """Build the podcast preview from the mean-square amplitude of its recording."""
    raw = subprocess.check_output(["ffmpeg", "-v", "error", "-i", str(MEDIA/(SLUG+".mp3")),
                                   "-f", "s16le", "-ac", "1", "-ar", "8000", "pipe:1"])
    samples = array("h")
    samples.frombytes(raw)
    if sys.byteorder != "little":
        samples.byteswap()
    levels = []
    for i in range(70):
        section = samples[i*len(samples)//70:(i+1)*len(samples)//70]
        levels.append(math.sqrt(sum(sample * sample for sample in section) / len(section)))
    im = Image.new("RGBA", (560, 82))
    d = ImageDraw.Draw(im)
    maximum = max(levels) or 1
    for i, level in enumerate(levels):
        half = max(2, round(39 * level / maximum))
        d.rounded_rectangle((i * 8, 41-half, i * 8+3, 41+half), radius=2, fill="#80cad7")
    im.save(MEDIA/"metering-wave.webp", lossless=True)


def main():
    MEDIA.mkdir(exist_ok=True)
    with tempfile.TemporaryDirectory() as folder: chapters,duration=render(Path(folder))
    transcript="\n\n".join(c for _,c in CUES)
    item={"id":SLUG,"title":TITLE,"summary":SUMMARY,"path":URL+".html","publishedAt":EDITION,
          "audio":URL+".mp3","bytes":(MEDIA/(SLUG+".mp3")).stat().st_size,"duration":round(duration,2),
          "chapters":chapters,"transcript":transcript,"sourceUrl":SOURCE}
    catalogue={"episodes":[item]}
    (MEDIA/"editions.json").write_text(json.dumps(catalogue,indent=2,ensure_ascii=False)+"\n")
    (MEDIA/(SLUG+".txt")).write_text(TITLE+"\nPowerLens Nigeria · 1 December 2026\n\n"+transcript+"\n\nSource: "+SOURCE+"\n")
    render_waveform()
    write_edition(ORIGIN, TITLE, SUMMARY)
    stamp=f"{math.floor(duration)//60}:{math.floor(duration)%60:02}"
    sys.path.insert(0,str(ROOT/"editorial"))
    from release import rss
    current=json.loads((DIST/"data/editorial.json").read_text())
    (MEDIA/"feed.xml").write_bytes(rss(current["items"],ORIGIN,catalogue["episodes"]))
    print(f"Published media files generated ({stamp}).")


if __name__=="__main__":
    main()
