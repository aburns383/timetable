"""Cybergrunge: Resources' plate, Trellick Tower (London) from below. The photograph is
https://commons.wikimedia.org/wiki/File:Greater_London_-_Trellick_Tower_-_2025-09-21_23-50-45_001.jpg by ThePerfidiousAlbion,
CC BY-SA 4.0 (so these prints of it are too; credited in About). The sky is cut away and the building printed the way the
other plates are (plate.py), with nothing behind it: the sky is the plate's own flat ink (skins/grunge.css), so it runs to
any width and the page's name can stand in it, behind the tower.

usage: py -I tools/grunge/tower.py <the photo, 3840 wide>      → images/grunge/resources[-s][-p].webp  (-s phones, -t the standing plate, -p the day sheet's ink; a second word prints the standing ones alone)"""
import os, sys
import numpy as np
from PIL import Image, ImageFilter
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from plate import halftone, ramp, blur, STOPS, OUT
from inks import DAY

BOX = (0.2667, 0.1612, 0.8494, 0.80)                # the part kept, as shares of the photo: its top is the tower's, its left the lift room's
SIZES = [('', 1040, 5.4, 46), ('-s', 560, 4.4, 50)]  # file, width, the screen's pitch (px of the file), quality
TALL = (0.2667, 0.1612, 0.70, 1.0)                  # the same, for the standing plate (the tower alone, down to the photo's foot; from 700px wide)
TALLS = [('-t', 1000, 5.2, 44), ('-ts', 620, 4.4, 48)]

def tower(src, BOX=BOX):
    im = Image.open(src).convert('RGB'); W, H = im.size
    im = im.crop((int(BOX[0] * W), int(BOX[1] * H), int(BOX[2] * W), int(BOX[3] * H)))
    a = np.asarray(im, np.float32) / 255
    s = np.asarray(im.filter(ImageFilter.GaussianBlur(2.2)), np.float32) / 255
    sky = np.clip(((s[..., 2] - s[..., 0]) - 0.03) / 0.10, 0, 1)                           # the sky is blue, the concrete is not
    h, w = sky.shape; yy, xx = np.mgrid[0:h, 0:w]
    # the lift room's windows mirror the sky: they belong to the tower
    from PIL import ImageDraw
    k = W / 1500; keep = Image.new('L', (w, h), 0); d = ImageDraw.Draw(keep); ox, oy = BOX[0] * W, BOX[1] * H
    d.polygon([(x * k - ox, y * k - oy) for x, y in ((455, 258), (548, 258), (578, 330), (560, 385), (470, 470), (440, 468), (408, 380))], fill=255)
    sky[np.asarray(keep) > 0] = 0
    # and so do the flats' : only sky that joins the open sky counts
    from collections import deque
    sm = Image.fromarray((sky * 255).astype(np.uint8)).resize((w // 6, h // 6), Image.BOX); g = np.asarray(sm) > 110; seen = np.zeros_like(g); q = deque()
    seeds = [(5, 5), (g.shape[0] - 20, 5)] + [(int((y * k - oy) / 6), int((x * k - ox) / 6)) for x, y in ((745, 510), (790, 615), (850, 730), (906, 866), (985, 985), (640, 250), (900, 190), (1200, 190))]
    for p in seeds:
        if 0 <= p[0] < g.shape[0] and 0 <= p[1] < g.shape[1] and g[p] and not seen[p]: seen[p] = True; q.append(p)
    while q:
        y, x = q.popleft()
        for dy, dx in ((1, 0), (-1, 0), (0, 1), (0, -1)):
            p = (y + dy, x + dx)
            if 0 <= p[0] < g.shape[0] and 0 <= p[1] < g.shape[1] and g[p] and not seen[p]: seen[p] = True; q.append(p)
    open_ = np.asarray(Image.fromarray((seen * 255).astype(np.uint8)).filter(ImageFilter.MaxFilter(5)).resize((w, h), Image.BILINEAR)) > 60
    solid = np.where(open_, 1 - sky, 1.0)
    # crumbs of the aerials, cut off from the tower, go
    b = np.asarray(Image.fromarray((solid * 255).astype(np.uint8)).resize((w // 3, h // 3), Image.BOX)) > 100; main_ = np.zeros_like(b); q = deque([(b.shape[0] - 5, b.shape[1] - 5)]); main_[q[0]] = True
    while q:
        y, x = q.popleft()
        for dy, dx in ((1, 0), (-1, 0), (0, 1), (0, -1)):
            p = (y + dy, x + dx)
            if 0 <= p[0] < b.shape[0] and 0 <= p[1] < b.shape[1] and b[p] and not main_[p]: main_[p] = True; q.append(p)
    near = np.asarray(Image.fromarray((main_ * 255).astype(np.uint8)).filter(ImageFilter.MaxFilter(3)).resize((w, h), Image.NEAREST)) > 0
    return a, np.where(near, solid, 0)

def main():
    for box, sizes in ((BOX, SIZES), (TALL, TALLS)):
        if len(sys.argv) < 3 or sizes is TALLS: prints(*tower(sys.argv[1], box), sizes)

def prints(a, solid, sizes):
    h0, w0 = solid.shape
    grey = a @ np.array([0.42, 0.46, 0.12], np.float32)
    for suffix, w, cell, q in sizes:
        h = round(w * h0 / w0)
        g = np.asarray(Image.fromarray((grey * 255).astype(np.uint8)).resize((w, h), Image.LANCZOS), np.float64) / 255
        m = np.asarray(Image.fromarray((solid * 255).astype(np.uint8)).resize((w, h), Image.LANCZOS).filter(ImageFilter.MinFilter(3)), np.float64) / 255
        g = np.clip(g + 0.8 * (g - blur(g, w / 260)), 0, 1)                                # the joints and the balconies' edges, sharper than the screen
        lo, hi = np.percentile(g[m > .9], (2, 98.5)); t = np.clip((g - lo) / (hi - lo), 0, 1); t = t * t * (3 - 2 * t); t = 0.06 + 0.94 * t
        ink = 0.55 * halftone(t, cell, grain=0.06) + 0.45 * t
        al = np.clip((m - 0.35) / 0.45, 0, 1)
        for tail, stops in (('', STOPS), ('-p', DAY)):
            rgb = ramp(ink, stops) * (1 - (np.arange(h) % 3 == 0)[:, None, None] * 0.05)
            out = Image.fromarray(np.dstack([np.clip(rgb, 0, 255), al * 255]).astype(np.uint8)); p = os.path.join(OUT, 'resources' + suffix + tail + '.webp')
            out.save(p, 'WEBP', quality=q, alpha_quality=70, method=6, exact=False); print(os.path.basename(p), out.size, os.path.getsize(p))

if __name__ == '__main__': main()
