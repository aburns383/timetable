#!/usr/bin/env python3
"""
Corporate Grunge's lettering: "Burnt Copy".

One font holding three battered faces (a slab, a condensed grotesque and a
hand-cut one). Each letter is a little off its line, size and angle, and has
been photocopied to bits; then the font itself swaps faces letter by letter
as you type, the way the magazines and adverts of the time set a headline.
No scripts and no extra markup: it is a "calt" feature, on by default.
(Browsers turn calt off in letter-spaced text, so never letter-space it.)
ss01 and ss02 start the sequence on the second and third face, so changing
between them re-cuts a word (skins/corp.css uses that for the jitter).

FROM     Rokkitt ExtraBold, Oswald Bold, Londrina Solid Black
         (SIL Open Font License 1.1; so is this: skins/fonts/OFL.txt)
OUT      skins/fonts/burnt-copy.woff2, and a plain .ttf beside it if a second
         folder is given (tools/corp/gen.py letters its pictures with that)
RUN      python3 tools/corp/type.py <folder with the three .ttf files> [folder]
"""
import sys, pathlib
import cv2
import numpy as np
from PIL import Image, ImageDraw, ImageFont
from fontTools.fontBuilder import FontBuilder
from fontTools.pens.ttGlyphPen import TTGlyphPen
from fontTools.feaLib.builder import addOpenTypeFeaturesFromString

BASE = pathlib.Path(sys.argv[1])
OUT = pathlib.Path(__file__).resolve().parents[2] / 'skins' / 'fonts' / 'burnt-copy.woff2'
CHARS = ''.join(map(chr, range(33, 127))) + '‘’“”–—…·éÉ'
FACES = {'a': ('rokkitt-latin-800-normal.ttf', 1.06, 38), 'b': ('oswald-latin-700-normal.ttf', .84, 26), 'c': ('londrina-solid-latin-900-normal.ttf', 1.04, 44)}
CAPS_IN_C = set('aenrtd')                         # the hand-cut face sets some small letters as capitals
S, PAD, BASEY = 640, 260, 820                      # drawn at 640px to the em
U = 1000 / S
rng = np.random.default_rng(1994)


def fbm(w, h, cell):
    n = rng.random((int(h / cell) + 3, int(w / cell) + 3)).astype(np.float32)
    return cv2.resize(n, (w, h), interpolation=cv2.INTER_CUBIC)


def letter(ch, face):
    file, size, wear = FACES[face]
    size *= rng.uniform(.93, 1.09)
    src = ch
    if face == 'c' and ch in CAPS_IN_C:
        src, size = ch.upper(), size * .8
    f = ImageFont.truetype(str(BASE / file), int(S * size))
    adv = f.getlength(src)
    W, H = int(adv) + 2 * PAD, 1200
    im = Image.new('L', (W, H), 0)
    ImageDraw.Draw(im).text((PAD, BASEY), src, 255, font=f, anchor='ls')
    g = np.asarray(im).astype(np.float32) / 255
    if ch.isalnum():
        M = cv2.getRotationMatrix2D((W / 2, BASEY - 150), rng.uniform(-3.4, 3.4), 1)
        M[1, 2] += rng.uniform(-22, 20)
        g = cv2.warpAffine(g, M, (W, H), flags=cv2.INTER_LINEAR)
    # copied to bits: edges chewed, holes where the toner never took, a few scratches
    e = cv2.GaussianBlur(g, (0, 0), 5) + (fbm(W, H, 13) - .5) * .5 + (fbm(W, H, 5) - .5) * .28
    ink = (e > .5)
    ink &= ~((fbm(W, H, 74) > .64) & (fbm(W, H, 7.5) > .60 + (44 - wear) * .004))
    m = ink.astype(np.uint8) * 255
    for _ in range(rng.integers(0, 3)):
        x, y, a, l = rng.integers(PAD, W - PAD), rng.integers(380, BASEY), rng.uniform(-.5, 1.9), rng.integers(80, 330)
        cv2.line(m, (int(x), int(y)), (int(x + l * np.cos(a)), int(y + l * np.sin(a))), 0, int(rng.integers(3, 6)))
    # crumbs smaller than a full stop are dropped, so it stays clean at small sizes
    n, lab, st, _ = cv2.connectedComponentsWithStats(m)
    for i in range(1, n):
        if st[i, 4] < 130:
            m[lab == i] = 0
    n, lab, st, _ = cv2.connectedComponentsWithStats(255 - m)
    for i in range(1, n):
        if st[i, 4] < 90:
            m[lab == i] = 255
    return m, adv


def outline(m, adv):
    pen = TTGlyphPen(None)
    cs, hier = cv2.findContours(m, cv2.RETR_CCOMP, cv2.CHAIN_APPROX_NONE)
    for c, h in zip(cs, hier[0] if hier is not None else []):
        c = cv2.approxPolyDP(c, 1.5, True)[:, 0]
        if len(c) < 3:
            continue
        area = cv2.contourArea(c.astype(np.int32), oriented=True)
        if (area > 0) == (h[3] >= 0):             # outsides one way round, holes the other
            c = c[::-1]
        pts = [(round((x - PAD) * U), round((BASEY - y) * U)) for x, y in c]
        pen.moveTo(pts[0]); [pen.lineTo(p) for p in pts[1:]]; pen.closePath()
    return pen.glyph(), round(adv * U)


names, cmap, glyphs, widths = ['.notdef', 'space'], {32: 'space', 160: 'space'}, {}, {}
empty = TTGlyphPen(None).glyph()
glyphs['.notdef'], widths['.notdef'], glyphs['space'], widths['space'] = empty, 400, empty, 230
cls = {'a': [], 'b': [], 'c': []}
for ch in CHARS:
    for face in 'abc':
        n = 'u%04X.%s' % (ord(ch), face)
        glyphs[n], widths[n] = outline(*letter(ch, face))
        names.append(n); cls[face].append(n)
    cmap[ord(ch)] = 'u%04X.a' % ord(ch)

fb = FontBuilder(1000, isTTF=True)
fb.setupGlyphOrder(names); fb.setupCharacterMap(cmap); fb.setupGlyf(glyphs)
fb.setupHorizontalMetrics({n: (widths[n], getattr(glyphs[n], 'xMin', 0) or 0) for n in names})
fb.setupHorizontalHeader(ascent=930, descent=-250)
fb.setupNameTable({'familyName': 'Burnt Copy', 'styleName': 'Regular', 'licenseDescription': 'SIL Open Font License 1.1',
                   'copyright': 'Derived from Rokkitt, Oswald and Londrina Solid, all SIL OFL 1.1'})
fb.setupOS2(sTypoAscender=930, sTypoDescender=-250, sTypoLineGap=0, usWinAscent=1050, usWinDescent=300, sCapHeight=700, sxHeight=500)
fb.setupPost()
A, B, C = ('[' + ' '.join(cls[k]) + ']' for k in 'abc')
addOpenTypeFeaturesFromString(fb.font, f"""
languagesystem DFLT dflt; languagesystem latn dflt;
@A={A}; @B={B}; @C={C}; @ALL=[@A @B @C];
lookup toB {{ sub @A by @B; }} toB; lookup toC {{ sub @A by @C; }} toC;
lookup startB {{ ignore sub @ALL @A'; sub @A' lookup toB; }} startB;
lookup startC {{ ignore sub @ALL @A'; sub @A' lookup toC; }} startC;
lookup next {{ sub @A @A' lookup toB; sub @B @A' lookup toC; }} next;
feature ss01 {{ lookup startB; }} ss01; feature ss02 {{ lookup startC; }} ss02;
feature calt {{ lookup next; }} calt;
""")
OUT.parent.mkdir(exist_ok=True)
if len(sys.argv) > 2:
    fb.font.save(pathlib.Path(sys.argv[2]) / 'burnt.ttf')
fb.font.flavor = 'woff2'; fb.font.save(OUT)
print(OUT, OUT.stat().st_size // 1024, 'KB', len(names), 'glyphs')
