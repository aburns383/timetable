"""Cybergrunge: the wall behind the poster. Concrete tiles for the window's margins: images/grunge/margin-d.webp for the night
sheet, margin-l.webp for the day one (1024 px, laid at 1024 px), and margin-d-2.webp, margin-l-2.webp, the same at 2048 px for
screens with more than one pixel to a CSS pixel (grunge.css: image-set).

The surface is Poly Haven's "Concrete Floor Worn 001" (CC0), its 4096 px diffuse map: not in the repo, see PHOTO-LOG.md. It
tiles as it is, so one copy makes one tile. (Until 2026-12-13 the tiles were made from the repo's own 512 px copy of it, at
low quality: blocky on sharp screens, which the owner saw.) The large stains are the second scan in
images/synth/ground-concrete.webp (b = "Scuffed Cement", displacement, CC0): blurred, so its size doesn't matter. Then it is
toned low and close, so the sheet stays the subject.

usage: py -I tools/grunge/margin.py <concrete_floor_worn_001_diff_4k.jpg> [out dir]            (numpy + Pillow)"""
import os, sys
import numpy as np
from PIL import Image

HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.normpath(os.path.join(HERE, '..', '..'))
SRC = sys.argv[1]; OUT = sys.argv[2] if len(sys.argv) > 2 else os.path.join(ROOT, 'images', 'grunge')
STAIN = os.path.join(ROOT, 'images', 'synth', 'ground-concrete.webp')
N = 2048                                                       # worked at the larger size; the smaller is this, halved

def blur(a, sigma):                                            # (wraps round, so what it makes still tiles)
    fy, fx = np.fft.fftfreq(a.shape[0]), np.fft.rfftfreq(a.shape[1])
    return np.fft.irfft2(np.fft.rfft2(a) * np.exp(-2 * (np.pi * sigma) ** 2 * (fy[:, None] ** 2 + fx[None, :] ** 2)), a.shape)
norm = lambda a: (a - a.mean()) / a.std()

surf = np.asarray(Image.open(SRC).convert('L').resize((N, N), Image.BOX), float)
surf = surf - blur(surf, 260)                                  # its own slow shading taken out: the stains below are that
fine = surf - blur(surf, 5)                                    # what a sharp screen shows: hairlines, grit, the edges of chips
surf = norm(norm(surf) + 0.55 * norm(fine))

b = np.asarray(Image.open(STAIN).convert('RGB'), float)[..., 2]
big = np.asarray(Image.fromarray(np.tile(b, (3, 3)).astype(np.uint8)).resize((N * 3, N * 3), Image.BICUBIC), float)[N:2 * N, N:2 * N]
st = norm(blur(norm(big), 7))
pit = np.clip((-2.1 - blur(surf, 1.4)) / 1.4, 0, 1)            # its darkest spots (chips and pits), a little deeper

def tile(base, k_surf, k_stain, k_pit, tint, name, q1, q2):
    v = base + k_surf * np.clip(surf, -3.4, 3.4) + k_stain * st - k_pit * pit
    im = Image.fromarray(np.clip(v[..., None] * np.array(tint)[None, None, :] + .5, 0, 255).astype(np.uint8))
    for n, i, q in ((name + '.webp', im.resize((N // 2, N // 2), Image.LANCZOS), q1), (name + '-2.webp', im, q2)):
        p = os.path.join(OUT, n); i.save(p, 'WEBP', quality=q, method=6)
        a = np.asarray(i, float); print(n, i.size, os.path.getsize(p) // 1024, 'KB; mean', a.reshape(-1, 3).mean(0).round(1), 'sd', round(float(a[..., 1].std()), 1))

os.makedirs(OUT, exist_ok=True)
tile(38, 5.4, 3.9, 16, (1.02, 1.0, .95), 'margin-d', 86, 87)        # night: a dark wall, a shade above the near-black sheet
tile(139, 9.0, 6.2, 34, (1.0, .995, .93), 'margin-l', 82, 82)       # day: a mid-grey wall, well under the pale sheet
