"""Cybergrunge: the prints of three renders that have no photograph in them, cut out with the thin black border of the Games
hands (hands.py: the owner likes it, keep it).

  spine     the timetable's (spine.py): eight vertebrae, no two alike, and it repeats down the page: the border, the dot
            screen and the scan lines all come round again at the foot of the file → spine[-p].webp
  point     Free periods' hand and forearm (point.py), two files on one scale, so that the hand can be turned about the
            wrist's pin by itself → point-hand[-p].webp, point-arm[-p].webp; where the pin and the fingertip are is printed
  eyes      the Theme finder's nine eyes for sale (eyes.py), each in a theme's ink on a flat ground of it → eyes.webp

usage: py -I tools/grunge/props.py <the renders' folder> <where to> [spine|point|eyes ...]   (the folder has spine/, point/, eyes/)"""
import json, os, sys
import numpy as np
from PIL import Image
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from plate import halftone, ramp, blur, STOPS
from inks import DAY

INKS = {  # the Theme finder's eyes, left to right: each a theme's own colour
 'violet': DAY, 'red': STOPS,
 'teal': [(0, (2, 14, 18)), (.3, (4, 84, 96)), (.6, (26, 178, 186)), (.85, (150, 232, 220)), (1, (232, 255, 244))],
 'blue': [(0, (4, 8, 26)), (.3, (18, 44, 150)), (.6, (48, 104, 240)), (.85, (150, 196, 255)), (1, (236, 246, 255))],
 'green': [(0, (4, 14, 4)), (.3, (20, 88, 30)), (.6, (84, 190, 52)), (.85, (190, 240, 120)), (1, (246, 255, 220))],
 'amber': [(0, (18, 8, 0)), (.3, (140, 62, 0)), (.6, (246, 146, 16)), (.85, (255, 210, 100)), (1, (255, 246, 214))],
 'pink': [(0, (22, 4, 12)), (.3, (160, 24, 84)), (.6, (255, 92, 150)), (.85, (255, 178, 206)), (1, (255, 238, 244))],
 'grey': [(0, (10, 10, 10)), (.3, (74, 74, 72)), (.6, (150, 150, 146)), (.85, (214, 214, 208)), (1, (250, 250, 246))],
 'acid': [(0, (10, 12, 0)), (.3, (86, 96, 0)), (.6, (196, 220, 0)), (.85, (232, 250, 110)), (1, (252, 255, 220))]}
ROW = ('pink', 'amber', 'teal', 'red', 'blue', 'green', 'violet', 'acid', 'grey')

EXPO = (1.35, 1, 2.1, 1.1, 1, 1.75, 1, 1, 1.25)         # each eye's print, darker above 1 (the pale shells would print as blank paper)

load = lambda d, n: (np.asarray(Image.open(os.path.join(d, n + '.png')), np.float32) / 65535, np.asarray(Image.open(os.path.join(d, n + '-mask.png')).convert('L'), np.float32) / 255)
fit = lambda a, w, h: np.clip(np.asarray(Image.fromarray(a.astype(np.float32)).resize((w, h), Image.LANCZOS), np.float64), 0, 1)

def wider(m, r, wrap=False):
    """the mask grown by r px all round (the border's outline); wrap: what leaves at the foot comes back at the head"""
    p = int(r) + 2; b = np.pad(m, ((p, p), (0, 0)), mode='wrap' if wrap else 'constant'); b = np.pad(b, ((0, 0), (p, p))); out = b.copy(); n = int(r) + 1
    for dy in range(-n, n + 1):
        for dx in range(-n, n + 1):
            if r - 1.5 < np.hypot(dy, dx) <= r + .2: out = np.maximum(out, np.roll(b, (dy, dx), (0, 1)))
    return out[p:-p, p:-p]

def curve(g, lo, hi, gamma=.9, s=.4):
    g = np.clip((g - lo) / (hi - lo), 0, 1) ** gamma; return g + s * (g * g * (3 - 2 * g) - g)
def ink(g, cell, w, tone=.5, sharp=.7): g = np.clip(g + sharp * (g - blur(g, w)), 0, 1); g = .05 + .95 * g; return (1 - tone) * halftone(g, cell, grain=.05) + tone * g
def save(rgb, al, p, q): Image.fromarray(np.dstack([np.clip(rgb, 0, 255)] + ([] if al is None else [al * 255])).astype(np.uint8)).save(p, 'WEBP', quality=q, alpha_quality=70, method=6); print(os.path.basename(p), rgb.shape[1], 'x', rgb.shape[0], os.path.getsize(p))
scan = lambda h: 1 - (np.arange(h) % 3 == 0)[:, None, None] * .05

def spine(d, out):
    g, m = load(os.path.join(d, 'spine'), 'spine'); w, h = 468, 1500; m = fit(m, w - 12, h); g = fit(g, w - 12, h) * m; g, m = np.pad(g, ((0, 0), (6, 6))), np.pad(m, ((0, 0), (6, 6)))
    cell = h / (round(h / (4.2 * np.sqrt(2))) * np.sqrt(2)); t = np.tile(curve(g, .03, 1.0, 1.15), (3, 1)); t = ink(t, cell, 1.6)[h:2 * h]; al = np.clip((wider(m, 4, True) - .3) / .5, 0, 1)
    for tail, st in (('', STOPS), ('-p', DAY)): save(ramp(t, st) * scan(h), al, os.path.join(out, 'spine' + tail + '.webp'), 52)

def point(d, out):
    j = json.load(open(os.path.join(d, 'point', 'point.json'))); info = {}; k = .62
    for n in ('hand', 'arm'):
        g, m = load(os.path.join(d, 'point'), 'point-' + n); H, W = g.shape; ys, xs = np.nonzero(m > .3); b = [xs.min() - 14, ys.min() - 14, xs.max() + 15, min(H, ys.max() + 15)]
        if n == 'arm': b[3] = H
        g, m = (g * m)[b[1]:b[3], b[0]:b[2]], m[b[1]:b[3], b[0]:b[2]]; w, h = round(g.shape[1] * k), round(g.shape[0] * k); g, m = fit(g, w, h), fit(m, w, h)
        t = ink(curve(g, .02, *((.84, .80) if n == 'hand' else (1.04, 1.15)), .5), 4.2, 1.7); al = np.clip((wider(m if n == 'hand' else np.pad(m, ((0, 12), (0, 0)), mode='edge'), 5)[:h] - .3) / .5, 0, 1)
        for tail, st in (('', STOPS), ('-p', DAY)): save(ramp(t, st) * scan(h), al, os.path.join(out, 'point-' + n + tail + '.webp'), 56)
        info[n] = dict(size=[w, h], pin=[round((j['pin'][0] * W - b[0]) * k, 1), round((j['pin'][1] * H - b[1]) * k, 1)], tip=[round((j['tip'][0] * W - b[0]) * k, 1), round((j['tip'][1] * H - b[1]) * k, 1)])
    print(json.dumps(info))

def eyes(d, out):
    g, m = load(os.path.join(d, 'eyes'), 'eyes'); w = 2160; h = round(g.shape[0] * w / g.shape[1]); g, m = fit(g, w, h), fit(m, w, h); b = wider(m, 4.5); c = w // 9
    ex = np.repeat(EXPO, c)[None, :] * np.ones((h, 1)); t = ink(curve(g * m, .015, 1.0, .70, .5) ** ex, 4.2, 1.8); al = np.clip((b - .3) / .5, 0, 1)[..., None]; y = np.linspace(0, 1, h)[:, None]
    glow = np.clip(blur(g * (g > .5), 26) * 2.4, 0, 1) * (1 - m); grd = .60 + .40 * np.clip(glow, 0, 1) - .34 * np.clip(1 - y / .5, 0, 1) ** 1.3        # the ground: flat ink, darker towards the rail, lighter about the lit eyes
    grd = np.where(True, .5 * (.22 + .78 * halftone(np.clip(grd + .06, 0, 1), 4.2, grain=.02)) * 1.2 + .5 * grd, 0); grd = np.clip(grd, 0, .60 + .34 * np.clip(glow * 1.4, 0, 1)); rgb = np.zeros((h, w, 3))
    for k, n in enumerate(ROW): s = np.s_[:, k * c:(k + 1) * c]; rgb[s] = ramp(t[s], INKS[n]) * al[s] + ramp(grd[s], INKS[n]) * (1 - al[s])
    save(rgb * scan(h), None, os.path.join(out, 'eyes.webp'), 58)

if __name__ == '__main__':
    if len(sys.argv) < 3: print(__doc__); sys.exit()
    for n in sys.argv[3:] or ('spine', 'point', 'eyes'): globals()[n](sys.argv[1], sys.argv[2])
