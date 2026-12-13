"""Cybergrunge (skins/grunge.css): the sheet's grain, made from noise.

  py -I tools/grunge/grain.py [out folder: images/grunge]

writes
  grain-d.webp   the dark sheet's tile: pale flecks, see-through between them
  grain-l.webp   the light sheet's: dark flecks, the same
  grain-d-2.webp, grain-l-2.webp
                 the same tile at 512 px, for screens with more than one pixel to a CSS pixel (grunge.css: image-set): the
                 same flecks and specks in the same places, drawn finer, with a finer grain between them

One tile, 256 px square, seamless (every blur wraps round the edges): a fine print grain, inked unevenly (a slow
field makes it heavier in places), and a scatter of dust: specks of one to three pixels. Nothing in it is drawn, traced
or taken from a picture; it is numpy's random numbers with a fixed seed, so running it again writes the same files.
The plates' halftone screen is not here: the stylesheet draws that with gradients."""
import os, sys
import numpy as np
from PIL import Image

OUT = sys.argv[1] if len(sys.argv) > 1 else os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', 'images', 'grunge')
os.makedirs(OUT, exist_ok=True)
N = 256
rng = np.random.default_rng(26)

def blur(a, sigma):
    """a Gaussian blur that wraps round the tile's edges (done in the frequency domain)"""
    f = np.fft.fftfreq(a.shape[0])
    g = np.exp(-2 * (np.pi * sigma) ** 2 * (f[:, None] ** 2 + f[None, :] ** 2))
    return np.real(np.fft.ifft2(np.fft.fft2(a) * g))

def norm(a):
    a = a - a.mean()
    return a / (a.std() + 1e-9)

fine = norm(blur(rng.standard_normal((N, N)), 0.55))            # the grain itself
slow = norm(blur(rng.standard_normal((N, N)), 22.0))            # where the ink lies heavier
wear = np.clip(0.75 + 0.35 * slow, 0.3, 1.3)
grain = np.clip(fine, 0, None) * wear                           # only the flecks that stand out of the sheet

dots = (rng.random((N, N)) < 0.0011).astype(float)              # a scatter of specks
big = (rng.random((N, N)) < 0.00022).astype(float)
dust = np.clip(blur(dots, 0.6) * 5.0 + blur(big, 1.1) * 9.0, 0, 1)

def tile(name, rgb, strength, speck, grain=grain, dust=dust):
    """the flecks as a see-through tile: one flat colour, the grain in its alpha (so it lies on any ground without a blend mode)"""
    a = np.clip(grain * strength + dust * speck, 0, 1)
    a = np.round(a * 255 / 6) * 6                                 # a few steps of alpha are plenty, and pack far smaller
    im = np.zeros(a.shape + (4,), np.uint8)
    im[..., :3] = rgb
    im[..., 3] = np.clip(a, 0, 255).astype(np.uint8)
    p = os.path.join(OUT, name)
    Image.fromarray(im).save(p, 'WEBP', lossless=True, quality=100, method=6, exact=True)
    print(name, os.path.getsize(p), 'bytes; alpha mean', round(float(im[..., 3].mean()), 2), 'max', int(im[..., 3].max()))

tile('grain-d.webp', (236, 236, 154), 0.055, 0.22)               # pale ink flecks, for the dark sheet
tile('grain-l.webp', (13, 12, 11), 0.060, 0.24)                  # dark flecks, for the light sheet

# the same at twice the size
def up(a):
    """a periodic field at twice the size, exactly (its spectrum, with nothing added above it)"""
    n = a.shape[0]; F = np.fft.fftshift(np.fft.fft2(a)); G = np.zeros((2 * n, 2 * n), complex); G[n // 2:n // 2 + n, n // 2:n // 2 + n] = F
    return np.fft.ifft2(np.fft.ifftshift(G)).real * 4

def specks(at, r):
    """a small uneven dot, about r css px in radius, wherever `at` is 1"""
    out = np.zeros((2 * N, 2 * N)); y, x = np.mgrid[-9:10, -9:10]
    for i, j in zip(*np.nonzero(at)):
        t = rng.random() * np.pi; k = 1 + rng.random() * 0.7; q = 2 * r * (0.75 + 0.5 * rng.random())
        d = np.hypot((x * np.cos(t) + y * np.sin(t)) / k, y * np.cos(t) - x * np.sin(t))
        out[np.ix_((2 * i + y[:, 0]) % (2 * N), (2 * j + x[0]) % (2 * N))] += np.clip(q + 0.6 - d, 0, 1) * (0.7 + 0.3 * rng.random())
    return np.clip(out, 0, 1)

fine2 = norm(0.62 * up(fine) + 0.8 * norm(blur(rng.standard_normal((2 * N, 2 * N)), 0.6)))
grain2 = np.clip(fine2, 0, None) * np.clip(0.75 + 0.35 * up(slow), 0.3, 1.3)
dust2 = np.clip(specks(dots, 0.8) + specks(big, 1.35), 0, 1)
tile('grain-d-2.webp', (236, 236, 154), 0.060, 0.24, grain2, dust2)
tile('grain-l-2.webp', (13, 12, 11), 0.066, 0.27, grain2, dust2)
