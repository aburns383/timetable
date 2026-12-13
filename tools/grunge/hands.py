"""Cybergrunge: Games' plate, after the Creation of Adam: the mechanical hand hangs in from the left at its ease
(tools/grunge/hand.py, pose 'hang'), a real one strains up to it from the lower right. The real hand is the photograph
https://unsplash.com/photos/human-hand-reaching-out-LkPTJo7u6O8 by Jeff Hardi (Unsplash License; credited in About). Both are
cut out and printed as the tower is (tower.py): nothing behind them, the plate's own flat ink shows between.

  HAND_FSTOP=14 HAND_CAM=x HAND_CAMX=-80,15,900,-60,0,-20,58 blender -b --factory-startup -P tools/grunge/hand.py -- <dir> 200 100 render hang
  py -I tools/grunge/hands.py <dir> <the photo> [out dir]      → images/grunge/hands[-s][-p].webp"""
import os, sys
import numpy as np
from collections import deque
from PIL import Image, ImageDraw, ImageFilter
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from plate import halftone, ramp, blur, STOPS, OUT
from inks import DAY

W, H = 2000, 800                                          # the picture both are set in
MECH = (0.80, -8, 6)                                      # the render's scale, and where its top left comes (its empty top is cut off first)
REAL = (1.45, 1318, 438, 10)                              # the photo's scale (to a frame 806 high, see FRAME), where its index fingertip comes, and its turn (degrees, anticlockwise)
FRAME = 806.0; TIP = (0.3035, 0.2568)                     # the fingertip, as shares of the photo
# THE BORDER: a thin black line round each hand, as if cut out of a magazine (the owner likes it: keep it). The photograph
# brings its own, the last of its dark ground (largest()'s threshold leaves it); the render is given one to match
EDGE = 6                                                  # its width on the render, px of the picture
# the dark band along the photographed arm, between its two lights: inside the arm, so it is kept (shares of the photo)
BAND = ((.52, .51), (.65, .53), (.76, .59), (.88, .65), (1.0, .70), (1.0, .87), (.93, .80), (.86, .72), (.76, .655), (.65, .605), (.54, .57))
SIZES = [('', 1700, 5.6, 48), ('-s', 900, 4.4, 50)]

def largest(m):
    """the biggest joined-up part of a mask, its holes filled"""
    def grow(seeds, ok):
        s = np.zeros_like(ok); q = deque()
        for p in seeds:
            if ok[p] and not s[p]: s[p] = True; q.append(p)
        while q:
            y, x = q.popleft()
            for p in ((y + 1, x), (y - 1, x), (y, x + 1), (y, x - 1)):
                if 0 <= p[0] < ok.shape[0] and 0 <= p[1] < ok.shape[1] and ok[p] and not s[p]: s[p] = True; q.append(p)
        return s
    best = None; left = m.copy()
    while left.any():
        p = tuple(np.argwhere(left)[0]); s = grow([p], left); left &= ~s
        if best is None or s.sum() > best.sum(): best = s
        if best.sum() > left.sum(): break
    h, w = m.shape; edge = [(0, x) for x in range(w)] + [(h - 1, x) for x in range(w)] + [(y, 0) for y in range(h)] + [(y, w - 1) for y in range(h)]
    return ~grow(edge, ~best)

def mech(d):
    g = np.asarray(Image.open(os.path.join(d, 'hand-hang-x.png')), np.float32) / 65535
    m = np.asarray(Image.open(os.path.join(d, 'hand-hang-x-mask.png')).convert('L'), np.float32) / 255
    y0 = int(np.where(m.max(1) > .5)[0][0]); g, m = g[y0:], m[y0:]
    g = np.clip(g / 0.80, 0, 1) ** 0.95; g = g + 0.35 * (g * g * (3 - 2 * g) - g)                # (its lights and darks as far apart as the photo's)
    return g, m

def real(path):
    im = Image.open(path).convert('RGB'); k = REAL[0] * FRAME / im.height
    im = im.resize((round(im.width * k), round(im.height * k)), Image.LANCZOS); a = np.asarray(im, np.float32) / 255
    s = np.asarray(im.filter(ImageFilter.GaussianBlur(1.6)), np.float32).max(-1) / 255
    n = np.asarray(im.filter(ImageFilter.GaussianBlur(5)), np.float32).max(-1) / 255
    b = Image.new('L', im.size, 0); ImageDraw.Draw(b).polygon([(x * im.width, y * im.height) for x, y in BAND], fill=255)
    m = largest((np.maximum(s, n) > 0.105) | (np.asarray(b) > 0))
    m = Image.fromarray((m * 255).astype(np.uint8)).filter(ImageFilter.MaxFilter(5)).filter(ImageFilter.MinFilter(7)).filter(ImageFilter.GaussianBlur(1.1))
    lo = a.min(-1); t = 2.0 * lo + 0.92 * (a[..., 0] - lo)                                   # the grey light above and the red one below, brought level
    t = np.clip(t, 0, 1.25); t = t / (1 + 0.28 * t ** 2) * 1.06
    return np.clip(t, 0, 1).astype(np.float32), np.asarray(m, np.float32) / 255

def scene(d, photo):
    """tone and alpha of the whole picture"""
    T = np.zeros((H, W), np.float32); A = np.zeros((H, W), np.float32)
    def put(t, m, x, y):
        x, y = round(x), round(y); h, w = t.shape
        sx, sy = max(0, -x), max(0, -y); ex, ey = min(w, W - x), min(h, H - y)
        t, m = t[sy:ey, sx:ex], m[sy:ey, sx:ex]; ys, xs = slice(y + sy, y + ey), slice(x + sx, x + ex)
        T[ys, xs] = T[ys, xs] * (1 - m) + t * m; A[ys, xs] = np.maximum(A[ys, xs], m)
    g, m = mech(d); s = MECH[0]; wh = (round(g.shape[1] * s), round(g.shape[0] * s))
    rs = lambda a: np.clip(np.asarray(Image.fromarray(a).resize(wh, Image.LANCZOS)), 0, 1)
    g, m = rs(g), rs(m); pad = EDGE + 2; g, m = np.pad(g, pad), np.pad(m, pad, mode='edge')
    yy, xx = np.mgrid[-EDGE:EDGE + 1, -EDGE:EDGE + 1]; wide = m.copy()
    for dy, dx in zip(yy.ravel(), xx.ravel()):
        if EDGE - 1.5 < np.hypot(dy, dx) <= EDGE + .2: wide = np.maximum(wide, np.roll(m, (dy, dx), (0, 1)))
    wide[:, -2 * pad:] = 0; wide[-2 * pad:] = 0                                            # (roll() brings the arm's cut end round to the far edge)
    put((g * m).astype(np.float32), wide.astype(np.float32), MECH[1] - pad, MECH[2] - pad)
    t, m = real(photo); h, w = t.shape; px, py = TIP[0] * w, TIP[1] * h; c, sn = np.cos(np.deg2rad(REAL[3])), np.sin(np.deg2rad(REAL[3]))
    # set in turned about its index fingertip (for each place in the picture, where it is in the photo)
    M = (c, -sn, px - c * REAL[1] + sn * REAL[2], sn, c, py - sn * REAL[1] - c * REAL[2])
    tr = lambda a: np.clip(np.asarray(Image.fromarray(a).transform((W, H), Image.AFFINE, M, Image.BICUBIC)), 0, 1)
    put(tr(t), tr(m), 0, 0)
    return T, A

def main():
    T, A = scene(sys.argv[1], sys.argv[2]); out = sys.argv[3] if len(sys.argv) > 3 else OUT
    for suffix, w, cell, q in SIZES:
        h = round(w * H / W); rs = lambda a: np.clip(np.asarray(Image.fromarray(a).resize((w, h), Image.LANCZOS), np.float64), 0, 1)
        g, m = rs(T), rs(A)
        g = np.clip(g + 0.7 * (g - blur(g, w / 300)), 0, 1); g = 0.05 + 0.95 * g
        ink = 0.48 * halftone(g, cell, grain=0.06) + 0.52 * g; al = np.clip((m - 0.3) / 0.5, 0, 1)
        for tail, stops in (('', STOPS), ('-p', DAY)):
            rgb = ramp(ink, stops) * (1 - (np.arange(h) % 3 == 0)[:, None, None] * 0.05)
            im = Image.fromarray(np.dstack([np.clip(rgb, 0, 255), al * 255]).astype(np.uint8)); p = os.path.join(out, 'hands' + suffix + tail + '.webp')
            im.save(p, 'WEBP', quality=q, alpha_quality=70, method=6); print(os.path.basename(p), im.size, os.path.getsize(p))

if __name__ == '__main__': main()
