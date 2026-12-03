"""Render the home-screen icons from the PowerLens mark.

Run: python3 scripts/render-app-icons.py
The geometry repeats dist/assets/mark.svg (a 40-unit square). Pillow draws it
at eight times the output size and scales down, so the strokes stay smooth.
"""
from pathlib import Path

from PIL import Image, ImageDraw

OUT = Path(__file__).resolve().parents[1] / 'dist/assets/app'
NAVY = (7, 17, 31, 255)
CYAN = (80, 230, 242, 255)
STROKE = 1.5
# Each list is one stroked line from the mark, in the SVG's own coordinates.
LINES = [
    [(12, 36), (20, 4), (28, 36)], [(16, 20), (24, 20)], [(14.5, 26), (25.5, 26)],
    [(16, 20), (26, 30)], [(24, 20), (14, 30)], [(14, 30), (28, 36)], [(26, 30), (12, 36)],
    [(20, 10), (5, 14), (5, 17), (20, 14), (35, 17), (35, 14), (20, 10)],
    [(18, 18), (7, 21), (7, 24), (20, 21), (33, 24), (33, 21), (22, 18)],
]


def render(size, *, art, rounded, opaque):
    """`art` is the share of the icon's width given to the 40-unit mark."""
    scale = 8
    side = size * scale
    image = Image.new('RGBA', (side, side), NAVY if opaque else (0, 0, 0, 0))
    draw = ImageDraw.Draw(image)
    if not opaque:
        draw.rounded_rectangle((0, 0, side - 1, side - 1), radius=side * 5 / 40 if rounded else 0, fill=NAVY)
    unit = side * art / 40
    offset = (side - 40 * unit) / 2
    width = max(1, round(STROKE * unit))
    for line in LINES:
        points = [(offset + x * unit, offset + y * unit) for x, y in line]
        draw.line(points, fill=CYAN, width=width, joint='curve')
        for x, y in points:
            draw.ellipse((x - width / 2, y - width / 2, x + width / 2, y + width / 2), fill=CYAN)
    return image.resize((size, size), Image.Resampling.LANCZOS)


def main():
    OUT.mkdir(parents=True, exist_ok=True)
    # "any" icons keep the mark's own rounded corners on a transparent ground.
    render(192, art=1, rounded=True, opaque=False).save(OUT / 'icon-192.png', optimize=True)
    render(512, art=1, rounded=True, opaque=False).save(OUT / 'icon-512.png', optimize=True)
    # A maskable icon is cropped by the phone. The mark stays inside the central 80%.
    render(512, art=0.7, rounded=False, opaque=True).convert('RGB').save(OUT / 'icon-maskable-512.png', optimize=True)
    # iOS rounds the corners itself and shows transparency as black.
    render(180, art=0.84, rounded=False, opaque=True).convert('RGB').save(OUT / 'apple-touch-icon.png', optimize=True)
    for path in sorted(OUT.glob('*.png')):
        print(path.name, path.stat().st_size, 'bytes')


if __name__ == '__main__':
    main()
