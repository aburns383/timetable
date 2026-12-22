#!/usr/bin/env python3
"""
Corporate Grunge: the pictures.

Rust, scratches, radios and skateparks, burnt orange the way a 1995 soft
drink or trainers advert was: photographs pushed through a cross-processed
colour ramp, cut into strips, scratched, and lettered with bits of the
theme's own type (tools/corp/type.py). Photographs are scaled evenly and
cropped, never stretched. Nobody in them can be recognised: the skater is a
silhouette or seen from high above.

SOURCES  all Unsplash (free to use and modify, no credit required)
  rust    photo-1523447704114-37cea08ee064   drip    photo-1541982107229-a23b690a48c1
  black   photo-1787234638565-282c51c47773   stain   photo-1541323421480-68513be3d209
  skater  photo-1569135579442-d37b7a0ea74e   bowl    photo-1517124792960-0f4701b9bd20
  pylon   photo-1534592953981-72dc7163dd51   boombox photo-1593078166039-c9878df5c520
  radios  photo-1735574620276-8b6384d01576   stairs  photo-1684895309257-dc0facb0eecc
  tower   photo-1486406146926-c627a92ad1ab   paper   photo-1692368149715-d8beda212526

OUT      images/corp/ground-{light,dark}.webp  2000 x 1250   head.webp 1920 x 340
         images/corp/ad1..9.webp               560 x 260     paper-{light,dark}.webp 1200 x 800
         images/corp/frame-{light,dark}.webp   240 x 240, inked edges for border-image (slice 40)
         images/th/card-corp.webp
RUN      python3 tools/corp/gen.py <photos> <burnt.ttf, from type.py>
"""
import sys, pathlib
import cv2
import numpy as np
from PIL import Image, ImageDraw, ImageFont

SRC, TTF = pathlib.Path(sys.argv[1]), sys.argv[2]
ROOT = pathlib.Path(__file__).resolve().parents[2]
OUT = ROOT / 'images' / 'corp'
hexa = lambda *a: np.float32([[int(h[i:i + 2], 16) for i in (4, 2, 0)] for h in a])
RAMP = {'burnt': hexa('0d0504', '3d1208', '9c3109', 'e8790f', 'ffc64a', 'fff3c4'),
        'olive': hexa('0a0b06', '2b2d10', '6b6a1c', 'b3a430', 'ead77c', 'fbf5d2'),
        'bruise': hexa('08090d', '1c2230', '3f4f52', '93805a', 'eba53c', 'fff0c2'),
        'brick': hexa('0c0303', '3e0a08', '8f1a10', 'd8432a', 'f3a878', 'fff0de')}


def load(n):
    im = cv2.imread(str(SRC / (n + '.jpg')))
    if im is None:
        sys.exit('missing ' + n)
    if n == 'boombox':                            # the maker's name, worn off
        im[868:966, 985:1260] = cv2.GaussianBlur(im[868:966, 985:1260], (0, 0), 26)
    return im


def crop(im, w, h, cx=.5, cy=.5, zoom=1.0):
    s = max(w / im.shape[1], h / im.shape[0]) * zoom
    im = cv2.resize(im, (int(np.ceil(im.shape[1] * s)), int(np.ceil(im.shape[0] * s))), interpolation=cv2.INTER_AREA if s < 1 else cv2.INTER_CUBIC)
    x, y = int((im.shape[1] - w) * cx), int((im.shape[0] - h) * cy)
    return im[y:y + h, x:x + w].copy()


def fbm(w, h, cell, o=4, seed=0):
    r = np.random.default_rng(seed); out = np.zeros((h, w), np.float32); a = 1.
    for k in range(o):
        c = max(cell / 2 ** k, 1); n = r.random((int(h / c) + 3, int(w / c) + 3)).astype(np.float32)
        out += a * cv2.resize(n, (w, h), interpolation=cv2.INTER_CUBIC); a *= .5
    return cv2.normalize(out, None, 0, 1, cv2.NORM_MINMAX)


def cross(im, ramp, keep=.18, hard=1.25, lift=0.):
    """cross-processed: the ramp carries the tones, a little of the real colour shows through"""
    g = cv2.createCLAHE(2.2, (6, 6)).apply(cv2.cvtColor(im, cv2.COLOR_BGR2GRAY)).astype(np.float32) / 255
    g = np.clip((g - .5) * hard + .5 + lift, 0, 1)
    x = np.linspace(0, 1, 6)
    c = np.dstack([np.interp(g, x, RAMP[ramp][:, k]) for k in range(3)])
    return (c * (1 - keep) + im * keep * 1.1).astype(np.float32)


def scratched(f, seed, amount=1., stains=.5):
    h, w = f.shape[:2]; r = np.random.default_rng(seed)
    s = crop(load('black'), w, h, r.random(), r.random(), r.uniform(1, 1.8)).astype(np.float32)
    f = 255 - (255 - f) * (255 - np.clip((s - 40) * 1.5, 0, 255) * amount) / 255
    t = crop(load('stain'), w, h, r.random(), r.random(), r.uniform(1, 1.6)).astype(np.float32) / 255
    return np.clip(f * (1 - stains + stains * np.clip(t * 1.25, 0, 1)), 0, 255)


def burn(f, seed, depth=.18, dark=.9):
    """the edges of the print, scorched"""
    h, w = f.shape[:2]
    e = np.minimum(np.minimum(*np.meshgrid(np.arange(w), np.arange(h))), np.minimum(*np.meshgrid(w - 1 - np.arange(w), h - 1 - np.arange(h)))) / (min(w, h) * depth)
    m = np.clip(e + (fbm(w, h, h / 11, 5, seed) - .5) * 1.25, 0, 1) ** .7
    m = np.clip(m * 1.25, 0, 1)[..., None]
    return f * (1 - dark + dark * m)


def lettering(w, h, text, size, xy, angle=0):
    im = Image.new('L', (w, h), 0)
    ImageDraw.Draw(im).text(xy, text, 255, font=ImageFont.truetype(TTF, size, layout_engine=ImageFont.Layout.BASIC))
    if angle:
        im = im.rotate(angle, Image.BICUBIC)
    return np.asarray(im).astype(np.float32)[..., None] / 255


def ink(f, m, colour, a=1.):
    return f * (1 - m * a) + np.float32(colour[::-1]) * m * a


def ruler(w, h, seed, dark=(18, 10, 6), paper=(232, 214, 176)):
    f = np.ones((h, w, 3), np.float32) * np.float32(paper[::-1]) * (.82 + .3 * fbm(w, h, 60, 4, seed)[..., None])
    im = Image.new('L', (w, h), 0); d = ImageDraw.Draw(im); font = ImageFont.truetype(TTF, int(w * .36))
    for i, y in enumerate(range(8, h, 11)):
        d.line([(0, y), (w * (.5 if i % 5 == 0 else .24), y)], fill=255, width=2)
        if i % 10 == 5:
            d.text((w * .52, y - w * .24), str(95 + i // 5), 255, font=font)
    return ink(f, np.asarray(im).astype(np.float32)[..., None] / 255 * (fbm(w, h, 4, 2, seed + 1)[..., None] > .3), dark)


def scribble(w, h, c, r, seed, turns=5):
    """a circle gone round and round with something sharp"""
    g = np.random.default_rng(seed); m = np.zeros((h, w), np.float32); t = np.linspace(0, turns * 2 * np.pi, 90 * turns)
    a, b = np.cumsum(g.normal(0, .35, t.size)), np.cumsum(g.normal(0, .35, t.size))
    p = np.stack([c[0] + (r + a) * np.cos(t), c[1] + (r * .94 + b) * np.sin(t)], 1).astype(np.int32)
    cv2.polylines(m, [p], False, 1, 2, cv2.LINE_AA)
    return (m * (fbm(w, h, 5, 2, seed) > .32))[..., None]


def save(name, f, q=70):
    cv2.imwrite(str(OUT / name), np.clip(f, 0, 255).astype(np.uint8), [cv2.IMWRITE_WEBP_QUALITY, q])


def ground(dark):
    w, h = 2000, 1250
    f = cross(crop(load('rust'), w, h, .4, .5), 'burnt', .3, 1.2, -.12 if dark else .06)
    # a pylon standing in it, printed over the rust in one dark pass
    p = cv2.cvtColor(crop(load('pylon'), 1000, h, .45, .35), cv2.COLOR_BGR2GRAY).astype(np.float32) / 255
    p = np.clip((.42 - p) * 5, 0, 1); p *= np.clip(np.linspace(0, 5, 1000), 0, 1)
    m = np.zeros((h, w, 1), np.float32); m[:, 1000:, 0] = p
    f = ink(f, m * (fbm(w, h, 5, 2, 3)[..., None] > .25), (16, 7, 4), .72)
    for t, s, xy, a, c, o in (('7', 1150, (-60, 330), 6, (18, 8, 4), .55), ('Aa', 620, (1330, -90), -8, (255, 226, 150), .32), ('95', 460, (560, 900), 0, (18, 8, 4), .4), ('msc', 300, (980, 40), 3, (18, 8, 4), .3)):
        f = ink(f, lettering(w, h, t, s, xy, a), c, o)
    f[:, 150:226] = ruler(76, h, 9) * (.62 if dark else .95)
    f = ink(f, scribble(w, h, (1700, 860), 190, 5), (255, 236, 190), .8)
    f = burn(scratched(f, 1, .8, .55), 2, .2, .82)
    return f * (.52 if dark else 1.)


def head():
    """a double-page spread cut into strips"""
    h, parts = 340, []
    parts.append(cross(crop(load('drip'), 330, h, .35, .45), 'bruise', .55))
    parts.append(cross(crop(load('skater'), 900, 1348)[282:622], 'burnt', .25, 1.3, .05))
    parts.append(ruler(64, h, 21))
    parts.append(cross(crop(load('pylon'), 250, h, .5, .06, 1.15), 'bruise', .3, 1.3))
    parts.append(crop(load('black'), 46, h, .3, .3, 1).astype(np.float32))
    parts.append(cross(crop(load('boombox'), 330, h, .30, .62, 1.7), 'olive', .25, 1.3, .06))
    f = np.hstack(parts)
    w = f.shape[1]
    f = ink(f, lettering(w, h, '360', 330, (900, 30), 0), (20, 8, 4), .55)
    f = ink(f, scribble(w, h, (752, 172), 152, 8, 6), (255, 244, 214), .9)
    return burn(scratched(f, 6, .9, .4), 7, .1, .7)


def ads():
    w, h = 560, 260
    J = [('stain', 'burnt', .3, .3, 1.2, '9:00', 210, (150, 10)), ('tower', 'bruise', .5, .6, 1.0, '31', 300, (270, -40)), ('bowl', 'olive', .78, .62, 1.0, '', 0, (0, 0)),
         ('pylon', 'burnt', .5, .12, 1.0, '', 0, (0, 0)), ('drip', 'bruise', .5, .62, 1.0, '?', 320, (380, -60)), ('stairs', 'olive', .5, .62, 1.1, '', 0, (0, 0)),
         ('radios', 'burnt', .5, .38, 1.0, '', 0, (0, 0)), ('boombox', 'brick', .3, .6, 1.35, '', 0, (0, 0)), ('skater', 'bruise', .5, .30, 1.0, '', 0, (0, 0))]
    for i, (n, ramp, cx, cy, z, t, s, xy) in enumerate(J, 1):
        f = cross(crop(load(n), w, h, cx, cy, z), ramp, .22, 1.35, .04)
        if t:
            f = ink(f, lettering(w, h, t, s, xy, 5), (14, 6, 4), .8)
        save(f'ad{i}.webp', burn(scratched(f, 20 + i, .8, .4), 30 + i, .16, .8), 74)


def frame(colour):
    """an edge rolled on with a nearly dry brush, for border-image"""
    n, b = 240, 40
    d = np.minimum(np.minimum(*np.meshgrid(np.arange(n), np.arange(n))), np.minimum(*np.meshgrid(n - 1 - np.arange(n), n - 1 - np.arange(n)))).astype(np.float32)
    rough = (fbm(n, n, 26, 4, 51) - .5) * 26 + (fbm(n, n, 5, 2, 52) - .5) * 12
    a = np.clip((23 + rough - d) * .8, 0, 1) * np.clip((d - 2 + (fbm(n, n, 9, 3, 53) - .5) * 9) * .9, 0, 1)
    dry = np.where(np.minimum(*np.meshgrid(np.arange(n), n - 1 - np.arange(n))) < b, fbm(n, n, 3, 1, 54), 1)
    a *= np.clip((cv2.blur(np.random.default_rng(5).random((n, n)).astype(np.float32), (17, 1)) - .33) * 7, .25, 1) * (dry > .12)
    return np.dstack([np.ones((n, n, 3), np.float32) * np.float32(colour[::-1]), a * 255])


def main():
    OUT.mkdir(parents=True, exist_ok=True)
    save('ground-light.webp', ground(False), 60); save('ground-dark.webp', ground(True), 58)
    hd = head(); save('head.webp', hd, 74)
    ads()
    p = crop(load('paper'), 1200, 800).astype(np.float32); p /= p.mean()
    st = crop(load('stain'), 1200, 800, .5, .5).astype(np.float32) / 255
    tea = (fbm(1200, 800, 300, 5, 61) ** 2)[..., None]
    save('paper-light.webp', np.float32([198, 226, 238]) * np.clip(p, .8, 1.1) * (.965 + .035 * st) * (1 - tea * np.float32([.20, .11, .05])), 62)
    b = crop(load('black'), 1200, 800).astype(np.float32)
    save('paper-dark.webp', np.float32([15, 18, 24]) + np.clip(b - 38, 0, 60) * .34 + tea * np.float32([0, 8, 20]), 62)
    save('frame-light.webp', frame((18, 9, 5)), 80); save('frame-dark.webp', frame((226, 104, 22)), 80)
    c = cv2.resize(hd[:, 330:1219], (690, 264), interpolation=cv2.INTER_AREA)
    c = ink(c, lettering(690, 264, 'grUngE', 150, (24, 90), 4), (255, 243, 214))
    cv2.imwrite(str(ROOT / 'images' / 'th' / 'card-corp.webp'), np.clip(c, 0, 255).astype(np.uint8), [cv2.IMWRITE_WEBP_QUALITY, 80])


main()
