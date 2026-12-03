"""Render the publication, Atlas and Monitor social preview JPGs with Pillow.

Run from a PowerLens checkout with python scripts/build-section-share-art.py.
All imagery, fonts and geographic features are read from that checkout.
"""
import argparse
import json
import math
from pathlib import Path

from PIL import Image, ImageDraw, ImageFilter, ImageFont, ImageOps

WIDTH, HEIGHT = 1200, 630
BACKGROUND = "#091724"
CYAN = "#66e0e5"
WHITE = "#f4f6f1"
SLATE = "#bbd3da"


def jpeg(canvas, path, description):
    exif = Image.Exif()
    exif[270] = description
    exif[315] = "PowerLens Nigeria"
    canvas.convert("RGB").save(path, "JPEG", quality=86, subsampling=0, optimize=True,
                               exif=exif)


def wordmark(draw, font, text):
    draw.text((76, 78), text, font=font, fill=CYAN, anchor="lt")


def title(draw, font, words, x, y):
    draw.text((x, y), words, font=font, fill=WHITE, anchor="lt", spacing=0)


def photo_panel(canvas, source, center):
    panel_start = 450
    panel = ImageOps.fit(source.convert("RGB"), (WIDTH - panel_start, HEIGHT),
                         method=Image.Resampling.LANCZOS, centering=center)
    mask_line = Image.new("L", (panel.width, 1))
    ramp = []
    for x in range(panel.width):
        shade = min(1, max(0, (x - 30) / 225))
        ramp.append(round(255 * shade * shade * (3 - 2 * shade)))
    mask_line.putdata(ramp)
    canvas.paste(panel, (panel_start, 0), mask_line.resize(panel.size))
    return ImageDraw.Draw(canvas)


def photo_credit(draw, font):
    label = "Editorial illustration"
    xmax, bottom = WIDTH - 35, HEIGHT - 26
    left = int(xmax - draw.textlength(label, font=font) - 18)
    draw.rounded_rectangle((left - 5, bottom - 30, xmax + 8, bottom + 4),
                           radius=4, fill="#102232")
    draw.text((xmax, bottom - 1), label, font=font, fill="#e5ebee", anchor="rb")


def draw_photo_cards(assets, out, fonts):
    headline, section, word, support, small = fonts
    canvas = Image.new("RGB", (WIDTH, HEIGHT), BACKGROUND)
    with Image.open(assets / "grid-dark/hero.webp") as photo:
        draw = photo_panel(canvas, photo, center=(0.71, 0.47))
    wordmark(draw, word, "INDEPENDENT ELECTRICITY REPORTING")
    title(draw, headline, "PowerLens", 72, 180)
    title(draw, headline, "Nigeria", 72, 310)
    draw.line((77, 491, 219, 491), fill=CYAN, width=4)
    draw.text((77, 520), "Nigeria’s electricity, explained.", font=support,
              fill=SLATE, anchor="lt")
    photo_credit(draw, small)
    jpeg(canvas, out / "powerlens-nigeria.jpg", "PowerLens editorial illustration of transmission pylons at dusk.")

    canvas = Image.new("RGB", (WIDTH, HEIGHT), BACKGROUND)
    with Image.open(assets / "grid-dark/monitor-lead.webp") as photo:
        draw = photo_panel(canvas, photo, center=(0.68, 0.50))
    wordmark(draw, word, "POWERLENS NIGERIA")
    title(draw, section, "Monitor", 72, 200)
    draw.line((77, 409, 223, 409), fill=CYAN, width=4)
    draw.text((77, 449), "Track electricity promises,", font=support, fill=SLATE, anchor="lt")
    draw.text((77, 495), "spending and delivery.", font=support, fill=SLATE, anchor="lt")
    photo_credit(draw, small)
    jpeg(canvas, out / "powerlens-monitor.jpg", "PowerLens editorial illustration of an infrastructure survey.")


def administrative_polygons(geojson):
    shapes = []
    for feature in geojson["features"]:
        geometry = feature["geometry"]
        if geometry["type"] == "Polygon":
            shapes.append(geometry["coordinates"])
        elif geometry["type"] == "MultiPolygon":
            shapes.extend(geometry["coordinates"])
        else:
            raise ValueError("Unsupported administrative geometry " + geometry["type"])
    return shapes


def atlas_panel(geojson, width, height):
    scale = 2
    projected = []
    for polygon in administrative_polygons(geojson):
        rings = []
        for ring in polygon:
            rings.append([(math.radians(lon), math.asinh(math.tan(math.radians(lat))))
                          for lon, lat, *_ in ring])
        projected.append(rings)
    coords = [point for polygon in projected for ring in polygon for point in ring]
    xmin = min(x for x, _ in coords)
    xmax = max(x for x, _ in coords)
    ymin = min(y for _, y in coords)
    ymax = max(y for _, y in coords)
    zoom = min((width - 24) / (xmax - xmin), (height - 24) / (ymax - ymin))
    offset_x = (width - (xmax - xmin) * zoom) / 2
    offset_y = (height - (ymax - ymin) * zoom) / 2
    polygons = [[[(round(scale * (offset_x + (x - xmin) * zoom)),
                   round(scale * (offset_y + (ymax - y) * zoom))) for x, y in ring]
                 for ring in polygon] for polygon in projected]
    panel = Image.new("RGB", (width * scale, height * scale), BACKGROUND)
    boundary = Image.new("L", panel.size)
    mask_draw = ImageDraw.Draw(boundary)
    border_draw = ImageDraw.Draw(panel)
    for rings in polygons:
        mask_draw.polygon(rings[0], fill=255)
        for hole in rings[1:]:
            mask_draw.polygon(hole, fill=0)
    halo = boundary.filter(ImageFilter.GaussianBlur(17 * scale))
    panel.paste("#143a49", (0, 0, *panel.size), halo)
    panel.paste("#6bdae0", (0, 0, *panel.size), boundary.filter(ImageFilter.MaxFilter(9)))
    panel.paste("#153948", (0, 0, *panel.size), boundary)
    for polygon in polygons:
        for ring in polygon:
            border_draw.line(ring, fill="#69a5ad", width=2 * scale, joint="curve")
    return panel.resize((width, height), Image.Resampling.LANCZOS)


def draw_atlas(dist, out, fonts):
    _, section, word, support, small = fonts
    geojson = json.loads((dist / "data/atlas-boundaries.geojson").read_text(encoding="utf-8"))
    if len({feature["properties"]["id"] for feature in geojson["features"]}) != 37:
        raise ValueError("The Atlas card requires Nigeria's 36 states and the FCT.")
    canvas = Image.new("RGB", (WIDTH, HEIGHT), BACKGROUND)
    map_image = atlas_panel(geojson, 602, 478)
    canvas.paste(map_image, (550, 52))
    draw = ImageDraw.Draw(canvas)
    wordmark(draw, word, "POWERLENS NIGERIA")
    title(draw, section, "Atlas", 72, 200)
    draw.line((77, 409, 223, 409), fill=CYAN, width=4)
    draw.text((77, 449), "Explore electricity across", font=support, fill=SLATE, anchor="lt")
    draw.text((77, 495), "36 states and the FCT.", font=support, fill=SLATE, anchor="lt")
    draw.text((1144, 547), "OSGOF, Ehealth, UNCS · OCHA Nigeria, OCHA FIS and HDX",
              font=small, fill=SLATE, anchor="rt")
    draw.text((1144, 573), "Boundaries adapted by PowerLens · CC BY 3.0 IGO",
              font=small, fill=SLATE, anchor="rt")
    jpeg(canvas, out / "nigeria-atlas.jpg",
         geojson["attribution"] + " Source: " + geojson["source"] + " | " + geojson["license"])


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--site-root", type=Path, default=Path(__file__).resolve().parents[1])
    parser.add_argument("--output", type=Path)
    args = parser.parse_args()
    dist = args.site_root / "dist"
    assets = dist / "assets"
    out = args.output or assets / "share"
    out.mkdir(parents=True, exist_ok=True)
    display = assets / "barlow-condensed-bold.woff2"
    inter = assets / "inter.woff2"
    fonts = tuple(ImageFont.truetype(str(path), size) for path, size in
                  [(display, 144), (display, 171), (display, 33), (inter, 31), (inter, 18)])
    draw_photo_cards(assets, out, fonts)
    draw_atlas(dist, out, fonts)
    for name, asset in [("history", "history-lead"), ("intelligence", "intelligence-lead"),
                        ("solutions", "solutions-lead"), ("reform-effects", "tenant-tariff-cover")]:
        with Image.open(assets / "grid-dark" / (asset + ".webp")) as source:
            art = ImageOps.fit(source.convert("RGB"), (WIDTH, HEIGHT), method=Image.Resampling.LANCZOS)
        jpeg(art, out / ("powerlens-" + name + ".jpg"), "PowerLens editorial illustration · " + name)



if __name__ == "__main__":
    main()

