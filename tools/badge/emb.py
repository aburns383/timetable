# An embroidered patch, lit three ways, for the Coquette sticker (images/badge/emb-l/c/r.webp).
# A height map of real stitching (a tatami fill in brick-set rows, a merrowed rope border, a satin ring, satin-stitch numerals
# with a darker satin outline), shaded from its normals; matte thread, no specular. Cast shadows between the raised parts differ per light.
import numpy as np, sys, os
from PIL import Image, ImageDraw, ImageFont, ImageFilter
N = 768; rng = np.random.default_rng(11)
OUT = sys.argv[1]
yy, xx = np.mgrid[0:N, 0:N].astype(np.float32)

_fy = np.fft.fftfreq(N)[:, None]; _fx = np.fft.rfftfreq(N)[None, :]
def blur(a, r):
    G = np.exp(-2 * np.pi ** 2 * r * r * (_fx ** 2 + _fy ** 2)); return np.fft.irfft2(np.fft.rfft2(a.astype(np.float32)) * G, s=a.shape).astype(np.float32)

def edt_src(feat):
    n0, n1 = feat.shape; ys = np.arange(n0)[:, None]
    f = np.maximum.accumulate(np.where(feat, ys, -10**6), axis=0)
    b = np.minimum.accumulate(np.where(feat, ys, 10**6)[::-1], axis=0)[::-1]
    df, db = ys - f, b - ys; ry = np.where(df <= db, f, b)
    g = np.minimum(df, db).astype(np.float64) ** 2; g[(ry < 0) | (ry >= n0)] = 1e12; ry = np.clip(ry, 0, n0 - 1)
    xs = np.arange(n1); cost = ((xs[None, :] - xs[:, None]) ** 2).astype(np.float64)
    d = np.empty((n0, n1)); sx = np.empty((n0, n1), int)
    for y0 in range(0, n0, 16):
        tot = cost[None] + g[y0:y0 + 16][:, None, :]; am = tot.argmin(2); sx[y0:y0 + 16] = am
        d[y0:y0 + 16] = np.take_along_axis(tot, am[:, :, None], 2)[:, :, 0]
    sy = ry[np.arange(n0)[:, None], sx]
    return np.sqrt(d).astype(np.float32), sy, sx

# ---- the patch: a rounded square with a gentle scallop, drawn big and shrunk for a clean edge
def patch_mask():
    S = 4; M = Image.new('L', (N * S, N * S), 0); d = ImageDraw.Draw(M); m, r = 30 * S, 96 * S
    d.rounded_rectangle([m, m, N * S - m, N * S - m], r, fill=255)
    k, rad = 6, 58 * S; L, R = m + r, N * S - m - r
    for i in range(k):
        t = L + (R - L) * (i + .5) / k
        ins = rad - 9 * S
        for cx, cy in ((t, m + ins), (t, N * S - m - ins), (m + ins, t), (N * S - m - ins, t)): d.ellipse([cx - rad, cy - rad, cx + rad, cy + rad], fill=255)
    return np.asarray(M.resize((N, N), Image.LANCZOS), dtype=np.float32) / 255
P = patch_mask(); Pb = P > .5
edge = Pb & ~(np.pad(Pb, 1)[:-2, 1:-1] & np.pad(Pb, 1)[2:, 1:-1] & np.pad(Pb, 1)[1:-1, :-2] & np.pad(Pb, 1)[1:-1, 2:])
ey, ex = np.nonzero(edge); ang = np.arctan2(ey - N / 2, ex - N / 2); o = np.argsort(ang); ey, ex = ey[o], ex[o]
seg = np.hypot(np.diff(ex, append=ex[0]), np.diff(ey, append=ey[0])); s_arc = np.concatenate([[0], np.cumsum(seg)[:-1]])
Simg = np.zeros((N, N), np.float32); Simg[ey, ex] = s_arc
feat = np.zeros((N, N), bool); feat[ey, ex] = True
dist, sy, sx = edt_src(feat); d_in = np.where(Pb, dist, 0); s_b = Simg[sy, sx]

# ---- the stitching
H = np.zeros((N, N), np.float32); C = np.zeros((N, N, 3), np.float32)
def hexc(h): return np.array([int(h[i:i + 2], 16) for i in (1, 3, 5)], np.float32) / 255
def rowshade(key): return ((key.astype(np.uint64) * np.uint64(2654435761)) % np.uint64(1000)).astype(np.float32) / 1000
# 1. tatami fill: rows at a fixed angle, each row a run of stitches set in a brick pattern, a needle dip at every end
th = np.deg2rad(16); a = xx * np.cos(th) + yy * np.sin(th); b = -xx * np.sin(th) + yy * np.cos(th)
pw, Ls = 6.0, 60.0; r = np.floor(b / pw); u = (b / pw - r) * 2 - 1
off = rowshade(r.astype(np.int64) * 7919) * Ls; sg = np.floor((a + off) / Ls); da = np.abs(((a + off) / Ls - sg - .5)) * Ls
hg = np.sqrt(np.clip(1 - u ** 2, 0, 1)) * 1.9 * (1 - .55 * np.exp(-((Ls / 2 - da) / 3.5) ** 2))
tone = .93 + .14 * rowshade(r.astype(np.int64) * 104729 + sg.astype(np.int64) * 31)
ground = hexc('#f4d3dd'); H += hg; C[:] = ground * tone[..., None] * (.82 + .18 * (hg / 1.9))[..., None]
# 2. the merrowed rope border (stitches run across it)
Bw = 46.0; t = np.clip(d_in / Bw, 0, 1); inb = (d_in < Bw) & Pb
hb = np.clip(np.sin(np.pi * t ** .8), 0, None) ** .75 * 15; ph = (s_b / 5.2) % 1; hb += (np.sqrt(np.clip(1 - (ph * 2 - 1) ** 2, 0, 1))) * 1.6 * (t > .04)
mb = np.clip((Bw - d_in) / 2.5, 0, 1) * Pb; H += hb * mb
bt = hexc('#b3305a') * (.9 + .2 * rowshade(np.floor(s_b / 5.2).astype(np.int64) * 7 + 3))[..., None]
C = C * (1 - mb[..., None]) + bt * mb[..., None]
# 3. a thin satin ring inside it
def rr_sdf(cx, cy, hw, hh, rad):
    qx = np.abs(xx - cx) - (hw - rad); qy = np.abs(yy - cy) - (hh - rad)
    return np.hypot(np.maximum(qx, 0), np.maximum(qy, 0)) + np.minimum(np.maximum(qx, qy), 0) - rad
sd = rr_sdf(N / 2, N / 2, N / 2 - 30 - 80, N / 2 - 30 - 80, 44); ring = np.clip(1 - (np.abs(sd) - 5) / 1.5, 0, 1)
ph2 = ((xx + yy) / 4.2) % 1; H += ring * (6 + 1.2 * np.sqrt(np.clip(1 - np.abs(np.abs(sd) / 5.5), 0, 1))) * (.9 + .1 * np.sin(ph2 * 6.283))
C = C * (1 - ring[..., None]) + hexc('#c84470') * (.94 + .1 * np.sin(ph2 * 6.283))[..., None] * ring[..., None]
# 4. the numerals, satin stitch: rows 20 over 26, in Playfair Display Italic ExtraBold (the Coquette theme's own face), lining figures.
# numerals.png (white on black, twice the patch's size) was drawn from that font in a browser; nothing else here needs the font.
LM = Image.open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'numerals.png')).convert('L').resize((N * 2, N * 2), Image.LANCZOS)
Lm = np.asarray(LM.resize((N, N), Image.LANCZOS), dtype=np.float32) / 255
Lb = Lm > .5; lfeat = Lb & ~(np.pad(Lb, 1)[:-2, 1:-1] & np.pad(Lb, 1)[2:, 1:-1] & np.pad(Lb, 1)[1:-1, :-2] & np.pad(Lb, 1)[1:-1, 2:])
ld, _, _ = edt_src(lfeat); sdl = np.where(Lb, ld, -ld)                      # positive inside the letters
gy, gx = np.gradient(blur(sdl, 1.2)); gl = np.hypot(gx, gy) + 1e-6; nx, ny = gx / gl, gy / gl
# satin fill: threads cross the strokes at a fixed slant; the stitches sit on a soft pad
th2 = np.deg2rad(64); b2 = -xx * np.sin(th2) + yy * np.cos(th2); a2 = xx * np.cos(th2) + yy * np.sin(th2)
ps = 4.6; r2 = np.floor(b2 / ps); u2 = (b2 / ps - r2) * 2 - 1
pad = np.clip(sdl / 13, 0, 1); pad = pad * pad * (3 - 2 * pad)
hl = pad * 9 + np.sqrt(np.clip(1 - u2 ** 2, 0, 1)) * 1.5 * (pad > .15)
ml = np.clip(sdl / 1.5 + .5, 0, 1); H += hl * ml
lt = hexc('#d24b77') * (.92 + .16 * rowshade(r2.astype(np.int64) * 977 + np.floor(a2 / 70).astype(np.int64) * 13))[..., None]
C = C * (1 - ml[..., None]) + lt * ml[..., None]
# satin outline round them, darker, its stitches across it
out_w = 9.5; mo = np.clip((out_w - np.maximum(-sdl, 0)) / 1.5, 0, 1) * (sdl < 0.5)
tx_, ty_ = -ny, nx; phl = ((xx * tx_ + yy * ty_) / 3.6) % 1
ho = (np.sqrt(np.clip(1 - (np.clip(-sdl, 0, out_w) / out_w * 2 - 1) ** 2, 0, 1)) * 5.5 + np.sqrt(np.clip(1 - (phl * 2 - 1) ** 2, 0, 1)) * .9) * mo
H += ho + 0; C = C * (1 - mo[..., None]) + (hexc('#8c2246') * (.92 + .14 * rowshade(np.floor((xx * tx_ + yy * ty_) / 3.6).astype(np.int64) * 5 + 1))[..., None]) * mo[..., None]
# the outside of the patch stays clear; tone of the border colour behind the edge so the shrunk edge has no halo
H *= P

# ---- light it three ways (matte thread)
def light(lx, ly, lz=.62):
    Hs = blur(H, .6); gy_, gx_ = np.gradient(Hs); k = 1.15
    nz = 1 / np.sqrt(1 + (k * gx_) ** 2 + (k * gy_) ** 2); nxx, nyy = -k * gx_ * nz, -k * gy_ * nz
    n = float(np.sqrt(lx * lx + ly * ly + lz * lz)); lx, ly, lz = lx / n, ly / n, lz / n
    diff = np.clip(nxx * lx + nyy * ly + nz * lz, 0, 1); amb, kd = .34, .78
    sh = (amb + kd * diff) / (amb + kd * lz)
    # cavities and the shadow a raised part throws away from the light
    ao = np.clip((blur(H, 7) - H) / 9, 0, 1); sh *= 1 - .45 * ao
    h2 = np.hypot(lx, ly); dx, dy = lx / h2, ly / h2; sh_cast = np.zeros_like(H)
    for tt in (5, 10, 16, 23):
        Hh = np.roll(np.roll(H, int(round(-dy * tt)), 0), int(round(-dx * tt)), 1)
        sh_cast = np.maximum(sh_cast, np.clip((Hh - H - tt * (lz / h2) * .55) / 5, 0, 1))
    sh *= 1 - .5 * blur(sh_cast, 1.6)
    col = np.clip(C * sh[..., None], 0, 1)
    return col
base = Image.new('RGBA', (N, N)); A = (np.clip(P, 0, 1) * 255).astype(np.uint8)
for name, (lx, ly) in {'l': (-.72, -.5), 'c': (0, -.72), 'r': (.72, -.5)}.items():
    rgb = light(lx, ly); fill = rgb * P[..., None] + hexc('#b3305a')[None, None] * .85 * (1 - P[..., None])
    im = Image.fromarray((fill * 255).astype(np.uint8), 'RGB').resize((384, 384), Image.LANCZOS)
    al = Image.fromarray(A, 'L').resize((384, 384), Image.LANCZOS); im.putalpha(al)
    im.save(os.path.join(OUT, 'emb-' + name + '.webp'), 'WEBP', quality=80, method=5); print(name, os.path.getsize(os.path.join(OUT, 'emb-' + name + '.webp')))
