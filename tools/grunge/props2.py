"""Cybergrunge: the prints for Revision, the Student finder and Mahjong club (props.py has the others, and the inks).

  tool     Revision: a real hand writing with a small extruding machine (writehand.py, extruder.py) → tool[-p].webp, cut out,
           and the machine alone along a strip, for the band while a subject is open → tool-s[-p].webp
  name     REVISION shaded in by it, as a mask (grunge.css heats the strokes nearest the nozzle) → w-rev-shade.webp, and a
           strip of the same shading for the tracker's bars → shade.webp
  grin     Mahjong club: a real mouth, its teeth our own rendered tiles (grin.py, teeth.py, tilefaces.py) → grin[-p].webp
  finger   the Student finder: a fingertip round a chip (fingerprint.py) → finger[-s][-p].webp
  arc      its curved name (arc.mjs) → w-finder-arc[-s].webp
  mini     four small prints, side by side, a mask → prints.webp

usage: py -I tools/grunge/props2.py <the renders' folder> <where to> [names]     (the folder has hand.png, hand-port.png, tool.png, grin.png,
grin-in.png, finger.png, finger-s.png, arc.png, arc-s.png, mini-N.png, word-rev-p.png: what those scripts write)"""
import os, sys
import numpy as np
from PIL import Image, ImageDraw
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from plate import halftone, ramp, blur, STOPS
from inks import DAY
from props import ink, curve, wider, save, scan

INK = (('', STOPS), ('-p', DAY))
F = lambda d, n: np.asarray(Image.open(os.path.join(d, n)), float)
fitf = lambda a, w, h: np.clip(np.asarray(Image.fromarray(a.astype(np.float32)).resize((w, h), Image.LANCZOS), float), 0, 1)

def tool(d, out):
    q = F(d, 'hand.png') / 255; Z, s = 1.3, .64; th = np.radians(35); c, n = np.cos(th), np.sin(th); X0, X1, TX, TY = 735, 1448, 775, 440          # in the poster's units (1440 to a sheet): the picture's sides, and where the nozzle touches
    w, h = round((X1 - X0) * Z), round(540 * Z); e = 1.5 / (Z * s)
    f = lambda a: np.clip(np.asarray(Image.fromarray(blur(a, .75).astype(np.float32)).transform((w, h), Image.AFFINE, (c * e, -n * e, 1.5 * 31 + (X0 - TX) / s * 1.5 * c + TY / s * 1.5 * n, n * e, c * e, 1.5 * 330 + (X0 - TX) / s * 1.5 * n - TY / s * 1.5 * c), Image.BICUBIC), float), 0, 1)
    g, al, cg, ca = [f(q[..., k]) for k in range(4)]; sk = al * (1 - ca)
    low = blur(g * sk, 42) / np.maximum(blur(sk, 42), .05); v = np.clip(g + .95 * (g - low) * sk, 0, 1); lo, hi = np.percentile(v[sk > .9], (1.5, 99.5)); a = ink(curve(v, lo * .8, hi, 1.0, .6), 4.4, 1.6, tone=.5)
    pa = f(F(d, 'hand-port.png') / 255); a = a * (1 - .62 * pa) + ink(curve(v, lo * .8, hi, 1.0, .6), 3.0, 1.1, tone=.9) * .62 * pa
    b = ink(curve(cg, .01, .82, .85, .45), 3.0, 1.1, tone=.8); t = a * (1 - ca) + b * ca; R = 5; full = np.maximum(al, ca); ab = np.clip((wider(np.pad(full, ((0, 0), (0, R + 3)), mode='edge'), R)[:, :w] - .3) / .5, 0, 1)
    seam = np.clip(wider(ca, 2.2) - ca, 0, 1) * al; t = t * (1 - .75 * seam)          # a thin dark line round the tool where it crosses the hand
    for tail, st in INK: save(ramp(t * full, st) * scan(h), ab, os.path.join(out, 'tool' + tail + '.webp'), 64)
    q = F(d, 'tool.png') / 255; g, al = q[..., :3].mean(2), q[..., 3]; th = np.radians(-2.0); W, H = 1600, 96; k = 1.62          # the machine alone, level
    f = lambda a: np.clip(np.asarray(Image.fromarray(blur(a, .7).astype(np.float32)).transform((W, H), Image.AFFINE, (k * np.cos(th), k * np.sin(-th), 820 - k * 860, k * np.sin(th), k * np.cos(th), 520 - k * (48 - 860 * np.sin(-th)) ), Image.BICUBIC), float), 0, 1)
    g, al = f(g), f(al); t = ink(curve(g, .01, .82, .85, .45), 3.0, 1.1, tone=.7) * al + ink(np.full((H, W), .13), 4.2, 1.4, tone=.3) * (1 - al) * (1 - .9 * np.clip(wider(al, 3) - al, 0, 1))
    for tail, st in INK: save(ramp(t, st) * scan(H), None, os.path.join(out, 'tool-s' + tail + '.webp'), 60)

def name(d, out):
    """shaded with a pencil's strokes, close and dark at the R and open at the N, where the nozzle is"""
    m = Image.open(os.path.join(d, 'word-rev-p.png')).convert('L'); a = np.asarray(m); ys, xs = np.nonzero(a > 127); m = m.crop((xs.min(), ys.min(), xs.max() + 1, ys.max() + 1)); W, H = 1582, 820; m = np.asarray(m.resize((W, H), Image.LANCZOS), float) / 255
    P = 24; M = np.pad(m, P); hh, ww = M.shape; r = np.random.default_rng(4); n = blur(r.normal(0, 1, (hh, ww)), 1.3); n /= n.std(); y, x = np.mgrid[0:hh, 0:ww]; k = np.tan(np.radians(28)); tx, ty = .965 * W + P, .905 * H + P
    u = x + (y - ty) * k * .9                                                       # how far along the shading has got, on the pencil's slant
    tot = np.zeros((hh, ww))
    for end, gap, al, lim in ((1.0, 10, .95, tx), (.9, 8, .92, tx * .965), (.82, 7, .92, tx * .93), (.8, 6, .95, tx * .88)):
        i = Image.new('L', (ww, hh)); dr = ImageDraw.Draw(i); s = -hh
        while s < ww + hh:
            s += gap * r.uniform(.6, 1.45); yy = -40
            while yy < hh + 40:                                                # strokes the length a hand makes them
                L = r.uniform(150, 330); j = r.normal(0, 3); dr.line([(s - yy * k + hh * k + j, yy), (s - (yy + L) * k + hh * k + j + r.normal(0, 4), yy + L)], fill=int(255 * r.uniform(.62, 1)), width=int(r.integers(5, 9))); yy += L - r.uniform(10, 60)
        tot = 1 - (1 - tot) * (1 - al * np.asarray(i, float) / 255 * np.clip((lim - u) / 26 + r.normal(0, .0), 0, 1))
    solid = np.clip((tx * .86 - u) / 240, 0, 1); tot = 1 - (1 - tot) * (1 - .97 * solid)
    over = blur(np.pad(m, P), 3.2); clip = np.clip((over - .42 + .10 * n) / .16, 0, 1)
    edge = np.clip(blur(M, 2.6) * (1 - blur(M, 2.6)) * 4.6, 0, 1); g2 = 1 - np.clip((u - tx * .80) / 260, 0, 1)
    a = np.maximum(tot * clip * (g2 + (1 - g2) * np.clip(.78 + .34 * n, 0, 1)), np.clip(edge * 1.5 - .25 + .12 * n, 0, 1) * .95)
    mask(np.clip(a, 0, 1), 1260, os.path.join(out, 'w-rev-shade.webp'), 55)
    bar = Image.new('L', (1400, 60)); dr = ImageDraw.Draw(bar); s = -60
    while s < 1460: s += 7 * r.uniform(.6, 1.4); dr.line([(s + 34, -4), (s - 2 + r.normal(0, 3), 64)], fill=int(255 * r.uniform(.7, 1)), width=int(r.integers(5, 8)))
    mask(np.asarray(bar, float) / 255 * np.clip(.9 + .3 * n[:60, :1400], 0, 1), 1120, os.path.join(out, 'shade.webp'), 50)

def mask(a, w, p, q):
    h = round(a.shape[0] * w / a.shape[1]); a = fitf(a, w, h); Image.fromarray(np.dstack([np.zeros((h, w, 3)), a * 255]).astype(np.uint8)).save(p, 'WEBP', quality=10, alpha_quality=q, method=6); print(os.path.basename(p), w, 'x', h, os.path.getsize(p))

def grin(d, out):
    q = F(d, 'grin.png') / 255; w, h = 1430, round(1430 * q.shape[0] / q.shape[1]); g, al = [fitf(q[..., k], w, h) for k in (0, 1)]
    inn = fitf(F(d, 'grin-in.png') / 255, w, h); lip = al * (1 - inn)
    low = blur(g * lip, 40) / np.maximum(blur(lip, 40), .05); v = np.clip(g + 1.1 * (g - low) * lip, 0, 1); lo, hi = np.percentile(v[lip > .9], (1, 99.4)); l = curve(v, lo - .05, hi, 1.15, .6) * .86; tt = curve(g, .02, .86, .9, .35)
    ed = np.clip((blur(inn, 2.2) * (1 - inn)) * 3, 0, 1); t = ink(l * (1 - .7 * ed), 4.4, 1.6, tone=.5) * (1 - inn) + inn * ink(tt, 3.2, 1.2, tone=.72)
    ab = np.clip((wider(al, 6) - .3) / .5, 0, 1); ys, xs = np.nonzero(ab > .2); sl = np.s_[ys.min() - 2:ys.max() + 3, max(0, xs.min() - 2):xs.max() + 3]
    for tail, st in INK: save((ramp(t * al, st) * scan(h))[sl], ab[sl], os.path.join(out, 'grin' + tail + '.webp'), 62)

def finger(d, out):
    for n, w, q in (('finger', 1720, 38), ('finger-s', 780, 36)):                    # (printed smaller than it is shown: it is the heaviest file here)
        g = F(d, n + '.png') / 65535; h = round(w * g.shape[0] / g.shape[1]); g = fitf(g, w, h); t = ink(curve(g, .02, .72, .72, .25), 4.2, 1.4, tone=.7)
        for tail, st in INK: save(ramp(t, st) * scan(h), None, os.path.join(out, n + tail + '.webp'), q)

def arc(d, out):
    for n in ('arc', 'arc-s'):
        i = Image.open(os.path.join(d, n + '.png')).convert('RGBA')
        i = i.crop((0, 0, 1170, i.height)) if n == 'arc-s' else i
        p = os.path.join(out, 'w-finder-' + n + '.webp'); i.save(p, 'WEBP', quality=80, alpha_quality=80, method=6); print(os.path.basename(p), i.size, os.path.getsize(p))

def mini(d, out):
    a = np.hstack([F(d, 'mini-%d.png' % k) / 255 for k in range(4)]); mask(a, 800, os.path.join(out, 'prints.webp'), 60)

if __name__ == '__main__':
    d, out = sys.argv[1:3]
    for n in sys.argv[3:] or ('tool', 'name', 'grin', 'finger', 'arc', 'mini'): globals()[n](d, out)
