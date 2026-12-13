"""Cybergrunge: the prints of the props (three renders with no photograph in them, and one photograph with a render set into it), cut out with the thin black border of the Games
hands (hands.py: the owner likes it, keep it).

  spine     the timetable's (spine.py): eight vertebrae, no two alike, and it repeats down the page: the border, the dot
            screen and the scan lines all come round again at the foot of the file → spine[-p].webp; and lying
            down, for a phone's band → spine-s[-p].webp
  point     Free periods' hand and forearm (point.py), two files on one scale, so that the hand can be turned about the
            wrist's pin by itself → point-hand[-p].webp, point-arm[-p].webp; where the pin and the fingertip are is printed
  eyes      the Theme finder's nine eyes for sale (eyes.py), each in a theme's ink on a flat ground of it → eyes.webp
  wrist     the calendar's arm: the photograph (wrist/arm.jpg) with the small screen set into its wrist (wrist.py); its glass is
            printed dark and empty, as the page writes the date there; where the glass is, is printed → wrist[-p].webp

usage: py -I tools/grunge/props.py <the renders' folder> <where to> [spine|point|eyes|wrist ...]   (the folder has spine/, point/, eyes/, wrist/)"""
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
    for tail, st in (('', STOPS), ('-p', DAY)):
        rgb = ramp(t, st) * scan(h); save(rgb, al, os.path.join(out, 'spine' + tail + '.webp'), 52)
        # a phone's: the same, lying down, half the size, its tile the same length again
        f = lambda a: np.rot90(np.asarray(Image.fromarray(a.astype(np.uint8)).resize((w // 2, h // 2), Image.LANCZOS), np.float64)); save(f(np.clip(rgb, 0, 255)), f(al * 255) / 255, os.path.join(out, 'spine-s' + tail + '.webp'), 50)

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

AT, AXIS, PW, PH, PUP = (2482, 3655), (.370, .929), 1600, 1900, 660       # the wrist in the photo: the screen's middle, the way down the arm; and wrist.py's patch
TURN = 8.5                                                # the arm is stood up this much (degrees, clockwise): the screen is then turned 13.2 the other way

def arm(d):
    """the photo in grey with the screen in it, its mask, and the glass's: in linear light, all in the photo's own pixels"""
    d = os.path.join(d, 'wrist'); im = Image.open(os.path.join(d, 'arm.jpg')).convert('RGB'); W, H = im.size; c = np.asarray(im, np.float32) / 255; lin = np.where(c < .04045, c / 12.92, ((c + .055) / 1.055) ** 2.4); g = lin @ np.float32([.30, .55, .15])
    # the wall is neutral and the skin is warm, except in the thumb's own shadow, which lies inside the hand: filled
    warm = blur(c[..., 0] - c[..., 2], 3); m = (warm > .105); s = Image.fromarray((m * 255).astype(np.uint8)).resize((W // 4, H // 4), Image.BILINEAR); q = np.asarray(s) > 127; from collections import deque
    def flood(ok, seeds):
        seen = np.zeros_like(ok); dq = deque(p for p in seeds if ok[p]); [seen.__setitem__(p, True) for p in dq]
        while dq:
            y, x = dq.popleft()
            for a, b in ((y + 1, x), (y - 1, x), (y, x + 1), (y, x - 1)):
                if 0 <= a < ok.shape[0] and 0 <= b < ok.shape[1] and ok[a, b] and not seen[a, b]: seen[a, b] = True; dq.append((a, b))
        return seen
    q = flood(q, [(AT[1] // 4, AT[0] // 4)]); h, w = q.shape; wall = flood(~q, [(0, x) for x in range(w)] + [(y, 0) for y in range(h)] + [(y, w - 1) for y in range(h // 2)]); q = ~wall
    small = np.asarray(Image.fromarray(g).resize((w, h), Image.BILINEAR)); pale = small > .80 * np.median(small[wall]); q &= ~(blur((q & pale & (np.asarray(s) < 60)).astype(np.float32), 2) > .5)          # and the wall seen between two fingers
    near = np.asarray(Image.fromarray((q * 255).astype(np.uint8)).resize((W, H), Image.BILINEAR), np.float32) / 255; deep = np.asarray(Image.fromarray((blur(q.astype(np.float32), 6) > .98).astype(np.uint8) * 255).resize((W, H)), np.float32) / 255
    al = np.clip(np.maximum(np.clip((warm - .07) / .07, 0, 1) * (near > .02), deep), 0, 1)
    R = lambda n: np.asarray(Image.open(os.path.join(d, n + '.png')), np.float32); A, B = R('wrist-a') / 65535, R('wrist-b') / 65535; rim, glass = (R(n) / R(n).max() for n in ('wrist-rim', 'wrist-glass')); ax = np.array(AXIS); ax /= np.hypot(*ax); rt = np.array([ax[1], -ax[0]])
    def lay(p, fill): return np.asarray(Image.fromarray(p.astype(np.float32)).transform((W, H), Image.AFFINE, (rt[0], rt[1], PW / 2 - rt @ AT, ax[0], ax[1], PUP - ax @ AT), Image.BICUBIC, fillcolor=fill), np.float32)
    e = np.ones((PH, PW), np.float32); k = np.clip(np.minimum(np.arange(PW), np.arange(PW)[::-1]) / 120, 0, 1) * np.clip(np.minimum(np.arange(PH), np.arange(PH)[::-1]) / 160, 0, 1)[:, None]
    both = np.clip(rim + glass, 0, 1)                    # (and a thin dark line round it, as round everything cut out)
    q_ = A / np.maximum(B, 1e-3); ratio = lay(1 + (np.where(q_ < 1, .22 + .78 * q_, q_) - 1) * k, 1.0); here = g[AT[1] - 260:AT[1] + 260, AT[0] - 300:AT[0] + 300].mean() / B[PUP - 260:PUP + 260, PW // 2 - 300:PW // 2 + 300].mean(); mb, mg, ln = lay(both, 0.0), lay(glass, 0.0), np.clip(lay(wider(both, 4), 0.0) - lay(both, 0.0), 0, 1)
    return g * ratio * (1 - mb) * (1 - .8 * ln) + lay(A, 0.0) * here * mb, al, mg, (rt, ax)

def wrist(d, out):
    g, al, gl, (rt, ax) = arm(d); k = .36; th = np.radians(TURN); c, s_ = np.cos(th), np.sin(th); x0, y0, x1, y1 = -1720, -2700, 1330, 1990       # what is kept, from the screen's middle, the arm stood up
    size = (round((x1 - x0) * k), round((y1 - y0) * k)); W, H = size
    def cut(p): return np.clip(np.asarray(Image.fromarray(blur(p.astype(np.float32), 1.2).astype(np.float32)).transform(size, Image.AFFINE, (c / k, s_ / k, AT[0] + c * x0 + s_ * y0, -s_ / k, c / k, AT[1] - s_ * x0 + c * y0), Image.BICUBIC), np.float64), 0, 1)
    g, al, gl = cut(g), cut(al), cut(gl); ys, xs = np.nonzero(al > .4); b = [xs.min() - 12, ys.min() - 12, min(W, xs.max() + 13), H]; g, al, gl = (p[b[1]:b[3], b[0]:b[2]] for p in (g, al, gl)); h, w = g.shape
    v = g ** (1 / 2.2); skin_ = al * (1 - gl); low = blur(v * skin_, 60) / np.maximum(blur(skin_, 60), .05); v = np.clip(v + .9 * (v - low) * skin_, 0, 1) * al                                 # veins and creases brought up
    lo, hi = np.percentile(v[skin_ > .9], (1.5, 99.5)); t = ink(curve(v, lo * .72, hi * 1.0, 1.05, .6), 4.2, 1.6); y = np.arange(h)[:, None]; t = t * (1 - gl) + (.05 + .05 * (y % 4 < 2) + .35 * np.clip(v - .12, 0, 1)) * gl
    ab = np.clip((wider(np.pad(al, ((0, 12), (0, 0)), mode='edge'), 5)[:h] - .3) / .5, 0, 1)
    for tail, st in (('', STOPS), ('-p', DAY)): save(ramp(t * al, st) * scan(h), ab, os.path.join(out, 'wrist' + tail + '.webp'), 56)
    quad = []
    for px, py in json.load(open(os.path.join(d, 'wrist', 'wrist.json')))['glass']:                                                                       # the glass's corners: patch, photo, then this print
        v_ = rt * (px - PW / 2) + ax * (py - PUP); quad.append([round(float(((c * v_[0] - s_ * v_[1]) - x0) * k - b[0]) / w, 4), round(float(((s_ * v_[0] + c * v_[1]) - y0) * k - b[1]) / h, 4)])
    print(json.dumps({'size': [w, h], 'glass': quad}))

def eyes(d, out):
    g, m = load(os.path.join(d, 'eyes'), 'eyes'); w = 2160; h = round(g.shape[0] * w / g.shape[1]); g, m = fit(g, w, h), fit(m, w, h); b = wider(m, 4.5); c = w // 9
    ex = np.repeat(EXPO, c)[None, :] * np.ones((h, 1)); t = ink(curve(g * m, .015, 1.0, .70, .5) ** ex, 4.2, 1.8); al = np.clip((b - .3) / .5, 0, 1)[..., None]; y = np.linspace(0, 1, h)[:, None]
    glow = np.clip(blur(g * (g > .5), 26) * 2.4, 0, 1) * (1 - m); grd = .60 + .40 * np.clip(glow, 0, 1) - .34 * np.clip(1 - y / .5, 0, 1) ** 1.3        # the ground: flat ink, darker towards the rail, lighter about the lit eyes
    grd = np.where(True, .5 * (.22 + .78 * halftone(np.clip(grd + .06, 0, 1), 4.2, grain=.02)) * 1.2 + .5 * grd, 0); grd = np.clip(grd, 0, .60 + .34 * np.clip(glow * 1.4, 0, 1)); rgb = np.zeros((h, w, 3))
    for k, n in enumerate(ROW): s = np.s_[:, k * c:(k + 1) * c]; rgb[s] = ramp(t[s], INKS[n]) * al[s] + ramp(grd[s], INKS[n]) * (1 - al[s])
    save(rgb * scan(h), None, os.path.join(out, 'eyes.webp'), 58)

if __name__ == '__main__':
    if len(sys.argv) < 3: print(__doc__); sys.exit()
    for n in sys.argv[3:] or ('spine', 'point', 'eyes', 'wrist'): globals()[n](sys.argv[1], sys.argv[2])
