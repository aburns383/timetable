#!/usr/bin/env python3
"""Teletext: its lettering and its pictures.

MAKES skins/fonts/teletext*.woff2   Bedstead by bjh21 (public domain, CC0): the shapes the SAA5050 chip drew on real sets.
                                    As it is; -wide, as broad as a 4:3 screen made it; -tall, double height
      the ART block in skins/teletext.js: each picture as rows of [ink, paper, characters], 40 across. The characters are
                                    blocks two dots across and three down, one ink and one paper each, as they had to be
RUN   python3 tools/teletext/gen.py <bedstead.otf>     (npm i @techandsoftware/teletext-fonts; pip install fonttools brotli pillow numpy)
"""
import itertools, json, math, pathlib, re, sys
import numpy as np
from PIL import Image, ImageDraw
from fontTools.ttLib import TTFont
from fontTools import subset
from fontTools.pens.t2CharStringPen import T2CharStringPen
from fontTools.pens.transformPen import TransformPen

ROOT = pathlib.Path(__file__).resolve().parents[2]
K, R, G, Y, B, M, C, W = range(8)
RGB = [(0, 0, 0), (255, 0, 0), (0, 255, 0), (255, 255, 0), (0, 0, 255), (255, 0, 255), (0, 255, 255), (255, 255, 255)]
SX = {0: ' ', 63: '█', 21: '▌', 42: '▐'}
n = 0x1FB00
for v in range(1, 63):
    if v not in (21, 42): SX[v] = chr(n); n += 1


def font(src, name, kx, ky):
    o = subset.Options(); o.layout_features = []; o.name_IDs = [1, 2]; o.notdef_outline = True; f = TTFont(src)
    s = subset.Subsetter(o); s.populate(unicodes=[*range(0x20, 0x7F), *range(0xA0, 0x180), *map(ord, '‘’“”–—…•←→↑↓‹›✓×●■▌▐█'), *range(0x1FB00, 0x1FB3C)]); s.subset(f)
    gs, cff = f.getGlyphSet(), f['CFF '].cff; top = cff.topDictIndex[0]; cs = top.CharStrings; new = {}
    for g in f.getGlyphOrder():
        w = round(f['hmtx'][g][0] * kx); p = T2CharStringPen(w, gs); gs[g].draw(TransformPen(p, (kx, 0, 0, ky, 0, 0))); new[g] = p.getCharString(cs[g].private, cff.GlobalSubrs); f['hmtx'][g] = (w, round(f['hmtx'][g][1] * kx))
    for g, c in new.items(): cs[g] = c
    for t, a, b in (('hhea', 'ascent', 'descent'), ('OS/2', 'sTypoAscender', 'sTypoDescender'), ('OS/2', 'usWinAscent', 'usWinDescent')): setattr(f[t], a, 800 * ky); setattr(f[t], b, 200 * ky if 'Win' in b else -200 * ky)
    f['hhea'].lineGap = f['OS/2'].sTypoLineGap = 0; f['hhea'].advanceWidthMax = round(600 * kx); f['OS/2'].xAvgCharWidth = round(600 * kx)
    for r in f['name'].names: r.string = 'MSC Teletext ' + name if r.nameID in (1, 4) else r.string
    for t in ('FFTM', 'GDEF', 'GPOS', 'GSUB'):
        if t in f: del f[t]
    f.flavor = 'woff2'; f.save(ROOT / 'skins' / 'fonts' / ('teletext' + name + '.woff2'))


# ── the pictures: 80 dots by 33 ─────────────────────────────────────
def sheet(h=33, paper=K): im = Image.new('P', (80, h), paper); return im, ImageDraw.Draw(im)


def cells(im):
    a = np.array(im); out = []
    for y in range(0, a.shape[0], 3):
        row = []
        for x in range(0, 80, 2):
            c = a[y:y + 3, x:x + 2].ravel(); u = sorted(set(c), key=lambda v: (-(c == v).sum(), v))
            paper = K if K in u else u[0]; rest = [v for v in u if v != paper]; ink = rest[0] if rest else paper
            if len(rest) > 1: c = np.array([v if v in (ink, paper) else min((ink, paper), key=lambda q: math.dist(RGB[q], RGB[v])) for v in c])
            row.append((int(ink), int(paper), SX[sum(1 << i for i in range(6) if c[i] == ink and ink != paper)]) if ink != paper else (W, int(paper), ' '))
        runs = []
        for (i, p), g in itertools.groupby(row, key=lambda q: q[:2]): runs.append([i, p, ''.join(q[2] for q in g)])
        out.append(runs)
    return out


def big(d, t, x, y, col, sx=1, sy=1, gap=1):
    """capitals out of dots, five by seven"""
    F = {'M': '10001 11011 10101 10101 10001 10001 10001', 'S': '01111 10000 10000 01110 00001 00001 11110', 'C': '01111 10000 10000 10000 10000 10000 01111', 'T': '11111 00100 00100 00100 00100 00100 00100', 'E': '11111 10000 10000 11110 10000 10000 11111', 'X': '10001 01010 00100 00100 00100 01010 10001'}
    for ch in t:
        for j, r in enumerate(F[ch].split()):
            for i, b in enumerate(r):
                if b == '1': d.rectangle((x + i * sx, y + j * sy, x + i * sx + sx - 1, y + j * sy + sy - 1), fill=col[j] if isinstance(col, (list, tuple)) else col)
        x += 5 * sx + gap


def index():                                         # the masthead
    im, d = sheet(24)                                 # every edge on the grid of two by three, so no two colours want the same cell
    big(d, 'MSC', 0, 0, [R, R, Y, Y, G, C, C], 4, 3, 2); d.rectangle((66, 0, 79, 20), fill=B)
    for i, c in enumerate((W, Y, C, G, M, R)): d.rectangle((68, 1 + i * 3, 68 + (9, 5, 7, 3, 7, 5)[i], 1 + i * 3 + (i > 0)), fill=c)
    return im


def timetable():                                     # a clock, and the week going past it
    im, d = sheet(); d.ellipse((3, 2, 32, 30), fill=Y); d.ellipse((6, 5, 29, 27), fill=K)
    for i in range(12): a = i * math.pi / 6; x, y = 17.5 + 9.4 * math.sin(a), 16 - 8.8 * math.cos(a); d.rectangle((x - .5, y - .5, x + .5, y + .5), fill=W)
    d.line((17, 16, 17, 8), fill=W, width=2); d.line((17, 16, 24, 19), fill=R, width=2)
    k = [C, G, M, Y, R, B]
    for i in range(5):
        for j in range(4): d.rectangle((38 + i * 8, 3 + j * 7, 43 + i * 8, 7 + j * 7), fill=W if (i, j) == (1, 1) else k[(i * 2 + j * 5 + (i * j) % 3) % 6])
    return im


def calendar():                                      # a wall calendar with a hill on it
    im, d = sheet(); d.rectangle((14, 3, 65, 32), fill=W); d.rectangle((14, 3, 65, 17), fill=C); d.ellipse((46, 5, 55, 13), fill=Y); d.polygon([(14, 17), (24, 9), (33, 14), (42, 7), (56, 17)], fill=G); d.polygon([(40, 17), (54, 12), (65, 15), (65, 17)], fill=B)
    for x in range(18, 64, 6): d.rectangle((x, 1, x + 1, 5), fill=R)
    for j in range(4):
        for i in range(7):
            if 1 < j * 7 + i < 26: d.rectangle((18 + i * 6, 20 + j * 3, 20 + i * 6, 21 + j * 3), fill=R if (i, j) == (3, 2) else K if i < 5 else B)
    return im


def free():                                          # a mug, going cold slowly
    im, d = sheet(); d.rectangle((0, 28, 79, 32), fill=R); d.rectangle((0, 28, 79, 28), fill=Y); d.rectangle((26, 13, 49, 27), fill=C); d.rectangle((26, 13, 49, 14), fill=W); d.rectangle((28, 14, 47, 14), fill=R); d.rectangle((50, 16, 56, 24), fill=C); d.rectangle((50, 18, 53, 22), fill=K); d.rectangle((30, 18, 33, 24), fill=W); d.rectangle((22, 27, 55, 27), fill=W)
    for x, o in ((30, 0), (37, 1), (44, 0)):
        for y in range(1, 11): d.rectangle((x + round(1.6 * math.sin(y * .9 + o * 2)), y, x + 1 + round(1.6 * math.sin(y * .9 + o * 2)), y), fill=W)
    d.rectangle((62, 18, 75, 27), fill=Y); d.rectangle((64, 20, 73, 21), fill=K); d.rectangle((64, 23, 70, 24), fill=K); d.rectangle((4, 21, 17, 27), fill=G); d.rectangle((4, 24, 17, 24), fill=K); d.rectangle((6, 18, 15, 20), fill=M)
    return im


def network():                                       # everyone who knows everyone
    im, d = sheet(); P = [(12, 8, G), (40, 5, Y), (67, 9, M), (22, 25, C), (54, 25, R)]
    for a, b in ((0, 1), (1, 2), (0, 3), (1, 3), (1, 4), (2, 4), (3, 4)): d.line((P[a][0], P[a][1] + 1, P[b][0], P[b][1] + 1), fill=B, width=2)
    for x, y, c in P: d.rectangle((x - 7, y - 5, x + 7, y + 7), fill=K); d.ellipse((x - 3, y - 5, x + 3, y), fill=W); d.pieslice((x - 7, y + 1, x + 7, y + 13), 180, 360, fill=c); d.rectangle((x - 1, y - 3, x - 1, y - 3), fill=K); d.rectangle((x + 1, y - 3, x + 1, y - 3), fill=K)
    return im


def revision():                                      # a pencil that has been going a while
    im, d = sheet(); 
    for j in range(5): d.rectangle((4, 5 + j * 6, 50 - (j * 13) % 22, 5 + j * 6), fill=B)
    d.line((6, 28, 14, 25, 20, 29, 28, 25, 34, 28), fill=W, width=1)
    u, v = (math.cos(-.62), math.sin(-.62)), (math.sin(.62), math.cos(.62)); q = lambda a, b: (36 + a * u[0] + b * v[0], 27 + a * u[1] + b * v[1])
    d.polygon([q(8, -3.6), q(40, -3.6), q(40, 3.6), q(8, 3.6)], fill=Y); d.polygon([q(8, .6), q(40, .6), q(40, 3.6), q(8, 3.6)], fill=R); d.polygon([q(0, 0), q(8, -3.6), q(8, 3.6)], fill=W); d.polygon([q(0, 0), q(3, -1.6), q(3, 1.6)], fill=C); d.polygon([q(40, -3.6), q(43, -3.6), q(43, 3.6), q(40, 3.6)], fill=W); d.polygon([q(43, -3.6), q(48, -3.6), q(48, 3.6), q(43, 3.6)], fill=M)
    return im


def resources():                                     # a shelf, one of them leaning
    im, d = sheet(); d.rectangle((2, 29, 77, 31), fill=Y); x = 4
    for w, h, c, k in ((8, 21, R, Y), (6, 24, C, K), (10, 18, G, W), (4, 23, M, W), (8, 25, B, C), (6, 20, Y, R), (8, 23, W, B)): d.rectangle((x, 28 - h, x + w - 1, 28), fill=c); d.rectangle((x, 28 - h + 4, x + w - 1, 28 - h + 5), fill=k); d.rectangle((x, 23, x + w - 1, 23), fill=k); x += w + (0 if w > 4 else 2)
    d.polygon([(x + 3, 28), (x + 11, 6), (x + 17, 8), (x + 10, 28)], fill=G); d.polygon([(x + 9, 12), (x + 15, 14), (x + 14, 16), (x + 8, 14)], fill=Y)
    return im


def games():                                         # a joystick and something to point it at
    im, d = sheet(); d.rectangle((6, 23, 35, 31), fill=B); d.rectangle((6, 23, 35, 24), fill=C); d.rectangle((17, 9, 20, 22), fill=W); d.ellipse((13, 2, 24, 11), fill=R); d.rectangle((15, 4, 17, 5), fill=W); d.rectangle((27, 20, 32, 22), fill=Y); d.rectangle((13, 21, 24, 22), fill=W)
    rocket = ['....WW....', '...WWWW...', '...WCCW...', '...WCCW...', '...WWWW...', '..RWWWWR..', '.RRWWWWRR.', '.RR.YY.RR.', '....YY....', '.....Y....']
    for j, r in enumerate(rocket):
        for i, c in enumerate(r):
            if c != '.': d.rectangle((52 + i, 14 + j, 52 + i, 14 + j), fill='KRGYBMCW'.index(c))
    for x, y, c in ((44, 4, M), (54, 2, G), (65, 5, C), (73, 2, Y)): d.rectangle((x, y, x + 5, y + 2), fill=c); d.rectangle((x + 1, y + 3, x + 1, y + 4), fill=c); d.rectangle((x + 4, y + 3, x + 4, y + 4), fill=c); d.rectangle((x + 1, y + 1, x + 1, y + 1), fill=K); d.rectangle((x + 4, y + 1, x + 4, y + 1), fill=K)
    for y in (9, 12): d.rectangle((56, y, 57, y), fill=Y)
    for x, y in ((46, 12), (72, 16), (68, 26), (44, 24), (76, 10), (49, 29)): d.rectangle((x, y, x, y), fill=W)
    return im


def themes():                                        # what the set shows when nobody has anything to say
    im, d = sheet()
    for i, c in enumerate((W, Y, C, G, M, R, B, K)): d.rectangle((i * 10, 0, i * 10 + 9, 32), fill=c)
    d.ellipse((22, 1, 57, 31), fill=W); d.ellipse((24, 3, 55, 29), fill=K)
    for i, c in enumerate((Y, C, G, M, R)): d.rectangle((28 + i * 5, 9, 32 + i * 5 - 1, 14), fill=c)
    d.rectangle((28, 18, 51, 18), fill=W); [d.rectangle((28 + i * 4, 21, 29 + i * 4, 23), fill=W) for i in range(6)]
    return im


def mahjong():                                       # three tiles
    im, d = sheet(paper=G)
    for x, y in ((8, 4), (31, 2), (54, 4)): d.rectangle((x + 2, y + 2, x + 19, y + 28), fill=K); d.rectangle((x, y, x + 17, y + 26), fill=W)
    for x, y in ((12, 9), (20, 9), (12, 17), (20, 17), (12, 25), (20, 25)): d.ellipse((x - 2, y - 2, x + 2, y + 2), fill=R if y > 10 else B)
    d.rectangle((39, 5, 40, 25), fill=R); d.rectangle((34, 10, 45, 18), fill=R); d.rectangle((36, 12, 38, 16), fill=W); d.rectangle((41, 12, 43, 16), fill=W)
    for x, y in ((58, 8), (62, 8), (66, 8), (58, 19), (62, 19), (66, 19)): d.rectangle((x, y, x + 1, y + 7), fill=B if y > 10 else K if False else M); d.rectangle((x - 1 + 1, y + 3, x + 1, y + 3), fill=W)
    return im


ART = {'index': index, '101': timetable, '102': calendar, '103': free, '104': network, '105': revision, '106': resources, '107': games, '108': themes, '109': mahjong}
if __name__ == '__main__':
    for name, x, y in (('', 1, 1), ('-wide', 1.2, 1), ('-tall', 1.2, 2)): font(sys.argv[1], name, x, y)
    data = '{' + ',\n    '.join(json.dumps(k) + ':' + json.dumps([[[('KRGYBMCW')[i] + 'KRGYBMCW'[p], t] for i, p, t in r] for r in cells(f())], ensure_ascii=False, separators=(',', ':')) for k, f in ART.items()) + '}'
    p = ROOT / 'skins' / 'teletext.js'; s = p.read_text(); p.write_text(re.sub(r'/\*art\*/.*?/\*end\*/', lambda m: '/*art*/' + data + '/*end*/', s, flags=re.S))
    big_ = [np.array([RGB[i] for i in range(8)], np.uint8)[np.array(f())] for f in ART.values()]; h = 36; can = np.zeros((h * 5, 164, 3), np.uint8)
    for i, a in enumerate(big_): can[i // 2 * h:i // 2 * h + a.shape[0], i % 2 * 84:i % 2 * 84 + 80] = a
    Image.fromarray(can).resize((164 * 10, h * 5 * 9), 0).save('/tmp/teletext-art.png')
