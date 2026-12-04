"""Export lightweight 12:5 card crops from the original Grid After Dark artwork."""
from pathlib import Path

from PIL import Image, ImageOps

from flagships import CARD_IMAGES


def main():
    assets = Path(__file__).resolve().parents[1] / "dist/assets/grid-dark"
    for filename in CARD_IMAGES.values():
        source = assets / filename
        if source.suffix != ".webp":
            continue
        with Image.open(source) as original:
            image = original.convert("RGB")
            for width in (480, 800):
                size = (width, round(width * 5 / 12))
                cover = ImageOps.fit(image, size, method=Image.Resampling.LANCZOS)
                cover.save(assets / f"{source.stem}-card-{width}.avif", "AVIF", quality=55, speed=6)


if __name__ == "__main__":
    main()
