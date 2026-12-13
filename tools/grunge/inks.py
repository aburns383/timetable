"""Cybergrunge: the day sheet's ink. The plates are printed once, in red (plate.py, textures.py); this reprints each finished
one in the day sheet's pink-violet, dot for dot: every pixel is found on the red ramp it was printed with and set to the same
place on the other one. Run it again whenever a plate changes.

usage: py -I tools/grunge/inks.py [name ...]      images/grunge/<name>.webp → <name>-p.webp (all of them if no names are given)"""
import os, sys
import numpy as np
from PIL import Image
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from plate import ramp, STOPS, OUT

CARD = [(0, (12, 2, 5)), (0.5, (104, 8, 28)), (1, (204, 26, 52))]                       # textures.py's ramp for card.webp
DAY = [(0, (13, 5, 18)), (0.3, (92, 26, 126)), (0.6, (200, 84, 226)), (0.85, (240, 160, 248)), (1, (255, 228, 238))]
DAY_CARD = [(0, (14, 5, 20)), (0.5, (78, 20, 108)), (1, (158, 44, 190))]                # under near-white words: never lighter than 4.5:1 allows
NAMES = {'home': 68, 'home-s': 60, 'revision': 60, 'revision-s': 60, 'eye': 76, 'eye-s': 76, 'card': 60}

def reprint(name, q):
    a = np.asarray(Image.open(os.path.join(OUT, name + '.webp')).convert('RGB'), np.float32)
    src, dst = (CARD, DAY_CARD) if name == 'card' else (STOPS, DAY)
    n = 256; lut = ramp(np.linspace(0, 1, n), src).astype(np.float32); out = ramp(np.linspace(0, 1, n), dst)
    flat = a.reshape(-1, 3); best = np.empty(len(flat), np.int32)
    for i in range(0, len(flat), 60000):                                                # (the nearest colour on the ramp)
        d = ((flat[i:i + 60000, None, :] - lut[None]) ** 2).sum(-1); best[i:i + 60000] = d.argmin(1)
    im = Image.fromarray(out[best].reshape(a.shape).clip(0, 255).astype(np.uint8)); p = os.path.join(OUT, name + '-p.webp')
    im.save(p, 'WEBP', quality=q, method=6); print(name + '-p.webp', im.size, os.path.getsize(p), 'bytes')

if __name__ == "__main__":
    for n in (sys.argv[1:] or NAMES): reprint(n, NAMES.get(n, 60))
