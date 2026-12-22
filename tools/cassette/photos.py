#!/usr/bin/env python3
"""Cassette Futurism's pictures: all photographs, cut out and cropped, never drawn.

FROM  Unsplash (Unsplash licence: free to use, no credit needed; credited here anyway)
        photo-1573399054516-90665ecc44be  the television          Diego Gonzalez
        photo-1613239711900-217ccdbccad0  the cassette player     Manish Das
        photo-1494232410401-ad00d5433cfa  the cassette            Namroud Gorguis
        photo-1697465379722-98040bb9c509  Theme finder            nik radzi
        photo-1793107240775-bbb331683fc9  the wallpaper           IONEL LAGAILLARDE (one repeat of it: nobody in the picture is used)
        photo-1763392199096-6efd9d28d8cc  the shelves             Zoshua Colah
        photo-1586187543706-b43086b30978  the disk                Everyday basics
        and the rooms: see ROOMS
      Pexels (Pexels licence: the same), by number: see SHOWS
      Internet Archive: shuttle_remarkable_flying_machine, NASA, 1981. A work of the US government, so public domain
MAKES images/cassette/*.webp
      Makers' badges and a sticker are painted out. Nothing else in them is changed but the size, the light and the edges.
RUN   python3 tools/cassette/photos.py <folder for the originals>      (opencv-python)
"""
import pathlib, subprocess, sys
import cv2, numpy as np

ROOT = pathlib.Path(__file__).resolve().parents[2]; OUT = ROOT / 'images' / 'cassette'; OUT.mkdir(exist_ok=True); SRC = pathlib.Path(sys.argv[1]); SRC.mkdir(exist_ok=True)
S = 1.875                                              # the outlines below were read off at 1600 across; the originals are 3000


def photo(i, w=3000):
    p = SRC / f'{i}-{w}.jpg'
    if not p.exists(): subprocess.run(['curl', '-sfL', '-m', '90', '-o', str(p), f'https://images.unsplash.com/{i}?fm=jpg&q=85&w={w}' if i.startswith('photo') else f'https://images.pexels.com/photos/{i}/pexels-photo-{i}.jpeg?auto=compress&cs=tinysrgb&w={w}'], check=True)
    return cv2.imread(str(p))


def mask(shape, poly, k=1.):
    m = np.zeros(shape[:2], 'uint8'); cv2.fillPoly(m, [np.round(np.array(poly, float) * k * 16).astype('int32')], 255, cv2.LINE_AA, 4); return m


def save(name, im, w, q=86):
    h = round(im.shape[0] * w / im.shape[1]); cv2.imwrite(str(OUT / (name + '.webp')), cv2.resize(im, (w, h), interpolation=cv2.INTER_AREA), [cv2.IMWRITE_WEBP_QUALITY, q]); print(name, w, h)


def cut(im, m, box, k=1.): x0, y0, x1, y1 = [round(v * k) for v in box]; return np.dstack([im, m])[y0:y1, x0:x1]


def disc(im, cx, cy, r, inset):
    x, y, n = round((cx - r) * S), round((cy - r) * S), round(2 * r * S); c = im[y:y + n, x:x + n]; m = np.zeros((n, n), 'uint8'); cv2.circle(m, (n // 2, n // 2), n // 2 - inset, 255, -1, cv2.LINE_AA); return np.dstack([c, m])


def unbadge(im, boxes):
    m = np.zeros(im.shape[:2], 'uint8')
    for x0, y0, x1, y1 in boxes: m[round(y0 * S):round(y1 * S), round(x0 * S):round(x1 * S)] = 255
    out = cv2.inpaint(im, m, 9, cv2.INPAINT_TELEA); soft = cv2.GaussianBlur(out, (0, 0), 7); g = np.random.default_rng(3).normal(0, 3.5, im.shape[:2] + (1,)); k = cv2.GaussianBlur(m, (0, 0), 1.5)[..., None] / 255.
    return np.clip(out * (1 - k) + (soft + g) * k, 0, 255).astype('uint8')


# ── the television: the case with a hole where the tube is, and the tube ──
TV = [(380, 300), (381, 272), (387, 259), (400, 252), (430, 250.8), (800, 247), (1155, 255), (1275, 257.5), (1400, 260.5), (1430, 263.5), (1442.5, 272), (1448, 285), (1448, 291), (1445, 293), (1445.5, 620), (1447.5, 870), (1446.5, 905), (1442, 925), (1432, 936.5), (1420, 940.5), (1215, 943), (1000, 946.5), (800, 946.5), (600, 941.5), (440, 936.5), (401, 933.5), (386, 924), (377.5, 905), (376, 865), (377.5, 600)]
GLASS = [(479, 590), (481, 480), (487, 395), (491, 376), (502, 368), (540, 362.5), (600, 358), (680, 356), (800, 355), (920, 358), (1000, 362), (1055, 367), (1085, 370), (1099, 377), (1104, 390), (1106, 430), (1107, 590), (1105, 720), (1103, 785), (1098, 806), (1086, 817), (1050, 822), (950, 829), (800, 832.5), (650, 828), (540, 819), (505, 815), (491, 807), (485, 790), (481, 710)]
t = unbadge(photo('photo-1573399054516-90665ecc44be'), [(1291, 312, 1345, 340), (1366, 303, 1425, 390), (1342, 566, 1386, 598), (1338, 598, 1392, 612)]); box = (374, 244, 1450, 949)
t = np.clip((t.astype('float32') / 255) ** .86 * 262, 0, 255).astype('uint8')
save('tube', t[round(352 * S):round(836 * S), round(475 * S):round(1110 * S)], 640, 80)
hole = cv2.GaussianBlur(mask(t.shape, GLASS, S), (0, 0), 1.2); save('tv', cut(t, cv2.subtract(mask(t.shape, TV, S), hole), box, S), 1200)
save('knob', disc(t, 1359, 448, 59, 2), 160)

# ── the player: open at the door and the nameplate, and pulled back from orange to the silver it is ──
BOX = [(311, 222), (312, 218), (320, 216), (325, 204.5), (390, 203.5), (580, 202), (640, 201), (760, 199.5), (900, 196.5), (960, 195.5), (1020, 194.5), (1225, 189), (1283, 189), (1288, 202.5), (1295.5, 204), (1298, 210), (1298, 265), (1297, 600), (1296.5, 745), (1290.5, 755), (960, 754.5), (640, 753.5), (328, 751.5), (323, 746), (317, 480), (312, 270)]
DOOR = [(673, 392), (676, 389), (919, 386), (921.5, 390), (922, 512), (918, 517), (880, 517), (865, 534), (730, 535), (716, 519), (678, 519), (674, 515)]
b = unbadge(photo('photo-1613239711900-217ccdbccad0'), [(785, 623, 813, 652), (776, 537, 820, 550)]); cv2.rectangle(b, (round(725 * S), round(685 * S)), (round(876 * S), round(706 * S)), (14, 14, 14), -1)
f = b.astype('float32') / 255; f = f * np.array([1.30, 1.10, 1.0], 'float32'); y = f.mean(2, keepdims=True); f = np.clip(y + (f - y) * .8, 0, 1) ** .74; b = np.clip(f * 258, 0, 255).astype('uint8'); box = (308, 185, 1301, 758)
save('player', cut(b, cv2.subtract(mask(b.shape, BOX, S), cv2.GaussianBlur(mask(b.shape, DOOR, S), (0, 0), .8)), box, S), 1200)
save('cone', disc(b, 1120, 571, 143, 3), 320)
# Eject: a key for the slot under the door, out of a clean piece of the same metal, toned to what's round it and lit as the rest is, from above
e = b[round(326 * S):round(370 * S), round(958 * S):round(1092 * S)].astype('float32'); near = b[round(620 * S):round(645 * S), round(700 * S):round(770 * S)].reshape(-1, 3).mean(0); e = cv2.resize(e, (320, 104), interpolation=cv2.INTER_CUBIC)
e = (e - e.mean((0, 1))) * .8 + near * 1.16; v = np.linspace(1.06, .95, 104)[:, None, None] * np.ones((1, 320, 1)); v[:6] = 1.36; v[-6:] = .84; v[:, :5] *= 1.04; v[:, -5:] *= 1.04
e = cv2.GaussianBlur(np.clip(e * v, 0, 255).astype('uint8'), (0, 0), .8)
for name, h, b in (('eject', 173, 20), ('eject-tv', 244, 30)):          # the black round it is in the picture, so it can only be the same on every side: 480 across, on the player and on the little television of a phone
    save(name, cv2.copyMakeBorder(cv2.resize(e, (480 - 2 * b, h - 2 * b), interpolation=cv2.INTER_AREA), b, b, b, b, cv2.BORDER_CONSTANT, value=(8, 9, 11)), 240)

# ── the cassette: its label taken back to white paper (the page dyes it), and what turns, apart ──
a = photo('photo-1494232410401-ad00d5433cfa'); a = a[600:1400, 900:2100].copy()
body = np.zeros(a.shape[:2], 'uint8'); x0, y0, x1, y1, r = 73, 68, 1117, 732, 24
cv2.rectangle(body, (x0 + r, y0), (x1 - r, y1), 255, -1); cv2.rectangle(body, (x0, y0 + r), (x1, y1 - r), 255, -1); [cv2.circle(body, c, r, 255, -1, cv2.LINE_AA) for c in ((x0 + r, y0 + r), (x1 - r, y0 + r), (x0 + r, y1 - r), (x1 - r, y1 - r))]
cv2.fillPoly(body, [np.array([(73, 494), (62, 503), (61, 670), (73, 680)])], 255, cv2.LINE_AA); cv2.fillPoly(body, [np.array([(1117, 497), (1126, 506), (1127, 668), (1117, 677)])], 255, cv2.LINE_AA)
hsv = cv2.cvtColor(a, cv2.COLOR_BGR2HSV); lab = cv2.morphologyEx(((hsv[..., 1] > 40) & (hsv[..., 2] > 150) & (hsv[..., 0] > 15) & (hsv[..., 0] < 40)).astype('uint8') * 255, cv2.MORPH_CLOSE, np.ones((5, 5), 'uint8')); lab[:112] = 0; lab[556:] = 0; lab = cv2.GaussianBlur(lab, (0, 0), .8)
g = a[..., 1].astype('float32'); g = np.clip(238 + (g - np.median(g[lab > 200])) * 1.5, 0, 255); q = lab[..., None] / 255.; w = np.clip(a * (1 - q) + g[..., None] * q, 0, 255).astype('uint8')
hubs = [(372, 368), (819, 368)]; al = body.copy()
for i, (cx, cy) in enumerate(hubs):
    if not i: h = a[cy - 62:cy + 62, cx - 62:cx + 62].copy(); v = h.min(2).astype('float32'); d = np.hypot(*np.mgrid[-62:62, -62:62]); hm = np.clip((v - np.median(v[d < 34]) - 14) / 16, 0, 1) * 255; hm[d < 32] = 0; hm[(d > 49) & (d <= 60)] = 255; hm[d > 60] = 0; h = np.where((d[..., None] > 49), np.clip(h * 1.12, 0, 255), h).astype('uint8'); hm = cv2.GaussianBlur(hm.astype('uint8'), (0, 0), .6); save('hub', np.dstack([h, hm]), 124)
    cv2.circle(al, (cx, cy), 60, 0, -1, cv2.LINE_AA)
save('tape', np.dstack([w, al])[64:736, 58:1130], 720); z = np.zeros_like(a); save('label', np.dstack([z, lab])[64:736, 58:1130], 360, 80)

# ── what each tape has on it ──
SHOWS = {'timetable': ('923311', .55, .62), 'calendar': ('9403177', .42, .55), 'free': ('2927586', .45, .6), 'network': ('774448', .5, .5), 'revision': ('28077390', .62, .5), 'resources': ('6550462', .45, .45), 'games': ('16781975', .52, .55), 'themes': ('photo-1697465379722-98040bb9c509', .42, .45), 'mahjong': ('34222069', .5, .5)}   # which, and where to look
for nm, (i, u, v) in SHOWS.items():
    p = photo(i, 1200); H, W = p.shape[:2]; R = 635 / 484; cw, ch = (W, W / R) if W / H < R else (H * R, H); cw *= .92; ch *= .92; x, y = (W - cw) * u, (H - ch) * v; save('on-' + nm, p[int(y):int(y + ch), int(x):int(x + cw)], 440, 74)

# ── side B: stills from the film, one above another ──
T = 'https://archive.org/download/shuttle_remarkable_flying_machine/shuttle_remarkable_flying_machine.thumbs/shuttle_remarkable_flying_machine_%06d.jpg'; strip = []
for at in (54, 234, 354, 654, 1014, 1134, 1374, 1614):
    p = SRC / f'nasa-{at}.jpg'
    if not p.exists(): subprocess.run(['curl', '-sfL', '-m', '60', '-o', str(p), T % at], check=True)
    i = cv2.imread(str(p)); h, w = i.shape[:2]; i = i[int(h * .03):int(h * .97), int(w * .03):int(w * .97)]; strip.append(cv2.resize(i, (320, 244), interpolation=cv2.INTER_CUBIC))
save('side-b', cv2.vconcat(strip), 320, 72)


# ── the wall: one repeat of a real wallpaper, squared up, evened out, its edges faded into each other ──
def repeat(im, W=512, H=336):
    g = cv2.cvtColor(im, cv2.COLOR_BGR2GRAY).astype('float32'); g -= cv2.GaussianBlur(g, (0, 0), 60); f = np.fft.fft2(g, (2048, 2048)); ac = np.fft.fftshift(np.fft.ifft2(f * np.conj(f)).real)
    def peak(x, y, r=34): q = ac[1024 + y - r:1024 + y + r, 1024 + x - r:1024 + x + r]; j, i = np.unravel_index(q.argmax(), q.shape); return np.array([x - r + i, y - r + j], float)
    u, v = peak(507, -14), peak(3, 330); print('repeat', u, v); a = np.array([70., 60.]); m = .22; src = np.float32([a, a + u, a + v]); M = cv2.getAffineTransform(np.float32([[0, 0], [W, 0], [0, H]]), src)
    big = cv2.warpAffine(im, M @ np.array([[1, 0, 0], [0, 1, 0], [0, 0, 1.]]), (round(W * (1 + m)), round(H * (1 + m))), flags=cv2.INTER_AREA | cv2.WARP_INVERSE_MAP).astype('float32'); big *= big.mean((0, 1)) / cv2.GaussianBlur(big, (0, 0), 90)
    n = round(W * m); k = np.linspace(0, 1, n)[None, :, None]; big[:, :n] = big[:, :n] * k + big[:, W:W + n] * (1 - k); n = round(H * m); k = np.linspace(0, 1, n)[:, None, None]; big[:n] = big[:n] * k + big[H:H + n] * (1 - k); return np.clip(big[:H, :W], 0, 255)


w = photo('photo-1793107240775-bbb331683fc9'); w = repeat(w[0:1180, 600:1480]).astype('float32'); w = np.clip(w + (w - cv2.GaussianBlur(w, (0, 0), 3, borderType=cv2.BORDER_REFLECT_101)) * 1.1, 0, 255); w = np.clip(w.mean((0, 1)) + (w - w.mean((0, 1))) * 1.5, 0, 255)      # as crisp as it would have been
for nm, g, k, tint in (('wall-day', .62, 1.02, (1.06, 1.02, .98)), ('wall-night', 1.05, .62, (1.05, .98, .94))): save(nm, np.clip((w / 255) ** g * 255 * k * np.array(tint), 0, 255).astype('uint8'), 384, 84)

# ── the shelf: a board's face, and the light along its top ──
b = photo('photo-1763392199096-6efd9d28d8cc', 2400); b = b[300:520, 100:2300].astype('float32'); b = b * np.array([.50, .56, .66]); save('shelf', np.clip(b, 0, 255).astype('uint8'), 1100, 80)

# ── a floppy disk: the maker's name off the shutter, its plastic taken to white for the page to dye ──
S = 2400 / 900; d = unbadge(photo('photo-1586187543706-b43086b30978', 2400), [(316, 226, 455, 350)]); d[:] = np.where(True, d, d)
m = mask(d.shape, [(172, 206), (178, 203.5), (228, 204), (234, 213), (250, 213), (254, 207), (309, 206), (311, 203.5), (607, 204.5), (610, 214), (622, 214), (629, 206), (681, 203), (688, 206), (708, 205), (737, 232), (738, 784), (733, 791), (178, 790.5), (173, 786)], S); sh = mask(d.shape, [(309, 205), (608, 205), (608, 393), (601, 399), (316, 399), (309, 393)], S)
f = d.astype('float32'); y = f.mean(2, keepdims=True); f = np.where((sh > 60)[..., None], y * np.array([1, 1, 1.01]), np.clip(y * 1.22, 0, 255)); f = np.where((d.max(2) < 60)[..., None], d, f); save('disk', cut(np.clip(f, 0, 255).astype('uint8'), m, (168, 200, 741, 794), S), 400); z = cv2.subtract(m, sh); save('disk-dye', cut(np.zeros_like(d), z, (168, 200, 741, 794), S), 400, 80)

# ── a drawer from a library's catalogue, the one with nothing in its holder;  a telephone's dial;  a screw ──
c = photo('6333743', 4800); q = 4800 / 1500; c = c[round(528.5 * q):round(646.5 * q), round(1073 * q):round(1223.5 * q)]; save('drawer', c, 440, 84)
# The telephone was photographed at a slant, so the plate in the middle of its dial isn't in the middle: put it there, or nothing on it can be
t = photo('13768924', 2400).astype('float32'); IN, RI, OUT_, RO = np.array([1386., 1002.5]), 214., np.array([1364.5, 981.]), 361.; n = 360; g = (np.mgrid[0:n, 0:n][::-1].astype('float64') - (n - 1) / 2) / (n / 2) * RO; rr = np.hypot(*g); f = np.clip((rr - RI) / (RO - RI), 0, 1)
t = cv2.remap(t, (g[0] + IN[0] * (1 - f) + OUT_[0] * f).astype('float32'), (g[1] + IN[1] * (1 - f) + OUT_[1] * f).astype('float32'), cv2.INTER_AREA if False else cv2.INTER_CUBIC); m = (np.clip(RO - 3 - rr, 0, 2) / 2 * 255).astype('uint8'); save('dial', np.dstack([np.clip(t, 0, 255).astype('uint8'), m]), 210, 90)
k = photo('photo-1494232410401-ad00d5433cfa')[660:730, 965:1035]; k = cv2.resize(k, (280, 280), interpolation=cv2.INTER_CUBIC); k = k[42:238, 42:238]; m = np.zeros(k.shape[:2], 'uint8'); cv2.circle(m, (102, 98), 88, 255, -1, cv2.LINE_AA); g = cv2.GaussianBlur(k, (0, 0), 1.2).astype('float32').mean(2, keepdims=True); save('screw', np.dstack([np.clip(g * 1.35 * np.array([1, 1, 1.02]), 0, 255).astype('uint8'), m]), 40)

# ── the rooms: behind each page. Softened a little, so what's in front of them reads ──
ROOMS = {'timetable': ('photo-1738918937796-743064feefa1', 1.0), 'calendar': ('photo-1662727248197-5b56a27e5ab6', 1.25), 'free': ('2927586', 1.0), 'finder': ('774448', .9), 'revision': ('photo-1655204903983-73007f15cb3e', 1.1), 'resources': ('6550462', .95), 'games': ('photo-1511512578047-dfb367046420', 1.1), 'themes': ('photo-1697465379722-98040bb9c509', 1.0), 'mahjong': ('13712532', .85), 'signin': ('photo-1566612453429-50faafea3e5f', 1.0)}
for nm, (i, k) in ROOMS.items():
    r = photo(i, 2400); r = cv2.resize(r, (1600, round(r.shape[0] * 1600 / r.shape[1])), interpolation=cv2.INTER_AREA); r = r[max(0, (r.shape[0] - 1067) // 2):][:1067]; save('room-' + nm, cv2.GaussianBlur(np.clip(r.astype('float32') * k, 0, 255).astype('uint8'), (0, 0), .7), 1600, 66)
