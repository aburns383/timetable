"""Cybergrunge: the two printed textures that are not pictures of anything, made here from noise (nothing downloaded):

  images/grunge/card.webp     the ground of Home's Now card: a marbled field through the plates' dot screen, kept between
                              the plate's dark ground and its red, never lighter, so the card's near-white words clear
                              4.5:1 on every dot of it
  images/grunge/sleeve-l.webp, sleeve-r.webp
                              the sheet's plastic sleeve: the faint glints along a sleeve's creases, white on black, as
                              two bands 420 px wide and 1024 px high (they repeat down the sheet without a seam), one
                              for each edge of the sheet, fading out towards its middle. skins/grunge.css lays them
                              over the sheet's grain, screened on the night sheet (they lighten) and as a difference
                              on the day one (they darken).
  images/grunge/sleeve-l-2.webp, sleeve-r-2.webp
                              the same creases at 840 x 2048, thinner, for sharper screens (grunge.css: image-set)

usage: py -I tools/grunge/textures.py            (numpy + Pillow; plate.py beside it has the screen)"""
import os, sys
import numpy as np
from PIL import Image
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))        # (py -I leaves the script's own folder off the path)
sys.dont_write_bytecode = True
from plate import halftone, ramp, ROOT, OUT

rng = np.random.default_rng(11)
BAND = 420

def field(n, sigma, m=None):
    """smooth noise of period n (m across), nothing finer than about sigma px in it; 0 to 1"""
    m = m or n; fy = np.fft.fftfreq(n)[:, None]; fx = np.fft.fftfreq(m)[None, :]
    a = np.fft.ifft2(np.fft.fft2(rng.standard_normal((n, m))) * np.exp(-2 * (np.pi * sigma) ** 2 * (fx * fx + fy * fy))).real
    return (a - a.min()) / (a.max() - a.min())

def fbm(h, w, octaves=3):
    """soft clouds: coarse random lattices (2, 4, 8 cells down the height), each smoothed up to size, each half as strong"""
    acc = np.zeros((h, w)); amp = 1.0
    for o in range(octaves):
        s = 2 ** (o + 1); n = rng.random((s, s * w // h + 1))
        acc += amp * np.asarray(Image.fromarray((n * 255).astype(np.uint8)).resize((w, h), Image.BICUBIC), float) / 255; amp *= 0.5
    return acc / 1.75

def card(w=960, h=320):
    a, b = fbm(h, w), fbm(h, w)
    x = np.arange(w)[None, :] / w
    f = np.sin((x * 2.2 + a * 3.2 + b * 1.6) * np.pi) * 0.5 + 0.5           # veins: a sine bent by the clouds
    f = 0.06 + 0.9 * f ** 2.4
    t = halftone(f, 3.4, ang=15, soft=0.2, grain=0.06, seed=3) * 0.7 + f * 0.3
    rgb = ramp(t, [(0, (12, 2, 5)), (0.5, (104, 8, 28)), (1, (204, 26, 52))])
    p = os.path.join(OUT, 'card.webp'); Image.fromarray(rgb.astype(np.uint8)).save(p, 'WEBP', quality=46, method=6)
    print('card.webp', w, 'x', h, os.path.getsize(p), 'bytes; lightest', rgb.reshape(-1, 3).max(0))

def up(a):
    """a smooth periodic field at twice the size"""
    n = a.shape[0]; F = np.fft.fftshift(np.fft.fft2(a)); G = np.zeros((2 * n, 2 * n), complex); G[n // 2:n // 2 + n, n // 2:n // 2 + n] = F
    return np.fft.ifft2(np.fft.ifftshift(G)).real * 4

def sleeve(n=1024, z=1):
    # (z = 2: the same sleeve at twice the size. n stays the period in css px, so the same random numbers are drawn)
    BAND_ = BAND * z; big = up if z == 2 else (lambda a: a); thin = 1.1 if z == 1 else 0.8
    # a film's creases are straight: each fold here is a line across the tile (in a direction that repeats with it), strong
    # along some stretch of itself and fading out either way. The film between folds lies in flat faces, each turned a
    # little differently to the light; the folds themselves glint.
    y, x = np.mgrid[0:n * z, 0:n * z].astype(float) / (n * z)
    hgt = np.zeros((n * z, n * z)); glint = np.zeros((n * z, n * z))
    dirs = [(1, 2), (2, -1), (3, 1), (1, -3), (2, 3), (3, -2), (1, 1), (4, -1), (1, 4)]
    for i, (a, b) in enumerate(dirs):
        ph = rng.random(); u = (a * x + b * y + ph) % 1.0                    # across the fold, 0 to 1 (one fold line per period)
        tri = np.abs(u - 0.5) * 2                                           # a roof: its ridge at u = .5
        along = big(field(n, 110))                                            # where along itself this fold exists
        k = np.clip((along - 0.56) * 6, 0, 1) * (0.5 + rng.random())
        hgt += k * tri / np.hypot(a, b)
        d = np.abs(u - 0.5) * n / np.hypot(a, b)                            # px from the ridge
        glint += k * np.exp(-(d / thin) ** 2)
    gy, gx = np.gradient(hgt)
    face = np.clip((gx * 0.8 - gy * 0.6) * n * z / 3.2, 0, 1)                   # the faces turned to the light, a faint sheen
    v = np.clip(0.065 * face + 0.25 * np.clip(glint, 0, 1), 0, 1) * 150     # faint: a text's ink must not notice it
    # a sleeve catches the light at its edges, and the middle of the sheet is for reading: two bands, each BAND px wide
    # and fading out across it, one for the sheet's left edge and one for its right
    fade = np.clip(1 - np.arange(BAND_) / BAND_, 0, 1) ** 1.5
    for name, band in (('sleeve-l', v[:, :BAND_] * fade[None, :]), ('sleeve-r', v[:, n * z - BAND_:] * fade[None, ::-1])):
        name += '-2.webp' if z == 2 else '.webp'
        p = os.path.join(OUT, name); Image.fromarray(band.astype(np.uint8)).convert('RGB').save(p, 'WEBP', quality=56 if z == 1 else 74, method=6)
        print(name, band.shape[1], 'x', band.shape[0], os.path.getsize(p), 'bytes; mean', round(float(band.mean()), 1), 'max', int(band.max()))

if __name__ == '__main__':
    os.makedirs(OUT, exist_ok=True); card(); state = rng.bit_generator.state; sleeve(); rng.bit_generator.state = state; sleeve(z=2)
