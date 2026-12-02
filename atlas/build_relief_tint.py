"""Prepare the Atlas' subtle 2D relief wash from its published ETOPO1 grid."""
import json
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw

DATA = Path(__file__).resolve().parents[1] / "dist" / "data"
grid = json.loads((DATA / "atlas-terrain.json").read_text())
boundaries = json.loads((DATA / "atlas-boundaries.geojson").read_text())
west, south, step = grid["west"], grid["south"], grid["step"]
east = west + (grid["cols"] - 1) * step
north = south + (grid["rows"] - 1) * step
# Use the same geographic projection and geographic extent as the interactive SVG.
width, height = round((east - west) * 48), round((north - south) * 46)
elevations = np.array(grid["altitude"], dtype=float).reshape(grid["rows"], grid["cols"])
elevations = np.maximum(elevations[::-1], 0)
dy, dx = np.gradient(elevations)
# North-west-facing slopes receive a gentle highlight. Avoid overstating the
# spatial resolution by interpolating only the coarse source-grid shades.
contrast = np.clip((dy + dx) / 8, -36, 36).astype("float32")
tint = np.asarray(Image.fromarray(contrast).resize((width, height), Image.Resampling.BILINEAR))
mask = Image.new("L", (width, height))
for feature in boundaries["features"]:
    geometry = feature["geometry"]
    polygons = geometry["coordinates"] if geometry["type"] == "MultiPolygon" else [geometry["coordinates"]]
    for rings in polygons:
        polygon_mask = Image.new("L", (width, height))
        draw = ImageDraw.Draw(polygon_mask)
        for i, ring in enumerate(rings):
            points = [((lon-west)*48, (north-lat)*46) for lon, lat in ring]
            draw.polygon(points, fill=255 if i == 0 else 0)
        mask.paste(255, (0, 0, width, height), polygon_mask)
rgba = np.empty((height, width, 4), dtype=np.uint8)
rgba[:, :, :3] = np.where(tint[:, :, None] >= 0, 255, 0)
rgba[:, :, 3] = np.abs(tint) * (np.asarray(mask) / 255)
Image.fromarray(rgba).save(DATA / "atlas-relief-wash.webp", lossless=True, method=6)
