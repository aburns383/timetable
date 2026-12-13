"""Cybergrunge, Mahjong club: a real mouth with mahjong tiles for teeth. The photo's lips are kept, its teeth replaced with our
own rendered tiles under the upper lip's shadow. The photo is "A Close-Up Shot of a Person's Teeth" by Towfiqu barbhuiya
(https://www.pexels.com/photo/a-close-up-shot-of-a-person-s-teeth-12474261/, Pexels licence; credited in About), saved as mouth.jpg.

  py -I tools/grunge/grin.py <work folder>      (after tilefaces.py, then teeth.py: it needs teeth.png)

Writes grin.png (grey and alpha), grin-in.png (the opening) and grin-chk.jpg."""
import os, sys, numpy as np
from PIL import Image, ImageDraw, ImageFilter
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); from plate import blur
T = sys.argv[1]; K = 2; W, H = 1148 * K, 766 * K
ph = np.asarray(Image.open(T + '/mouth.jpg').convert('L').resize((W, H), Image.LANCZOS), float) / 255
IN = [(112,357),(150,355),(200,353),(250,349),(300,345),(350,348),(400,355),(450,357),(500,357),(550,352),(600,346),(650,339),(700,331),(750,327),(800,326),(860,327),(903,340),(893,372),(868,408),(832,442),(790,472),(742,498),(690,518),(640,530),(580,535),(520,537),(460,537),(400,536),(350,532),(300,513),(250,487),(200,452),(160,418),(130,388)]
OUT = [(92,350),(150,325),(215,296),(290,274),(365,262),(430,258),(490,266),(545,262),(610,250),(680,252),(760,266),(830,290),(890,316),(930,345),(915,388),(890,432),(850,482),(800,532),(740,580),(670,618),(600,643),(520,654),(440,651),(370,639),(300,611),(240,573),(180,520),(130,462),(102,405)]
def poly(p, s):
    from numpy import array, linspace, interp
    p = array(p, float) * K; n = len(p); u = linspace(0, 1, 12, endpoint=False)[:, None]; q = np.concatenate([.5 * (2 * p[i] + (p[(i + 1) % n] - p[i - 1]) * u + (2 * p[i - 1] - 5 * p[i] + 4 * p[(i + 1) % n] - p[(i + 2) % n]) * u ** 2 + (3 * p[i] - p[i - 1] - 3 * p[(i + 1) % n] + p[(i + 2) % n]) * u ** 3) for i in range(n)])
    m = Image.new('L', (W, H)); ImageDraw.Draw(m).polygon([tuple(a) for a in q], fill=255); a = blur(np.asarray(m, float) / 255, s * 3); a = np.clip((a - .5) * 6 + .5, 0, 1); return blur(a, s)
def dist(m, r): return blur(m, r)
inn = poly(IN, 1.6); out = poly(OUT, 1.6)
t = np.asarray(Image.open(T + '/teeth.png').convert('RGBA'), float) / 255; g = t[..., :3].mean(2) * t[..., 3] + .015 * (1 - t[..., 3])
if __name__ == '__main__':
    up = np.roll(inn, 26 * K // 2, 0) * inn                                        # the upper lip's shadow on the tiles' tops
    sh = .22 + .78 * blur(up, 11 * K); lo = .5 + .5 * np.clip((blur(inn, 7 * K) - .5) * 2.2, 0, 1)
    x = np.arange(W) / K; cx = np.clip((x - 112) / 190, 0, 1) * np.clip((905 - x) / 170, 0, 1); cx = cx ** .95
    g = g * sh * lo * (.12 + .88 * cx)[None]
    c = ph * (1 - inn) + g * inn
    Image.fromarray(np.dstack([c, out]).__mul__(255).clip(0, 255).astype(np.uint8), 'LA').save(T + '/grin.png')
    v = c * (1 - .0 * out); Image.fromarray((v * 255).clip(0, 255).astype(np.uint8)).resize((1148, 766), Image.LANCZOS).crop((60, 220, 960, 680)).save(T + '/grin-chk.jpg')
    Image.fromarray((np.clip(inn, 0, 1) * 255).astype(np.uint8)).save(T + '/grin-in.png')                     # the opening alone: props2.py inks the tiles harder than the lips
