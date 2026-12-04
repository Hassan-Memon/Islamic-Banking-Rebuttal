"""Draw the default social-share image public/og.png (1200×630): geometric pattern + Latin title.

    uv run --no-project --with pillow python web/scripts/make-og.py

Text only, no images of living beings. Latin text only: Pillow cannot shape Nastaliq reliably, and
the page title in each language is carried by the og:title tag anyway.
"""

import math
from pathlib import Path

from PIL import Image, ImageDraw, ImageFont

W, H = 1200, 630
PAPER, ACCENT, INK, SOFT = (251, 248, 241), (15, 95, 85), (31, 36, 33), (217, 235, 230)
OUT = Path(__file__).resolve().parent.parent / "public" / "og.png"


def font(names: list[str], size: int):
    for n in names:
        for base in (Path("C:/Windows/Fonts"), Path("/usr/share/fonts/truetype/dejavu"), Path("/Library/Fonts")):
            if (base / n).exists():
                return ImageFont.truetype(str(base / n), size)
    return ImageFont.load_default(size)


def star(draw, cx, cy, r, colour, width):
    pts = []
    for i in range(16):
        rad = r if i % 2 == 0 else r * 0.62
        a = math.pi / 8 * i - math.pi / 2
        pts.append((cx + rad * math.cos(a), cy + rad * math.sin(a)))
    draw.polygon(pts, outline=colour, width=width)


img = Image.new("RGB", (W, H), PAPER)
d = ImageDraw.Draw(img)
for y in range(-40, H + 80, 80):
    for x in range(-40, W + 80, 80):
        star(d, x, y, 26, SOFT, 2)
d.rectangle([60, 60, W - 60, H - 60], fill=PAPER, outline=ACCENT, width=3)
star(d, 190, H // 2, 80, ACCENT, 5)
d.ellipse([190 - 22, H // 2 - 22, 190 + 22, H // 2 + 22], fill=ACCENT)

serif = ["georgiab.ttf", "cambriab.ttf", "DejaVuSerif-Bold.ttf"]
sans = ["segoeui.ttf", "arial.ttf", "DejaVuSans.ttf"]
d.text((320, 205), "Islamic Banking", font=font(serif, 70), fill=ACCENT)
d.text((320, 290), "Scholarly Reviews", font=font(serif, 58), fill=INK)
d.text((322, 385), "The research of Mufti Ahmad Mumtaz", font=font(sans, 30), fill=INK)
d.text((322, 430), "Urdu original · English · Arabic", font=font(sans, 28), fill=ACCENT)
img.save(OUT, optimize=True)
print(f"wrote {OUT} ({OUT.stat().st_size // 1024} KB)")
