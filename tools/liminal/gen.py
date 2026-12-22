#!/usr/bin/env python3
"""
Liminal: nine ordinary things, each with one thing wrong with it.

Real photographs, cut out, with a single edit each. Everything is scaled
evenly; nothing is stretched.

  clock     numbered the wrong way round (its hands, in skins/liminal.js, run
            backwards to match, so it does tell the right time)
  calendar  January, up to the 37th
  chair     five legs
  phone     two receivers, joined to each other and to nothing else
  pencil    a rubber on both ends
  books     one has been taken out, and the ones above haven't noticed
  tv        it is showing the room it is standing in
  paint     a card of samples, all four the same colour
  tile      ten circles (a mahjong set stops at nine)

SOURCES  all Unsplash (free to use and modify, no credit required)
  clock photo-1563861826100-9cb868fdbe1c    cal    photo-1642489216436-4c5075b34d53
  chair photo-1590605464732-c291c01c9db9    tel    photo-1556474560-501713f158a7
  pencil photo-1667687435942-4fdff73a3ed6   books  photo-1585521551675-e6e4e4d441f5
  tv    photo-1766941234615-644690cad4e2    dabs  photo-1554757388-29a2a86ef02f
  mj    photo-1789292582522-b3c66a4e0316    wall   photo-1719264891009-bf4dd616758e (wallpaper)
  other pages' rooms: hall photo-1784231209207-40f1e53d2f3f, hall-n photo-1658478084716-d0447ed4f1b3,
  pool photo-1653151981309-c2414ead7bed, pool-n photo-1785097565616-9949a00091de,
  mall photo-1783819503913-03eac4fbbc4a, mall-n photo-1684895309257-dc0facb0eecc, arcade photo-1754563366474-d39136c8db01

ROOM     Home's is modelled: tools/liminal/room.py, whose four renders go in <photos>/room

RUN      python3 tools/liminal/gen.py <photos> [a screenshot of the room on Home, for the tv]
         <photos>/masks/<name>.png are cut-outs of the clock, chair, tel, pencil, books and tv
         (rembg's isnet-general-use model); <photos>/numbers.ttf is Liberation Sans, for the clock
OUT      images/liminal/*.webp, images/th/card-liminal.webp
"""
import sys, pathlib
import cv2
import numpy as np
from PIL import Image, ImageDraw, ImageFont

SRC = pathlib.Path(sys.argv[1])
SHELF = sys.argv[2] if len(sys.argv) > 2 else None
ROOT = pathlib.Path(__file__).resolve().parents[2]
OUT = ROOT / 'images' / 'liminal'


def load(n):
    im = cv2.imread(str(SRC / (n + '.jpg')))
    if im is None:
        sys.exit('missing ' + n)
    return im


def mask(n, lo=.25, hi=.85):
    m = cv2.imread(str(SRC / 'masks' / (n + '.png')), 0).astype(np.float32) / 255
    return np.clip((m - lo) / (hi - lo), 0, 1)


def poly(shape, pts, soft=1.2):
    m = np.zeros(shape[:2], np.uint8)
    cv2.fillPoly(m, [np.int32(pts)], 255, cv2.LINE_AA)
    return cv2.GaussianBlur(m, (0, 0), soft).astype(np.float32) / 255


def smooth(im, keep):
    """the plain surface under whatever is printed on it: a gentle curve fitted to the parts that are bare"""
    h, w = im.shape[:2]; yy, xx = np.mgrid[-1:1:h * 1j, -1:1:w * 1j]
    T = np.stack([np.ones_like(xx), xx, yy, xx * yy, xx ** 2, yy ** 2, xx ** 3, yy ** 3, xx ** 2 * yy, xx * yy ** 2], -1)
    k = keep[::4, ::4]; A = T[::4, ::4][k]
    return np.dstack([T @ np.linalg.lstsq(A, im[::4, ::4, c][k].astype(np.float64), rcond=None)[0] for c in range(3)]).astype(np.float32)


def levels(im, gain=1., lift=0., sat=1.):
    f = im.astype(np.float32)
    g = f.mean(axis=2, keepdims=True)
    return np.clip((g + (f - g) * sat) * gain + lift, 0, 255)


def save(name, im, a, long, q=84):
    """trim to the thing itself, scale evenly, save with its transparency"""
    ys, xs = np.where(a > .04)
    y0, y1, x0, x1 = ys.min(), ys.max() + 1, xs.min(), xs.max() + 1
    im, a = np.clip(im[y0:y1, x0:x1], 0, 255).astype(np.float32), a[y0:y1, x0:x1]
    s = long / max(a.shape)
    p = np.dstack([im * a[..., None], a * 255])
    p = cv2.resize(p, None, fx=s, fy=s, interpolation=cv2.INTER_AREA)
    al = p[..., 3:] / 255
    rgb = np.where(al > .004, p[..., :3] / np.maximum(al, .004), 128)
    cv2.imwrite(str(OUT / (name + '.webp')), np.clip(np.dstack([rgb, p[..., 3]]), 0, 255).astype(np.uint8), [cv2.IMWRITE_WEBP_QUALITY, q])
    print(name, p.shape[1], p.shape[0])


def clock():
    im = load('clock'); a = mask('clock')
    cx, cy, k = 540 + 450 * 1.0333, 200 + 453 * 1.0333, 1.0333       # measured on a 900px-high crop
    at = lambda x, y: (int(540 + x * k), int(200 + y * k))
    # off with the hands and the maker's name: fill them from the white around them
    wipe = np.zeros(im.shape[:2], np.uint8)
    for p, q, t in (((238, 315), (502, 492), 20), ((402, 492), (712, 250), 20), ((459, 378), (398, 742), 16), ((470, 378), (420, 742), 16)):
        cv2.line(wipe, at(*p), at(*q), 255, t)
    cv2.circle(wipe, at(450, 453), 26, 255, -1); cv2.rectangle(wipe, at(400, 232), at(496, 258), 255, -1)
    # the numbers, lifted off the same way
    boxes = {1: (622, 172), 2: (730, 290), 3: (774, 452), 4: (729, 614), 5: (612, 731), 7: (294, 729), 8: (179, 611), 9: (135, 453), 10: (178, 293), 11: (296, 175)}
    for n, (x, y) in boxes.items():
        w, h = (50, 44) if n > 9 else (34, 46)
        cv2.rectangle(wipe, at(x - w, y - h), at(x + w, y + h), 255, -1)
    cv2.rectangle(wipe, at(400, 88), at(505, 178), 255, -1); cv2.rectangle(wipe, at(418, 728), at(486, 816), 255, -1)
    yy, xx = np.mgrid[:im.shape[0], :im.shape[1]]; r = np.hypot(xx - (540 + 452 * k), yy - (200 + 450 * k))
    bare = smooth(im, (r < 372) & (cv2.dilate(wipe, np.ones((21, 21))) == 0))
    w = np.clip((388 - r) / 8, 0, 1)[..., None].astype(np.float32)
    out = im * (1 - w) + bare * w
    pic = Image.new('L', (im.shape[1], im.shape[0]), 0); font = ImageFont.truetype(str(SRC / 'numbers.ttf'), 104)
    for n in range(1, 13):                         # 12 and 6 are where they should be
        x, y = {12: (453, 132), 6: (452, 771)}.get(n) or boxes[12 - n]
        ImageDraw.Draw(pic).text(at(x, y), str(n), 255, font=font, anchor='mm')
    t = cv2.GaussianBlur(np.asarray(pic), (0, 0), 1).astype(np.float32)[..., None] / 255
    out = out * (1 - t) + np.float32([34, 30, 28]) * t
    a = np.clip(425.5 - r, 0, 1).astype(np.float32)
    save('clock', out, a, 420)


def calendar():
    im = load('cal').astype(np.float32); k = 2.769
    P = lambda x, y: (int((x - 743) * k), int(y * k))
    bg = lambda x0, y0, x1, y1: cv2.resize(cv2.GaussianBlur(im[y0:y1, x0:x1], (0, 0), 1), (x1 - x0, y1 - y0))
    cols, rows = [944, 996, 1048, 1100, 1152, 1205, 1257], [487, 534, 581, 628, 675, 721]

    def cell(n):
        i = n + 5 - 1; x, y = P(cols[i % 7], rows[i // 7])
        return np.clip((225 - im[y - 32:y + 32, x - 40:x + 40].min(axis=2)) / 190, 0, 1)

    def digit(n, second):
        c = cell(n); g = c[:, 40:] if second else c[:, :40]
        return g
    out = im.copy()

    def clear(x0, y0, x1, y1):
        (a, b), (c, d) = P(x0, y0), P(x1, y1)
        L, R = out[b:d, a - 6:a].mean(axis=1, keepdims=True), out[b:d, c:c + 6].mean(axis=1, keepdims=True)
        t = np.linspace(0, 1, c - a)[None, :, None]
        out[b:d, a:c] = L * (1 - t) + R * t + np.random.default_rng(3).normal(0, 1.2, (d - b, c - a, 1))
    three = digit(31, False)
    for j, n in enumerate(range(32, 38)):          # it carries on
        x, y = P(cols[j + 1], rows[5]); clear(cols[j + 1] - 18, rows[5] - 14, cols[j + 1] + 18, rows[5] + 14)
        g = np.hstack([three, digit({2: 12, 3: 13, 4: 14, 5: 15, 6: 26, 7: 27}[n - 30], True)])
        out[y - 32:y + 32, x - 40:x + 40] = out[y - 32:y + 32, x - 40:x + 40] * (1 - g[..., None]) + np.float32([16, 14, 14]) * g[..., None]
    (x0, y0), (x1, y1) = P(1222, 358), P(1336, 381)  # no year
    t = np.linspace(0, 1, y1 - y0)[:, None, None]; out[y0:y1, x0:x1] = out[y0 - 8:y0, x0:x1].mean(axis=0) * (1 - t) + out[y1:y1 + 8, x0:x1].mean(axis=0) * t
    a = np.maximum(poly(im.shape, [P(862, 180.5), P(1334, 181), P(1339, 187), P(1338, 848), P(1331, 851), P(863, 845.5)]), poly(im.shape, [P(994, 169.5), P(1215, 169.5), P(1215, 183), P(994, 183)]))
    save('calendar', out, a, 480)


def chair():
    im = load('chair'); a = mask('chair')
    a = a * (1 - poly(im.shape, [((x - 1240) * 2.58 + 250, (y - 620) * 2.58 + 600) for x, y in ((1296, 694), (1310, 686), (1322, 705), (1343, 800), (1352, 892), (1322, 888), (1298, 800), (1291, 730))], 1))
    for sx, sy in ((431, 1064), (1076, 1116)):     # you can see through the arms
        m = np.zeros((im.shape[0] + 2, im.shape[1] + 2), np.uint8)
        cv2.floodFill(cv2.GaussianBlur(im, (0, 0), 2), m, (sx, sy), 0, (34, 34, 34), (34, 34, 34), 4 | (255 << 8) | cv2.FLOODFILL_MASK_ONLY | cv2.FLOODFILL_FIXED_RANGE)
        a = a * (1 - cv2.GaussianBlur(cv2.dilate(m[1:-1, 1:-1], np.ones((5, 5))), (0, 0), 1.2).astype(np.float32) / 255)
    f = levels(im)
    f = 255 * (f / 255) ** .72
    # one leg too many: the back one, again, twice
    y0, y1, x0, x1 = 1486, 1880, 945, 1100
    leg, la = f[y0:y1, x0:x1].copy(), a[y0:y1, x0:x1].copy()
    y0 -= 50; leg, la = (np.pad(z, [(50, 0)] + [(0, 0)] * (z.ndim - 1), mode='edge') for z in (leg, la))
    base = f.copy(); keep = a.copy()
    for dx, dy, sh in ((-190, 14, .86), (-375, 4, .93)):
        Y, X = y0 + dy, x0 + dx
        m = (la * (1 - keep[Y:Y + y1 - y0, X:X + x1 - x0]))[..., None]
        base[Y:Y + y1 - y0, X:X + x1 - x0] = base[Y:Y + y1 - y0, X:X + x1 - x0] * (1 - m) + leg * sh * m
        a[Y:Y + y1 - y0, X:X + x1 - x0] = np.maximum(a[Y:Y + y1 - y0, X:X + x1 - x0], la)
    save('chair', base, a, 560)


def phone():
    im = load('tel'); a = mask('tel', .55, .95)
    a[:1130, 640:] = 0; a[:900, 500:] = 0
    dark = np.clip((150 - cv2.GaussianBlur(im, (0, 0), 1).min(axis=2).astype(np.float32)) / 50, 0, 1); a[1130:, 640:] *= dark[1130:, 640:]
    rows = np.array([np.where(a[1150:, x] > .5)[0].mean() for x in range(1000, 1250)]); X = 1000 + int(rows.argmax())   # where the cord lies flat
    f = levels(im, 1.12, 6); inner = cv2.erode((a > .5).astype(np.uint8), np.ones((19, 19)))      # no white rim from the table it was on
    rim = cv2.GaussianBlur(1 - inner.astype(np.float32), (0, 0), 3)[..., None]; f = f * (1 - rim) + np.minimum(f, 46) * rim
    f, a = f[:, :X], a[:, :X]
    save('phone', np.hstack([f, f[:, ::-1]]), np.hstack([a, a[:, ::-1]]), 560)


def pencil():
    im = load('pencil'); a = mask('pencil')
    k = 2400 / 620
    p, q = np.float32([(682 - 620) * k, 305 * k]), np.float32([(1143 - 620) * k, 70 * k])
    ang = np.degrees(np.arctan2(q[1] - p[1], q[0] - p[0])); L = int(np.hypot(*(q - p)))
    M = cv2.getRotationMatrix2D((float(p[0]), float(p[1])), ang, 1); M[:, 2] += (100 - p[0], 120 - p[1])
    r = cv2.warpAffine(im, M, (L + 200, 240), flags=cv2.INTER_CUBIC, borderMode=cv2.BORDER_REPLICATE).astype(np.float32); ra = cv2.warpAffine(a, M, (L + 200, 240))
    e = L - 285                                    # from here on: bare wood, the band, the rubber
    end, ea = r[:, e:L + 160], ra[:, e:L + 160]
    n = 900
    A, B = end[:, :12].mean(axis=1, keepdims=True), end[:, :12].mean(axis=1, keepdims=True)
    mid = np.repeat(A, n, axis=1) + np.random.default_rng(1).normal(0, 1.5, (240, n, 1)); ma = np.repeat(ea[:, :12].mean(axis=1, keepdims=True), n, axis=1)
    save('pencil', np.hstack([end[:, ::-1], mid, end]), np.hstack([ea[:, ::-1], ma, ea]), 560)


def books():
    im = load('books'); a = mask('books', .3, .8)
    a *= 1 - poly(im.shape, [(400, 640), (560, 638), (950, 617), (1440, 684), (1600, 700), (1600, 800), (1460, 797), (1400, 787), (950, 742), (560, 757), (400, 757)], .8)
    save('books', levels(im, 1.08, 4), a, 520)


def tv():
    im = load('tv').astype(np.float32); a = mask('tv')
    im[1826:1866, 1186:1366] = np.linspace(1, .92, 40)[:, None, None] * im[1800:1826, 1100:1180].mean(axis=(0, 1)) + np.random.default_rng(2).normal(0, 1.5, (40, 180, 1))
    a = np.maximum(a * poly(im.shape, [(200, 0), (1430, 0), (1430, 1935), (1330, 2010), (300, 2010), (210, 1935)]), 0)
    x0, y0, x1, y1 = 290, 1225, 1110, 1860
    g = cv2.GaussianBlur(im[y0:y1, x0:x1], (0, 0), 2).min(axis=2)
    m = np.zeros((y1 - y0 + 2, x1 - x0 + 2), np.uint8)
    cv2.floodFill((g > 120).astype(np.uint8), m, (400, 300), 1, 0, 0, 4 | (255 << 8) | cv2.FLOODFILL_MASK_ONLY)
    m = cv2.GaussianBlur(cv2.morphologyEx(m[1:-1, 1:-1], cv2.MORPH_CLOSE, np.ones((25, 25))), (0, 0), 1.5).astype(np.float32)[..., None] / 255
    w, h = x1 - x0, y1 - y0
    pic = np.full((h, w, 3), 120, np.float32)
    if SHELF:
        s = cv2.imread(SHELF); z = max(w / s.shape[1], h / s.shape[0]); s = cv2.resize(s, None, fx=z, fy=z, interpolation=cv2.INTER_AREA)
        pic = s[(s.shape[0] - h) // 2:, (s.shape[1] - w) // 2:][:h, :w].astype(np.float32)
        pic = cv2.GaussianBlur(pic, (0, 0), 1.6)
    pic = pic * np.float32([1.12, 1.03, .92]) * (np.where(np.arange(h) % 5 < 2, .86, 1.04)[:, None, None])
    yy, xx = np.mgrid[-1:1:h * 1j, -1:1:w * 1j]
    pic = np.clip(pic * (1.12 - .34 * (xx ** 2 + yy ** 2))[..., None] + 16, 0, 255).astype(np.float32)
    im[y0:y1, x0:x1] = im[y0:y1, x0:x1] * (1 - m) + pic * m
    save('tv', im, a, 620)


def paint():
    im = load('dabs'); h, w = im.shape[:2]
    lab = cv2.cvtColor(im, cv2.COLOR_BGR2LAB).astype(np.float32)
    ch = np.hypot(lab[..., 1] - np.median(lab[..., 1]), lab[..., 2] - np.median(lab[..., 2]))
    m = cv2.GaussianBlur(np.clip((ch - 9) / 9, 0, 1), (0, 0), 1.2)[..., None]
    L = lab[..., 0]; new = np.zeros_like(lab)
    q, tag, st, _ = cv2.connectedComponentsWithStats(cv2.dilate((m[..., 0] > .5).astype(np.uint8), np.ones((9, 9))))
    lum = np.full(L.shape, 150, np.float32); xs = []
    for j in range(1, q):
        if st[j, 4] > 6000:
            t = tag == j; v = L[t & (m[..., 0] > .9)]; lum[t] = 150 + (L[t] - np.median(v)) * min(1, 13 / v.std()); xs.append((st[j, 0], st[j, 1], st[j, 0] + st[j, 2], st[j, 1] + st[j, 3]))
    new = cv2.cvtColor(np.clip(np.dstack([lum, np.full_like(L, 112), np.full_like(L, 118)]), 0, 255).astype(np.uint8), cv2.COLOR_LAB2BGR).astype(np.float32)
    near = cv2.GaussianBlur(cv2.dilate(m[..., 0], np.ones((31, 31))), (0, 0), 7)[..., None]
    out = levels(im * (1 - m) + new * m, 1.1)
    xs = np.array(xs); print(len(xs), xs.tolist())
    # cut the paper down to a card, the dabs two by two
    B = [xs[i] for i in np.argsort(xs[:, 0])]; cw, chh = 250, 320
    cells = [out[(b[1] + b[3]) // 2 - chh // 2:(b[1] + b[3]) // 2 + chh // 2, (b[0] + b[2]) // 2 - cw // 2:(b[0] + b[2]) // 2 + cw // 2] for b in B]
    paper = np.float32([236, 240, 241]); cells = [c * (paper / np.median(c[:20].reshape(-1, 3), axis=0)) for c in cells]
    soft = [near[(b[1] + b[3]) // 2 - chh // 2:(b[1] + b[3]) // 2 + chh // 2, (b[0] + b[2]) // 2 - cw // 2:(b[0] + b[2]) // 2 + cw // 2] for b in B]; cells = [paper * (1 - n) + c * n for c, n in zip(cells, soft)]
    card = np.vstack([np.hstack(cells[:2]), np.hstack(cells[2:])]); card = np.pad(card, [(30, 110), (30, 30), (0, 0)], constant_values=0)
    card[:30], card[-110:], card[:, :30], card[:, -30:] = paper, paper, paper, paper
    card = card + np.random.default_rng(8).normal(0, 1.2, card.shape)
    M = cv2.getRotationMatrix2D((card.shape[1] / 2, card.shape[0] / 2), -3, .92)
    save('paint', cv2.warpAffine(card.astype(np.float32), M, (card.shape[1], card.shape[0]), flags=cv2.INTER_CUBIC), np.clip(cv2.warpAffine(np.ones(card.shape[:2], np.float32), M, (card.shape[1], card.shape[0])), 0, 1), 480)


def tile():
    im = load('mj')[780:1420, 420:1060].astype(np.float32); k = 1 / 1.5
    P = lambda x, y: ((x - 909) * k + 20, y * k + 20)
    quad = np.float32([P(985, 172), P(1478, 48), P(1742, 412), P(1226, 552)])
    W, H = 600, 780
    F = cv2.getPerspectiveTransform(quad, np.float32([[0, 0], [W, 0], [W, H], [0, H]])); inv = np.linalg.inv(F)
    face = cv2.warpPerspective(im, F, (W, H), flags=cv2.INTER_CUBIC)
    dots = [cv2.perspectiveTransform(np.float32([[P(*c)]]), F)[0, 0] for c in ((1183, 196), (1357, 282), (1537, 370))]
    # wipe the three it has, then deal it ten
    wipe = np.zeros((H, W), np.uint8)
    for d in dots:
        cv2.circle(wipe, (int(d[0]), int(d[1])), 118, 255, -1)
    keep = np.zeros((H, W), bool); keep[70:-50, 50:-50] = True; keep &= cv2.dilate(wipe, np.ones((25, 25))) == 0
    clean = smooth(face, keep)
    ten = cv2.imread(str(ROOT / 'images' / 'liminal' / 'mj.webp'))[320 + 14:640 - 14, 240 + 6:480 - 6].astype(np.float32); base = np.median(ten[100:130].reshape(-1, 3), axis=0)      # the same ten the 3D ones have (tiles.py)
    clean = clean * np.clip(cv2.resize(ten / base, (W, H), interpolation=cv2.INTER_CUBIC), 0, 1)
    b = cv2.warpPerspective(clean, inv, (im.shape[1], im.shape[0]), flags=cv2.INTER_AREA)
    m = cv2.warpPerspective(np.pad(np.ones((H - 16, W - 16), np.float32), 8), inv, (im.shape[1], im.shape[0])); m = cv2.GaussianBlur(m, (0, 0), 2)[..., None]
    out = im * (1 - m) + b * m
    e = [(1000, 215), (1003, 178), (1025, 155), (1130, 122), (1300, 80), (1430, 54), (1470, 54), (1496, 70), (1560, 160), (1660, 300), (1715, 385), (1727, 420), (1727, 600), (1722, 672), (1708, 692), (1600, 730), (1400, 785), (1275, 820), (1245, 816), (1222, 795), (1150, 660), (1075, 510), (1010, 370), (1000, 330)]
    a = poly(im.shape, [P(x, y) for x, y in e], 1.6); a = np.clip((a - .5) * 3 + .5, 0, 1)
    out = levels(out * np.float32([1.12, 1.03, .97]), 1.03)
    big = lambda i: cv2.warpAffine(np.pad(i, [(200, 200), (200, 200)] + [(0, 0)] * (i.ndim - 2)), cv2.getRotationMatrix2D((520, 520), -13, 1), (1040, 1040), flags=cv2.INTER_CUBIC)
    save('tile', big(out), np.clip(big(a), 0, 1), 420)


def card():
    s = cv2.imread(SHELF)                          # the Theme finder's card
    cv2.imwrite(str(ROOT / 'images' / 'th' / 'card-liminal.webp'), crop(s, 690, 264, .5, .62), [cv2.IMWRITE_WEBP_QUALITY, 84])


def crop(im, w, h, cx=.5, cy=.5, zoom=1.0):
    s = max(w / im.shape[1], h / im.shape[0]) * zoom
    im = cv2.resize(im, (int(np.ceil(im.shape[1] * s)), int(np.ceil(im.shape[0] * s))), interpolation=cv2.INTER_AREA if s < 1 else cv2.INTER_CUBIC)
    x, y = int((im.shape[1] - w) * cx), int((im.shape[0] - h) * cy)
    return im[y:y + h, x:x + w].copy()


def night(im, gain=1.0):
    f = im.astype(np.float32) / 255
    g = cv2.cvtColor(im, cv2.COLOR_BGR2GRAY).astype(np.float32)[..., None] / 255
    return np.clip(((f * .55 + g * .45) ** 1.4 * np.float32([.50, .44, .40]) * gain + np.float32([.03, .026, .024])) * 255, 0, 255).astype(np.uint8)


def tape(im, dark):
    """as if off an old camcorder: the colour smeared sideways and paler than life, the lights bleeding, some noise"""
    y = cv2.cvtColor(im, cv2.COLOR_BGR2YCrCb).astype(np.float32)
    y[..., 0] = cv2.GaussianBlur(y[..., 0], (0, 0), .9); y[..., 1:] = cv2.GaussianBlur(np.roll(y[..., 1:], 3, axis=1), (0, 0), sigmaX=5, sigmaY=1.2)
    y[..., 1:] = 128 + (y[..., 1:] - 128) * (.80 if not dark else .9) + (np.float32([-3, 0]))
    f = cv2.cvtColor(np.clip(y, 0, 255).astype(np.uint8), cv2.COLOR_YCrCb2BGR).astype(np.float32)
    q = cv2.resize(f, None, fx=.25, fy=.25, interpolation=cv2.INTER_AREA); glow = cv2.resize(cv2.GaussianBlur(np.clip(q - 190, 0, 70), (0, 0), 14), (im.shape[1], im.shape[0]))
    r = np.random.default_rng(6); n = cv2.GaussianBlur(r.normal(0, 9, im.shape[:2]).astype(np.float32), (0, 0), sigmaX=1.4, sigmaY=.6)[..., None]
    f = f + glow * 1.3 + n
    return np.clip(f if dark else 255 * (np.clip(f, 0, 255) / 255) ** .9 + 3, 0, 255).astype(np.uint8)


def rooms():
    W, H = 2000, 1250
    put = lambda n, im, q=66: cv2.imwrite(str(OUT / (n + '.webp')), im, [cv2.IMWRITE_WEBP_QUALITY, q])
    for shape, w, h in (('wide', 2200, 1000), ('tall', 1080, 1488)):
        for when in ('day', 'night'):
            f = cv2.imread(str(SRC / 'room' / (shape + '-' + when + '.png')))
            if f is not None: put('room-' + shape + '-' + when, tape(cv2.resize(f, (w, h), interpolation=cv2.INTER_CUBIC), when == 'night'), 64)
    put('hall-day', crop(load('hall'), W, H, .92, .5)); put('hall-night', crop(load('hall-n'), W, H))
    put('pool-day', crop(load('pool'), W, H, .45, .5)); put('pool-night', crop(load('pool-n'), W, H))
    put('mall-day', crop(load('mall'), W, H, .5, .8)); put('mall-night', crop(load('mall-n'), W, H, .3, .72), 58)
    arc = load('arcade')[1070:2820]; put('arcade-day', crop(arc, W, H)); put('arcade-night', night(crop(arc, W, H), 1.1))


if __name__ == '__main__':
    OUT.mkdir(parents=True, exist_ok=True)
    only = sys.argv[3:] or ('rooms clock calendar chair phone pencil books tv paint tile' + (' card' if SHELF else '')).split()
    for n in only:
        globals()[n]()
