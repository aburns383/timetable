"""The poster pages' chrome (tools/acid/pages3d.py), cropped, given a little more contrast and packed for the web:
py -I tools/acid/pack3d.py <folder of renders> -> images/acid/p-<name>.webp and, where a phone uses it, p-<name>-p.webp"""
import sys, os
import numpy as np
from PIL import Image
SRC = sys.argv[1]; OUT = 'images/acid'
SIZES = {'broken': (2400, 1100), 'stem': (1900, 900), 'books': (1200, 700), 'lens': (1300, 760), 'tile': (1100, 640), 'mercury': (2600, 1200), 'thread': (2200, 0), 'ringa': (760, 0), 'ringb': (760, 0), 'ringc': (760, 0), 'ringd': (760, 0)}
for n, sizes in SIZES.items():
    f = os.path.join(SRC, n + '.png')
    if not os.path.exists(f): print('no', n); continue
    im = Image.open(f).convert('RGBA'); a = np.asarray(im).astype(np.float32) / 255; box = Image.fromarray((a[..., 3] > .02).astype(np.uint8) * 255).getbbox()
    c = a[..., :3]; c = np.clip((c - .05) * 1.12, 0, 1); c = c * c * (3 - 2 * c) * .55 + c * .45; c[..., 0] *= .985; c[..., 1] *= .97
    im = Image.fromarray((np.dstack([np.clip(c, 0, 1), a[..., 3]]) * 255 + .5).astype(np.uint8), 'RGBA').crop(box)
    for w, tag in zip(sizes, ('', '-p')):
        if not w: continue
        k = min(1, w / max(im.size)); o = im.resize((round(im.width * k), round(im.height * k)), Image.LANCZOS); p = f'{OUT}/p-{n}{tag}.webp'; o.save(p, quality=82, alpha_quality=88, method=6); print(p, o.size, os.path.getsize(p) // 1024, 'KB')
