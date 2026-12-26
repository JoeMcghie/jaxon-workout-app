"""Draws the app icons (PNG) into public/. Run: python scripts/make-icons.py
Needs Pillow (pip install pillow). The SVG in public/icon.svg is the same design."""
import math, os
from PIL import Image, ImageDraw

OUT = os.path.join(os.path.dirname(__file__), '..', 'public')
GREEN, GOLD, INK = (11, 110, 79), (255, 209, 102), (17, 17, 17)

def draw(size, rounded=True, scale=1.0):
    S = 1024  # draw large, then downsample for smooth edges
    img = Image.new('RGBA', (S, S), (0, 0, 0, 0))
    d = ImageDraw.Draw(img)
    if rounded:
        d.rounded_rectangle([0, 0, S - 1, S - 1], radius=224, fill=GREEN)
    else:
        d.rectangle([0, 0, S, S], fill=GREEN)
    k = 2 * scale
    cx, cy = S / 2, S / 2 + (236 - 256) * k
    r = 150 * k
    d.ellipse([cx - r, cy - r, cx + r, cy + r], fill='white')
    pent = [(0, -58), (55, -18), (34, 47), (-34, 47), (-55, -18)]
    d.polygon([(cx + x * k, cy + y * k) for x, y in pent], fill=INK)
    for (x1, y1), (x2, y2) in [((0, -58), (0, -120)), ((55, -18), (114, -38)), ((34, 47), (70, 98)),
                               ((-34, 47), (-70, 98)), ((-55, -18), (-114, -38))]:
        d.line([(cx + x1 * k, cy + y1 * k), (cx + x2 * k, cy + y2 * k)], fill=INK, width=int(12 * k))
    bw, bh, by = 240 * k, 26 * k, cy + (410 - 236) * k
    d.rounded_rectangle([S / 2 - bw / 2, by, S / 2 + bw / 2, by + bh], radius=bh / 2, fill=GOLD)
    return img.resize((size, size), Image.LANCZOS)

draw(512).save(os.path.join(OUT, 'icon-512.png'))
draw(192).save(os.path.join(OUT, 'icon-192.png'))
draw(512, rounded=False, scale=0.78).save(os.path.join(OUT, 'icon-512-maskable.png'))
# iOS adds its own rounded corners and dislikes transparency, so fill the square
draw(180, rounded=False).convert('RGB').save(os.path.join(OUT, 'apple-touch-icon.png'))
print('icons written')
