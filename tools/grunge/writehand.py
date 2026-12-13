"""Cybergrunge, Revision: the writing hand cut out of its photo, the pencil gone, our own machine in its place, with its shadow
on the skin and the thumb in front of it. The photo is "Person Writing On White Paper" by Diana, @didsss
(https://www.pexels.com/photo/person-writing-on-white-paper-1367233/, Pexels licence; credited in About), saved as write.jpg.

  py -I tools/grunge/writehand.py <work folder>      (after extruder.py: it needs tool.png, lead.png and port.png)

Writes hand.png (grey and alpha of the hand, then of the machine; props2.py prints it), hand-port.png (where the plate is,
printed finer) and hand-chk.jpg."""
import os, sys, numpy as np
from PIL import Image, ImageDraw, ImageOps
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); from plate import blur
T = sys.argv[1] + '/'; K = 1.5; W, H = 1922, 1500
im = ImageOps.exif_transpose(Image.open(T + 'write.jpg')).convert('RGB').crop((2600, 1350, 6016, 4016))
c = np.asarray(im.resize((W, H), Image.LANCZOS), float) / 255; R, G, B = c[..., 0], c[..., 1], c[..., 2]
def poly(p, s=1.0): i = Image.new('L', (W * 2, H * 2)); ImageDraw.Draw(i).polygon([(x * K * 2, y * K * 2) for x, y in p], fill=255); return blur(np.asarray(i.resize((W, H), Image.LANCZOS), float) / 255, s)
# the hand's outline and the gap behind the fingers, traced by eye on the crop at 1281 x 1000 (cutting it by skin colour lost the lit fingers)
HAND=[(191,300),(206,282),(224,259),(247,229),(271,199),(302,174),(343,149),(386,120),(412,107),(442,107),(481,121),(520,140),(557,163),(600,183),(640,189),(676,203),(697,221),(708,240),(727,243),(746,262),(758,287),(767,328),(784,383),(805,436),(828,490),(850,546),(876,594),(908,640),(950,687),(1010,738),(1080,794),(1150,848),(1220,902),(1300,966),(1300,1020),(905,1030),(858,966),(824,918),(796,884),(765,858),(722,826),(682,793),(650,766),(610,748),(570,725),(530,694),(492,660),(462,631),(430,600),(395,571),(357,547),(330,537),(318,551),(294,559),(262,557),(246,549),(236,534),(244,516),(262,505),(275,503),(262,497),(252,494),(243,482),(236,462),(233,441),(222,433),(204,426),(195,411),(198,394),(212,389),(203,372),(196,352),(206,336),(222,328),(215,314)]
GAP=[(398,426),(424,399),(445,382),(457,391),(485,393),(514,396),(506,402),(470,406),(432,412)]
def smooth(p,n=10):
    p=np.array(p,float); m=len(p); u=np.linspace(0,1,n,endpoint=False)[:,None]
    return np.concatenate([.5*(2*p[i]+(p[(i+1)%m]-p[i-1])*u+(2*p[i-1]-5*p[i]+4*p[(i+1)%m]-p[(i+2)%m])*u**2+(3*p[i]-p[i-1]-3*p[(i+1)%m]+p[(i+2)%m])*u**3) for i in range(m)])
g = .34 * R + .56 * G + .10 * B
skin = poly([tuple(p) for p in smooth(HAND)], 1.1) * (1 - poly([tuple(p) for p in smooth(GAP)], 1.0))
THUMB = [(190,352),(197,351),(202,338),(212,333),(230,330),(247,330),(270,336),(292,347),(307,359),(322,372),(336,387),(372,412),(372,450),(190,450)]
thumb = poly(THUMB, .9); al = skin
def lay(n): q = np.asarray(Image.open(T + n + '.png').convert('RGBA'), float) / 255; return q[..., :3].mean(2), q[..., 3]
lg, la = lay('lead'); tg, ta = lay('tool'); ta = ta * (1 - thumb); ca = ta + la * (1 - ta); cg = (tg * ta + lg * la * (1 - ta)) / np.maximum(ca, 1e-4)
pg, pa = lay('port'); pa = pa * (1 - ta); lit = blur(g * skin, 26) / np.maximum(blur(skin, 26), .05); pg = np.clip(pg / np.percentile(pg[pa > .9], 80), 0, 1.15) * lit * 1.16      # the plate is in the hand's own light
ed = blur(pa, 2.2); g = g * (1 + .30 * np.clip(np.roll(ed, (3, 2), (0, 1)) - pa, 0, 1)) * (1 - .20 * np.clip(np.roll(ed, (-3, -2), (0, 1)) - pa, 0, 1)); g = g * (1 - pa) + pg * pa          # and the skin turns down to it: a light lip below, a dark one above
g = g * (1 - .55 * blur(np.roll(np.roll(la, 9, 0), -8, 1), 6)) * (1 - .35 * blur(la, 3))                      # the lead's shadow, close; the tool's, further off as it rises from the hand
xx, yy = np.meshgrid(np.arange(W), np.arange(H)); k = np.clip((xx / K - 180) / 600, 0, 1.4); sx, sy = np.clip(xx + 10 * k, 0, W - 1).astype(int), np.clip(yy - 10 - 34 * k, 0, H - 1).astype(int)
near, far = blur(ta, 4), blur(ta, 13); g = g * (1 - .5 * (near[sy, sx] * (1 - k / 1.4) + far[sy, sx] * k / 1.4))
Image.fromarray((pa * (1 - ca) * 255).clip(0, 255).astype(np.uint8)).save(T + 'hand-port.png')
Image.fromarray((np.dstack([g, al, cg, ca]) * 255).clip(0, 255).astype(np.uint8), 'RGBA').save(T + 'hand.png')
v = (g * al + .89 * (1 - al)) * (1 - ca) + cg * ca; Image.fromarray((v * 255).astype(np.uint8)).resize((1281, 1000), Image.LANCZOS).save(T + 'hand-chk.jpg', quality=92)
