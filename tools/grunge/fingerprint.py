"""Cybergrunge, the Student finder: a fingertip's ridges, grown round a chip set flush in the skin. Nobody's print: noise,
filtered again and again along a field of directions until it runs in ridges.
  big     a sheet's width (2100 x 1300; the chip 700 x 250, its middle at 1050,455)  → finger.png
  small   a phone's (1000 x 1500; the chip 716 x 470, its middle at 500,560)         → finger-s.png
  mini    four small flat prints, for the cards                                      → mini-0.png … mini-3.png
usage: py -I tools/grunge/fingerprint.py <folder> [big small mini]     then tools/grunge/props2.py prints them"""
import sys, os, numpy as np
from PIL import Image
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); from plate import blur
OUT = sys.argv[1]; WANT = sys.argv[2:] or ['big', 'small', 'mini']; os.makedirs(OUT, exist_ok=True)
def smooth(h, w, s, seed): r = np.random.default_rng(seed).normal(0, 1, (h, w)); b = blur(r, s); return b / b.std()
def grow(th, per, seed, n=14, bins=20):
    h, w = th.shape; fy, fx = np.meshgrid(np.fft.fftfreq(h), np.fft.rfftfreq(w), indexing='ij'); a = np.random.default_rng(seed).normal(0, 1, (h, w)); fil = []
    for k in range(bins):                                       # a pass band at the ridges' pitch, across each direction
        t = k * np.pi / bins + np.pi / 2; u = fx * np.cos(t) + fy * np.sin(t); v = -fx * np.sin(t) + fy * np.cos(t); s = .16 / per; f0 = 1 / per
        fil.append(np.exp(-((u - f0) ** 2 + v ** 2) / (2 * s * s)) + np.exp(-((u + f0) ** 2 + v ** 2) / (2 * s * s)))
    b = (th % np.pi) / np.pi * bins; i0 = np.floor(b).astype(int) % bins; f = b - np.floor(b)
    for _ in range(n):
        F = np.fft.rfft2(a); r = np.zeros_like(a)
        for k in range(bins):
            q = np.fft.irfft2(F * fil[k], (h, w)); r += q * (np.where(i0 == k, 1 - f, 0) + np.where((i0 + 1) % bins == k, f, 0))
        a = np.tanh(r / r.std() * 1.3)
    return a
def field(h, w, cores, deltas, c=0., wob=.10, seed=3):
    y, x = np.mgrid[0:h, 0:w].astype(float); t = np.full((h, w), float(c))
    for cx, cy in cores: t += .5 * np.arctan2(-(y - cy), x - cx)
    for cx, cy in deltas: t -= .5 * np.arctan2(-(y - cy), x - cx)
    return -(t) + wob * smooth(h, w, w / 14, seed)
for kind in ('big', 'small'):
    if kind not in WANT: continue
    W, H, CW, CH, CX, CY, per, a0 = dict(big=(2100, 1300, 700, 250, 1050, 455, 25., 5), small=(1000, 1500, 716, 470, 500, 560, 34., 6))[kind]; rng = np.random.default_rng(11)      # the sheet and its bleed; the chip; the ridges' pitch
    th = field(H, W, [(CX - CW * .33, CY), (CX + CW * .33, CY)], [(CX - 560, CY + 480), (CX + 600, CY + 500)] if kind == 'big' else [(CX - 420, CY + 560), (CX + 450, CY + 580)])
    a = grow(th, per, a0); y, x = np.mgrid[0:H, 0:W].astype(float)
    qx, qy = np.abs(x - CX) - CW / 2 + 34, np.abs(y - CY) - CH / 2 + 34; sd = np.hypot(np.maximum(qx, 0), np.maximum(qy, 0)) + np.minimum(np.maximum(qx, qy), 0) - 34
    r = .5 + .5 * a; r = r ** .8                                                   # the ridges: broad, with narrow valleys
    pore = np.zeros((H, W)); ys, xs = np.nonzero((a > .97) & (rng.random((H, W)) < .006)); pore[ys, xs] = 1; pore = np.clip(blur(pore, 1.5) * 16, 0, 1)
    hgt = r * (1 + .12 * smooth(H, W, 40, 8)) - .55 * pore + .05 * smooth(H, W, 2, 9); hgt *= np.clip((sd - 2) / 26, 0, 1) ** .6     # flat where the skin meets the chip
    hgt = blur(hgt, 1.1); gy, gx = np.gradient(hgt * 7.5); nz = 1 / np.sqrt(gx ** 2 + gy ** 2 + 1); L = np.array([-.52, -.62, .59]); L /= np.linalg.norm(L)
    nx, ny = -gx * nz, -gy * nz; dif = np.clip(nx * L[0] + ny * L[1] + nz * L[2], 0, 1); hv = L + np.array([0, 0, 1]); hv /= np.linalg.norm(hv); sp = np.clip(nx * hv[0] + ny * hv[1] + nz * hv[2], 0, 1) ** 38
    g = .10 + .58 * dif * (.35 + .65 * r) + .30 * sp
    vg = np.exp(-((((x - CX + 40) / (620 if kind == 'big' else 520)) ** 2 + ((y - CY + 25) / (430 if kind == 'big' else 560)) ** 2) ** 1.3)); g *= .13 + .98 * vg                                        # a fingertip falls away from the light
    g *= .35 + .65 * np.clip(sd / 16, 0, 1)
    Image.fromarray((np.clip(g, 0, 1) * 65535).astype(np.uint16)).save(OUT + ('/finger.png' if kind == 'big' else '/finger-s.png'))
if 'mini' in WANT:
    W, H = 300, 380; y, x = np.mgrid[0:H, 0:W].astype(float)
    P = [([(150, 165), (150, 215)], [(40, 330), (262, 335)], 0), ([(150, 175)], [(45, 320)], .25), ([(128, 170), (178, 218)], [(30, 330), (275, 300)], 0), ([(152, 178)], [(258, 322)], -.25)]
    for k, (c, d, o) in enumerate(P):
        th = field(H, W, c, d, 0 if len(c) == 2 else np.pi / 4 * (1 if o > 0 else 1) * 0, .12, 20 + k); a = grow(th, 10.5, 30 + k)
        e = 1 - np.clip((((x - 150) / 138) ** 2 + ((y - 195) / 182) ** 2) ** .5 + .05 * smooth(H, W, 9, 50 + k) - .86, 0, .14) / .14
        ink = np.clip((a + .25 + .35 * smooth(H, W, 22, 60 + k) * .6) * 3 + .5, 0, 1) * e * np.clip(1.2 + .5 * smooth(H, W, 2.2, 70 + k), 0, 1)
        Image.fromarray((ink * 255).astype(np.uint8)).save(OUT + '/mini-%d.png' % k)
