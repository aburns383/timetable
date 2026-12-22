#!/usr/bin/env python3
"""
Liminal: the building you walk round on Home.

The first room and its nine doors are close together, so the site is quick to use. Past the last of them it
goes on: a hall with a heap of furniture in it, a street of houses with a ceiling over it, a motel yard, a room
of telephone poles, offices, a tiled room, and a mahjong room you can only get to by walking through a wall.
The thirteen houses on the street all open: their insides (a city, one living room nine times, and so on), what
is over the ceiling, and what is behind the keypad up there are laid out below everything else on the plan, and
nothing joins on to them.

This lays it out, papers it, furnishes it, lights it for real (Cycles, in Blender) and writes it down for
skins/liminal.js to draw:
  skins/liminal-map.js            walls, floors, doors, lamps, the furniture (one packed block), things to find
  skins/liminal-far.js            the things in the places you only get to through a door, asked for a little later
  images/liminal/light-*.webp     how much light lands on every wall, floor and ceiling, day and night
  images/liminal/w-*.webp         wallpapers, tiles, floors: each meets itself at the edges
  images/liminal/kit-*.webp       the furniture's colours, on four sheets

WHERE THINGS ARE FROM (<kit>, not kept in this repository)
  polyhaven/  furniture from Poly Haven, CC0, by way of the npm package fitout-assets (tools/liminal/unpack.mjs)
  sampler/    Free Backrooms Sampler, AssetsFactory: free in finished projects; the files themselves may not be passed on
  vol2/ office/ sheet.png    Backrooms Asset Pack Vol. 2, Office Asset Pack and Backrooms Asset Pack Vol. 1, all by
              Oxygen (oxygen3d.itch.io), all CC0
  signs.png   what hangs on the mahjong room's walls: tools/liminal/tiles.py makes it, and the tiles
  everything else (houses, fences, poles, tables, fans, posters, the city, the boot) is made here

RUN   python3 tools/liminal/world.py <kit> [samples]       (pip install bpy; signs.png goes next to <kit>)
      with 0 samples it lights nothing, quickly, and lists whatever doesn't fit: in a wall, floating, in the same place
"""
import sys, json, math, base64, pathlib, tempfile, glob, random
import cv2
import numpy as np
from PIL import Image, ImageDraw, ImageFont

KIT, SAMPLES = pathlib.Path(sys.argv[1]).resolve(), int(sys.argv[2]) if len(sys.argv) > 2 else 48
ROOT = pathlib.Path(__file__).resolve().parents[2]; OUT = ROOT / 'images' / 'liminal'; TMP = pathlib.Path(tempfile.mkdtemp())
C, W, D, A, AH, PPM = 2.0, 32, 43, 2048, 3072, 15.5  # a cell, cells across and down, the light picture (across, down) and its dots to the metre
random.seed(9)

MAP = ['################################',      # 0
       '################################',
       '################################',
       '#########KKKKKKKK####PPPPPPPP###',      # 3   K poles, P the heap
       '#########KKKKKKKK####PPPPPPPP###',
       '#########KKKKKKKK....PPPPPPPP###',
       '#########KKKKKKKK####PPPPPPPP###',
       '######...KKKKKKKK####PPPPPPPP###',
       '######.##KKKKKKKK####PPPPPPPP###',      # 8
       '######.###############.#########',
       '######.###############.#########',
       '######.#####.......###.#OOOOOOO#',      # 11  O offices
       '#CCCCCCC#######.######.#OOOOOOO#',      #     C the yard
       '#CCCCCCC###.###.###.##..OOOOOOO#',
       '#CCCCCCC#........##.##.#OOOOOOO#',      # 14
       '#CCCCCCC###.##.........#OOOOOOO#',      # 15  past the last doors
       '#CCCCCCC###.##......##.#OOOOOOO#',
       '#CCCCCCC######......##.#OOOOOOO#',      # 17  a hall, more or less
       '#CCCCCCC######....####.#######L#',      #     L you have to crawl
       '#CCCCCCC###.......##...#TTTTTTT#',      # 19  T tiles
       '#CCCCCCC######X#####...#TTTTTTT#',      #     X through the wall
       '####.#######XXXXX#####.#TTTTTTT#',
       '####.#######XXXXX#####.#TTTTTTT#',      # 22
       '####.#################.#########',
       '####SSSSSSSSSSSSSSSSSSSSSSSS####',      # 24  S the street
       '####SSSSSSSSSSSSSSSSSSSSSSSS####',
       '####SSSSSSSSSSSSSSSSSSSSSSSS####',
       '####SSSSSSSSSSSSSSSSSSSSSSSS####',
       '####SSSSSSSSSSSSSSSSSSSSSSSS####',      # 28
       '################################',
       '################################',
       '################################',      # 31  from here down, nothing joins on: you get there through a door, or a hatch
       '#YYYYYYYY#hh#hh#gg#hh#hh#uu#hh##',      # 32  Y a city; the insides of the houses
       '#YYYYYYYY#hh#hh#gg#hh#hh#uu#hh##',
       '#YYYYYYYY#######################',
       '#YYYYYYYY#hh#gg#hh#qq#AAA#ZZ####',      # 35  A over the ceiling, Z behind the keypad
       '#YYYYYYYY#hh#gg#hh#qq#AAA#ZZ####',
       '#YYYYYYYY#######################',
       '#YYYYYYYY#######################',
       '################################',
       '#00d11#22d33#44e55#66e77#888####',      # 40  one living room, nine times
       '#00#11d22#33d44#55e66#77e888####',
       '################################']
assert len(MAP) == D and all(len(r) == W for r in MAP), [len(r) for r in MAP]
KIND = {'.': (2.6, 'paper', 'carpet', 'ceiling'), 'K': (4.4, 'dirty', 'carpet', 'ceiling'), 'P': (3.3, 'paper', 'carpet', 'ceiling'), 'O': (2.7, 'paper', 'carpet', 'ceiling'), 'C': (5.0, 'paper', 'carpet', 'ceiling'),
        'L': (1.25, 'wet', 'carpet', 'ceiling'), 'T': (3.0, 'tile', 'tile', 'ceiling'), 'X': (2.6, 'scratched', 'carpet', 'ceiling'), 'S': (7.0, 'paper', 'road', 'ceiling'),
        'Y': (7.4, 'dirty', 'road', 'ceiling'), 'h': (2.5, 'floral', 'boards', 'ceiling'), 'g': (2.5, 'dirty', 'road', 'ceiling'), 'u': (2.6, 'floral', 'ceiling', 'boards'), 'q': (1.3, 'floral', 'boards', 'ceiling'), 'A': (2.0, 'scratched', 'boards', 'boards'), 'Z': (2.8, 'paper', 'carpet', 'ceiling'),
        'd': (2.1, 'floral', 'boards', 'ceiling'), 'e': (1.7, 'scratched', 'carpet', 'carpet'), '0': (2.5, 'floral', 'boards', 'ceiling'), '1': (2.5, 'floral', 'boards', 'ceiling'), '2': (2.42, 'floral', 'boards', 'ceiling'), '3': (2.3, 'wet', 'boards', 'ceiling'), '4': (2.2, 'wet', 'carpet', 'boards'),
        '5': (2.0, 'dirty', 'floral', 'carpet'), '6': (1.9, 'scratched', 'ceiling', 'floral'), '7': (1.8, 'carpet', 'wet', 'boards'), '8': (3.4, 'boards', 'scratched', 'floral')}
at = lambda x, y: MAP[y][x] if 0 <= x < W and 0 <= y < D else '#'
high = lambda x, y: 0 if at(x, y) == '#' else KIND[at(x, y)][0]
B = 16.0                                             # the first room and its corridors start here

DOORS = [(0, 12, 11, 'w', .95, 2.04, 0, 0), (1, 18, 11, 'e', .66, 1.18, 0, 0), (2, 19, 13, 'n', 1.62, 2.52, 0, 0), (3, 19, 17, 's', .92, 2.02, 0, 4.5), (4, 17, 19, 'e', .86, 1.86, .42, 0),
         (5, 11, 19, 'w', 1.02, 2.1, 0, -2), (6, 11, 16, 's', .95, 2.04, 0, 0), (7, 9, 14, 'w', 1.2, 2.34, 0, 1.5), (8, 11, 13, 'n', .74, 1.5, 0, 0)]
SIGNS = [(B + 15.0, B + 12.06, 's', [0, None, 1], 1.5), (B + 17.94, B + 15.0, 'w', [2, None, 3], -1), (B + 13.0, B + 17.94, 'n', [4, None, 5], .8), (B + 12.06, B + 13.0, 'e', [6, 7, 8], -2.2)]
# lamps: x, z, on by day, on by night
LAMPS = [(15.0, 15.2, 1, 1), (12.9, 13.1, 1, 0), (17.1, 14.9, 1, 0), (12.9, 17.1, 0, 0), (15.1, 12.9, 1, 0), (15.0, 17.2, 1, 0), (15.1, 9.6, 1, 0), (10.0, 7.0, 1, 1), (20.6, 7.1, 1, 0), (15, 7.0, 0, 0), (21.2, 15.0, 1, 0), (23.0, 11.2, 1, 1),
         (23.1, 18.6, 1, 0), (13.0, 20.6, 1, 0), (18.6, 23.0, 1, 1), (8.0, 23.0, 1, 0), (13, 23.1, 0, 0), (9.2, 13.0, 1, 0), (7.0, 16.6, 1, 1), (3.4, 13.0, 1, 0), (7.0, 11.2, 1, 0)]
LAMPS = [(x + B, z + B, d, n) for x, z, d, n in LAMPS] + [(43, 31, 0, 0), (45, 33.5, 1, 0), (45, 25, 1, 1), (45, 20, 0, 0), (45, 41, 0, 0), (45, 45.5, 1, 1), (38, 11, 1, 1), (15, 15, 1, 0), (13, 20.5, 0, 0), (9, 45, 1, 0), (47.2, 27, 1, 0)]
LAMPS += [(x, z, 1 if (i * 7 + j * 3) % 5 else 0, 1 if (i, j) in ((1, 1), (3, 0)) else 0) for i, x in enumerate((44, 48, 52, 56)) for j, z in enumerate((8, 12, 16))]
LAMPS += [(x, z, 1 if (i + j) % 3 == 0 else 0, 1 if (i, j) == (2, 1) else 0) for i, x in enumerate((20, 24, 28, 32)) for j, z in enumerate((8, 12, 16))]
LAMPS += [(x, z, 1 if (i + 2 * j) % 4 else 0, 1 if (i, j) == (1, 2) else 0) for i, x in enumerate((50, 54, 58, 61)) for j, z in enumerate((24, 28, 32, 35))]
LAMPS += [(x, z, 1, 1 if (i, j) == (1, 0) else 0) for i, x in enumerate((50, 55, 60)) for j, z in enumerate((40, 44))]
LAMPS += [(x, z, 1 if (i, j) != (0, 2) else 0, 1 if (i, j) in ((1, 1),) else 0) for i, x in enumerate((4, 9, 14)) for j, z in enumerate((26, 31, 36, 40))]
LAMPS += [(x, z, 1 if (x, z) != (26, 53) else 0, 1 if (i % 5 == 2 and z == 53) else 0) for i, x in enumerate(range(10, 56, 4)) for z in (50, 53, 56)] + [(29, 44, 1, 1)]
LAMPS += [(33.2, 35.0, 1, 0), (37.0, 35.2, 1, 1), (36.9, 32.9, 1, 0), (30.9, 35.0, 0, 0), (34.0, 37.1, 1, 0), (42.2, 39.0, 1, 1), (42.0, 41.2, 0, 0), (32.2, 44.4, 1, 1), (48.7, 72.7, 1, 1), (26.4, 44.4, 1, 1), (6, 67.4, 1, 0), (13.6, 72.4, 1, 1), (6.2, 76, 0, 0), (4, 82, 1, 1), (10, 82, 1, 1), (16, 82, 1, 1), (22, 82, 1, 1), (28, 82, 1, 0), (34, 82, 1, 1), (40, 82.3, 1, 0), (46.4, 82, 0, 0), (52.6, 82, 1, 1), (46.8, 71.2, 1, 1), (54, 72, 1, 1)]
LAMPS += [(x, 66, 1, 1) for x in (22, 28, 34, 46, 58)] + [(x, 72, 1, 1) for x in (22, 28, 34, 40)]
FLOORLAMP = [(B + 13.1, B + 16.9, 1, 1), (52, 66, 1, 1), (47.2, 83.2, 1, 1)]
GLOWS = [((24.1, 1.3, 43.6), (24.1, 1.3, 44.3), (24.1, 2.3, 44.3), (24.1, 2.3, 43.6), (1, .16, .10), 5.5), ((33.5, .25, 45.85), (33.2, .25, 45.85), (33.2, .5, 45.85), (33.5, .5, 45.85), (1, .2, .08), 16)]      # neon, and the shrine: corners, colour, how bright

quads, props, solids, eggs, cards, fans, people, circles, things, clocks, mj, gates, notes, balloons, boards = [], [], [], [], [], [], [], [], [], [], [], [], [], [], []
melted = {}                                          # which things have gone soft, and how far
pack = {'x': 0, 'y': int(D * C * PPM) + 4, 'h': 0}


def spot(w, h, ppm=PPM):
    w, h = max(3, math.ceil(w * ppm)), max(3, math.ceil(h * ppm))
    if pack['x'] + w + 2 > A: pack['y'] += pack['h'] + 2; pack['x'] = pack['h'] = 0
    x, y = pack['x'] + 1, pack['y'] + 1; pack['x'] += w + 2; pack['h'] = max(pack['h'], h); assert y + h < AH, 'the light picture is full'
    return [((x + .5) / A, (y + h - .5) / AH), ((x + w - .5) / A, (y + h - .5) / AH), ((x + w - .5) / A, (y + .5) / AH), ((x + .5) / A, (y + .5) / AH)]


def quad(m, p, uv, l): quads.append((m, [tuple(map(float, q)) for q in p], uv, l)); return quads[-1]


def wall(a, b, z0, z1, m, top=None, skirt=True, ppm=PPM, flip=False):
    """papered on the side you see it from (a to b runs left to right); every paper repeats at three metres and lines up at two"""
    L = math.dist(a, b); s = a[0] + a[1]; d = 1 if (b[0] - a[0]) + (b[1] - a[1]) > 0 else -1; u0, u1 = s / 3, (s + d * L) / 3; t = (top if top is not None else z1)
    v = lambda z: (t - z) / 3
    uv = [(u0, v(z0)), (u1, v(z0)), (u1, v(z1)), (u0, v(z1))]
    if flip: uv = [uv[3], uv[2], uv[1], uv[0]]
    q = quad(m, [(a[0], z0, a[1]), (b[0], z0, b[1]), (b[0], z1, b[1]), (a[0], z1, a[1])], uv, spot(L, z1 - z0, ppm))
    if skirt and z0 == 0 and m != 'tile':
        l = q[3]; dy = (l[0][1] - l[3][1]) * .1 / (z1 - z0); nx, ny = -(b[1] - a[1]) / L * .016, (b[0] - a[0]) / L * .016; k = [l[0], l[1], (l[1][0], l[1][1] - dy), (l[0][0], l[0][1] - dy)]; p, r = (a[0] + nx, a[1] + ny), (b[0] + nx, b[1] + ny)
        quad('trim', [(p[0], 0, p[1]), (r[0], 0, r[1]), (r[0], .1, r[1]), (p[0], .1, p[1])], [(0, 0)] * 4, k); quad('trim', [(p[0], .1, p[1]), (r[0], .1, r[1]), (b[0], .1, b[1]), (a[0], .1, a[1])], [(0, 0)] * 4, [k[3], k[2], k[2], k[3]])


STAIN = {}                                           # which stretches of plain wall have had water down them


def building():
    for y in range(D):
        for x in range(W):
            k = at(x, y)
            if k == '#': continue
            X, Y, (h, _, fl, ce) = x * C, y * C, KIND[k]; f = lambda px, py, o: ((px * PPM + .5 + o) / A, (py * PPM + .5) / AH)
            quad(fl, [(X, 0, Y + C), (X + C, 0, Y + C), (X + C, 0, Y), (X, 0, Y)], [(p / 3, q / 3) for p, q in ((X, Y + C), (X + C, Y + C), (X + C, Y), (X, Y))], [f(p, q, 0) for p, q in ((X, Y + C), (X + C, Y + C), (X + C, Y), (X, Y))])
            quad(ce, [(X, h, Y), (X + C, h, Y), (X + C, h, Y + C), (X, h, Y + C)], [(p / 2.4, q / 2.4) for p, q in ((X, Y), (X + C, Y), (X + C, Y + C), (X, Y + C))], [f(p, q, 1024) for p, q in ((X, Y), (X + C, Y), (X + C, Y + C), (X, Y + C))])
    n = [0]

    def run(cells, line):                            # each straight stretch in one piece
        i = 0
        while i < len(cells):
            c = cells[i]
            if c is None: i += 1; continue
            j = i
            while j < len(cells) and cells[j] == c: j += 1
            (lo, hi, m) = c; n[0] += 1
            if m == 'paper' and hi < 3 and n[0] % 5 in (1, 3): m = ('wet', 'scratched', 'dirty')[n[0] // 5 % 3]
            wall(line(i), line(j), lo, hi, m, hi); i = j
    def cell(x, y, dx, dy):
        k = at(x, y)
        if k == '#': return None
        h, o = high(x, y), high(x + dx, y + dy)
        if {k, at(x + dx, y + dy)} == {'.', 'X'}: o = 0; return None      # the wall that isn't there is put in by hand
        return None if o >= h else (o, h, KIND[k][1])
    for y in range(D):
        run([cell(x, y, 0, -1) for x in range(W)], lambda i, y=y: (i * C, y * C)); run([cell(W - 1 - x, y, 0, 1) for x in range(W)], lambda i, y=y: ((W - i) * C, (y + 1) * C))
    for x in range(W):
        run([cell(x, D - 1 - y, -1, 0) for y in range(D)], lambda i, x=x: (x * C, (D - i) * C)); run([cell(x, y, 1, 0) for y in range(D)], lambda i, x=x: ((x + 1) * C, i * C))
    wall((30, 40), (28, 40), 0, 2.6, 'paper', 2.6, True, PPM, True)      # seen from the corridor: the pattern is upside down
    steps(B + 16.05, B + 13.18, B + 12.0, 9, .215, 2.6, 1)
    x0, x1, y0, y1, z = B + 16.95, B + 17.5, B + 16.85, B + 17.4, 2.2   # a pillar that gives up
    for a, b in (((x0, y1), (x1, y1)), ((x1, y1), (x1, y0)), ((x1, y0), (x0, y0)), ((x0, y0), (x0, y1))): wall(a, b, 0, z, 'paper')
    quad('white', [(x0, z, y1), (x1, z, y1), (x1, z, y0), (x0, z, y0)], [(0, 0)] * 4, spot(.55, .55))
    solids.extend([(x0, y0, x1, y1), (B + 16.05, B + 12, B + 18, B + 13.18)])
    # walls that don't quite join up: nobody remembers what they were for
    for i, (x0, x1, y0, y1, z) in enumerate(((30.0, 32.5, 33.9, 34.1, 2.6), (33.9, 34.1, 32.0, 33.2, 2.6), (35.7, 35.9, 33.3, 35.9, 2.6), (31.6, 34.4, 35.9, 36.1, 2.6), (32.2, 32.4, 36.1, 37.1, 2.6), (37.1, 38.0, 33.95, 34.1, 2.6), (34.4, 34.6, 34.9, 36.1, 1.25), (40.9, 41.1, 38.0, 40.4, 2.6))):
        for a, b in (((x0, y1), (x1, y1)), ((x1, y1), (x1, y0)), ((x1, y0), (x0, y0)), ((x0, y0), (x0, y1))): wall(a, b, 0, z, ('paper', 'paper', 'wet', 'paper')[i % 4], 2.6)
        if z < 2.6: quad('white', [(x0, z, y1), (x1, z, y1), (x1, z, y0), (x0, z, y0)], [(0, 0)] * 4, spot(x1 - x0, y1 - y0))
        solids.append((x0, y0, x1, y1))


def steps(x, z1, z0, n, run_, h, d):
    for i in range(n):
        a, z = x + d * i * run_, h * (i + 1) / n; b = a + d * run_
        wall((a, z0), (a, z1), z - h / n, z, 'white', None, False, 12); wall((a, z1), (b, z1), 0, z, 'paper', 2.6, False, 12)
        quad('carpet', [(a, z, z1), (b, z, z1), (b, z, z0), (a, z, z0)], [(a / 3, z1 / 3), (b / 3, z1 / 3), (b / 3, z0 / 3), (a / 3, z0 / 3)], spot(run_, z1 - z0, 12))


# ── wallpapers, tiles, floors ───────────────────────────────────────
def even(im, w):
    for ax in (0, 1):
        n = im.shape[ax] - w; t = np.linspace(0, 1, w, dtype=np.float32); t = t * t * (3 - 2 * t); t = t[:, None, None] if ax == 0 else t[None, :, None]
        a, b = (im[:n], im[n:]) if ax == 0 else (im[:, :n], im[:, n:]); a = a.copy()
        if ax == 0: a[:w] = a[:w] * t + b * (1 - t)
        else: a[:, :w] = a[:, :w] * t + b * (1 - t)
        im = a
    return im


def soft(r, n, c):
    g = np.pad(r.random((c, c)).astype(np.float32), 2, mode='wrap'); k = n // c
    return cv2.resize(g, None, fx=k, fy=k, interpolation=cv2.INTER_CUBIC)[2 * k:2 * k + n, 2 * k:2 * k + n]


def patterns():
    s = cv2.imread(str(KIT / 'sheet.png')).astype(np.float32); u = s.shape[1] / 4; n = 768; r = np.random.default_rng(5)
    cell = lambda i, j: cv2.resize(s[int(j * u) + 1:int((j + 1) * u) - 1, int(i * u) + 1:int((i + 1) * u) - 1], (n, n), interpolation=cv2.INTER_AREA)
    keep = lambda name, im, q=76: (cv2.imwrite(str(OUT / ('w-' + name + '.webp')), np.clip(im, 0, 255).astype(np.uint8), [cv2.IMWRITE_WEBP_QUALITY, q]), cv2.imwrite(str(TMP / (name + '.png')), np.clip(im[..., :3], 0, 255).astype(np.uint8)))
    clean = cell(0, 0); mean = clean.reshape(-1, 3).mean(axis=0); warm = np.float32([112, 190, 208]) / mean
    weave = 1 + .035 * (cv2.resize(r.random((n, n // 2)).astype(np.float32), (n, n)) - .5) + .03 * np.sin(np.arange(n) * 2 * np.pi * 192 / n)[None, :]
    for name, i in (('paper', 0), ('wet', 1), ('dirty', 2), ('scratched', 3)): keep(name, cell(i, 0) * warm * weave[..., None])
    keep('tile', cell(0, 1) * np.float32([.93, 1.0, .97]))
    g = soft(r, n, 384) * .5 + soft(r, n, 256) * .5 + soft(r, n, 128) * .3; g = (g - g.mean()) / g.std()
    carpet = np.float32([86, 143, 168]) * (1 + .10 * g[..., None]) * (1.03 - .07 * soft(r, n, 8)[..., None]); keep('carpet', carpet)
    base, bits = cell(0, 2), []
    for i in (1, 2):                                 # only the torn part of the torn carpet, to lay over ours
        t = cell(i, 2); d = np.clip((np.abs(t - base).max(axis=2) - 34) / 26, 0, 1); e = np.minimum(*np.meshgrid(np.minimum(np.arange(n), n - 1 - np.arange(n)), np.minimum(np.arange(n), n - 1 - np.arange(n)))); d *= np.clip(e / 40, 0, 1)
        bits.append(np.dstack([t * np.float32([.9, .92, .9]), d * 255]))
    keep('torn', cv2.resize(np.hstack(bits), (1024, 512), interpolation=cv2.INTER_AREA), 70)
    c = np.full((n, n), 1., np.float32); p = cv2.GaussianBlur(np.pad(r.random((n, n)).astype(np.float32), 8, mode='wrap'), (0, 0), 1.2)[8:-8, 8:-8]; c -= np.clip((p - .55) * 9, 0, 1) * .16; c *= 1 - .05 * soft(r, n, 8)
    for k in range(0, n, n // 4): c[k:k + 4] *= .60; c[(k - 3) % n:(k - 3) % n + 3] *= .82
    for k in range(0, n, n // 2): c[:, k:k + 4] *= .60; c[:, (k - 3) % n:(k - 3) % n + 3] *= .82
    keep('ceiling', c[..., None] * np.float32([188, 214, 220]))
    q = soft(r, n, 384) * .6 + soft(r, n, 192) * .4; keep('road', np.float32([112, 124, 126]) * (1 + .30 * (q - .5))[..., None] * (1.04 - .1 * soft(r, n, 8))[..., None])
    # the houses: a paper with sprigs on, and boards
    f = np.zeros((n, n, 3), np.float32); f[:] = (156, 194, 212); yy, xx = np.mgrid[0:n, 0:n]; f *= (1 + .035 * np.sign(np.sin(xx * 2 * np.pi * 12 / n)))[..., None]
    for j in range(8):
        for i in range(8):
            cx, cy = int((i + .5 * (j % 2)) * n / 8) + 24, int(j * n / 8) + 48
            for ox in (-n, 0, n):
                for a in range(5): cv2.ellipse(f, (int(cx + ox + 9 * math.cos(a * 1.257)), int(cy + 9 * math.sin(a * 1.257))), (7, 5), a * 72, 0, 360, (92, 96, 158) if (i + j) % 2 else (128, 108, 88), -1, cv2.LINE_AA)
                cv2.circle(f, (cx + ox, cy), 4, (96, 170, 206), -1, cv2.LINE_AA); cv2.ellipse(f, (cx + ox + 4, cy + 26), (3, 16), 14, 0, 360, (98, 138, 112), -1, cv2.LINE_AA); cv2.ellipse(f, (cx + ox - 9, cy + 22), (3, 9), -48, 0, 360, (98, 138, 112), -1, cv2.LINE_AA); cv2.ellipse(f, (cx + ox + 15, cy + 20), (3, 9), 52, 0, 360, (98, 138, 112), -1, cv2.LINE_AA)
    keep('floral', f * (1.02 - .07 * soft(r, n, 8))[..., None] * weave[..., None])
    b = np.zeros((n, n, 3), np.float32); k = n // 16
    for i in range(16):
        g = cv2.resize(r.normal(0, 1, (24, k)).astype(np.float32), (k, n), interpolation=cv2.INTER_CUBIC) * .05 + cv2.resize(r.normal(0, 1, (6, 5)).astype(np.float32), (k, n), interpolation=cv2.INTER_CUBIC) * .05; t = np.linspace(0, 1, n)[:, None]; w = np.clip(np.minimum(t, 1 - t) * 12, 0, 1); b[:, i * k:i * k + k] = np.float32([62, 98, 138]) * (1 + g * w + r.uniform(-.13, .13))[..., None]; e = int(r.integers(40, n - 40)); b[e:e + 3, i * k:i * k + k] *= .45; b[:, i * k:i * k + 3] *= .5
    keep('boards', b)
    own_sheet(); return warm


OWN = 'blue red cream shingle garage door window white wood metal fence yellow leaf lost1 lost2 grey month shade ivory green teal pink pages cover1 cover2 cover3 cover4 black brass card shadow tubes neon neon2 neon3 coupL coupR fu shrine tram minibus tung rules harbour facA facB facC facD felt redp gold boot sole lace cane tea oak quilt pave steel hazard confetti orange porcelain'.split()
GLOW = {'shade': .8, 'neon': .85, 'neon2': .85, 'neon3': .85, 'shrine': .34, 'facA': .15, 'facB': .15, 'facC': .15, 'facD': .15, 'harbour': .2}      # these give off their own light


def own_sheet():
    n = 256; im = Image.new('RGBA', (n * 8, n * 8), (0, 0, 0, 0)); r = np.random.default_rng(3); T = str(KIT.parent / 'numbers.ttf')
    def cell(name, f):
        c = Image.new('RGBA', (n, n), (0, 0, 0, 0)); f(ImageDraw.Draw(c), c); i = OWN.index(name); im.paste(c, (i % 8 * n, i // 8 * n))
    def grain(c, k=7):
        a = np.asarray(c).astype(np.float32); a[..., :3] += cv2.GaussianBlur(r.normal(0, k * 2, (n, n)).astype(np.float32), (0, 0), 1)[..., None]; c.paste(Image.fromarray(np.clip(a, 0, 255).astype(np.uint8), 'RGBA'))
    def siding(col):
        def f(d, c):
            d.rectangle((0, 0, n, n), fill=col)
            for y in range(0, n, 16): d.rectangle((0, y, n, y + 1), fill=tuple(int(v * .62) for v in col)); d.rectangle((0, y + 2, n, y + 3), fill=tuple(min(255, int(v * 1.12)) for v in col))
            grain(c)
        return f
    cell('blue', siding((92, 108, 116))); cell('red', siding((116, 58, 46))); cell('cream', siding((190, 178, 142)))
    def shingle(d, c):
        d.rectangle((0, 0, n, n), fill=(74, 74, 76))
        for j, y in enumerate(range(0, n, 16)):
            for x in range(-16, n, 32):
                v = int(r.integers(58, 96)); d.rectangle((x + (j % 2) * 16, y, x + (j % 2) * 16 + 30, y + 14), fill=(v, v, v + 3))
        grain(c, 9)
    cell('shingle', shingle)
    def garage(d, c):
        d.rectangle((0, 0, n, n), fill=(214, 210, 196))
        for j in range(4):
            for i in range(4):
                x, y = 6 + i * 62, 6 + j * 62; d.rectangle((x, y, x + 56, y + 52), fill=(226, 222, 208), outline=(160, 154, 136), width=3)
                if j == 0:
                    d.rectangle((x + 5, y + 8, x + 51, y + 44), fill=(48, 54, 52)); d.line((x + 28, y + 8, x + 28, y + 44), fill=(214, 210, 196), width=3); d.line((x + 5, y + 26, x + 51, y + 26), fill=(214, 210, 196), width=3)
        grain(c, 4)
    cell('garage', garage)
    def door(d, c):
        d.rectangle((0, 0, n, n), fill=(236, 230, 212)); d.rectangle((26, 14, n - 26, n), fill=(126, 60, 42)); d.rectangle((52, 34, n - 52, 110), outline=(84, 36, 24), width=5); d.rectangle((52, 134, n - 52, 236), outline=(84, 36, 24), width=5); d.ellipse((200, 130, 216, 146), fill=(214, 176, 84)); grain(c, 4)
    cell('door', door)
    def window(d, c):
        d.rectangle((0, 0, n, n), fill=(238, 232, 214)); d.rectangle((20, 20, n - 20, n - 20), fill=(196, 176, 112)); d.rectangle((20, 20, 86, n - 20), fill=(216, 202, 160)); d.rectangle((n - 86, 20, n - 20, n - 20), fill=(216, 202, 160)); d.rectangle((122, 20, 134, n - 20), fill=(238, 232, 214)); d.rectangle((20, 122, n - 20, 134), fill=(238, 232, 214)); grain(c, 3)
    cell('window', window)
    for name, col in (('white', (232, 228, 214)), ('metal', (128, 128, 124)), ('yellow', (214, 170, 44)), ('grey', (150, 146, 132))): cell(name, lambda d, c, col=col: (d.rectangle((0, 0, n, n), fill=col), grain(c, 5)))
    def wood(d, c):
        d.rectangle((0, 0, n, n), fill=(84, 62, 42))
        for x in range(0, n, 3): v = int(r.integers(-16, 16)); d.line((x, 0, x + int(r.integers(-6, 6)), n), fill=(84 + v, 62 + v, 42 + v), width=3)
        grain(c)
    cell('wood', wood)
    def fence(d, c):
        for x in range(0, n, 64): d.polygon([(x + 10, n), (x + 10, 34), (x + 32, 6), (x + 54, 34), (x + 54, n)], fill=(236, 232, 220, 255)); d.line((x + 11, 34, x + 11, n), fill=(180, 174, 156, 255), width=2)
        for y in (74, 180): d.rectangle((0, y, n, y + 22), fill=(226, 221, 206, 255))
    cell('fence', fence)
    def leaf(d, c):
        for _ in range(620): x, y, g = int(r.integers(0, n)), int(r.integers(0, n)), int(r.integers(44, 98)); d.ellipse((x - 9, y - 5, x + 9, y + 5), fill=(int(g * .62), g, int(g * .44), 255))
    cell('leaf', leaf)
    def lost(lines, draw):
        def f(d, c):
            d.rectangle((0, 0, n, n), fill=(238, 234, 218)); d.text((n / 2, 32), 'MISSING', (24, 22, 20), font=ImageFont.truetype(T, 46), anchor='mm'); draw(d)
            for i, t in enumerate(lines): d.text((n / 2, 206 + i * 25), t, (34, 30, 26), font=ImageFont.truetype(T, 21), anchor='mm')
            grain(c, 5)
        return f
    for name, col in (('ivory', (236, 226, 196)), ('green', (46, 104, 58)), ('teal', (74, 152, 158)), ('pink', (196, 122, 118)), ('cover1', (120, 38, 34)), ('cover2', (34, 58, 84)), ('cover3', (52, 78, 52)), ('cover4', (92, 66, 40)), ('black', (26, 25, 24)), ('brass', (170, 130, 62)), ('card', (176, 132, 82)), ('shadow', (120, 112, 88))): cell(name, lambda d, c, col=col: (d.rectangle((0, 0, n, n), fill=col), grain(c, 5)))
    cell('pages', lambda d, c: (d.rectangle((0, 0, n, n), fill=(222, 210, 178)), [d.line((0, y, n, y), fill=(196, 180, 142), width=1) for y in range(0, n, 5)], grain(c, 5)))
    def month(d, c):                                 # January, which goes on
        d.rectangle((0, 0, n, n), fill=(240, 239, 232)); d.text((22, 16), 'Jan', (26, 24, 24), font=ImageFont.truetype(T, 56)); f = ImageFont.truetype(T, 19)
        for i, t in enumerate('MTWTFSS'): d.text((32 + i * 32, 92), t, (120, 116, 108), font=ImageFont.truetype(T, 14), anchor='mm')
        for i in range(37): k = i + 5; d.text((32 + k % 7 * 32, 114 + k // 7 * 25), str(i + 1), (26, 24, 24) if k % 7 < 5 else (128, 60, 48), font=f, anchor='mm')
        grain(c, 3)
    cell('month', month)
    cell('lost1', lost(['THURSDAY', 'last seen after Wednesday'], lambda d: (d.rectangle((68, 64, 188, 182), fill=(206, 200, 180), outline=(60, 56, 48), width=3), d.rectangle((68, 64, 188, 88), fill=(120, 50, 40)), d.text((128, 136), '?', (60, 56, 48), font=ImageFont.truetype(T, 78), anchor='mm'))))
    cell('lost2', lost(['TEN CIRCLES', 'one of each, do not chase'], lambda d: [d.ellipse((74 + (i % 4) * 28, 72 + i // 4 * 38, 96 + (i % 4) * 28, 94 + i // 4 * 38), outline=(150, 40, 34), width=5) for i in range(10)]))
    hung = Image.open(KIT.parent / 'signs.png').convert('RGBA')      # from tiles.py
    for i, name in enumerate(('neon', 'neon2', 'neon3', 'coupL', 'coupR', 'fu', 'shrine', 'tram', 'minibus', 'tung', 'rules', 'harbour')): cell(name, lambda d, c, i=i: c.paste(hung.crop((i * n, 0, i * n + n, n))))
    def flats(wall, w, h, lit, dark, air):          # the side of a tower
        def f(d, c):
            d.rectangle((0, 0, n, n), fill=wall)
            for y in range(6, n - h, h + 12):
                d.rectangle((0, y + h + 5, n, y + h + 7), fill=tuple(int(v * .7) for v in wall))
                for x in range(8, n - w, w + 11):
                    on = r.random() < lit; k = [(255, 226, 150), (255, 206, 120), (214, 232, 226)][int(r.integers(3))] if on else dark; d.rectangle((x, y, x + w, y + h), fill=k); d.line((x + w // 2, y, x + w // 2, y + h), fill=tuple(int(v * .6) for v in wall), width=2)
                    if on and r.random() < .4: d.rectangle((x, y, x + w, y + h // 3), fill=tuple(int(v * .72) for v in k))
                    if r.random() < air: d.rectangle((x + 3, y + h + 1, x + w // 2 + 4, y + h + 9), fill=(206, 200, 184))
            grain(c, 5)
        return f
    cell('facA', flats((150, 138, 112), 24, 22, .42, (38, 42, 44), .5)); cell('facB', flats((126, 92, 84), 17, 17, .5, (30, 32, 36), .6)); cell('facC', flats((96, 118, 116), 38, 15, .55, (32, 40, 44), .1)); cell('facD', flats((176, 160, 122), 13, 24, .38, (44, 46, 44), .4))
    for name, col, k in (('felt', (40, 58, 88), 6), ('redp', (188, 38, 30), 3), ('shade', (250, 226, 170), 4), ('gold', (206, 158, 58), 5), ('boot', (94, 58, 34), 9), ('sole', (34, 27, 22), 5), ('lace', (222, 206, 168), 5), ('tea', (142, 86, 46), 3), ('pave', (150, 144, 128), 7), ('steel', (156, 160, 158), 4), ('orange', (222, 124, 34), 6), ('porcelain', (236, 236, 228), 2)): cell(name, lambda d, c, col=col, k=k: (d.rectangle((0, 0, n, n), fill=col), grain(c, k)))
    cell('cane', lambda d, c: (d.rectangle((0, 0, n, n), fill=(196, 160, 98)), [d.rectangle((x + y % 32, y, x + y % 32 + 12, y + 13), fill=(168, 130, 72)) for y in range(0, n, 16) for x in range(-32, n, 32)], grain(c, 6)))
    def oak(d, c):
        d.rectangle((0, 0, n, n), fill=(122, 74, 42))
        for y in range(0, n, 2): v = int(r.integers(-13, 13)); d.line((0, y, n, y + int(r.integers(-5, 5))), fill=(122 + v, 74 + v, 42 + v), width=2)
        grain(c, 4)
    cell('oak', oak)
    def quilt(d, c):
        for j in range(8):
            for i in range(8): col = ((148, 62, 54), (214, 196, 156), (84, 104, 110), (190, 146, 74))[(i * 3 + j * 5) % 4]; d.rectangle((i * 32, j * 32, i * 32 + 32, j * 32 + 32), fill=col); d.rectangle((i * 32 + 3, j * 32 + 3, i * 32 + 28, j * 32 + 28), outline=tuple(int(v * .82) for v in col))
        grain(c, 7)
    cell('quilt', quilt)
    cell('hazard', lambda d, c: (d.rectangle((0, 0, n, n), fill=(208, 166, 40)), [d.polygon([(x, 0), (x + 32, 0), (x - n + 32, n), (x - n, n)], fill=(28, 26, 22)) for x in range(0, 2 * n, 64)], grain(c, 5)))
    cell('confetti', lambda d, c: [d.polygon([(x + a * math.cos(t), y + a * math.sin(t)), (x + b * math.cos(t + 1.5), y + b * math.sin(t + 1.5)), (x - a * math.cos(t), y - a * math.sin(t)), (x - b * math.cos(t + 1.5), y - b * math.sin(t + 1.5))], fill=k) for x, y, t, a, b, k in ((int(r.integers(8, n - 8)), int(r.integers(8, n - 8)), r.random() * 6, 7, 3, ((196, 48, 38, 255), (222, 176, 58, 255), (52, 122, 86, 255), (60, 96, 150, 255), (236, 228, 204, 255))[int(r.integers(5))]) for _ in range(150))])
    im.save(OUT / 'kit-own.webp', quality=80); im.save(TMP / 'kit-own.png')


# ── furniture ───────────────────────────────────────────────────────
def put(name, x, z, yaw=0, y=0., s=1., pitch=0, roll=0, solid=True, sink=0.): props.append((name, x, z, yaw, y - sink, s, pitch, roll, solid))


def shape(cells, x, z, yaw=0, y=0., solid=None):     # something made here: [(cell, four corners, times across, times up)]
    props.append((('own', cells), x, z, yaw, y, 1., 0, 0, bool(solid)))


def block(m, x0, x1, y0, y1, z0, z1, us=1.):
    """a box, in its own space: x right, y up, z towards you"""
    f = lambda a, b, c, d: (m, [a, b, c, d]); return [f((x0, y0, z1), (x1, y0, z1), (x1, y1, z1), (x0, y1, z1)), f((x1, y0, z0), (x0, y0, z0), (x0, y1, z0), (x1, y1, z0)), f((x0, y0, z0), (x0, y0, z1), (x0, y1, z1), (x0, y1, z0)),
                                                       f((x1, y0, z1), (x1, y0, z0), (x1, y1, z0), (x1, y1, z1)), f((x0, y1, z1), (x1, y1, z1), (x1, y1, z0), (x0, y1, z0)), f((x0, y0, z0), (x1, y0, z0), (x1, y0, z1), (x0, y0, z1))]


def tile(face, x, y, z, yaw, h, pitch=0, roll=0):
    """a mahjong tile h tall, standing at x, y, z. Here it is only a block, for the shadows: liminal.js draws the tile (faces in tools/liminal/tiles.py)"""
    mj.append([face, x, y, z, yaw, h, pitch, roll, len(props)]); props.append((('mj', block('ivory', -.375, .375, 0, 1, -.26, .26)), x, z, yaw, y, h, pitch, -roll, False))


def table(x, z, y=.79, h=.044):
    """a game that has just been won. 144 tiles: every one that has been dealt, drawn or thrown away is gone from the walls, and the rest are still in them.
    The one who won (your side) had the three dragons; two hands are still standing, and somebody has knocked theirs over"""
    r = random.Random(6); w = h * .765; pool = [f for f in range(35) if f != 9 for _ in range(4)] + list(range(35, 43)); won = [32] * 3 + [33] * 3 + [34] * 3 + [11, 12, 13] + [28] * 2; [pool.remove(f) for f in won]; r.shuffle(pool)
    flowers, plain = [f for f in pool if f > 34], [f for f in pool if f < 35]; out = r.sample(flowers, 5); hands = [sorted(plain.pop() for _ in range(13)) for _ in range(3)]; thrown = [plain.pop() for _ in range(38)]; left = plain + [f for f in flowers if f not in out]; r.shuffle(left)
    side = lambda t, k, d: (x + d * math.sin(math.radians(t)) + k * math.cos(math.radians(t)), z + d * math.cos(math.radians(t)) - k * math.sin(math.radians(t)))
    # the walls: 18 pairs a side, 36 tiles; taken from the break onwards (91), and from the other end for each flower (5)
    order = [(180 - 90 * ((i // 18) % 4), i % 18, up_) for i in range(72) for up_ in (1, 0)]; n = 22; order = order[n:] + order[:n]; order = order[:-6] + [order[-5], order[-6], order[-3], order[-4], order[-1], order[-2]]; stay = order[91:-5]; assert len(stay) == len(left) == 48 and len(won) + sum(map(len, hands)) + len(out) + len(thrown) + len(left) == 144
    for (t, k, up_), f in zip(stay, left): X, Z = side(t, (8.5 - k) * w, .302 + r.uniform(-.002, .002)); tile(f, X, y + (.26 + .52 * up_) * h, Z, t + r.uniform(-1.4, 1.4), h, 90)
    for i, f in enumerate(won): X, Z = side(180, (i - 6.5) * w + (.012 if i > 11 else -.006), .452 + r.uniform(-.002, .002)); tile(f, X, y + .26 * h, Z, 180 + r.uniform(-2.5, 2.5), h, -90)
    for t, q in zip((0, 90, 270), hands):
        for i, f in enumerate(q):
            if t == 90 and i > 3: X, Z = side(t, (i - 6) * w * 1.12 + r.uniform(-.006, .006), .446 + r.uniform(-.02, .02)); tile(f, X, y + .26 * h, Z, t + r.uniform(-28, 28), h, -90 if r.random() < .75 else 90)
            else: X, Z = side(t, (i - 6) * w, .436 + r.uniform(-.0015, .0015)); tile(f, X, y, Z, t + r.uniform(-2, 2), h)
    for i, f in enumerate(out): t = (180, 180, 0, 270, 270)[i]; X, Z = side(t, (.285, .285 - w * 1.05, .285, .285, .285 - w * 1.05)[i], .43); tile(f, X, y + .26 * h, Z, t + r.uniform(-9, 9), h, -90)
    # what everyone threw away: wherever it landed
    put_, i = [], 0
    while i < len(thrown):
        a, d = r.uniform(0, 6.283), .235 * math.sqrt(r.random()); X, Z, q = x + d * math.cos(a), z + d * math.sin(a), r.uniform(0, 360); rest = min((math.hypot(X - a_, Z - b_) for a_, b_ in put_), default=1)
        if rest < h * .93: continue
        put_.append((X, Z)); face = -90 if r.random() < .86 else 90; u = math.radians(q); k = .5 * h * (1 if face < 0 else -1); tile(thrown[i], X + k * math.sin(u), y + .26 * h, Z + k * math.cos(u), q, h, face); i += 1
        if i >= 34: break
    for f in thrown[i:]: X, Z = put_[r.randrange(len(put_))]; q = r.uniform(0, 360); u = math.radians(q); tile(f, X + .012 + .5 * h * math.sin(u), y + .79 * h, Z + .5 * h * math.cos(u), q, h, -90)      # on top of the others


def house(x, z, yaw, col, kind, w=5.6, d=1.7, h=2.75):
    H2, o = 1.5, .35; q = []
    n = 3
    for i in range(n): a, b = -w / 2 + w * i / n, -w / 2 + w * (i + 1) / n; q.append((col, [(a, 0, 0), (b, 0, 0), (b, h, 0), (a, h, 0)]))
    for sx in (-1, 1): X = sx * w / 2; q.append((col, [(X, 0, 0), (X, 0, -d), (X, h, -d), (X, h, 0)][::sx]))
    q.append((col, [(w / 2, 0, -d - .01), (-w / 2, 0, -d - .01), (-w / 2, h, -d - .01), (w / 2, h, -d - .01)])); q.append((col, [(w / 2, h, -d - .01), (-w / 2, h, -d - .01), (0, h + H2 * (kind != 'long') + .02, -d - .01), (0, h + H2 * (kind != 'long') + .02, -d - .01)]))
    q.append((col, [(-w / 2, h, 0), (w / 2, h, 0), (0, h + H2, 0), (0, h + H2, 0)]) if kind != 'long' else (col, [(-w / 2, h, 0), (w / 2, h, 0), (w / 2, h + .02, 0), (-w / 2, h + .02, 0)]))
    if kind == 'long': q += [('shingle', [(a, h - .1, o), (b, h - .1, o), (b, h + 1.05, -d), (a, h + 1.05, -d)]) for a, b in ((-w / 2 - .3, 0), (0, w / 2 + .3))] + block('white', -w / 2 - .3, w / 2 + .3, h - .22, h - .08, o - .04, o + .03)
    else:
        for sx in (-1, 1): q.append(('shingle', [(sx * (w / 2 + .4), h - .22, o), (0, h + H2 + .06, o), (0, h + H2 + .06, -d), (sx * (w / 2 + .4), h - .22, -d)])); q.append(('white', [(sx * (w / 2 + .4), h - .36, o + .01), (0, h + H2 - .08, o + .01), (0, h + H2 + .07, o + .01), (sx * (w / 2 + .4), h - .22, o + .01)]))
    f = lambda m, a, b, y0, y1, e=.02: q.append((m, [(a, y0, e), (b, y0, e), (b, y1, e), (a, y1, e)]))
    if kind in ('garage', 'long'): f('garage', -w / 2 + .35, -w / 2 + 3.05, 0, 2.2); f('door', w / 2 - 1.75, w / 2 - .7, 0, 2.2); 
    else: f('window', -w / 2 + .5, -w / 2 + 1.9, .95, 2.2); f('window', w / 2 - 1.9, w / 2 - .5, .95, 2.2); f('door', -.55, .55, 0, 2.2)
    shape(q, x, z, yaw); a = (w / 2 + .1, d); c, s = math.cos(math.radians(yaw)), math.sin(math.radians(yaw)); solids.append((x - w / 2, min(z, z - d * c) - .02, x + w / 2, max(z, z - d * c) + .02))


def fence(x0, x1, z, yaw=0, h=.95):
    n = max(1, round((x1 - x0) / 1.0)); shape([('fence', [((i / n - .5) * (x1 - x0), 0, 0), (((i + 1) / n - .5) * (x1 - x0), 0, 0), (((i + 1) / n - .5) * (x1 - x0), h, 0), ((i / n - .5) * (x1 - x0), h, 0)]) for i in range(n)], (x0 + x1) / 2, z, yaw); solids.append((x0, z - .06, x1, z + .06) if not yaw else (x0, z, x0, z))


def pole(x, z, tall, lean, turn, sheets=()):
    n, r, q = 8, .15, []
    for i in range(n):
        a, b = 2 * math.pi * i / n, 2 * math.pi * (i + 1) / n; q.append(('wood', [(r * math.sin(a), -.2, r * math.cos(a)), (r * math.sin(b), -.2, r * math.cos(b)), (r * .8 * math.sin(b), tall, r * .8 * math.cos(b)), (r * .8 * math.sin(a), tall, r * .8 * math.cos(a))]))
    q += block('wood', -.95, .95, tall - .75, tall - .62, .10, .20) + block('wood', -.65, .65, tall - 1.35, tall - 1.24, .10, .19)
    for k in (-.85, -.45, .45, .85): q += block('grey', k - .035, k + .035, tall - .62, tall - .48, .11, .18)
    for m, y in sheets: q.append((m, [(-.17, y, .165), (.17, y, .165), (.17, y + .44, .16), (-.17, y + .44, .16)]))
    props.append((('own', q), x, z, turn, 0, 1., lean, 0, False)); solids.append((x - .2, z - .2, x + .2, z + .2))


def picnic(x, z, yaw):
    q = []
    for i in range(4): q += block('yellow', -.9, .9, .70, .75, -.38 + i * .2, -.21 + i * .2)
    for k in (-1, 1): q += block('yellow', -.9, .9, .40, .45, k * .72 - .13, k * .72 + .13)
    for k in (-.62, .62): q += block('yellow', k - .04, k + .04, .0, .70, -.30, -.22) + block('yellow', k - .04, k + .04, .0, .70, .22, .30) + block('yellow', k - .05, k + .05, .34, .40, -.8, .8)
    shape(q, x, z, yaw); solids.append((x - .95, z - .85, x + .95, z + .85))


def mailbox(x, z, yaw): shape(block('wood', -.05, .05, 0, 1.0, -.05, .05) + block('white', -.12, .12, 1.0, 1.24, -.28, .2) + block('red', .12, .14, 1.1, 1.34, -.1, -.05), x, z, yaw)


def tube(m, r, z0, z1, n=10, cx=0., cy=0., cap=None):
    """a cylinder lying along z, or standing if you turn it"""
    q, P = [], [(cx + r * math.cos(2 * math.pi * i / n), cy + r * math.sin(2 * math.pi * i / n)) for i in range(n)]
    for i in range(n): a, b = P[i], P[(i + 1) % n]; q.append((m, [(a[0], a[1], z1), (a[0], a[1], z0), (b[0], b[1], z0), (b[0], b[1], z1)]))
    for z, k in ((z1, 1), (z0, -1)):
        for i in range(0, n - 2, 2): t = [P[0], P[i + 1], P[i + 2], P[(i + 3) % n]]; q.append((cap or m, [(*v, z) for v in (t if k > 0 else t[::-1])]))
    return q


def up(q): return [(m, [(x, z, -y) for x, y, z in c]) for m, c in q]      # stand it on its end
def move(q, dx=0., dy=0., dz=0.): return [(m, [(x + dx, y + dy, z + dz) for x, y, z in c]) for m, c in q]
def lean(q, deg): a = math.radians(deg); return [(m, [(x * math.cos(a) - y * math.sin(a), x * math.sin(a) + y * math.cos(a), z) for x, y, z in c]) for m, c in q]


def beginning():
    """by each of the nine doors, a thing with something wrong with it"""
    N = {'n': (0, -1), 's': (0, 1), 'e': (1, 0), 'w': (-1, 0)}
    def by(p):
        _, x, y, f, *_r = DOORS[p]; n = N[f]; c = ((x + .5 + n[0] * .5) * C, (y + .5 + n[1] * .5) * C); r = (-n[1], n[0]); yaw = math.degrees(math.atan2(-n[0], -n[1])); return lambda side, out: (c[0] - n[0] * out + r[0] * side, c[1] - n[1] * out + r[1] * side, yaw)
    def tell(p, x, z, w, y0, y1): things.append([p, round(x, 2), round(z, 2), w, y0, y1])
    # 0 the clock: numbered backwards, running backwards, right (its face is drawn by liminal.js)
    a = by(0); x, z, w = a(-.785, .0); n = 28; ring = lambda r, d: [(r * math.cos(2 * math.pi * i / n), r * math.sin(2 * math.pi * i / n), d) for i in range(n + 1)]; o, f, g = ring(.205, 0), ring(.205, .05), ring(.183, .05); h = ring(.183, .03)
    shape([('black', [o[i], o[i + 1], f[i + 1], f[i]]) for i in range(n)] + [('black', [f[i], f[i + 1], g[i + 1], g[i]]) for i in range(n)] + [('black', [g[i], g[i + 1], h[i + 1], h[i]]) for i in range(n)], x, z, w, 1.72); clocks.append([*a(-.785, .031)[:2], 1.72, .184, math.radians(w)]); tell(0, x, z, .45, 1.45, 2.0)
    # 1 the calendar: January, up to the 37th
    a = by(1); x, z, w = a(.66, .0); shape(block('white', -.24, .24, -.36, .36, .0, .02) + [('month', [(-.235, -.34, .021), (.235, -.34, .021), (.235, .2, .021), (-.235, .2, .021)]), ('teal', [(-.235, .21, .021), (.235, .21, .021), (.235, .35, .021), (-.235, .35, .021)])] + block('black', -.05, .05, .34, .38, .0, .035), x, z, w, 1.5); tell(1, x, z, .5, 1.1, 1.9)
    # 2 the chair has gone into the wall, and there is another in the ceiling
    x, z, w = by(2)(-.93, .8); put('SchoolChair', x, z, w + 38, 0, 1, 0, 0); tell(2, x, z, .8, 0, 1); put('SchoolChair', by(2)(.55, 1.5)[0], by(2)(.55, 1.5)[1], w + 200, 2.92, 1, 180, 0)
    # 3 two telephones, connected to each other
    a = by(3); x, z, w = a(.56, .34); X, Z, _ = a(.84, .72); put('Telephone', x, z, w + 100, 0, 1.25); put('Telephone', X, Z, w - 40, 0, 1.25); cord = [(x, z), (x + (X - x) * .2 + .08, z + (Z - z) * .3), (x + (X - x) * .55 - .12, z + (Z - z) * .5), (x + (X - x) * .8 + .06, z + (Z - z) * .85), (X, Z)]
    for (p, q), (r, t) in zip(cord, cord[1:]): L = math.hypot(r - p, t - q); shape(block('black', -L / 2, L / 2, .0, .012, -.007, .007), (p + r) / 2, (q + t) / 2, math.degrees(math.atan2(-(t - q), r - p)))
    tell(3, x, z, .6, 0, .4)
    # 4 a pencil with a rubber on both ends, taller than you'd like
    x, z, w = by(4)(.78, .2); q = tube('yellow', .052, .2, 1.5, 6) + sum((tube('metal', .054, a_, b_, 10) for a_, b_ in ((.08, .2), (1.5, 1.62))), []) + sum((tube('pink', .048, a_, b_, 10) for a_, b_ in ((.0, .08), (1.62, 1.70))), []); shape(lean(up(q), 9), x, z, w); tell(4, x, z, .4, 0, 1.75)
    # 5 books: one has been taken out, and the ones above haven't noticed
    x, z, w = by(5)(.74, .32); y, q = 0., []
    for i, (m, h) in enumerate(zip(('cover1', 'cover4', 'cover2', 'cover3', 'cover1', None, 'cover2', 'cover4', 'cover3', 'cover1'), (.09, .07, .11, .06, .1, .1, .08, .1, .07, .06))):
        t = math.radians((i * 47) % 23 - 11)
        if m: b = block(m, -.17, .17, y, y + .008, -.12, .12) + block(m, -.17, .17, y + h - .008, y + h, -.12, .12) + block(m, -.17, -.162, y, y + h, -.12, .12) + block('pages', -.16, .16, y + .008, y + h - .008, -.112, .112); q += [(k, [(u * math.cos(t) - v * math.sin(t), o, u * math.sin(t) + v * math.cos(t)) for u, o, v in c]) for k, c in b]
        y += h
    shape(q, x, z, w + 12); tell(5, x, z, .5, 0, 1)
    # 6 a set, left on
    x, z, w = by(6)(-.68, .42); put('SideTableCube', x, z, w, 0, .9); put('ON_CRT_Monitor', x, z, w - 90 + 12, .45, 1.25); put('VHSTapes', x + .1, z + .1, w + 30, 0); tell(6, x, z, .7, 0, 1)
    # 7 four tins of paint, all the same colour
    a = by(7)
    for sd, o, y in ((.62, .24, 0), (.86, .28, 0), (.74, .46, 0), (.74, .30, .25)): x, z, w = a(sd, o); shape(up(tube('metal', .1, 0, .235, 14, 0, 0, 'teal')) + up(tube('ivory', .1012, .05, .18, 14)), x, z, w + y * 90, y)
    tell(7, *a(.74, .3)[:2], .6, 0, .55)
    # 8 the ten of circles
    x, z, w = by(8)(-.66, .30); tile(9, x, .03, z, w + 14, .72, 0, 6); tell(8, x, z, .7, 0, .8)
    # over the top of the stairs: a hatch
    shape(block('hazard', -.52, .52, -.03, -.012, -.52, .52) + block('oak', -.44, .44, -.05, -.03, -.44, .44) + block('steel', -.1, .1, -.085, -.05, -.36, -.33), 33.42, 28.6, 0, 2.6); gates.append([33.2, 28.6, 'stairs', 1.7, 2.6, 46.1, 72, -90, '', 'up', '', 0, 0])
    # none of it agrees how big a person is
    put('SchoolChair', 31.0, 23.2, 0, 0, 3.4, 0, 0, False); put('SchoolChair', 32.6, 30.7, 40, 2.6, 1, 180, 0); put('Office_Chair', 30.1, 29.1, 200, 0, .28); put('TypistChair_abandoned', 25.2, 39.3, 200, 0, 1.35)
    # and what every building has: sockets, switches, a detector hanging by its wires, a light that has come down, a tile on the floor
    for x, z, w in ((28.02, 31.4, 90), (33.88, 32.9, -90), (29.2, 24.02 + 4, 0), (24.6, 22.02, 0), (35.2, 30.02, 0)): put('WallOutlet', x, z, w, .3, 1.15, 0, 0, False)
    put('WallLightSwitch', 33.88, 32.4, -90, 1.2, 1.25, 0, 0, False); put('CeilSmokeDetector_abandoned', 28.8, 30.4, 20, 2.37, 1, 0, 0, False); put('CeilTroffer2x4_abandoned', 28.9, 33.1, 4, 1.92, 1, 0, 0, False); put('CeilTile600_dirty', 32.9, 31.4, 24, .004, 1, 0, 0, False); put('CeilTile600_dirty', 45.1, 39.4, 60, .004, 1, 0, 0, False)
    put('SM_Ventilation_001', 34.9, 31.0, 0, 2.585, 1, 0, 0, False); put('Wall_CCTV_Camera', 28.12, 33.7, 0, 2.15, 1, 0, 0, False)


def furnish():
    beginning()
    # past the last doors: somebody was moving out, or in
    put('Box_1', 41.2, 30.6, 14); put('Box_5', 41.3, 30.65, 50, .3); put('Damaged_Box_3', 42.6, 31.7, 80); put('Cardboard_Pile', 43.4, 30.4, 20); put('WetFloorSign', 44.5, 29.3, 30); put('TypistChair_abandoned', 45.35, 36.6, 140); put('WireWastebasket', 44.35, 38.4, 0)
    put('Filing_Cabinet', 45.7, 22.6, 90); put('FilingCabinet2Drawer', 45.6, 21.9, -90, 0, 1, 0, 0); put('Trash_Can', 44.3, 24.4); put('Crumpled_Paper', 44.7, 24.6, 0, 0, 1, 0, 0, False); put('CeilTile600_dirty', 45.5, 43.2, 12, .004, 1, 0, 0, False); put('CeilTile600_dirty', 45.44, 43.26, 31, .02, 1, 0, 0, False)
    # the heap
    for a in (('Office_Table', 50.2, 12.2, 20, 0, 1.25), ('SM_Closet_Type_1_001', 48.4, 11.4, 84, 0, 1), ('shelf.display-oak', 51.9, 12.9, -72, 0, 1.25), ('sofa.three-seat', 50.1, 13.5, 6, .34, 1, -58, 0), ('chair.arm-classic', 49.4, 14.6, 200, .21, 1.1, 0, 28), ('SM_Closet_Type_3_001', 51.2, 10.9, 12, 0, 1),
              ('cabinet.wood-modern', 49.8, 11.6, 32, 1.1, 1, 0, 9), ('chair.lounge-midcentury', 50.9, 12.4, 120, 1.55, 1, 24, 40), ('SM_Rack_Type_1_001', 48.9, 12.9, 60, .3, 1, 16, 0), ('chair.dining', 50.2, 12.0, 250, 1.75, 1, 170, 14), ('chair.dining', 48.6, 14.4, 30, 0, 1), ('SM_CRT_Monitor_001', 51.5, 11.7, 200, 1.98, 1.2, 0, 14),
              ('SchoolChair', 51.9, 14.4, 160, .33, 1, 84, 0), ('table.side-tall', 49.0, 13.8, 0, .55, 1, 65, 20), ('stool.bar-metal', 50.7, 13.1, 40, 1.35, 1, 118, 0), ('Broken_Office_Chair_1', 49.6, 12.6, 80, 2.0, 1, 30, 150), ('table.side-low', 52.6, 11.9, 20, 0, 1), ('ottoman.round', 47.6, 13.0, 10, 0, 1), ('SM_Nightstand_001', 47.5, 12.1, 70, 0, 1),
              ('chair.arm-modern', 53.4, 13.6, -60, 0, 1), ('light.pendant-industrial', 50.6, 11.8, 0, 1.9, 1.1, 160, 0), ('sofa.two-seat', 45.2, 8.3, 15, 0, 1), ('plant.floor-tall', 56.6, 7.6, 0, 0, 1.2), ('SM_Visitor_Chair_001', 54.9, 15.9, 220), ('table.coffee-round', 46.2, 15.8, 0, 0, 1), ('decor.vase-brass', 46.2, 15.8, 0, .49, 1), ('Damaged_Box_1', 55.6, 9.4, 30), ('SM_Sofa_001', 55.2, 7.6, 184, 0, .9),
              ('SM_Closet_Type_2_001', 52.0, 13.9, 150, .1, 1.15, 0, -62), ('Office_Table', 48.0, 13.6, 100, .9, 1.1, 78, 0), ('sofa.two-seat', 51.0, 12.0, 70, 1.25, 1.05, 12, 34), ('SM_Table_Type_1_001', 49.6, 12.9, 24, 1.5, 1, -28, 12), ('SM_Closet_Type_1_001', 50.6, 12.7, 200, 1.3, .95, 48, 0), ('chair.arm-classic', 50.0, 12.2, 300, 2.35, 1, 160, 20),
              ('SM_Office_Chair_001', 49.0, 11.6, 60, 2.0, 1, 60, 70), ('SM_CRT_Monitor_001', 49.7, 13.4, 20, 1.95, 1.3, 20, 0), ('bench.painted', 51.7, 12.4, 110, 1.9, 1, 100, 0), ('chair.dining', 50.9, 11.5, 15, 2.5, 1, 32, 200), ('SchoolChair', 49.3, 12.3, 220, 2.45, 1, 110, 30), ('table.coffee-rect', 52.8, 13.0, 80, .3, 1.1, 0, 70),
              ('ottoman.round', 51.6, 14.9, 35, .47, 1.1, 0, 90), ('Filing_Cabinet', 48.7, 10.6, 25, 0, 1.1), ('SM_Locker_001', 52.6, 10.8, 130, .15, 1, 0, 82), ('light.pendant-modern', 51.2, 12.6, 0, 2.2, 1.4, 150, 20), ('Damaged_Box_5', 47.8, 14.8, 30, 0, 1.4), ('Box_1', 53.6, 11.2, 60, 0, 1.5), ('shelf.steel-modern', 49.4, 10.5, 184, 0, .9, 0, 0), ('stool.bar-metal', 48.2, 12.0, 0, 1.9, 1, 60, 60), ('decor.pillows', 50.5, 15.1, 0), ('Half_Mannequin', 50.3, 11.9, 130, 2.0, 1, 24, 0)):
        n, x, z, yaw, y, *r = a if len(a) > 4 else (*a, 0); s, pi, ro = (list(r) + [1, 0, 0][len(r):])[:3]; put(n, x, z, yaw, y, s, pi, ro, False)
    solids.append((47.0, 10.0, 53.6, 15.2)); solids.extend([(44.1, 7.7, 46.3, 8.9), (53.6, 6.6, 56.9, 8.5)])
    # the telephone poles
    for x, z, t, l, u, s in ((21.2, 9.4, 4.0, 3, 20, (('lost1', 1.25),)), (24.6, 11.6, 4.1, -5, -15, (('lost2', 1.3),)), (27.6, 14.4, 4.0, 9, 10, (('lost1', 1.1),)), (30.2, 9.0, 4.2, 16, 40, ()), (31.8, 13.2, 3.9, 24, 60, (('lost1', .8),)), (20.4, 15.6, 3.6, 38, 200, ()), (26.4, 7.6, 4.2, -2, 0, (('lost1', 1.4),))): pole(x, z, t, l, u, s)
    put('Telephone', 33.2, 16.9, 200, .5); put('SideTableCube', 33.2, 16.9, 0); put('Standing_Mannequin', 19.2, 7.0, 135, 0, 1) if False else None
    # a waiting room
    for i in range(4): put('SchoolChair', 40.5, 38.7 + i * .85 - (0 if i < 2 else 0), 90 if i != 2 else -90, 0, 1, 0, 0, False) if i < 2 else put('SchoolChair', 42.6 + (i - 2) * .8, 41.6, 180, 0, 1, 0, 0, False)
    put('SM_Water_Cooler_001', 41.4, 41.65, 0); put('table.side-low', 43.7, 38.3, 0); put('plant.table', 43.7, 38.3, 0, .55); put('CeilTroffer2x4_abandoned', 40.5, 40.9, 90, 1.92, 1, 0, 0, False)
    # offices
    for x, z, yaw in ((50.6, 24.6, 0), (54.0, 24.6, 0), (50.6, 28.9, 180), (54.0, 28.9, 180), (58.6, 31.6, 90)):      # a desk, and what is on it: along it, and towards whoever sits there
        t = math.radians(yaw); on = lambda a, b: (x + a * math.cos(t) + b * math.sin(t), z - a * math.sin(t) + b * math.cos(t))
        put('Office_Table', x, z, yaw + 90); x != 58.6 and put('CRT_Monitor' if x != 54.0 else 'ON_CRT_Monitor', *on(-.3, -.1), yaw - 90 + random.randint(-14, 14), .9, 1.25); put('Keyboard', *on(-.2, .24), yaw + 90, .9, .55, 0, 0, False); put('Office_Chair', *on(.1, 1.0), random.randint(0, 360))
        put('Stack_Of_Paper', *on(.62, .05), yaw + random.randint(-30, 30), .9, 1, 0, 0, False)
    for x, z, yaw in ((52.3, 24.6, 0), (52.3, 28.9, 0), (55.8, 24.6, 0), (55.8, 28.9, 0)): put('Vertical_Office_Partition', x, z, yaw)
    put('Broken_Office_Table', 60.4, 24.2, 100); put('Broken_CRT_Monitor', 60.1, 24.4, 190, .62, 1, 0, 24); put('Broken_Office_Chair_2', 59.0, 25.6, 60, .32, 1, 90, 0)
    for i in range(5): put('SM_Locker_001', 48.55, 31.2 + i * .57, 180); put('SM_Locker_Door_001', 48.80, 31.2 + i * .57, 180 if i != 2 else 236, .02)
    put('Water_Cooler', 61.5, 28.4, 180); put('Printer', 57.6, 35.3, 30, .75); put('SM_Table_Type_1_001', 57.4, 35.3, 90); put('SM_Standing_Printer_001', 60.0, 35.2, 90); put('SM_Whiteboard_001', 53.6, 22.12, 90, 1.0, 1.2, 0, 0, False); put('SM_Water_Cooler_001', 48.6, 35.4, 0)
    put('Quadro_CCTV_Monitor', 58.45, 31.75, 180, .9); put('Alarm_Button', 58.85, 31.15, 0, .9, 1.3, 0, 0, False); put('Wall_CCTV_Camera', 61.8, 22.4, 200, 2.2, 1, 0, 0, False); put('SM_Safe_001', 61.4, 33.0, 180); put('Filing_Cabinet', 56.4, 22.4, -90); put('Filing_Cabinet', 56.9, 22.4, -90); put('SM_ArchiveBox_001', 56.6, 22.4, 80, 1.0); put('VHSTapes', 57.0, 35.5, 20, .75); put('VCR_dirty', 56.85, 35.1, 200, .75)
    for i, (x, z) in enumerate(((50.5, 34.8), (51.0, 34.6), (50.7, 34.75), (52.0, 35.2), (54.6, 34.9))): put(('Box_1', 'Box_5', 'Damaged_Box_1', 'Damaged_Box_5', 'Box_3')[i], x, z, i * 37, .3 if i == 2 else 0)
    put('TypistChair_clean', 59.4, 32.6, 250); put('plant.floor-02', 61.3, 35.4, 0, 0, 1.2, 0, 0, False); put('WireWastebasket', 53.0, 25.6)
    # tiles
    put('WetFloorSign', 58.9, 40.2, 60); put('plant.table', 49.0, 38.7, 0, 0, 1.4); put('bench.painted', 49.0, 42.0, 90)
    # the yard
    picnic(6.0, 29.0, 8); picnic(11.6, 33.6, -24); picnic(5.2, 37.4, 74)
    for x, z, m, yaw in ((3.4, 24.03, 'door', 0), (5.6, 24.03, 'window', 0), (8.6, 24.03, 'door', 0), (10.8, 24.03, 'window', 0), (2.03, 27.4, 'window', 90), (2.03, 30, 'door', 90), (2.03, 33.4, 'window', 90), (2.03, 36, 'door', 90), (2.03, 39, 'window', 90), (15.97, 27, 'window', -90), (15.97, 33, 'window', -90), (15.97, 35.4, 'door', -90), (15.97, 38.6, 'window', -90)):
        w, y0, y1 = (1.05, 0, 2.15) if m == 'door' else (1.7, .9, 2.05); shape([(m, [(-w / 2, y0, 0), (w / 2, y0, 0), (w / 2, y1, 0), (-w / 2, y1, 0)])], x, z, yaw)
    for x0, x1, z, yaw, L in ((2, 16, 24, 0, 14),): shape([('shingle', [(-L / 2 + i * 2, 2.55, 1.5), (-L / 2 + i * 2 + 2, 2.55, 1.5), (-L / 2 + i * 2 + 2, 3.15, 0), (-L / 2 + i * 2, 3.15, 0)]) for i in range(7)], 9, 24, 0)
    shape([('shingle', [(-9 + i * 2, 2.55, 1.5), (-9 + i * 2 + 2, 2.55, 1.5), (-9 + i * 2 + 2, 3.15, 0), (-9 + i * 2, 3.15, 0)]) for i in range(9)], 2, 33, 90)
    for i, (x, z, yaw) in enumerate(((4.4, 25.2, 170), (7.3, 25.1, 200), (3.2, 31.6, 80), (3.3, 34.8, 100), (13.6, 28.2, 240), (14.4, 37.0, 280), (9.0, 38.6, 20))): put('SchoolChair', x, z, yaw)
    for x, z, n in ((14.6, 25.4, 'plant.floor-tall'), (3.1, 41.0, 'plant.floor-tall'), (14.8, 40.6, 'plant.floor-02'), (8.8, 31.2, 'planter.box-long'), (12.6, 38.6, 'planter.box-low')): put(n, x, z, 20, 0, 1.6 if 'plant.' in n else 1.3)
    # the street
    for i, (x, col, k) in enumerate(((14.2, 'blue', 'garage'), (20.6, 'red', 'door'), (27.0, 'cream', 'long'), (33.4, 'blue', 'door'), (39.6, 'red', 'garage'), (50.6, 'cream', 'garage'))): house(x, 49.7, 0, col, k); (fence(x - 2.7, x - .6, 50.9), fence(x + .9, x + 2.7, 50.9)) if k == 'door' else None
    for i, (x, col, k) in enumerate(((11.8, 'red', 'long'), (18.2, 'cream', 'door'), (24.6, 'blue', 'garage'), (31.0, 'red', 'door'), (37.4, 'cream', 'garage'), (43.8, 'blue', 'long'), (50.4, 'red', 'door'))): house(x, 56.3, 180, col, k); (fence(x - 2.7, x - .9, 55.1), fence(x + .6, x + 2.7, 55.1)) if k == 'door' else None
    for x, z, yaw in ((17.4, 51.1, 0), (30.2, 51.1, 0), (21.6, 54.9, 180), (47.2, 54.9, 180)): mailbox(x, z, yaw)
    for x in range(9, 56, 2): shape([('yellow', [(-.9, .008, .16), (.9, .008, .16), (.9, .008, .08), (-.9, .008, .08)]), ('yellow', [(-.9, .008, -.08), (.9, .008, -.08), (.9, .008, -.16), (-.9, .008, -.16)])], x + .0, 53, 0)
    for x in range(9, 56, 2): shape([('grey', [(-1, .012, .55), (1, .012, .55), (1, .012, -.55), (-1, .012, -.55)])], x, 51.4, 0); shape([('grey', [(-1, .012, .55), (1, .012, .55), (1, .012, -.55), (-1, .012, -.55)])], x, 54.6, 0)
    a = [(math.cos(math.radians(22.5 + 45 * i)) * .36, 2.2 + math.sin(math.radians(22.5 + 45 * i)) * .36) for i in range(8)]
    shape(block('metal', -.03, .03, 0, 2.5, -.03, .03) + [('red', [(a[i][0], a[i][1], .04), (a[i + 1][0], a[i + 1][1], .04), (a[i + 2][0], a[i + 2][1], .04), (a[(i + 3) % 8][0], a[(i + 3) % 8][1], .04)]) for i in (0, 4)] + [('red', [(a[3][0], a[3][1], .04), (a[4][0], a[4][1], .04), (a[7][0], a[7][1], .04), (a[0][0], a[0][1], .04)])], 11.2, 51.2, 90)
    for x, z in ((23.4, 50.8), (36.4, 50.8), (28.0, 55.2), (41.0, 55.2)):
        q = [('leaf', [(math.cos(t) * -.55, 0, math.sin(t) * -.55), (math.cos(t) * .55, 0, math.sin(t) * .55), (math.cos(t) * .55, .95, math.sin(t) * .55), (math.cos(t) * -.55, .95, math.sin(t) * -.55)]) for t in (0, .8, 1.6, 2.4)]; shape(q, x, z); solids.append((x - .4, z - .4, x + .4, z + .4))
    put('Emergency_EXIT_Door', 55.7, 53, 180, 2.35, 2.2, 0, 0, False)


def flat(m, x, z, yaw, y, w, h, off=.012):          # a picture on a wall
    shape([(m, [(-w / 2, 0, off), (w / 2, 0, off), (w / 2, h, off), (-w / 2, h, off)])], x, z, yaw, y)


def lid(m, r, n=14): return [(m, [(0, 0, 0), (r * math.cos(2 * math.pi * i / n), r * math.sin(2 * math.pi * i / n), 0), (r * math.cos(2 * math.pi * (i + 1) / n), r * math.sin(2 * math.pi * (i + 1) / n), 0), (0, 0, 0)]) for i in range(n)]
def pot(m, r, y0, y1, n=14, cap=None, cx=0., cz=0.): return up(tube(m, r, y0, y1, n, cx, -cz, cap))      # a cylinder standing up


def parlour():
    """behind the wallpaper: a mahjong room somewhere in Hong Kong"""
    say = lambda x, y, z, r, t, *do: eggs.append([x, y, z, r, t, *do]); X, Z, Y = 29, 44.2, .79
    # the table: felt, a rim, a drawer each for the chips
    q = block('felt', -.5, .5, Y - .03, Y, -.5, .5) + block('oak', -.56, .56, Y - .05, Y + .012, .5, .56) + block('oak', -.56, .56, Y - .05, Y + .012, -.56, -.5) + block('oak', .5, .56, Y - .05, Y + .012, -.5, .5) + block('oak', -.56, -.5, Y - .05, Y + .012, -.5, .5) + block('oak', -.5, .5, Y - .16, Y - .05, -.5, .5)
    for a in (-1, 1):
        for b in (-1, 1): q += block('oak', a * .49 - .035, a * .49 + .035, 0, Y - .05, b * .49 - .035, b * .49 + .035)
    for t in range(4): a = math.radians(90 * t); q += [(m, [(u * math.cos(a) + d * math.sin(a), v, -u * math.sin(a) + d * math.cos(a)) for u, v, d in c]) for m, c in block('oak', -.17, .17, Y - .145, Y - .065, .50, .512) + block('gold', -.03, .03, Y - .112, Y - .098, .512, .524)]
    shape(q, X, Z); solids.append((X - .56, Z - .56, X + .56, Z + .56)); table(X, Z, Y)
    # what is round the edge of it: tea, an ashtray, chips, dice, whose turn it was to deal
    for dx, dz in ((.455, .455), (-.455, .455), (-.455, -.455)): shape(pot('porcelain', .030, 0, .058, 12, 'tea') + pot('porcelain', .044, 0, .006, 12), X + dx, Z + dz, 0, Y)
    shape(pot('steel', .042, 0, .022, 12, 'shadow') + block('lace', -.03, .022, .022, .029, -.004, .004) + block('orange', .022, .034, .022, .029, -.004, .004), X + .455, Z - .455, 30, Y)
    for i, (dx, dz, m, n) in enumerate(((.40, .39, 'redp', 5), (.365, .41, 'cover3', 3), (-.40, .38, 'yellow', 6), (-.39, -.41, 'cover2', 4), (.30, -.36, 'redp', 9), (.27, -.375, 'yellow', 7), (.335, -.375, 'cover2', 5))): shape(sum((pot(m if j % 2 else 'ivory', .0125, j * .004, j * .004 + .004, 10) for j in range(n)), []), X + dx, Z + dz, i * 40, Y)
    for dx, dz, a in ((.03, .015, 20), (-.03, .05, 64), (.055, .07, 41)): shape(block('ivory', -.009, .009, 0, .018, -.009, .009) + [('redp', [(-.004, .0184, .004), (.004, .0184, .004), (.004, .0184, -.004), (-.004, .0184, -.004)])], X + dx, Z + dz, a, Y + (.024 if dx > 0 else .0))
    shape(pot('gold', .024, 0, .010, 14, 'redp'), X - .36, Z - .30, 0, Y)
    # red plastic stools; one of them went over
    def stool(x, z, yaw, over=0):
        q = block('redp', -.15, .15, .42, .45, -.15, .15) + block('redp', -.135, .135, .36, .42, -.135, .135)
        for a in (-1, 1):
            for b in (-1, 1): q += [(m, [(u + a * .035 * (1 - v / .36), v, w + b * .035 * (1 - v / .36)) for u, v, w in c]) for m, c in block('redp', a * .125 - .022, a * .125 + .022, 0, .36, b * .125 - .022, b * .125 + .022)]
        shape(q if not over else [(m, [(u, w + .16, -v + .2) for u, v, w in c]) for m, c in q], x, z, yaw)
    stool(X + .92, Z + .05, 8); stool(X - .95, Z - .1, -12); stool(X + .1, Z + 1.0, 4); stool(X - .75, Z + 1.15, 60, 1)
    # neon indoors, the paper either side, luck the right way up, for once
    shape(block('black', -.36, .36, 0, 1.75, -.05, 0) + [('neon', [(-.35, .01, .004), (.35, .01, .004), (.35, 1.74, .004), (-.35, 1.74, .004)])], 24.06, 43.95, 90, .52)
    flat('coupR', 28.05, 45.98, 180, .75, .30, 1.32); flat('coupL', 29.95, 45.98, 180, .75, .30, 1.32); a = .33; shape([('fu', [(0, -a * 1.414, .014), (a * 1.414, 0, .014), (0, a * 1.414, .014), (-a * 1.414, 0, .014)])], 29, 45.98, 180, 1.45)
    flat('tung', 24.02, 45.1, 90, 1.05, .42, .57); flat('rules', 26.2, 45.98, 180, .85, .62, .9)
    shape(block('oak', -.62, .62, 0, .84, -.0, .04) + [('harbour', [(-.57, .05, .044), (.57, .05, .044), (.57, .79, .044), (-.57, .79, .044)])], 31.6, 45.98, 180, 1.0)
    # the god of the ground, who wants oranges
    q = block('redp', -.30, .30, 0, .62, -.17, .17); q[0] = ('shrine', q[0][1]); q += block('gold', -.32, .32, .62, .65, -.19, .19) + block('redp', -.26, .26, 0, .05, .17, .42)
    for dx in (-.17, .17): q += pot('redp', .028, .05, .15, 10, None, dx, .26) + pot('gold', .02, .15, .185, 8, None, dx, .26)
    q += pot('gold', .05, .05, .12, 12, 'shadow', 0, .28)
    for dx, dz in ((-.012, .28), (.012, .27), (0, .295)): q += block('redp', dx - .002, dx + .002, .12, .27, dz - .002, dz + .002)
    for dx, dz, y in ((-.075, .37, .0), (-.03, .385, 0), (-.052, .375, .038), (.06, .37, 0), (.105, .38, 0)): q += [(m, [(u * .024 + dx, v * .022 + .072 + y, w * .024 + dz) for u, v, w in c]) for m, c in block('orange', -.8, .8, -1, 1, -1, 1) + block('orange', -1, 1, -.7, .7, -.8, .8)]
    shape(q, 33.36, 45.74, 180); solids.append((33.0, 45.3, 34, 46))
    # a shelf: a tram and a minibus, tins, bowls, the tile that isn't in the set
    q = []
    for y in (.02, .5, .98, 1.46): q += block('oak', -.85, .85, y, y + .03, -.17, .17)
    for a in (-.85, .82): q += block('oak', a, a + .03, 0, 1.49, -.17, .17)
    shape(q, 33.8, 43.5, -90); solids.append((33.6, 42.6, 34, 44.4)); at_ = lambda k, d=0.: (33.8 - d, 43.5 + k)
    def bus(m, w, h, d, topm, x, z, y, yaw): q = block(topm, -w / 2, w / 2, .0, h, -d / 2, d / 2); q[0] = (m, q[0][1]); q[1] = (m, q[1][1]); shape(q, x, z, yaw, y)
    bus('tram', .46, .33, .12, 'cover3', *at_(-.42), 1.01, -82); bus('minibus', .40, .21, .15, 'redp', *at_(.30), 1.01, -98)
    for i, (k, m, c, h) in enumerate(((-.62, 'redp', 'gold', .16), (-.44, 'gold', 'redp', .13), (-.28, 'cover3', 'gold', .19), (.52, 'redp', 'gold', .12), (.66, 'cover2', 'steel', .2))): shape(pot(m, .062, 0, h, 14, c) + pot(c, .064, h * .8, h * .84, 14), *at_(k, .02), 0, .53)
    for i in range(5): shape(pot('porcelain', .062 - .001 * i, i * .022, i * .022 + .02, 14), *at_(.12, .02), 0, .53)
    tile(9, *(lambda p: (p[0], 1.49, p[1]))(at_(.02, .03)), -84, .17, 0, 0); bus('minibus', .40, .21, .15, 'redp', *at_(-.5), 1.49, -86); shape(pot('gold', .05, 0, .02, 12) + pot('redp', .035, .02, .14, 12, 'gold'), *at_(.55, .02), 0, 1.49)
    for i in range(4): shape(block('redp', -.045, .045, 0, .004, -.08, .08) + block('gold', -.015, .015, .004, .005, -.02, .02), *at_(-.1 + i * .02, .04), i * 23, .531 + i * .005)
    # tea and dim sum, still warm
    shape(block('steel', -.42, .42, .70, .72, -.28, .28) + sum((block('steel', a - .015, a + .015, 0, .70, b - .015, b + .015) for a in (-.4, .4) for b in (-.26, .26)), []) + block('steel', -.42, .42, .25, .27, -.28, .28), 24.75, 42.6, 90); solids.append((24.4, 42.1, 25.1, 43.1))
    for (x, z), n in (((24.72, 42.36), 4), ((24.82, 42.68), 2), ((24.58, 42.86), 1)):
        q = []
        for i in range(n): q += pot('cane', .115, i * .062, i * .062 + .056, 16, 'lace')
        if n > 2: q += pot('cane', .118, n * .062, n * .062 + .022, 16) + pot('cane', .02, n * .062 + .022, n * .062 + .045, 8)
        else:
            for t in range(4): u, v = .055 * math.cos(t * 1.57 + .5), .055 * math.sin(t * 1.57 + .5); q += [(m, [(a + u, b + n * .062 - .006, c_ + v) for a, b, c_ in c]) for m, c in block('porcelain', -.024, .024, 0, .026, -.018, .018) + block('orange', -.01, .01, .026, .030, -.006, .006)]
        shape(q, x, z, n * 21, .72)
    shape(pot('porcelain', .07, 0, .10, 14) + pot('porcelain', .05, .10, .125, 12) + pot('gold', .012, .125, .145, 8) + block('porcelain', .06, .13, .055, .075, -.01, .01) + block('porcelain', -.115, -.10, .02, .09, -.008, .008), 24.92, 42.98, 40, .72)
    shape(pot('redp', .06, 0, .27, 14) + pot('steel', .05, .27, .33, 12) + pot('gold', .061, .05, .06, 14) + pot('gold', .061, .21, .22, 14), 24.6, 42.22, 0, .72)
    # somebody's bird
    q = pot('oak', .15, 0, .02, 16) + pot('oak', .012, .41, .46, 8)
    for i in range(16): a = i * math.pi / 8; x, z = .143 * math.cos(a), .143 * math.sin(a); q += block('cane', x - .003, x + .003, .02, .30, z - .003, z + .003) + [('cane', [(x - .003, .30, z), (x + .003, .30, z), (.004, .42, 0), (-.004, .42, 0)])]
    q += block('oak', -.12, .12, .13, .138, -.004, .004) + block('yellow', -.022, .03, .138, .178, -.017, .017) + block('yellow', .016, .044, .168, .196, -.013, .013) + block('orange', .044, .054, .178, .184, -.003, .003) + block('leaf', -.06, -.02, .150, .160, -.006, .006) + block('black', -.0015, .0015, .46, 1.0, -.0015, .0015)
    shape(q, 25.3, 45.3, 25, 1.55); put('Half_Mannequin', 33.3, 42.5, 215)
    say(29, .9, 44.2, .62, 'Somebody has just won, with all three dragons. One hundred and forty-four tiles, all accounted for. Sit down.', 'game'); say(24.1, 1.4, 43.95, .6, '麻雀館. The sign is on the inside. You are standing in the street.'); say(24.1, 1.35, 45.1, .3, 'The 32nd of December. Good for: mahjong. Avoid: going back to school.'); say(33.4, .35, 45.6, .35, 'You leave an orange. There was already one orange too many.')
    say(33.7, 1.15, 43.1, .3, 'The tram goes to Shau Kei Wan. It has been going there since you came in.'); say(33.7, 1.6, 43.5, .16, 'The ten of circles, in case anybody asks.'); say(24.75, .95, 42.5, .4, 'Four baskets, all still steaming. You can’t remember ordering.'); say(25.3, 1.78, 45.3, .24, 'It is a very quiet bird. It has seen everybody’s hand.'); say(26.2, 1.3, 45.9, .4, 'What everything is worth. The last line has been left blank.'); say(31.6, 1.4, 45.9, .55, 'It isn’t a window. The boat has moved since you last looked.')


def gate(x, z, face, w, h, to, say='', key='', colour='red', up_=0, lean_=0): gates.append([round(x, 3), round(z, 3), face, w, h, *to, say, key, colour, up_, lean_])


def small(f, x, z, x0, z0, s, y=0.):
    """whatever f makes round x0, z0, again, smaller, somewhere else"""
    a, b = len(props), len(solids); f()
    for i in range(a, len(props)): n, X, Z, yaw, Y, k, *more = props[i]; props[i] = (n, x + (X - x0) * s, z + (Z - z0) * s, yaw, y + Y * s, k * s, *more)
    del solids[b:]


def city():
    """x 2 to 18, z 64 to 78: all of it, at about one to thirty"""
    r = random.Random(21); fac = ('facA', 'facB', 'facC', 'facD')
    def tower(x, z, w, d, h, m, top='metal'):
        q, n, y0 = [], max(1, round(h / .95)), 0
        for i in range(n):
            y1 = h * (i + 1) / n
            for (a, b), (c, e) in (((-w, d), (w, d)), ((w, d), (w, -d)), ((w, -d), (-w, -d)), ((-w, -d), (-w, d))): q.append((m, [(a / 2, y0, b / 2), (c / 2, y0, e / 2), (c / 2, y1, e / 2), (a / 2, y1, b / 2)]))
            y0 = y1
        q.append((top, [(-w / 2, h, d / 2), (w / 2, h, d / 2), (w / 2, h, -d / 2), (-w / 2, h, -d / 2)])); q += block('grey', -w * .3, -w * .05, h, h + .09, -d * .3, d * .1)
        if r.random() < .6: q += pot('cover4', .045, h, h + .11, 8, None, w * .22, d * .2)
        if r.random() < .4: q += block('black', w * .3, w * .3 + .008, h, h + r.uniform(.2, .5), -.004, .004)
        shape(q, x, z)
    def hang(m, x, z, yaw, y, w, h): shape(block('black', -.012, .012, 0, h, 0, w) + [(m, [(.014, 0, 0), (.014, 0, w), (.014, h, w), (.014, h, 0)][::-1]), (m, [(-.014, 0, 0), (-.014, 0, w), (-.014, h, w), (-.014, h, 0)])], x, z, yaw, y)
    for i in range(7):
        for j in range(6):
            x, z = 3.4 + i * 2.2, 66.9 + j * 2.0
            if (i, j) == (3, 3):                     # a square, with a school on it
                shape(block('pave', -.62, .62, 0, .03, -.55, .55) + block('cream', -.5, .5, .03, .36, -.42, -.12) + block('red', -.53, .53, .36, .41, -.45, -.09) + block('cream', -.1, .1, .36, .58, -.34, -.16) + block('ivory', -.05, .05, .44, .54, -.158, -.15), x, z); solids.append((x - .62, z - .55, x + .62, z + .55)); eggs.append([x, .3, z, .5, 'A school, about up to your knee. All the lights are on. You are late.']); continue
            k = 1 + 2.1 * math.exp(-((i - 3) ** 2 + (j - 3) ** 2) / 5); shape([('pave', c) for _, c in block('pave', -.62, .62, 0, .03, -.55, .55)], x, z); solids.append((x - .62, z - .55, x + .62, z + .55)); two = r.random() < .55
            for a, w in (((-.30, .52), (.30, .52)) if two else ((0, 1.1),)): h = r.uniform(.8, 1.7) * k * (1.0 if two else .8); tower(x + a, z + r.uniform(-.04, .04), w, r.uniform(.72, .96), h, fac[r.randrange(4)])
            if r.random() < .55: hang(('neon', 'neon2', 'neon3')[r.randrange(3)], x + r.uniform(-.3, .3), z + .47, 0, r.uniform(.35, .7), .20, r.uniform(.4, .55))
            if r.random() < .3: hang(('neon2', 'neon3')[r.randrange(2)], x + .55, z + r.uniform(-.2, .2), 90, r.uniform(.4, .6), .2, .42)
    # over the door you came in by, where you'd have to turn round to see it
    shape(block('metal', -.62, .62, 0, .84, .0, .04) + block('metal', -.5, -.46, -.5, 0, 0, .03) + block('metal', .46, .5, -.5, 0, 0, .03), 10, 64.0, 0, 3.9); notes.append(['C', 10, 3.94, 64.045, 0, 0, 1.06])
    def bus(m, w, h, d, topm, x, z, yaw): q = block(topm, -w / 2, w / 2, .0, h, -d / 2, d / 2); q[0] = (m, q[0][1]); q[1] = (m, q[1][1]); shape(q, x, z, yaw)
    bus('tram', .42, .30, .11, 'cover3', 10.0, 67.9, 0); bus('minibus', .27, .14, .1, 'redp', 7.3, 69.9, 0); bus('minibus', .27, .14, .1, 'redp', 14.4, 73.9, 180); bus('tram', .42, .30, .11, 'cover3', 4.5, 72, 90)
    for x, z in ((9.6, 65.4), (10.4, 65.2), (8.9, 65.8), (11.2, 65.7), (10.0, 74.0), (5.7, 71.9), (12.0, 69.9)): people.append([x, z, 0, .1])
    eggs.append([10.0, .15, 67.9, .3, 'It rings its bell at you. You are in the way of the whole city.'])


def living(i):
    """the same living room. i says how well it is remembered"""
    r = random.Random(40 + i); k = i / 8; x0, w = 2 + 6 * i, 6 if i == 8 else 4; cx = x0 + w / 2; hi = KIND[str(i)][0]
    j = lambda a: r.uniform(-a, a) * k * k; soft = lambda: melted.__setitem__(len(props) - 1, (max(0, k - .34) * 1.25, r.uniform(0, 6)))
    def thing(n, x, z, yaw, y=0., s=1.):
        up_ = i >= 4 and r.random() < k * .45; put(n, x + j(1.1), z + j(1.0), yaw + j(150), min(hi - .25, hi if up_ else y + max(0, j(.8))), s * (1 + j(.7)), 180 if up_ else j(70), j(60), False)
        if i > 2: soft()
    thing('sofa.two-seat', cx, 83.45, 180); thing('table.coffee-rect', cx, 82.2, 90); thing('SideTableCube', cx, 80.4, 0, 0, 1); thing('ON_CRT_Monitor', cx, 80.4, -90, .5 if i < 5 else .3, 1.2); thing('chair.arm-modern', x0 + .7, 83.2 if i % 2 == 0 else 81.0, 130 if i % 2 == 0 else 50); thing('plant.table', cx + .3, 82.2, 0, .385)
    if i < 7: shape([('quilt', [(-1.1, .008, .75), (1.1, .008, .75), (1.1, .008, -.75), (-1.1, .008, -.75)])], cx, 82.2, j(40)); 
    flat('window', x0 + .85, 80.02, 0, .95 - .06 * i, 1.0, 1.1); flat('harbour' if i % 2 == 0 else 'month', cx + 1.1, 80.02, j(4), 1.25 - j(.3), .8, .55)
    if i == 1: props.pop(); flat('window', cx + 1.1, 80.02, 0, 1.25, .8, .55)
    for n in range((0, 0, 0, 1, 3, 5, 7, 9, 16)[i]):
        a = ('SchoolChair', 'SideTableCube', 'table.side-low', 'SchoolChair', 'chair.dining')[r.randrange(5)]; put(a, x0 + r.uniform(.4, w - .4), 80.4 + r.uniform(0, 3.2) if i == 8 or n % 2 else (80.35, 83.65)[r.randrange(2)], r.uniform(0, 360), r.uniform(0, hi - .5) * (r.random() < k), r.uniform(.6, 1 + k), r.uniform(-180, 180) * k, r.uniform(-180, 180) * k, False); soft()
    if i >= 5:
        for n in range((i - 4) * 5): m = ('window', 'door', 'month', 'quilt', 'harbour', 'pages')[r.randrange(6)]; q = [(m, [(u * r.uniform(.5, 1.5), v * r.uniform(.5, 1.5), r.uniform(0, .25) * k) for u, v in ((-.4, 0), (.4, 0), (.4, .9), (-.4, .9))])]; sd = r.randrange(3); shape(q, *((x0 + r.uniform(.4, w - .4), 80.03, 0), (x0 + r.uniform(.4, w - .4), 83.97, 180), (x0 + r.uniform(.4, w - .4), 80.03, 0))[sd], r.uniform(0, hi - 1.1))
    solids.append((cx - .8, 83.1, cx + .8, 84))
    eggs.append([cx, .55, 80.5 if i < 6 else 82.2, .5, ('Somebody’s living room. The kettle has just boiled.', 'The same living room. Weren’t those pictures the other way round?', 'The same living room. The chair is watching the television.', 'The living room. It is a bit warm in here.', 'The livingroom. The plant would like to come down now.', 'Theliving room. sit sit sit sit sit', 'a room (living)', 'rroom', 'l  v  ng')[i]])


def boot():
    """a boot, about a foot high"""
    ring = lambda y, x0, x1, w: [((x0 + x1) / 2 + (x1 - x0) / 2 * math.copysign(abs(math.cos(t)) ** .8, math.cos(t)), y, w * math.copysign(abs(math.sin(t)) ** .8, math.sin(t)) * (1 if math.cos(t) > -.2 else .86)) for t in (2 * math.pi * i / 16 for i in range(16))]
    def loft(m, rs): return [(m, [a[i], a[(i + 1) % 16], b[(i + 1) % 16], b[i]][::-1]) for a, b in zip(rs, rs[1:]) for i in range(16)]
    q = loft('sole', [ring(0, -.075, .215, .052), ring(.028, -.08, .222, .056), ring(.034, -.076, .218, .053)]) + block('sole', -.07, .0, -.022, .0, -.045, .045)
    q += loft('boot', [ring(.034, -.072, .212, .050), ring(.062, -.074, .214, .052), ring(.085, -.074, .196, .050), ring(.104, -.073, .150, .046), ring(.130, -.072, .098, .042), ring(.165, -.070, .070, .040), ring(.22, -.074, .066, .043), ring(.29, -.080, .070, .047), ring(.325, -.082, .072, .048)]) + loft('sole', [ring(.325, -.084, .074, .050), ring(.337, -.084, .074, .050)])
    t = ring(.331, -.078, .068, .044); q += [('black', [t[0], t[n + 1], t[n], t[0]]) for n in range(1, 15)]
    for i in range(6): y = .125 + i * .034; x = (.106, .083, .073, .069, .068, .069)[i]; q += [(m, [(a, b + (c_ * (.22 if i % 2 else -.22)), c_) for a, b, c_ in c]) for m, c in block('lace', x - .004, x + .006, y - .004, y + .004, -.026, .026)]
    return q


def interiors():
    E = lambda x, y, z, r, t, *do: eggs.append([x, y, z, r, t, *do])
    # ── thirteen front doors. Every one of them opens ──
    room = lambda x, z: (x + .8, z)                  # the way back out is on the left as you come in
    homes = [('n', 14.2, 'garage', None), ('n', 20.6, 'door', 'living'), ('n', 27.0, 'long', (20, 64)), ('n', 33.4, 'door', (26, 64)), ('n', 39.6, 'garage', (32, 64)), ('n', 50.6, 'garage', (38, 64)), ('s', 11.8, 'long', (44, 64)), ('s', 18.2, 'door', (50, 64)), ('s', 24.6, 'garage', (56, 64)), ('s', 31.0, 'door', (20, 70)), ('s', 37.4, 'garage', (26, 70)), ('s', 43.8, 'long', (32, 70)), ('s', 50.4, 'door', (38, 70))]
    for face, x, k, r in homes:
        s = 1 if face == 'n' else -1; dx = x + (0 if k == 'door' else 1.575 * s); dz = 49.735 if s > 0 else 56.265; out = (dx, dz + 1.05 * s, 180 if s > 0 else 0)
        if r == 'living': gate(dx, dz, face, .95, 2.12, (3.1, 82.3, -90)); gate(2, 82.3, 'w', .9, 2.04, out)
        elif r is None: gate(dx, dz, face, .95, 2.12, (10, 65.0, 180)); gate(10, 64, 'n', .95, 2.1, out)
        else: gate(dx, dz, face, .95, 2.12, (r[0] + .8, r[1] + 1.05, 180 if r != (38, 70) else 200)); gate(r[0] + .8, r[1], 'n', .9 if r != (38, 70) else .62, 2.04 if r != (38, 70) else 1.16, out)
    city(); [living(i) for i in range(9)]
    # the end of the living rooms
    gate(56, 83.1, 'e', .8, 1.9, (31.05, 32.2, 0), 'It was the front door the whole time.', '', 'plain', .16, 9); notes.append(['B', 55.97, 1.72, 82.28, -90, 0, .36]); people.insert(0, [47.4, 80.9, 200]); people.insert(0, [54.4, 81.0, 240])
    # (20, 64) dinner, for one side of the table
    shape(block('oak', -1.0, 1.0, .72, .76, -.42, .42) + sum((block('oak', a - .03, a + .03, 0, .72, b - .03, b + .03) for a in (-.92, .92) for b in (-.36, .36)), []), 22.4, 66.3); solids.append((21.4, 65.88, 23.4, 66.72))
    for i in range(4): put('chair.dining', 21.65 + i * .5, 67.05, 180, 0, 1, 0, 0, False); shape(pot('porcelain', .1, 0, .012, 16) + pot('teal' if i != 2 else 'black', .085, .012, .014, 16), 21.65 + i * .5, 66.5, 0, .76)
    shape(block('white', -.32, .32, 0, 1.75, -.3, .3) + block('grey', -.33, .33, 1.18, 1.2, -.3, .31) + block('steel', .22, .25, .7, 1.1, .3, .34) + block('steel', .22, .25, 1.28, 1.5, .3, .34), 23.6, 64.35); solids.append((23.2, 64, 24, 64.7)); flat('lost2', 23.5, 64.67, 0, 1.3, .22, .28, .012)
    shape(block('white', -.9, .9, 0, .86, -.28, .28) + block('steel', -.92, .92, .86, .9, -.3, .3) + block('shadow', -.3, .1, .9, .902, -.2, .2), 23.68, 67.02, -90); flat('window', 23.97, 66.3, -90, 1.15, 1.0, .95); E(22.4, .85, 66.4, .55, 'Dinner for four, on the same side. They were all looking at the wall.'); E(23.5, 1.35, 64.7, .3, 'On the fridge: MISSING, ten circles. In the fridge: a smaller fridge.')
    # (26, 64) a bed for somebody else
    shape(block('oak', -.52, .52, .0, .32, -1.55, 1.55) + block('oak', -.54, .54, 0, .95, -1.6, -1.55) + block('oak', -.54, .54, 0, .95, 1.55, 1.6) + block('white', -.48, .48, .32, .46, -1.5, 1.5) + block('quilt', -.5, .5, .44, .50, -.95, .95) + block('porcelain', -.32, .32, .46, .56, -1.45, -1.05) + block('porcelain', -.32, .32, .46, .56, 1.05, 1.45), 29.1, 66.2); solids.append((28.5, 64.6, 29.7, 67.8)); put('SM_Nightstand_001', 28.1, 64.5, 0, 0, 1, 0, 0, False); shape(block('grey', -.05, .05, 0, .02, -.05, .05) + pot('grey', .012, 0, .25, 8) + pot('lace', .1, .2, .36, 12), 28.1, 64.5, 0, .55); flat('window', 26.02, 66.3, 90, .95, 1.1, 1.1); flat('month', 27.4, 67.98, 180, 1.15, .36, .5); E(29.1, .55, 66.2, .7, 'A pillow at both ends. The middle is still warm.')
    # (32, 64) everybody's telephones
    for i in range(9): a = i * 2 * math.pi / 9; put('Telephone', 34.2 + 1.05 * math.sin(a), 66.3 + 1.05 * math.cos(a), math.degrees(a) + 180, 0, 1.2, 0, 0, False)
    put('SchoolChair', 34.2, 66.3, 20); E(34.2, .3, 66.9, .7, 'Nine telephones. They stop ringing when you come in.')
    # (38, 64) a home for lamps
    for i, (x, z, h, r, a) in enumerate(((39.7, 66.9, 1.5, .24, 0), (40.4, 66.2, .5, .13, 0), (41.3, 67.0, 2.1, .34, 0), (41.3, 65.4, 1.1, .2, 0), (40.6, 67.5, .8, .3, 0), (41.55, 66.2, .34, .09, 0), (39.0, 67.4, 1.9, .15, 0), (40.2, 65.1, .3, .16, 0), (38.7, 66.3, .9, .22, 0))):      # standing lamps, all sizes, all on
        n = 14; k = h * .74; c = [(math.cos(2 * math.pi * j / n), math.sin(2 * math.pi * j / n)) for j in range(n + 1)]
        shape(pot(('gold', 'oak', 'black')[i % 3], r * .55, 0, .025, 14) + pot(('gold', 'oak', 'black')[i % 3], .012 + r * .03, .02, h - .04, 8) + [('shade', [(r * c[j + 1][0], k, r * c[j + 1][1]), (r * c[j][0], k, r * c[j][1]), (r * .62 * c[j][0], h, r * .62 * c[j][1]), (r * .62 * c[j + 1][0], h, r * .62 * c[j + 1][1])]) for j in range(n)] + pot('shade', r * .6, h - .004, h - .001, 14), x, z)
        GLOWS.append(((x - r * .5, k - .01, z - r * .5), (x + r * .5, k - .01, z - r * .5), (x + r * .5, k - .01, z + r * .5), (x - r * .5, k - .01, z + r * .5), (1, .80, .48), 14))
    E(40.6, .7, 66.6, .8, 'A family of lamps. The small ones have to be in bed by nine.')
    # (44, 64) doors, for people who like doors
    for i, (x, z, yaw, y, w, h) in enumerate(((46.0, 67.98, 180, 0, .4, .86), (46.7, 67.98, 180, .9, .5, 1.05), (45.2, 67.98, 180, 1.6, .3, .6), (47.98, 64.8, -90, .4, .7, 1.4), (47.98, 66.0, -90, 1.7, .26, .52), (44.02, 66.9, 90, 1.2, .5, 1.05), (46.4, 64.02, 0, .1, .28, .55), (47.0, 64.02, 0, 1.1, .5, 1.0))): flat('door', x, z, yaw, y, w, h)
    gate(47.3, 68, 's', .66, 1.5, (9, 40.2, 0), 'You come out behind a motel.', '', 'plain'); gate(48, 67.1, 'e', .8, 1.9, (57, 30, 0), 'You come out in the office. Nobody looks up.', '', 'plain', 0, -4); gate(44, 65.6, 'w', .5, 1.0, (30.6, 15.6, 40), 'You come out under the telephone wires.', '', 'plain', .3, 3); E(46.0, 1.4, 67.9, .5, 'Most of them are only pictures of doors. Not all of them.')
    # (50, 64) gravity's other house
    h = 2.6
    for n, x, z, yaw, y in (('sofa.two-seat', 52.2, 67.4, 0, 0), ('table.coffee-rect', 52.2, 66.2, 90, 0), ('chair.arm-modern', 50.7, 66.6, 60, 0), ('SideTableCube', 53.4, 64.6, 0, 0), ('ON_CRT_Monitor', 53.4, 64.6, 0, .5), ('plant.table', 52.0, 66.2, 0, .385), ('SchoolChair', 53.3, 66.5, 100, 0)): put(n, x, z, yaw, h - y, 1, 180, 0, False)
    shape([('quilt', [(-1.1, h - .01, -.75), (1.1, h - .01, -.75), (1.1, h - .01, .75), (-1.1, h - .01, .75)])], 52.2, 66.3); shape([('window', [(.5, 0, .012), (-.5, 0, .012), (-.5, 1.1, .012), (.5, 1.1, .012)][::-1])], 53.97, 66.4, -90, .5); E(52.2, 2.1, 66.8, .7, 'You are on their ceiling. They are being very polite about it.'); E(52, .1, 66, .4, 'It is on. Mind your feet.')
    # (56, 64) the street, again
    shape(block('oak', -1.35, 1.35, .56, .6, -.62, .62) + sum((block('oak', a - .03, a + .03, 0, .56, b - .03, b + .03) for a in (-1.28, 1.28) for b in (-.55, .55)), []) + [('grey', [(-1.3, .604, .30), (1.3, .604, .30), (1.3, .604, -.30), (-1.3, .604, -.30)]), ('metal', [(-1.3, .607, .17), (1.3, .607, .17), (1.3, .607, -.17), (-1.3, .607, -.17)]), ('yellow', [(-1.3, .609, .008), (1.3, .609, .008), (1.3, .609, -.008), (-1.3, .609, -.008)])], 58.3, 66.3); solids.append((56.95, 65.66, 59.65, 66.94))
    for i, (x, col, k) in enumerate(((14.2, 'blue', 'garage'), (20.6, 'red', 'door'), (27.0, 'cream', 'long'))): small(lambda: house(x, 49.7, 0, col, k), 58.3, 66.3, 20.6, 53, .115, .6)
    for i, (x, col, k) in enumerate(((11.8, 'red', 'long'), (18.2, 'cream', 'door'), (24.6, 'blue', 'garage'), (31.0, 'red', 'door'))): small(lambda: house(x, 56.3, 180, col, k), 58.3, 66.3, 21.4, 53, .115, .6) if i < 3 else None
    people.insert(0, [58.0, 66.3, 180, .1, .61]); E(58.3, .8, 66.3, .6, 'It is the street outside. There is somebody very small in it, looking up.')
    # (20, 70) what time do you call this
    n = 20; ring = lambda r, d: [(r * math.cos(2 * math.pi * i / n), r * math.sin(2 * math.pi * i / n), d) for i in range(n + 1)]
    for x, z, yaw, y, R in ((21.9, 70, 0, 1.5, .26), (22.7, 70, 0, 1.9, .16), (23.3, 70, 0, 1.2, .34), (24, 70.9, -90, 1.6, .30), (24, 71.9, -90, 1.0, .2), (24, 72.8, -90, 1.7, .4), (23.2, 74, 180, 1.3, .24), (22.4, 74, 180, 1.8, .3), (21.5, 74, 180, 1.1, .42), (20, 73.1, 90, 1.5, .3), (20, 72.2, 90, 1.9, .18), (20, 71.6, 90, 1.1, .22)):
        o, f, g, k = ring(R, 0), ring(R, .04), ring(R * .9, .04), ring(R * .9, .02); shape([(('black', 'oak', 'gold')[int(R * 50) % 3], c) for i in range(n) for c in ([o[i], o[i + 1], f[i + 1], f[i]], [f[i], f[i + 1], g[i + 1], g[i]], [g[i], g[i + 1], k[i + 1], k[i]])], x, z, yaw, y); a = math.radians(yaw); clocks.append([x + .022 * math.sin(a), z + .022 * math.cos(a), y, R * .9, a])
    put('chair.arm-modern', 22, 72.2, 160, 0, 1, 0, 0, False); E(22, .6, 72.2, .5, 'Every clock is right. That’s how you know something is wrong.')
    # (26, 70) what's on
    for x, z, y, s, a in ((28.2, 73.3, 0, 1, 0), (29.0, 73.2, 0, 1, 14), (27.5, 73.1, 0, 1, -20), (28.6, 73.3, .5, 1, 5), (27.9, 73.25, .5, 1, -8), (28.25, 73.3, .95, 1, 2)): put('SideTableCube' if y == 0 else 'ON_CRT_Monitor', x, z, 180 if y == 0 else 90 + a, y if y else 0, 1.2 if y else 1, 0, 0, False)
    for x, z, a in ((29.4, 71.4, -50), (28.9, 70.6, -20), (29.2, 72.4, -75)): put('ON_CRT_Monitor', x, z, 90 - a + 10, 0, 1.2, 0, 0, False)
    put('SchoolChair', 27.6, 71.6, 200); E(28.3, 1.0, 73.2, .8, 'Six channels. You are on all of them, from behind.')
    # (32, 70) detention
    for i in range(6): put('SchoolChair', 33.2 + (i % 3) * .9, 72.1 + (i // 3) * 1.0, 0 if i != 4 else 180, 0, 1, 0, 0, False)
    put('SM_Whiteboard_001', 34.1, 70.12, 90, 1.0, 1.1, 0, 0, False); shape(block('oak', -.5, .5, .7, .74, -.28, .28) + block('oak', -.48, -.44, 0, .7, -.26, .26) + block('oak', .44, .48, 0, .7, -.26, .26), 34.1, 71.0); boards.append([['I will not leave the corridor.'] * 5 + ['I will not leave the'], 34.1, 1.1, 70.21, 0, 1.55, 1.0]); E(34.1, 1.5, 70.2, .7, 'I will not leave the corridor. I will not leave the corridor. I will not'); E(34.1, .5, 73.1, .4, 'One of them is facing you.')
    # (38, 70) a family of very small people
    for a in (('sofa.two-seat', 40.2, 73.5, 180), ('table.coffee-rect', 40.2, 72.9, 90), ('chair.arm-modern', 39.2, 73.2, 120), ('SideTableCube', 40.2, 72.2, 0), ('SchoolChair', 41.2, 73.0, 260)): put(*a, 0, .42, 0, 0, False)
    put('ON_CRT_Monitor', 40.2, 72.2, -90, .2, .5, 0, 0, False); shape([('quilt', [(-.5, .006, .4), (.5, .006, .4), (.5, .006, -.4), (-.5, .006, -.4)])], 40.2, 72.9); flat('window', 41.98, 71.9, -90, .45, .5, .5); E(40.2, .2, 73.2, .5, 'Everything is the right size. It is you.')
    # ── over the ceiling of the first room ──
    shape(block('hazard', -.5, .5, 0, .012, -.5, .5) + block('oak', -.42, .42, .012, .03, -.42, .42) + block('steel', -.1, .1, .03, .06, .28, .31), 45.0, 72); gate(45.0, 72, 'floor', .9, .9, (31.3, 29.9, 25), '', 'down')
    for x in (44.6, 46.2, 47.8, 49.4): shape(block('wood', -.05, .05, 1.82, 2.0, -2, 2), x, 72)
    for a in (('Box_1', 46.3, 70.7, 14), ('Damaged_Box_3', 47.4, 70.8, 80), ('Cardboard_Pile', 46.6, 73.4, 20), ('Box_5', 48.3, 73.4, 50), ('Damaged_Box_1', 44.7, 73.5, 10), ('SchoolChair', 48.9, 70.8, 200)): put(*a, 0, 1, 0, 0, False)
    shape(block('steel', -.045, .045, -2, 2, -.045, .045), 47, 0, 0) if False else None; shape([(m, [(z, y, x) for x, y, z in c]) for m, c in tube('steel', .07, -3, 3, 10)], 47, 70.25, 0, 1.6)
    gate(50, 72, 'e', 1.0, 1.82, (52.9, 72, -90), '', 'lock', 'steel'); shape(block('steel', -.13, .13, 0, .34, 0, .035) + block('black', -.1, .1, .25, .31, .035, .038) + [c for i in range(12) for c in block('ivory' if i not in (9, 11) else ('redp' if i == 9 else 'cover3'), -.095 + (i % 3) * .066, -.04 + (i % 3) * .066, .185 - (i // 3) * .052, .225 - (i // 3) * .052, .035, .045)], 49.985, 73.05, -90, 1.12); E(49.95, 1.3, 73.05, .24, 'Four numbers: A, B, C, D. They are written down. Not here.', 'keypad'); E(46.6, .4, 73.4, .4, 'Everything that has ever been put in an attic.')
    # ── and what is behind the keypad ──
    gate(52, 72, 'w', 1.0, 1.95, (48.9, 72, 90), '', '', 'steel'); shape(block('white', -.32, .32, 0, .06, -.32, .32) + block('white', -.26, .26, .06, .86, -.26, .26) + block('white', -.32, .32, .86, .92, -.32, .32) + [('gold', [(-.16, .5, .262), (.16, .5, .262), (.16, .6, .262), (-.16, .6, .262)])], 54.6, 72, -90); solids.append((54.25, 71.65, 54.95, 72.35)); shape([(m, [(a * 1.7 - .1, b * 1.7 + .038, c_ * 1.7) for a, b, c_ in c]) for m, c in boot()], 54.6, 72, 215, .92)
    for x, z in ((53.6, 71.0), (53.6, 73.0), (55.3, 71.0), (55.3, 73.0)): shape(pot('gold', .016, 0, .9, 10) + pot('gold', .09, 0, .02, 14) + pot('gold', .03, .9, .95, 10), x, z)
    for (a, b), (c, d) in (((53.6, 71.0), (55.3, 71.0)), ((53.6, 73.0), (55.3, 73.0)), ((55.3, 71.0), (55.3, 73.0))): L = math.dist((a, b), (c, d)); shape([(m, [(u, v - .16 * (1 - (2 * u / L) ** 2), w) for u, v, w in q]) for i in range(8) for m, q in block('redp', -L / 2 + L * i / 8, -L / 2 + L * (i + 1) / 8, .84, .87, -.014, .014)], (a + c) / 2, (b + d) / 2, math.degrees(math.atan2(-(d - b), c - a)))
    r = random.Random(8); bits = []
    for i in range(150): u, v, t, k = r.uniform(52.2, 55.8), r.uniform(70.2, 73.8), r.uniform(0, 6.3), r.uniform(.018, .034); c, n = k * math.cos(t), k * math.sin(t); bits.append((('redp', 'gold', 'cover3', 'cover2', 'ivory', 'teal')[i % 6], [(u - c - n * .5, .005, v - n + c * .5), (u + c - n * .5, .007, v + n + c * .5), (u + c + n * .5, .009, v + n - c * .5), (u - c + n * .5, .005, v - n - c * .5)]))
    shape(bits, 0, 0) if False else shape([(m, [(x - 54, y, z - 72) for x, y, z in q]) for m, q in bits], 54, 72); balloons.extend([[52.5, 70.5, 1.7, 0], [52.8, 70.4, 2.0, 1], [55.5, 70.4, 1.8, 2], [55.6, 73.6, 1.9, 0], [55.2, 73.7, 1.6, 3], [52.5, 73.6, 1.95, 2]]); E(54.6, 1.25, 72, .45, 'A boot. It is the only one. Congratulations.', 'won')
    # the other two numbers
    notes.append(['A', 2.03, .55, 41.35, 90, 0, .24]); notes.append(['D', 28.0, .36, 45.97, 180, 0, .2])


def finds():
    """things that do something: where, how big to point at, what they say (skins/liminal.js knows what the named ones do)"""
    E = lambda x, y, z, r, say, do=None: eggs.append([x, y, z, r, say] + ([do] if do else []))
    E(33.2, .62, 16.9, .4, 'You pick it up. It is ringing at the other end. Behind you, something is ringing.'); E(50.0, 1.2, 12.6, 2.0, 'It is all somebody’s. Nobody is somebody.'); E(53.7, 1.1, 24.5, .4, 'C:\\> PICK ONE FOR ME', 'pick'); E(53.6, 1.6, 22.2, .8, 'The whiteboard says: “week C starts monday”.')
    E(61.5, .7, 28.4, .5, 'It is warm. It tastes like a Tuesday. You feel smaller.', 'drink'); E(48.6, .7, 35.4, .5, 'This one is cold. You feel taller.', 'drink'); E(48.7, .8, 33.4, .7, 'Locker 5 is yours. You have never been here.'); E(57.0, .85, 35.5, .4, 'The tape is labelled with today’s date. You press play.', 'tape'); E(33.88, 1.27, 32.4, .28, 'Click.', 'switch'); E(28.12, 2.2, 33.7, .3, 'It is pointed at you. The light on it is on.', 'tape'); E(58.85, 1.0, 31.15, .2, 'You press it.', 'button'); E(28.8, 2.3, 30.4, .3, 'It isn’t detecting anything. It has been told not to.'); E(58.45, 1.2, 31.85, .45, 'One of the four screens is showing a school website.'); E(61.4, .4, 33.0, .5, 'The combination is 10, 10, 10. There is a circle in it. There was.')
    for x, z, s in ((17.4, 51.1, 'A letter, addressed to you. It says: “Wrong house.”'), (30.2, 51.1, 'Junk mail. Every page is a timetable.'), (21.6, 54.9, 'The sky has been delivered to the wrong address again.'), (47.2, 54.9, 'It is full of doorknobs.')): E(x, 1.12, z, .35, s)
    E(24.6, 1.5, 11.6, .5, 'Ten circles, one of each. Last seen all over the place.'); E(21.2, 1.45, 9.4, .5, 'Thursday is missing. It was here on Wednesday.'); E(31, .3, 28.6, .4, 'It is a very small chair. It isn’t for you.')
    E(55.7, 1.2, 53, 1.1, 'It leads back to where you started. They all do.', 'home'); E(43.0, .6, 41.5, .6, 'You take a number. It is 0. They are now serving 0, and have been for some time.'); E(31.0, 1.9, 22.9, .8, 'It is a very large chair. It isn’t for you either.'); E(44.5, .3, 29.3, .4, 'The floor isn’t wet. It is thinking about it.')
    boards.append([['week C', 'starts monday', '', 'it is always monday'], 53.6, 1.05, 22.215, 0, 1.6, 1.0]); cards.extend([[53.72, 1.10, 24.52 + .17, 0, .25, .19, 'screen'], [50.32, 1.10, 24.52 + .17, 0, .25, .19, 'off']][:0])
    people[:0] = [[52.0, 40.6, 180], [54.2, 43.6, 180], [57.0, 41.0, 180], [60.4, 44.8, 180], [33.0, 7.2, 230]]; people.append([12.0, 53.0, 90]); fans.extend([[16, 6.3, 53], [32, 6.3, 53], [48, 6.3, 53]])
    circles.extend([[B + 17.6, .0, B + 13.6], [52.9, 0, 15.6], [18.7, 0, 17.4], [60.9, 0, 34.0], [61.4, 0, 45.4], [5.2, 0, 37.4], [54.9, 0, 57.4], [26.6, 0, 43.0], [13.0, 0, 17.1], [45.5, 0, 18.4]])


# ── Blender ─────────────────────────────────────────────────────────
import bpy, mathutils
V, M4 = mathutils.Vector, mathutils.Matrix


def stock():
    """every model we have, by name, each stood on the floor at the middle of the world"""
    got = {}
    def take(name, obs, limit):
        obs = [o for o in obs if o.type == 'MESH' and 'colonly' not in o.name and '_glass' not in o.name and 'pebbles' not in o.name and not o.name.split('.')[0].endswith('_dirt')]
        if not obs: return
        bpy.context.view_layer.update(); tri = sum(max(1, len(p.vertices) - 2) for o in obs for p in o.data.polygons)
        for o in obs:
            if tri > limit: m = o.modifiers.new('d', 'DECIMATE'); m.ratio = limit / tri
        dg = bpy.context.evaluated_depsgraph_get(); vs, faces, uvs, mats = [], [], [], []
        for o in obs:
            e = o.evaluated_get(dg); me = e.to_mesh(); me.calc_loop_triangles(); uv = me.uv_layers.active; k = len(vs); vs += [o.matrix_world @ v.co for v in me.vertices]; flip = o.matrix_world.determinant() < 0
            for t in me.loop_triangles:
                a, b = list(t.vertices), list(t.loops)
                if flip: a, b = a[::-1], b[::-1]
                faces.append([k + i for i in a]); uvs.append([tuple(uv.data[i].uv) if uv else (0, 0) for i in b]); mats.append(o.material_slots[t.material_index].material if o.material_slots else None)
            e.to_mesh_clear()
        lo, hi = [min(v[i] for v in vs) for i in range(3)], [max(v[i] for v in vs) for i in range(3)]; c = V(((lo[0] + hi[0]) / 2, (lo[1] + hi[1]) / 2, lo[2])); got[name] = ([v - c for v in vs], faces, uvs, mats)
    want = {p[0] for p in props if isinstance(p[0], str)} | {'Standing_Mannequin'}
    for f in (KIT / 'vol2' / 'Backrooms_Vol2.blend', *(KIT / 'office').rglob('*.blend')):
        with bpy.data.libraries.load(str(f)) as (src, dst): dst.objects = [n for n in src.objects if n in want]
        for o in dst.objects:
            if o: S.collection.objects.link(o); o.parent = None; take(o.name.split('.')[0], [o], 1100 if 'Mannequin' in o.name else 420 if 'Telephone' in o.name else 640)
    for f in glob.glob(str(KIT / 'sampler' / '*.glb')) + glob.glob(str(KIT / 'polyhaven' / '*.glb')):
        n = pathlib.Path(f).stem; hit = [w for w in want if w == n or (n.startswith('SM_BK') and n.split('_', 3)[3].startswith(w))] + (['SchoolChair'] if n == 'chair.shell-stacking' and 'SchoolChair' in want else [])
        if not hit: continue
        before = set(bpy.data.objects); bpy.ops.import_scene.gltf(filepath=f); new = [o for o in bpy.data.objects if o not in before]; take(hit[0], new, {'SchoolChair': 460, 'chair.dining': 420, 'plant.table': 560}.get(hit[0], 560 if 'plant' not in n else 800))
    print('not found:', sorted(want - set(got))); return got


SHEETS = {'own': 0, 'vol2': 1, 'office': 2, 'mix': 3}; mixed = {}


def sheet_of(m, uv):
    """which colour sheet a face is on, and where"""
    if m is None: return 0, [(7.5 / 8, 1 - 1.5 / 8)] * len(uv)
    n = m.name
    if 'Vol2' in n: return 1, uv
    if n.startswith('M_Office_2'): return 2, uv
    if n not in mixed: mixed[n] = (len(mixed), m)
    i = mixed[n][0]; k = 8; fu, fv = math.floor(min(u for u, _ in uv) + 1e-4), math.floor(min(v for _, v in uv) + 1e-4)
    return 3, [((i % k + .02 + .96 * min(max(u - fu, 0), 1)) / k, 1 - (i // k + .02 + .96 * (1 - min(max(v - fv, 0), 1))) / k) for u, v in uv]


def colour(m):
    """a material's picture (with its holes), or its flat colour"""
    b = next((n for n in m.node_tree.nodes if n.type == 'BSDF_PRINCIPLED'), None); im = np.full((256, 256, 4), 200, np.uint8); im[..., 3] = 255
    if b:
        def image(sock):
            seen = [l.from_node for l in sock.links]
            while seen:
                n = seen.pop()
                if n.type == 'TEX_IMAGE' and n.image: return n.image
                seen += [l.from_node for s in n.inputs for l in s.links]
        g = image(b.inputs['Base Color'])
        if g:
            w, h = g.size; a = np.array(g.pixels[:], np.float32).reshape(h, w, 4)[::-1]
            if g.colorspace_settings.name != 'Non-Color' and g.is_float: a = a ** (1 / 2.2)
            a = np.clip(a * 255, 0, 255).astype(np.uint8); im = cv2.resize(a, (256, 256), interpolation=cv2.INTER_AREA)
            if not b.inputs['Alpha'].links: im[..., 3] = 255
        else: c = b.inputs['Base Color'].default_value; im[..., :3] = [int(255 * v ** (1 / 2.2)) for v in c[:3]]
    return im


def fits(P, I):
    """does everything fit? what is in a wall, through a ceiling, floating, or in the same place as something else"""
    q = np.array([(v.x, -v.y, v.z) for v in P]); I = np.array(I); ends = np.flatnonzero(np.diff(np.append(I, -1))); boxes, at0 = [], 0
    for e in ends:
        i, v = I[e], q[at0:e + 1]; at0 = e + 1; n, x, z, *_ = props[i]; name = n if isinstance(n, str) else n[0] + ':' + n[1][0][0]
        if isinstance(n, tuple) and n[0] == 'mj' or i in melted: continue
        h = np.array([high(int(a // C), int(b // C)) for a, b in v[:, :2]]); out = [math.hypot(max(0, a % C - .05) if at(int(a // C) - 1, int(b // C)) != '#' else 9, 0) if hh == 0 else 0 for (a, b), hh in zip(v[:, :2], h)]; inwall = (h == 0).mean(); deep = 0
        if inwall: w = v[h == 0]; deep = max(min([abs(a - c) for c in (math.floor(a / C) * C, math.floor(a / C) * C + C)] + [abs(b - c) for c in (math.floor(b / C) * C, math.floor(b / C) * C + C)]) for a, b in w[:, :2])
        over = (v[:, 2] - np.where(h > 0, h, 99)).max(); low = v[:, 2].min(); lo, hi = v.min(0), v.max(0); where = '%s at %.1f, %.1f (%s)' % (name, x, z, at(int(x // C), int(z // C)))
        if deep > .06: print('  IN A WALL', where, 'by %.2f' % deep)
        if over > .05: print('  THROUGH THE CEILING', where, 'by %.2f' % over)
        if low < -.04: print('  SUNK', where, 'by %.2f' % -low)
        if isinstance(n, str): boxes.append((lo, hi, where, i))
    for a in range(len(boxes)):
        for b in range(a + 1, len(boxes)):
            (l, h, w, _), (m, k, u, _) = boxes[a], boxes[b]; o = np.minimum(h, k) - np.maximum(l, m)
            if (o > .03).all() and np.prod(o) > .35 * min(np.prod(h - l), np.prod(k - m)): print('  SAME PLACE', w, '/', u)
    for lo, hi, w, i in boxes:                        # under its lowest point there should be a floor, or something
        if lo[2] > .06 and props[i][6] == 0 and props[i][7] == 0:
            c = (lo + hi) / 2; near_wall = any(high(int((c[0] + dx) // C), int((c[1] + dz) // C)) == 0 for dx in (-.35, .35) for dz in (-.35, .35)); roof = high(int(c[0] // C), int(c[1] // C)) - hi[2] < .15; m = (np.abs(q[:, 0] - c[0]) < (hi[0] - lo[0]) / 2 + .1) & (np.abs(q[:, 1] - c[1]) < (hi[1] - lo[1]) / 2 + .1) & (q[:, 2] < lo[2] + .06) & (q[:, 2] > lo[2] - .12) & (I != i)
            if not (near_wall or roof or m.any()): print('  FLOATING', w, 'at height %.2f' % lo[2])


def main():
    global S
    bpy.ops.wm.read_factory_settings(use_empty=True); S = bpy.context.scene
    building(); patterns(); furnish(); parlour(); interiors(); finds(); got = stock(); print(len(quads), 'faces of building; light picture used to', pack['y'] + pack['h'])
    assert not [p for p in props if isinstance(p[0], str) and p[0] not in got]
    # everything standing about, as one mesh: corners, their colours' place, and which thing each belongs to
    P, U, G, I, F = [], [], [], [], []
    def add(vs, faces, uvs, sheet, i): 
        for f, uv, s in zip(faces, uvs, sheet): F.append((len(P), len(P) + 1, len(P) + 2)); P.extend(vs[k] for k in f); U.extend(uv); G.append(s); I.extend([i] * 3)
    lamps_ = []
    def soft_(vs, i):                                # left too near something warm
        if i not in melted: return vs
        k, a = melted[i]; x, z = props[i][1], -props[i][2]; h = high(int(props[i][1] / C), int(props[i][2] / C)) - .02; out = []
        for v in vs:
            X, Y, Z = v; dx, dy = X - x, Y - z; t = k * 1.5 * math.sin(Z * 2.6 + a); X, Y = x + dx * math.cos(t) - dy * math.sin(t), z + dx * math.sin(t) + dy * math.cos(t)
            X += k * .34 * math.sin(Z * 4.1 + a * 2) + k * .16 * math.sin(Y * 7 + a); Y += k * .30 * math.sin(Z * 3.3 + a * 3); Z += k * .42 * math.sin(X * 2.4 + a) * math.cos(Y * 2.1 + a * 2) - k * .5 * (dx * dx + dy * dy); out.append(V((X, Y, min(max(Z, .003), h))))
        return out
    for i, (n, x, z, yaw, y, s, pitch, roll, solid) in enumerate(props):
        T = M4.Translation((x, -z, y)) @ M4.Rotation(math.radians(yaw), 4, 'Z') @ M4.Rotation(math.radians(pitch), 4, 'X') @ M4.Rotation(math.radians(roll), 4, 'Y') @ M4.Scale(s, 4)
        if isinstance(n, tuple):
            vs, fs, us = [], [], []
            for m, q in n[1]:
                c = OWN.index(m); k = len(vs); vs += [T @ V((a, -d, b)) for a, b, d in q]; e = .012; g = [((c % 8 + e) / 8, 1 - (c // 8 + 1 - e) / 8), ((c % 8 + 1 - e) / 8, 1 - (c // 8 + 1 - e) / 8), ((c % 8 + 1 - e) / 8, 1 - (c // 8 + e) / 8), ((c % 8 + e) / 8, 1 - (c // 8 + e) / 8)]; lamps_ += [GLOW.get(m, 0)] * 6
                a, b, c_, d = q; nu = max(math.dist(a, b), math.dist(d, c_)); nv = max(math.dist(b, c_), math.dist(a, d)); nu, nv = (min(8, max(1, math.ceil(v * s / .55))) if v * s > .7 and not m.startswith('fac') and (x > 40 or z > 58 or z < 48) else 1 for v in (nu, nv))
                if nu * nv > 1:
                    del vs[k:]; mixv = lambda A, u, w: tuple((A[0][i] * (1 - u) + A[1][i] * u) * (1 - w) + (A[3][i] * (1 - u) + A[2][i] * u) * w for i in range(len(A[0]))); lamps_ += [GLOW.get(m, 0)] * 6 * (nu * nv - 1)
                    for j in range(nv + 1):
                        for i_ in range(nu + 1): a, b, d = mixv(q, i_ / nu, j / nv); vs.append(T @ V((a, -d, b)))
                    for j in range(nv):
                        for i_ in range(nu):
                            o = [(i_, j), (i_ + 1, j), (i_ + 1, j + 1), (i_, j + 1)]
                            for t in ((0, 1, 2), (0, 2, 3)): fs.append([k + o[n_][1] * (nu + 1) + o[n_][0] for n_ in t]); us.append([mixv(g, o[n_][0] / nu, o[n_][1] / nv) for n_ in t])
                    continue
                for t in ((0, 1, 2), (0, 2, 3)): fs.append([k + j for j in t]); us.append([g[j] for j in t])
            add(soft_(vs, i), fs, us, [0] * len(fs), i)
        else:
            vs, fs, us, ms = got[n]; w = soft_([T @ v for v in vs], i); lamps_ += [0] * (3 * len(fs)); sh = [sheet_of(m, u) for m, u in zip(ms, us)]; add(w, fs, [q[1] for q in sh], [q[0] for q in sh], i)
            if solid and at(int(x / C), int(z / C)) != '.':      # nothing in a corridor is ever in the way
                a = [v for v in w if v.z < 1.6]; x0, x1, y0, y1 = min(v.x for v in a), max(v.x for v in a), -max(v.y for v in a), -min(v.y for v in a)
                if (x1 - x0) * (y1 - y0) > .02: solids.append((x0, y0, x1, y1))
    if not SAMPLES: fits(P, I)
    movable = [[i, high(int(p[1] / C), int(p[2] / C))] for i, p in enumerate(props) if isinstance(p[0], str) and p[4] == 0 and p[6] == 0 and p[7] == 0 and p[5] < 2]
    vs, fs, us, ms = got['Standing_Mannequin']; one = [[tuple(vs[k]) for k in f] for f in fs]; body = (one, us)
    print(len(props), 'things,', len(F), 'triangles,', len(mixed), 'mixed materials')
    # colour sheets
    for name, f in (('vol2', next((KIT / 'vol2').rglob('*.png'))), ('office', next((KIT / 'office').rglob('*Office_2_Basecolor*')))): cv2.imwrite(str(OUT / ('kit-' + name + '.webp')), cv2.resize(cv2.imread(str(f)), (1024, 1024), interpolation=cv2.INTER_AREA), [cv2.IMWRITE_WEBP_QUALITY, 78])
    mix = np.zeros((2048, 2048, 4), np.uint8)
    for i, m in mixed.values(): mix[i // 8 * 256:i // 8 * 256 + 256, i % 8 * 256:i % 8 * 256 + 256] = colour(m)
    Image.fromarray(mix[:max(1, math.ceil(len(mixed) / 8)) * 256], 'RGBA').save(OUT / 'kit-mix.webp', quality=78); rows = max(1, math.ceil(len(mixed) / 8))
    day, night = (bake(P, F, n) for n in (0, 1)) if SAMPLES else (np.full((len(P), 3), .3), np.full((len(P), 3), .05))
    on = np.repeat([isinstance(props[i][0], str) and props[i][0].startswith('ON_') for i in I[::3]], 3); day, night = np.array(day), np.array(night); day[on] = np.maximum(day[on], .40); night[on] = .30      # a screen that has been left on
    thin = np.repeat([isinstance(props[i][0], tuple) and props[i][0][1][0][0] == 'fence' for i in I[::3]], 3); day[thin] = (.36, .35, .30); night[thin] = (.030, .027, .022)      # a fence is one sheet thick: the same from both sides
    ids = np.repeat(np.array(I[::3]), 3); tiles = [[f, *(round(float(q), 4) for q in (x, y, z)), round(yaw, 2), round(h, 4), pitch, roll, *(round(float(q), 3) for q in np.append(day[ids == n].mean(0), night[ids == n].mean(0)))] for f, x, y, z, yaw, h, pitch, roll, n in mj]
    own = np.isin(ids, [m[-1] for m in mj]); P, U, I = [v for v, o in zip(P, own) if not o], [v for v, o in zip(U, own) if not o], [v for v, o in zip(I, own) if not o]; G = [v for v, o in zip(G, own[::3]) if not o]; day, night = day[~own], night[~own]
    shine = np.array(lamps_)[~own][:, None]; day, night = np.maximum(day, shine), np.maximum(night, shine * .8)
    # one block: place (mm, 16 bit), colour's place, light by day and by night (5-6-5 of the square root), which thing
    lit = lambda a: ((np.clip(np.sqrt(np.clip(a, 0, 1)), 0, 1) * [31, 63, 31]).round().astype(np.uint16) * [2048, 32, 1]).sum(axis=1).astype(np.uint16)
    raw = np.zeros((len(P), 8), np.uint16); p = np.array([(v.x, v.z, -v.y) for v in P]); far = np.array([1 if props[i][2] >= 64 else 0 for i in I]); p[:, 2] -= far * 64; assert len(props) < 4096; raw[:, :3] = np.clip(np.round((p + [0, 1, 0]) * 1000), 0, 65535); u = np.array(U); u = np.where(np.repeat(np.array(G) == 3, 3)[:, None], np.stack([u[:, 0], 1 - (1 - u[:, 1]) * 8 / rows], 1), u); raw[:, 3] = np.clip((u[:, 0] % 1.00001) * 65535, 0, 65535); raw[:, 4] = np.clip(((1 - u[:, 1]) % 1.00001) * 65535, 0, 65535)
    raw[:, 5], raw[:, 6], raw[:, 7] = lit(day), lit(night), np.array(I) + far * 4096; order = np.argsort(np.repeat(np.array(G), 3), kind='stable'); g = np.repeat(np.array(G), 3)[order]
    b64 = lambda a: base64.b64encode(a.tobytes()).decode()
    def pack_(which):                                # corners used twice are kept once
        parts, idx, verts = [], [], []
        for k in range(4):
            r = raw[order][(g == k) & (far[order] == which)]; a, inv = np.unique(r, axis=0, return_inverse=True) if len(r) else (r, np.zeros(0, int)); parts.append([len(idx), len(inv)]); idx += list(inv.ravel() + sum(len(v) for v in verts)); verts.append(a)
        vb = np.vstack(verts).astype(np.uint16); print('packed', ('near', 'far')[which], len(vb), 'corners', vb.nbytes // 1024, 'KB +', len(idx) * 4 // 1024, 'KB'); return {'parts': parts, 'corners': b64(vb), 'faces': b64(np.array(idx, np.uint32))}
    from collections import Counter; many = Counter(props[i][0] if isinstance(props[i][0], str) else 'own' for i in I[::3]); print(many.most_common(16))
    mp, mu = np.array(body[0], np.float32).reshape(-1, 3), np.array(body[1], np.float32).reshape(-1, 2)
    man = np.column_stack([mp[:, 0], mp[:, 2], -mp[:, 1], mu[:, 0], 1 - mu[:, 1]]).astype(np.float32)
    R = lambda v, n=3: [round(float(q), n) for q in v]
    data = {'cell': C, 'map': MAP, 'high': {k: v[0] for k, v in KIND.items()}, 'ppm': PPM, 'lamps': [list(l) for l in LAMPS] + [[*l, 'floor'] for l in FLOORLAMP], 'signs': SIGNS, 'solids': [R(s, 2) for s in solids], 'eggs': eggs, 'things': things, 'movable': movable, 'clocks': clocks, 'people': people, 'fans': fans, 'circles': circles, 'tiles': tiles, 'gates': gates, 'notes': notes, 'balloons': balloons, 'boards': boards,
            'doors': [dict(page=p, x=x, y=y, face=f, w=w, h=h, up=u, lean=t) for p, x, y, f, w, h, u, t in DOORS], 'quads': [[m, [R(p) for p in ps], [R(p) for p in uv], [R(p, 5) for p in l]] for m, ps, uv, l in quads],
            'torn': [[38.6, 30.9, 0], [45, 37.5, 1], [45, 27, 0], [51.5, 16.4, 1], [27, 12.8, 0], [52, 31.6, 1], [30.6, 45, 0], [12.8, 22.4, 1], [9, 40, 1]], **pack_(0), 'body': b64(man)}
    (ROOT / 'skins' / 'liminal-map.js').write_text('/* made by tools/liminal/world.py: the building skins/liminal.js draws */\nself.LIMINAL_MAP = ' + json.dumps(data, separators=(',', ':'), ensure_ascii=False) + ';\n')
    (ROOT / 'skins' / 'liminal-far.js').write_text('/* made by tools/liminal/world.py: what is in the places you only get to through a door (skins/liminal.js asks for it once the first room is up) */\nself.LIMINAL_FAR = ' + json.dumps(pack_(1), separators=(',', ':')) + ';\n')


def bake(P, F, night):
    for o in list(S.collection.objects): bpy.data.objects.remove(o)
    img = bpy.data.images.new('light%d' % night, A, AH, float_buffer=True); mats = {}
    def mat(m, colr=(.55, .50, .38, 1)):
        if m in mats: return mats[m]
        k = bpy.data.materials.new(m + str(night)); k.use_nodes = True; nt = k.node_tree; b = nt.nodes['Principled BSDF']; b.inputs['Roughness'].default_value = 1; b.inputs['Specular IOR Level'].default_value = 0; b.inputs['Base Color'].default_value = colr
        if (TMP / (m + '.png')).exists():
            t = nt.nodes.new('ShaderNodeTexImage'); t.image = bpy.data.images.load(str(TMP / (m + '.png')), check_existing=True); v = nt.nodes.new('ShaderNodeUVMap'); v.uv_map = 'pattern'; nt.links.new(v.outputs[0], t.inputs[0]); nt.links.new(t.outputs[0], b.inputs['Base Color'])
        t = nt.nodes.new('ShaderNodeTexImage'); t.image = img; v = nt.nodes.new('ShaderNodeUVMap'); v.uv_map = 'light'; nt.links.new(v.outputs[0], t.inputs[0]); nt.nodes.active = t; mats[m] = k; return k
    ql = [q for q in quads if q[0] != 'trim']; me = bpy.data.meshes.new('b'); me.from_pydata([(p[0], -p[2], p[1]) for q in ql for p in q[1]], [], [(4 * i, 4 * i + 1, 4 * i + 2, 4 * i + 3) for i in range(len(ql))]); names = sorted({q[0] for q in ql}); [me.materials.append(mat(m)) for m in names]
    a, b = me.uv_layers.new(name='pattern'), me.uv_layers.new(name='light')
    for i, q in enumerate(ql):
        me.polygons[i].material_index = names.index(q[0])
        for j in range(4): a.data[4 * i + j].uv = (q[2][j][0], -q[2][j][1]); b.data[4 * i + j].uv = (q[3][j][0], 1 - q[3][j][1])
    me.uv_layers.active = b; b.active_render = True; room = bpy.data.objects.new('b', me); S.collection.objects.link(room)
    pm = bpy.data.meshes.new('p'); pm.from_pydata([tuple(v) for v in P], [], F); k = bpy.data.materials.new('pk%d' % night); k.use_nodes = True; k.node_tree.nodes['Principled BSDF'].inputs['Base Color'].default_value = (.36, .32, .24, 1); k.node_tree.nodes['Principled BSDF'].inputs['Roughness'].default_value = 1; pm.materials.append(k)
    pm.color_attributes.new('l', 'FLOAT_COLOR', 'CORNER'); pm.color_attributes.active_color_index = 0; pm.color_attributes.render_color_index = 0; stuff = bpy.data.objects.new('p', pm); S.collection.objects.link(stuff)
    e = bpy.data.materials.new('on'); e.use_nodes = True; e.node_tree.nodes.clear(); em = e.node_tree.nodes.new('ShaderNodeEmission'); em.inputs[0].default_value = (1, .95, .76, 1); mo = e.node_tree.nodes.new('ShaderNodeOutputMaterial'); e.node_tree.links.new(em.outputs[0], mo.inputs[0]); em.inputs[1].default_value = 12
    tall = e.copy(); next(n for n in tall.node_tree.nodes if n.type == 'EMISSION').inputs[1].default_value = 34
    home = e.copy(); next(n for n in home.node_tree.nodes if n.type == 'EMISSION').inputs[1].default_value = 19
    for x, z, dd, nn in LAMPS + FLOORLAMP:
        if not (nn if night else dd): continue
        low = (x, z) in [f[:2] for f in FLOORLAMP]; h = high(int(x / C), int(z / C)); y = .02 if low else h - .015; lm = bpy.data.meshes.new('l'); lm.from_pydata([(x - .5, -z - .25, y), (x + .5, -z - .25, y), (x + .5, -z + .25, y), (x - .5, -z + .25, y)], [], [(0, 1, 2, 3)]); lm.materials.append(tall if h > 4 else home if z > 64 and not (2 < x < 18 and z < 79) else e); S.collection.objects.link(bpy.data.objects.new('l', lm))
    for i, (*q, col, w) in enumerate(GLOWS):
        k = e.copy(); em = next(n for n in k.node_tree.nodes if n.type == 'EMISSION'); em.inputs[0].default_value = (*col, 1); em.inputs[1].default_value = w; lm = bpy.data.meshes.new('l'); lm.from_pydata([(x, -z, y) for x, y, z in q], [], [(0, 1, 2, 3)]); lm.materials.append(k); S.collection.objects.link(bpy.data.objects.new('l', lm))
    S.world = S.world or bpy.data.worlds.new('w'); S.render.engine = 'CYCLES'; S.cycles.samples = SAMPLES; S.cycles.device = 'CPU'; S.cycles.diffuse_bounces = 5; S.cycles.max_bounces = 6; S.cycles.sample_clamp_indirect = 4
    bpy.ops.object.select_all(action='DESELECT'); bpy.context.view_layer.objects.active = room; room.select_set(True); bpy.ops.object.bake(type='DIFFUSE', pass_filter={'DIRECT', 'INDIRECT'}, margin=3)
    px = np.array(img.pixels[:], np.float32).reshape(AH, A, 4)[::-1, :, :3]; d = cv2.medianBlur(np.ascontiguousarray(px), 3); d = np.sqrt(np.maximum(d, 0))
    for _ in range(3): d = cv2.bilateralFilter(d, 5, .16, 1.7)
    cv2.imwrite(str(OUT / ('light-%s.webp' % ('night' if night else 'day'))), np.clip(d[..., ::-1] * 255, 0, 255).astype(np.uint8), [cv2.IMWRITE_WEBP_QUALITY, 88]); print('light', night, np.percentile(px[px > 0], (10, 50, 90, 99)))
    room.select_set(False); bpy.context.view_layer.objects.active = stuff; stuff.select_set(True); bpy.ops.object.bake(type='DIFFUSE', pass_filter={'DIRECT', 'INDIRECT'}, target='VERTEX_COLORS')
    c = np.empty(len(P) * 4, np.float32); pm.color_attributes['l'].data.foreach_get('color', c); c = c.reshape(-1, 4)[:, :3]
    # corners at the same place, facing roughly the same way, share their light: it takes the speckle off
    q = np.array([tuple(v) for v in P]); t = q.reshape(-1, 3, 3); nn = np.cross(t[:, 1] - t[:, 0], t[:, 2] - t[:, 0]); nn /= np.maximum(np.linalg.norm(nn, axis=1, keepdims=True), 1e-9); key = np.column_stack([np.round(q * 200), np.round(np.repeat(nn, 3, axis=0) * 1.4)]).astype(np.int64); _, inv = np.unique(key, axis=0, return_inverse=True); inv = inv.ravel(); cnt = np.bincount(inv)
    return np.stack([np.bincount(inv, c[:, i]) / cnt for i in range(3)], 1)[inv]


main()
