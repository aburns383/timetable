#!/usr/bin/env python3
"""Doodle: everything in the theme that's drawn, drawn here. A black marker on white paper, and nothing traced.

A doodle is a few strokes in a box 100 by 100. The pen is a good fat one: the same width from end to end, round where it
starts and stops, never thinning, skipping or shaking. A shape that closes is one line that meets itself. What makes it a hand's
is that nothing is quite straight or quite round, in long slow curves. Drawn three times over with a different curve, it "boils"
like a hand-drawn cartoon (skins/doodle.css plays them).

MAKES images/doodle/paper.webp     the doodles all over the page: tiles without a seam
      images/doodle/<page>.webp    the picture for each of Home's buttons, three frames, one above another
      images/doodle/frame-*.webp   boxes, to be cut in nine (border-image)
      images/doodle/key, line, hatch, zig.webp;  -w is the same in white, for dark mode
RUN   python3 tools/doodle/gen.py        (opencv-python, numpy, cairocffi)
"""
import math, pathlib, sys
import cairocffi as cairo, cv2, numpy as np

OUT = pathlib.Path(__file__).resolve().parents[2] / 'images' / 'doodle'; OUT.mkdir(parents=True, exist_ok=True); SS = 4
P = lambda *a: np.array(a, float).reshape(-1, 2)


def sway(p, closed, amp, rng):
    """a line that isn't quite true: a long slow lean, coming back to where it began if the line does"""
    s = np.r_[0, np.cumsum(np.hypot(*np.diff(p, axis=0).T))]; L = max(s[-1], 1); out = np.zeros_like(p)
    for k in (1, 2, 3):
        if closed or L / k > 26 * SS: w = 2 * math.pi * k * (1 if closed else .5) * s / L; out += np.c_[np.sin(w + rng.uniform(0, 6.3)), np.sin(w + rng.uniform(0, 6.3))] * rng.uniform(.5, 1) / k
    return p + out * amp


def rounded(p, closed, r):
    """corners as a fat pen turns them"""
    n = len(p); out = []
    if n < 3: return p
    for i in range(n):
        if not closed and i in (0, n - 1): out.append(p[i][None]); continue
        a, b, c = p[i - 1], p[i], p[(i + 1) % n]; u, v = a - b, c - b; lu, lv = np.hypot(*u), np.hypot(*v); q = min(r, lu * .42, lv * .42); t = np.linspace(0, 1, 9)[:, None]
        if lu < 1e-6 or lv < 1e-6: out.append(b[None]); continue
        s, e = b + u / lu * q, b + v / lv * q; out.append((1 - t) ** 2 * s + 2 * t * (1 - t) * b + t * t * e)
    return np.vstack(out)


def even(p, d=1.):                                     # points at even steps along
    s = np.r_[0, np.cumsum(np.hypot(*np.diff(p, axis=0).T))]; n = max(2, int(s[-1] / d)); t = np.linspace(0, s[-1], n); return np.c_[np.interp(t, s, p[:, 0]), np.interp(t, s, p[:, 1])]


def spline(p, closed=False):
    q = np.vstack([p[-1], p, p[0], p[1]]) if closed else np.vstack([2 * p[0] - p[1], p, 2 * p[-1] - p[-2]]); out = []
    for i in range(1, len(q) - 2):
        f = np.linspace(0, 1, 14, endpoint=False)[:, None]; a, b, c, d = q[i - 1], q[i], q[i + 1], q[i + 2]; out.append(.5 * (2 * b + (c - a) * f + (2 * a - 5 * b + 4 * c - d) * f * f + (3 * b - a - 3 * c + d) * f ** 3))
    return np.vstack(out + [q[-2][None]])


class Pad:
    """strokes, in a doodle's own hundred"""
    def __init__(s): s.k = []
    def l(s, *p, w=1.): s.k.append(('l', P(*p), w)); return s                                     # straight, corner to corner: closed if it ends where it began
    def c(s, *p, w=1.): s.k.append(('c', spline(P(*p)), w)); return s                             # a curve through
    def b(s, *p, w=1., solid=False): q = spline(P(*p), True); s.k.append(('f' if solid else 'c', q, w)); return s   # a blob
    def o(s, x, y, r, r2=None, a=0, z=372, w=1.): t = np.radians(np.linspace(a, z if z - a < 360 or z - a > 380 else a + 360, 73)); s.k.append(('c', np.c_[x + r * np.cos(t), y + (r2 or r) * np.sin(t)], w)); return s
    def d(s, x, y, r=2.4): t = np.linspace(0, 2 * math.pi, 14); s.k.append(('f', np.c_[x + r * np.cos(t), y + r * np.sin(t)], 1)); return s
    def f(s, *p): s.k.append(('f', P(*p), 1)); return s                                           # filled in
    def r(s, x, y, w, h, over=0, lw=1.): return s.l((x, y), (x + w, y), (x + w, y + h), (x, y + h), (x, y), w=lw)
    def box(s, x, y, w, h, q=6, lw=1.):                                                           # one stroke, soft corners
        t = []
        for cx, cy, a in ((x + w - q, y + q, -90), (x + w - q, y + h - q, 0), (x + q, y + h - q, 90), (x + q, y + q, 180)): t += [(cx + q * math.cos(math.radians(a + e)), cy + q * math.sin(math.radians(a + e))) for e in (0, 30, 60, 90)]
        s.k.append(('c', np.array(t + t[:1]), lw)); return s
    def face(s, x, y, k=1., mouth='smile'):
        s.d(x - 7 * k, y, 2.2 * k).d(x + 7 * k, y, 2.2 * k)
        return s.o(x, y + 2 * k, 6 * k, 6 * k, 25, 155) if mouth == 'smile' else s.o(x, y + 8 * k, 2.6 * k) if mouth == 'oh' else s.l((x - 5 * k, y + 7 * k), (x + 5 * k, y + 7 * k)) if mouth == 'flat' else s.o(x, y + 12 * k, 6 * k, 6 * k, 205, 335)


D = {}
def doodle(fn): D[fn.__name__] = fn; return fn


# ── the doodles ─────────────────────────────────────────────────────


@doodle
def friends(p):
    p.o(28, 32, 15).face(28, 30, .8).c((8, 86), (12, 58), (28, 54), (44, 60), (47, 86)).o(72, 36, 15).face(72, 34, .8, 'oh').c((52, 86), (56, 62), (72, 57), (88, 63), (92, 86))
    p.c((14, 26), (20, 10), (34, 12), (42, 24)).c((22, 16), (26, 22), (32, 15)); [p.c((60 + i * 6, 24), (59 + i * 7, 16), (62 + i * 6, 12)) for i in range(5)]


@doodle
def star(p): p.l(*[(50 + (42 if i % 2 == 0 else 18) * math.sin(math.pi * i / 5), 52 - (42 if i % 2 == 0 else 18) * math.cos(math.pi * i / 5)) for i in range(11)])
@doodle
def bolt(p): p.l((58, 4), (24, 54), (46, 54), (36, 96), (78, 38), (54, 40), (68, 6), (57, 5))

@doodle
def sun(p): p.o(50, 50, 22); [p.l((50 + 29 * math.cos(a), 50 + 29 * math.sin(a)), (50 + (44 if i % 2 else 38) * math.cos(a), 50 + (44 if i % 2 else 38) * math.sin(a))) for i, a in enumerate(np.linspace(0, 2 * math.pi, 13)[:-1])]
@doodle
def moon(p): p.b((60, 8), (30, 14), (10, 46), (26, 82), (62, 92), (84, 78), (60, 72), (44, 48), (48, 24)).o(28, 48, 4.5).o(38, 72, 3.2).l((78, 20), (78, 36)).l((70, 28), (86, 28)).d(88, 54, 2.4)
@doodle
def planet(p): p.o(50, 50, 24).c((30, 60), (8, 74), (6, 62), (28, 48)).c((72, 38), (92, 26), (94, 38), (70, 54), (46, 64), (28, 66)).c((34, 36), (46, 42), (58, 34)).o(56, 60, 4).o(42, 52, 3).d(84, 80, 2).d(16, 20, 2)
@doodle
def rocket(p): p.c((50, 6), (30, 30), (32, 66)).c((50, 6), (70, 30), (68, 66)).l((32, 66), (68, 66)).o(50, 36, 9).o(50, 36, 5).l((32, 50), (18, 70), (33, 66)).l((68, 50), (82, 70), (67, 66)).c((40, 68), (38, 82), (46, 78), (50, 96), (55, 78), (62, 82), (60, 68))
@doodle
def spiral(p): t = np.linspace(0, 6.4 * math.pi, 120); p.k.append(('c', np.c_[50 + t * 2.1 * np.cos(t), 50 + t * 2.1 * np.sin(t)], 1.1))
@doodle
def cube(p): p.l((16, 34), (58, 34), (58, 80), (16, 80), (16, 33)).l((16, 34), (40, 14), (84, 14), (58, 34)).l((84, 14), (84, 60), (58, 80)); [p.l((62 + i * 5, 34 + 42 - i * 3.6), (62 + i * 5, 36 - i * 3.6), w=.8) for i in range(4)]
@doodle
def eye(p): p.c((6, 52), (28, 28), (50, 24), (74, 30), (94, 52)).c((6, 52), (28, 74), (52, 78), (76, 72), (94, 52)).o(50, 50, 17).o(50, 50, 7).d(50, 50, 6); [p.l(a, b) for a, b in (((20, 30), (13, 19)), ((36, 22), (32, 9)), ((54, 20), (55, 6)), ((71, 25), (77, 12)), ((85, 35), (94, 25)))]
@doodle
def heart(p): p.c((50, 88), (18, 58), (12, 32), (30, 16), (50, 34), (70, 16), (88, 32), (82, 58), (50, 88)).c((24, 40), (24, 30), (32, 26))
@doodle
def flower(p): [p.o(50 + 17 * math.cos(a), 32 + 17 * math.sin(a), 9.5) for a in np.linspace(0, 2 * math.pi, 7)[:-1]]; p.o(50, 32, 7).c((50, 58), (47, 76), (52, 98)).c((50, 82), (64, 66), (78, 70), (66, 84), (50, 84)).c((49, 90), (36, 76), (24, 80), (34, 92), (50, 92))
@doodle
def cactus(p): p.c((38, 74), (37, 30), (50, 12), (63, 30), (62, 74)).c((38, 56), (18, 56), (16, 34), (25, 34), (26, 46), (38, 46)).c((62, 48), (82, 50), (84, 26), (75, 26), (74, 38), (62, 38)).l((30, 74), (70, 74), (65, 95), (35, 95), (30, 74)); [p.l((x, y), (x, y + 4), w=.8) for x, y in ((44, 26), (55, 30), (46, 62), (56, 66))]

@doodle
def ghost(p): p.c((18, 88), (18, 40), (50, 8), (82, 40), (82, 88)).c((82, 88), (72, 78), (62, 90), (50, 79), (38, 90), (28, 78), (18, 88)).face(50, 42, 1.3, 'oh')
@doodle
def cat(p): p.c((22, 48), (18, 12), (38, 26)).c((62, 26), (82, 12), (78, 48)).c((38, 26), (50, 23), (62, 26)).c((22, 48), (22, 76), (50, 86), (78, 76), (78, 48)).d(38, 50, 3).d(62, 50, 3).f((46, 58), (54, 58), (50, 63)).c((50, 63), (45, 70), (38, 67)).c((50, 63), (55, 70), (62, 67)).l((26, 58), (4, 54)).l((26, 64), (6, 70)).l((74, 58), (96, 54)).l((74, 64), (94, 70))


@doodle
def smiley(p): p.o(50, 50, 40).d(36, 40, 4.5).d(64, 40, 4.5).c((26, 58), (38, 74), (62, 74), (74, 58)).l((23, 54), (29, 61)).l((77, 54), (71, 61))
@doodle
def crown(p): p.l((12, 80), (8, 28), (30, 52), (50, 16), (70, 52), (92, 28), (88, 80), (11, 80)).l((13, 68), (87, 68)).o(8, 23, 4).o(50, 11, 4).o(92, 23, 4).d(32, 74, 2).d(50, 74, 2).d(68, 74, 2)
@doodle
def gem(p): p.l((26, 16), (74, 16), (94, 40), (50, 92), (6, 40), (26, 16)).l((6, 40), (94, 40)).l((26, 16), (36, 40), (50, 92), (64, 40), (74, 16)).l((36, 40), (50, 17), (64, 40))
@doodle
def loop(p): p.c((6, 78), (30, 70), (52, 44), (44, 22), (28, 34), (46, 58), (76, 46), (90, 20)).l((72, 24), (91, 17), (95, 38))
@doodle
def bubble(p): p.b((12, 22), (50, 12), (88, 22), (92, 46), (76, 64), (46, 66), (16, 58), (6, 40)).l((30, 63), (22, 90), (48, 66)).l((36, 26), (36, 52), w=1.3).l((36, 40), (50, 40), w=1.3).l((50, 26), (50, 52), w=1.3).l((64, 38), (64, 52), w=1.3).d(64, 29, 2.6)


@doodle
def robot(p): p.box(22, 30, 56, 42, 5).o(38, 48, 7).o(62, 48, 7).d(38, 48, 2.6).d(62, 48, 2.6).r(36, 60, 28, 7).l((43, 60), (43, 67)).l((50, 60), (50, 67)).l((57, 60), (57, 67)).l((50, 30), (50, 14)).o(50, 10, 4).l((22, 46), (12, 46), (12, 58)).l((78, 46), (88, 46), (88, 58)).l((34, 72), (34, 90), (26, 90)).l((66, 72), (66, 90), (74, 90))

@doodle
def die(p): p.l((50, 8), (90, 28), (50, 48), (10, 28), (50, 8)).l((10, 28), (12, 74), (50, 95), (50, 48)).l((90, 28), (88, 74), (50, 95)).d(50, 28, 4).d(24, 48, 3.4).d(37, 72, 3.4).d(62, 60, 3.2).d(76, 53, 3.2).d(63, 78, 3.2).d(77, 70, 3.2)
@doodle
def blocks(p): p.r(8, 58, 28, 28).r(36, 58, 28, 28).r(64, 58, 28, 28).r(36, 30, 28, 28); [p.l((38 + i * 6, 56), (44 + i * 6 if i < 3 else 62, 34 + (0 if i < 3 else 6)), w=.8) for i in range(4)]

@doodle
def sums(p): p.box(18, 8, 64, 84, 7).r(26, 16, 48, 15); [p.o(32 + i * 18, 44 + j * 15, 4.4) for i in range(3) for j in range(3)]; p.l((58, 20), (66, 20)).l((66, 20), (66, 27)).l((52, 20), (52, 27))
@doodle
def ruler(p): p.l((6, 72), (72, 6), (94, 28), (28, 94), (6, 72)); [p.l((13 + i * 8.6, 65 - i * 8.6), (13 + i * 8.6 + (9 if i % 2 else 5), 65 - i * 8.6 + (9 if i % 2 else 5)), w=.8) for i in range(7)]
@doodle
def mountain(p): p.l((2, 88), (36, 24), (58, 64), (70, 44), (98, 88), (1, 88)).l((26, 43), (34, 50), (38, 42), (46, 50), (48, 45)).o(76, 20, 9)


@doodle
def tree(p): p.l((42, 56), (39, 95), (62, 95), (58, 56)).b((26, 62), (8, 48), (16, 28), (32, 22), (44, 6), (64, 10), (72, 24), (90, 34), (90, 54), (74, 64), (50, 60)).o(36, 40, 3.5).o(58, 30, 3.5).o(70, 48, 3.5)

@doodle
def shades(p): p.b((6, 36), (26, 32), (44, 38), (40, 60), (22, 66), (8, 54)).b((56, 38), (74, 32), (94, 36), (92, 54), (78, 66), (60, 60)).c((44, 42), (50, 37), (56, 42)); [p.l((13 + i * 6, 58 - i), (21 + i * 6, 38 + i * .5), w=.8) for i in range(4)]; [p.l((63 + i * 6, 58), (71 + i * 6, 38), w=.8) for i in range(4)]
@doodle
def bus(p): p.box(6, 24, 88, 50, 8).l((6, 50), (94, 50)); [p.r(14 + i * 20, 31, 14, 13) for i in range(4)]; p.o(26, 76, 9).o(74, 76, 9).d(26, 76, 2.6).d(74, 76, 2.6).l((80, 60), (90, 60))
@doodle
def shoe(p): p.c((10, 40), (14, 34), (34, 38), (44, 52), (72, 58), (92, 68), (92, 82)).l((93, 82), (9, 82)).l((10, 40), (9, 82)).l((9, 73), (93, 73)).l((40, 46), (32, 54)).l((47, 51), (39, 59)).l((54, 54), (47, 62)).c((68, 58), (66, 66), (72, 73))


# small things for the gaps

@doodle
def _ring(p): p.o(50, 50, 32)
@doodle
def _tri(p): p.l((50, 14), (88, 82), (12, 82), (50, 13))
@doodle
def _spark(p): [p.l((50 + 16 * math.cos(a), 50 + 16 * math.sin(a)), (50 + 44 * math.cos(a), 50 + 44 * math.sin(a))) for a in np.linspace(0, 2 * math.pi, 9)[:-1]]


@doodle
def _dot3(p): p.d(20, 58, 9).d(50, 38, 9).d(80, 60, 9)
@doodle
def _plus(p): p.l((50, 14), (50, 86), w=1.2).l((14, 50), (86, 50), w=1.2)

@doodle
def _curl(p): p.c((8, 70), (34, 74), (56, 50), (44, 30), (30, 44), (48, 62), (90, 40))


@doodle
def clock(p):
    p.l((30, 80), (22, 94)).l((70, 80), (78, 94)).b((20, 34), (16, 20), (28, 10), (42, 16)).b((80, 34), (84, 20), (72, 10), (58, 16)).l((50, 22), (50, 12)).l((44, 11), (56, 11)).o(50, 56, 33).l((50, 34), (50, 57), (65, 64), w=1.15).d(50, 57, 2.4)
    for a in range(0, 360, 90): c, n = math.cos(math.radians(a)), math.sin(math.radians(a)); p.l((50 + 25 * c, 56 + 25 * n), (50 + 28.5 * c, 56 + 28.5 * n))
@doodle
def diary(p):
    p.box(14, 18, 72, 70, 7).l((14, 38), (86, 38)); [p.box(x - 3, 10, 6, 17, 3) for x in (30, 50, 70)]
    for j in range(3):
        for i in range(4):
            x, y = 26 + i * 16, 50 + j * 13
            if (i, j) == (2, 1): p.o(x, y, 7.5)
            elif (i, j) in ((0, 0), (1, 2)): p.l((x - 4, y - 4), (x + 4, y + 4)).l((x + 4, y - 4), (x - 4, y + 4))
            else: p.d(x, y, 2)
@doodle
def cuppa(p): p.o(44, 88, 38, 6).b((64, 50), (84, 46), (88, 60), (78, 72), (60, 72)).b((64, 56), (77, 54), (79, 61), (73, 66), (60, 66)).l((18, 40), (25, 86), (63, 86), (70, 40), (18, 40)).o(44, 40, 26, 6.5).c((34, 26), (30, 19), (37, 13), (33, 5)).c((54, 26), (50, 19), (57, 13), (53, 5))
@doodle
def web(p):
    n = [(50, 48, 13), (16, 22, 9), (84, 18, 9), (88, 70, 10), (40, 88, 8), (10, 66, 8)]
    for a, b in ((0, 1), (0, 2), (0, 3), (0, 4), (0, 5), (1, 5), (2, 3)): p.l(n[a][:2], n[b][:2])
    [p.o(x, y, q) for x, y, q in n]; [p.d(x, y, 2.8) for x, y, q in n]
@doodle
def pencil(p): p.l((70, 12), (88, 30), (32, 86), (12, 90), (14, 68), (70, 12)).l((14, 68), (32, 86)).l((62, 20), (80, 38)).l((55, 27), (73, 45)).l((23, 77), (64, 36)).f((12, 90), (13, 80), (22, 88)).c((40, 94), (52, 88), (62, 96), (74, 89), (90, 94))
@doodle
def books(p): p.l((28, 54), (38, 14), (53, 18), (43, 58), (28, 54)).l((35, 26), (50, 30)).r(56, 18, 13, 38).r(69, 25, 12, 31).l((56, 27), (69, 27)).l((69, 46), (81, 46)).r(18, 54, 68, 16).l((74, 54), (74, 70)).l((68, 54), (68, 70)).r(10, 70, 72, 16).l((21, 70), (21, 86))
@doodle
def pad(p): p.c((50, 34), (48, 24), (58, 18), (54, 6)).b((26, 34), (50, 36), (74, 34), (91, 50), (90, 78), (76, 78), (65, 64), (35, 64), (24, 78), (10, 78), (9, 50)).l((29, 42), (29, 56), w=1.3).l((22, 49), (36, 49), w=1.3).d(70, 42.5, 3).d(77, 49, 3).d(63, 49, 3).d(70, 55.5, 3).l((44, 49), (47, 49)).l((53, 49), (56, 49))
@doodle
def palette(p): p.b((48, 14), (80, 20), (93, 46), (84, 62), (66, 60), (62, 72), (66, 86), (46, 90), (18, 76), (8, 50), (20, 26)).o(29, 40, 6.5).o(48, 30, 6.5).o(69, 35, 6.5).o(25, 60, 6.5).o(42, 74, 6.5).l((58, 97), (90, 58), (96, 63), (64, 101), (58, 97)).b((90, 58), (93, 48), (102, 42), (101, 54), (96, 63), solid=True)
@doodle
def tile(p): p.box(30, 20, 54, 72, 9).l((72, 80), (81, 89)).box(20, 11, 54, 72, 9).l((30, 30), (64, 30), (64, 54), (30, 54), (30, 30), w=1.15).l((47, 19), (47, 75), w=1.3)
@doodle
def dots(p): p.box(30, 20, 54, 72, 9).box(20, 11, 54, 72, 9); [p.o(x, y, 7.5).d(x, y, 2.4) for x, y in ((34, 27), (60, 27), (47, 47), (34, 67), (60, 67))]
@doodle
def telly(p): p.l((46, 30), (26, 6)).l((50, 30), (70, 5)).d(26, 6, 3).d(70, 5, 3).l((24, 86), (18, 97)).l((76, 86), (82, 97)).box(8, 28, 84, 60, 9).box(16, 36, 52, 44, 9).o(80, 45, 4.5).o(80, 59, 4.5).l((75, 71), (85, 71)).l((75, 78), (85, 78))
@doodle
def house(p): p.r(66, 8, 11, 26).r(18, 44, 64, 46).l((50, 8), (95, 50), (5, 50), (50, 8)).r(42, 64, 16, 26).d(53.5, 78, 1.8).r(24, 58, 13, 13).l((30.5, 58), (30.5, 71)).l((24, 64.5), (37, 64.5)).r(63, 58, 13, 13).l((69.5, 58), (69.5, 71)).l((63, 64.5), (76, 64.5))
@doodle
def ufo(p): p.l((30, 62), (16, 96)).l((70, 62), (84, 96)).l((50, 64), (50, 94)).b((28, 48), (32, 20), (50, 12), (68, 20), (72, 48)).b((5, 52), (28, 42), (72, 42), (95, 52), (72, 66), (28, 66)).d(26, 54, 2.8).d(42, 57, 2.8).d(58, 57, 2.8).d(74, 54, 2.8)
@doodle
def toadstool(p): p.b((38, 54), (36, 78), (30, 93), (50, 96), (70, 93), (64, 78), (62, 54)).b((7, 52), (20, 20), (50, 9), (80, 20), (93, 52), (50, 60)).o(32, 35, 7).o(60, 27, 9).o(76, 45, 5)
@doodle
def bulb(p): p.b((38, 64), (20, 44), (24, 18), (50, 7), (76, 18), (80, 44), (62, 64), (62, 70), (38, 70)).box(38, 68, 24, 17, 4).l((38, 76), (62, 76)).c((44, 86), (50, 92), (56, 86)).c((44, 68), (40, 44), (50, 50), (60, 44), (56, 68))
@doodle
def plane(p): p.l((94, 8), (5, 44), (42, 56), (94, 8)).l((94, 8), (42, 56), (62, 88), (94, 8)).l((42, 56), (44, 82), (54, 74)).c((34, 74), (22, 74), (24, 86), (8, 92))
@doodle
def snail(p): p.l((16, 54), (9, 32)).l((23, 52), (25, 30)).d(9, 32, 3).d(25, 30, 3).b((8, 56), (18, 48), (30, 56), (34, 70), (60, 74), (90, 76), (96, 82), (60, 86), (20, 84), (10, 72)).o(58, 50, 26).c(*[(58 + (20 - i * 1.15) * math.cos(i * .62), 50 + (20 - i * 1.15) * math.sin(i * .62)) for i in range(15)]).d(16, 58, 2)
@doodle
def snake(p): p.b((12, 86), (30, 95), (54, 90), (60, 70), (44, 54), (36, 42), (48, 40), (68, 48), (88, 36), (90, 14), (82, 4), (73, 14), (72, 26), (62, 34), (38, 24), (18, 40), (28, 58), (42, 72), (38, 82), (24, 82)).d(79, 14, 1.8).d(85, 14, 1.8).l((82, 4), (82, -5)).l((78, -10), (82, -5), (86, -10))
@doodle
def key(p): p.l((36, 38), (86, 88), w=1.3).l((72, 74), (82, 64)).l((82, 84), (92, 74)).o(26, 28, 19).o(26, 28, 8)
@doodle
def bag(p): p.b((34, 34), (36, 8), (64, 8), (66, 34)).b((41, 34), (43, 15), (57, 15), (59, 34)).b((17, 90), (15, 46), (26, 27), (50, 25), (74, 27), (85, 46), (83, 90), (50, 92)).box(30, 58, 40, 25, 5).l((30, 66), (70, 66)).l((50, 66), (50, 72))
@doodle
def fish(p): p.b((66, 50), (94, 26), (89, 50), (94, 74)).b((74, 50), (54, 26), (26, 28), (7, 50), (26, 72), (54, 74)).d(24, 45, 3).c((38, 34), (45, 50), (38, 66)).c((52, 42), (56, 49), (52, 56)).o(6, 24, 3).o(12, 11, 4.5)
@doodle
def bird(p): p.l((46, 76), (44, 94), (36, 95)).l((58, 76), (58, 94), (50, 95)).l((28, 40), (6, 46), (28, 54), (28, 40)).b((24, 42), (38, 20), (58, 30), (68, 50), (94, 46), (78, 72), (48, 80), (28, 64)).d(37, 37, 2.8).c((44, 54), (58, 68), (70, 56))
@doodle
def cloud(p): [p.l((x, 74), (x - 6, 93)) for x in (30, 46, 62, 78)]; p.b((18, 68), (8, 52), (22, 38), (34, 22), (54, 20), (68, 34), (86, 36), (94, 54), (82, 70), (50, 72))
@doodle
def note(p): p.f((38, 14), (86, 4), (86, 18), (38, 28)).l((38, 78), (38, 16), w=1.2).l((86, 68), (86, 6), w=1.2).o(26, 79, 12.5, 10).o(74, 69, 12.5, 10)
@doodle
def cone(p): p.l((25, 44), (50, 97), (75, 44), (25, 44)).l((33, 60), (62, 72)).l((67, 60), (38, 72)).b((20, 46), (16, 26), (34, 8), (66, 8), (84, 26), (80, 46), (66, 42), (58, 50), (50, 42), (40, 52), (34, 42)).l((40, 20), (46, 24)).l((58, 18), (62, 23)).l((52, 32), (47, 36))
@doodle
def dumpling(p): p.b((7, 70), (18, 42), (50, 28), (82, 42), (93, 70), (50, 82)); [p.c((50 + x, 32 + abs(x) * .3), (50 + x * 1.1, 42), (50 + x * .85, 52)) for x in (-26, -13, 0, 13, 26)]
@doodle
def noodles(p): p.l((50, 46), (88, 2)).l((58, 46), (98, 8)).c((20, 52), (26, 32), (38, 32), (42, 50), (46, 30), (58, 32), (60, 50), (66, 34), (78, 36), (80, 52)).box(36, 84, 28, 13, 4).l((8, 50), (92, 50), (78, 84), (62, 90), (38, 90), (22, 84), (8, 50)).l((15, 62), (85, 62))
@doodle
def cans(p): p.b((14, 62), (12, 24), (50, 4), (88, 24), (86, 62)).b((22, 62), (22, 30), (50, 13), (78, 30), (78, 62)).box(6, 52, 22, 38, 8).box(72, 52, 22, 38, 8); [p.l((x, 61), (x, 81)) for x in (17, 83)]
@doodle
def wave(p): p.b((3, 84), (8, 42), (36, 12), (68, 18), (84, 40), (72, 56), (56, 48), (62, 36), (48, 40), (50, 66), (72, 80), (97, 84), (50, 88)).c((18, 74), (22, 50), (38, 34)).c((32, 78), (30, 60), (38, 50))
@doodle
def brolly(p): p.c((50, 46), (50, 86), (42, 95), (33, 86), (34, 80)).l((50, 10), (50, 3)).k.append(('c', np.vstack([spline(P((6, 50), (16, 20), (50, 8), (84, 20), (94, 50))), spline(P((94, 50), (83, 42), (72, 50))), spline(P((72, 50), (61, 42), (50, 50))), spline(P((50, 50), (39, 42), (28, 50))), spline(P((28, 50), (17, 42), (6, 50)))]), 1)); p.c((28, 49), (34, 24), (50, 9)).c((72, 49), (66, 24), (50, 9))
@doodle
def _x(p): p.l((20, 20), (80, 80), w=1.1).l((80, 20), (20, 80), w=1.1)
@doodle
def _hash(p): [p.l((14 + i * 24, 84), (30 + i * 24, 16)) for i in range(3)]
@doodle
def _star(p): p.l(*[(50 + (44 if i % 2 == 0 else 19) * math.sin(math.pi * i / 5), 52 - (44 if i % 2 == 0 else 19) * math.cos(math.pi * i / 5)) for i in range(11)])
@doodle
def _wig(p): p.c((4, 50), (20, 26), (36, 72), (52, 28), (68, 72), (90, 40), w=1.1)
@doodle
def _zig(p): p.l((6, 66), (27, 34), (48, 66), (69, 34), (92, 66), w=1.1)


# ── the pen ─────────────────────────────────────────────────────────
class Sheet:
    def __init__(s, w, h): s.w, s.h = round(w * SS), round(h * SS); s.sf = cairo.ImageSurface(cairo.FORMAT_A8, s.w, s.h); s.cr = cairo.Context(s.sf); s.cr.set_line_cap(cairo.LINE_CAP_ROUND); s.cr.set_line_join(cairo.LINE_JOIN_ROUND)
    def small(s, k=1): a = np.frombuffer(s.sf.get_data(), 'uint8').reshape(s.h, s.sf.get_stride())[:, :s.w]; return 255 - cv2.resize(a, (round(s.w * k / SS), round(s.h * k / SS)), interpolation=cv2.INTER_AREA)


def ink(sheet, pad, x, y, size, w, seed, turn=0, flip=False, wander=1., solid=True):
    """a pad's strokes on a sheet, its middle at x, y: every stroke one path, one width"""
    rng = np.random.default_rng(seed); c, s = math.cos(math.radians(turn)), math.sin(math.radians(turn)); k = size / 100 * SS; cr = sheet.cr
    for kind, q, lw in pad.k:
        q = np.asarray(q, float) - 50.; q = q * (-1, 1) if flip else q; q = np.c_[q[:, 0] * c - q[:, 1] * s, q[:, 0] * s + q[:, 1] * c] * k + (x * SS, y * SS); closed = kind == 'f' or (len(q) > 3 and np.hypot(*(q[0] - q[-1])) < 2.6 * k)
        if closed and np.hypot(*(q[0] - q[-1])) < 2.6 * k: q = q[:-1]
        if kind == 'l': q = rounded(q, closed, 3.2 * k)
        if closed: q = np.vstack([q, q[0]])
        q = even(q, 1.5); q = sway(q, closed, 0 if kind == 'f' else min(wander * min(1.7, .35 + size / 110) * SS, len(q) * 1.5 * (.007 if closed else .016)), rng)
        cr.new_path(); cr.move_to(*q[0]); [cr.line_to(*v) for v in q[1:]]
        if closed: cr.close_path()
        if kind == 'f': cr.fill_preserve()
        elif closed and solid: cr.set_operator(cairo.OPERATOR_DEST_OUT); cr.fill_preserve(); cr.set_operator(cairo.OPERATOR_OVER)      # paper: what's behind it is behind it
        cr.set_line_width((1.2 if kind == 'f' else w * lw) * SS); cr.stroke()


blank = Sheet
def made(fn): p = Pad(); D[fn](p) if isinstance(fn, str) else fn(p); return p
def small(sheet, k=1): return sheet.small(k)


def save(name, g, clear=True):                         # black, as much of it as the drawing says
    im = np.dstack([np.zeros_like(g)] * 3 + [255 - g]) if clear else cv2.cvtColor(g, cv2.COLOR_GRAY2BGR); q = np.round(im[..., -1 if clear else 0] / 8.5) * 8.5
    if clear: im[..., 3] = q
    else: im[:] = q[..., None]
    cv2.imwrite(str(OUT / (name + '.webp')), im, [cv2.IMWRITE_WEBP_QUALITY, 101]); print(name, im.shape[1], im.shape[0], (OUT / (name + '.webp')).stat().st_size)
    if clear and name.startswith(('frame', 'key', 'paper')): im[..., :3] = 255; cv2.imwrite(str(OUT / (name + '-w.webp')), im, [cv2.IMWRITE_WEBP_QUALITY, 101])      # chalk


def paper(T=900, seed=11):
    """all over, close together, never touching, and the edges meet"""
    rng = np.random.default_rng(seed); sheet = blank(T, T); big = [k for k in D if k[0] != '_']; tiny = [k for k in D if k[0] == '_']; put = []
    def room(x, y): return min([math.hypot((x - a + T / 2) % T - T / 2, (y - b + T / 2) % T - T / 2) - r for a, b, r in put] + [999])
    def lay(names, sizes, tries, gap):
        for nm in names:
            for _ in range(tries):
                r = rng.uniform(*sizes); x, y = rng.uniform(0, T, 2)
                if room(x, y) > r + gap: break
            else: continue
            put.append((x, y, r)); p = made(nm); t = rng.uniform(-22, 22) if nm[0] != '_' else rng.uniform(0, 360); fl = rng.random() < .4 and nm not in ('bubble', 'tile', 'note'); sd = int(rng.integers(1e9))
            for ox in (-T, 0, T):
                for oy in (-T, 0, T):
                    if -r * 1.6 < x + ox < T + r * 1.6 and -r * 1.6 < y + oy < T + r * 1.6: ink(sheet, p, x + ox, y + oy, r * 1.72, 3.1 if nm[0] != '_' else 2.7, sd, t, fl)
    order = list(rng.permutation(big)); lay(order, (46, 60), 900, 3); lay(order, (38, 45), 1800, 2); lay(list(rng.permutation(big * 2)), (28, 35), 1200, 2); lay(list(rng.permutation(big)), (22, 26), 500, 2); fine = [k for k in tiny if k not in ('_wig', '_curl', '_hash', '_zig')]; lay(list(rng.permutation(tiny * 6)), (13, 17), 260, 3.5); lay(list(rng.permutation(fine * 14)), (9, 13), 260, 3.5); lay(list(rng.permutation(fine * 10)), (6.5, 8.5), 200, 3); return small(sheet, 1.5)


# ── Home's nine ─────────────────────────────────────────────────────
W, H = 300, 200
def frame(p, kind):                                    # in 300 by 200
    m = 7
    if kind == 'box': return [[(m + 1, m + 1), (W - m, m), (W - m - 1, H - m), (m, H - m - 1), (m + 1, m + 1)]]
    if kind == 'soft': q = 24; t = [(cx + q * math.cos(math.radians(a + e)), cy + q * math.sin(math.radians(a + e))) for cx, cy, a in ((W - m - q, m + q, -90), (W - m - q, H - m - q, 0), (m + q, H - m - q, 90), (m + q, m + q, 180)) for e in (0, 22, 45, 68, 90)]; return [t + t[:1]]
    if kind == 'twice': return frame(p, 'box') + [[(x * .955 + W * .0225, y * .93 + H * .035) for x, y in s] for s in frame(p, 'box')]
    if kind == 'scallop':                              # a cloud's edge: all the bumps in one line
        out = []; n, k = 11, 7; r = 12; sx, sy = (W - 2 * r) / n, (H - 2 * r) / k; d = 9; a = np.linspace(0, math.pi, 10)[:-1]
        for i in range(n): out += [(r + sx * (i + .5) - sx / 2 * math.cos(t), r - d * math.sin(t)) for t in a]
        for i in range(k): out += [(W - r + d * math.sin(t), r + sy * (i + .5) - sy / 2 * math.cos(t)) for t in a]
        for i in range(n): out += [(W - r - sx * (i + .5) + sx / 2 * math.cos(t), H - r + d * math.sin(t)) for t in a]
        for i in range(k): out += [(r - d * math.sin(t), H - r - sy * (i + .5) + sy / 2 * math.cos(t)) for t in a]
        return [out + out[:1]]
    if kind == 'fold': f = 34; return [[(m, m), (W - m - f, m), (W - m, m + f), (W - m, H - m), (m, H - m), (m, m)], [(W - m - f, m), (W - m - f, m + f), (W - m, m + f)]]      # a page with its corner turned
    if kind == 'zig':
        def saw(a, b, nx, ny, k): return [(a[0] + (b[0] - a[0]) * i / k + (nx if i % 2 else 0), a[1] + (b[1] - a[1]) * i / k + (ny if i % 2 else 0)) for i in range(k + 1)]
        return [saw((13, 13), (W - 13, 13), 0, -8, 30) + saw((W - 13, 13), (W - 13, H - 13), 8, 0, 20) + saw((W - 13, H - 13), (13, H - 13), 0, 8, 30) + saw((13, H - 13), (13, 13), -8, 0, 20)]
    if kind == 'hatch': b = [[(x * .955, y * .94) for x, y in s] for s in frame(p, 'box')]; return b + [[(20 + i * 8.3, H * .94 - 3), (12 + i * 8.3, H - 3)] for i in range(34)] + [[(W * .955 - 4, 22 + i * 8.3), (W - 3, 14 + i * 8.3)] for i in range(21)]
    if kind == 'tape': return frame(p, 'box') + [[(4, 34), (34, 4), (46, 16), (16, 46), (4, 34)], [(W - 34, H - 4), (W - 4, H - 34), (W - 16, H - 46), (W - 46, H - 16), (W - 34, H - 4)]]
    if kind == 'bubble': return [[(m, m), (W - m, m + 1), (W - m, H - m - 22), (96, H - m - 21), (54, H - 5), (62, H - m - 21), (m, H - m - 22), (m, m)]]


NINE = {'timetable': ('clock', 'soft'), 'calendar': ('diary', 'box'), 'free': ('cuppa', 'scallop'), 'network': ('web', 'bubble'), 'revision': ('pencil', 'fold'), 'resources': ('books', 'twice'), 'games': ('pad', 'zig'), 'themes': ('palette', 'tape'), 'mahjong': ('tile', 'hatch')}


def lines(sheet, strokes, w, seed, wander=1.):
    p = Pad(); [p.k.append(('l', np.array(s, float), 1)) for s in strokes]; mid = np.array([sheet.w, sheet.h]) / SS / 2
    for i in range(len(p.k)): p.k[i] = ('l', p.k[i][1] - mid + 50, 1)
    ink(sheet, p, *mid, 100, w, seed, wander=wander, solid=False)


def nine():
    extra = {'timetable': [('_spark', 48, 52, 26), ('bolt', 252, 52, 38)], 'calendar': [('_star', 46, 48, 28), ('_wig', 254, 60, 42)], 'free': [('_curl', 50, 62, 46), ('heart', 250, 54, 34)], 'network': [('_plus', 38, 44, 20), ('_dot3', 262, 60, 30)], 'revision': [('_x', 48, 50, 22), ('_star', 240, 76, 32)], 'resources': [('bulb', 48, 60, 46), ('_zig', 250, 56, 42)], 'games': [('ghost', 50, 58, 42), ('_spark', 252, 54, 34)], 'themes': [('_hash', 48, 58, 30), ('eye', 248, 56, 48)], 'mahjong': [('dots', 60, 66, 60), ('_ring', 246, 56, 28)]}
    for nm, (d, fr) in NINE.items():
        out = []
        for f in range(3):
            s = blank(W, H); lines(s, frame(None, fr), 4.6, 100 + f * 7); ink(s, made(d), W / 2, 66 if nm == 'network' else 76, 108 if nm == 'network' else 126, 4.1, 200 + f, wander=.72); [ink(s, made(n), x, y, z, 3.2, 300 + f + i * 11, -8 + i * 14) for i, (n, x, y, z) in enumerate(extra[nm])]; out.append(small(s, 2))
        save(nm, cv2.vconcat(out))


def rounds(x, y, X, Y, q): return [(cx + q * math.cos(math.radians(a + e)), cy + q * math.sin(math.radians(a + e))) for cx, cy, a in ((X - q, y + q, -90), (X - q, Y - q, 0), (x + q, Y - q, 90), (x + q, y + q, 180)) for e in range(0, 91, 10)]


def frames():
    w, h, m = 420, 260, 8
    for nm, seed, q in (('a', 5, 7), ('b', 9, 15), ('c', 14, 10)): s = blank(w, h); t = rounds(m, m, w - m, h - m, q); lines(s, [t + t[:1]], 4.6, seed, .9); save('frame-' + nm, small(s, 2))
    # the one with a shadow repeats along its sides instead of stretching, so it's ruled straight and its hatching comes round every 9
    h = 258; s = blank(w, h); X, Y = w - 20, h - 20; t = rounds(m, m, X, Y, 8); lines(s, [t + t[:1]], 5, 21, 0); lines(s, [[(i * 9 + 7, Y + 6), (i * 9, h - 4)] for i in range(2, 47)] + [[(X + 6, i * 9 + 7), (w - 4, i * 9)] for i in range(2, 28)], 3, 22, 0); save('frame-h', small(s, 2)); h = 260
    s = blank(150, 60); t = rounds(4, 4, 146, 56, 9); lines(s, [t + t[:1]], 3.8, 31, .6); save('key', small(s, 2))
    s = blank(600, 16); lines(s, [[(3, 8), (597, 8)]], 4.6, 41, 1.6); save('line', small(s, 2))
    s = blank(120, 120); lines(s, [[(i * 12 - 126, 126), (i * 12, -6)] for i in range(0, 22)], 2.8, 51, .0); save('hatch', small(s, 2))
    s = blank(300, 16); lines(s, [[(x, 8 + 4.2 * math.sin(x * 2 * math.pi / 25)) for x in range(-20, 321, 1)]], 3.6, 81, .0); save('zig', small(s, 2))


if __name__ == '__main__':
    what = sys.argv[1:] or ['paper', 'nine', 'frames']
    if 'nine' in what: nine()
    if 'frames' in what: frames()
    if 'paper' in what: save('paper', paper())
