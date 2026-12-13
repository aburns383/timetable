"""Cybergrunge, Mahjong club: the tiles' faces, drawn here: black paint on clear, 520 x 720 each (f-<tile>.png). No two alike
but the pair in the upper row.

  py -I tools/grunge/tilefaces.py <work folder>"""
import math, sys
from PIL import Image, ImageDraw, ImageFont
OUT = sys.argv[1]; W, H = 520, 720; KAI = 'C:/Windows/Fonts/simsun.ttc'; import os
if not os.path.exists(KAI): KAI = 'C:/Windows/Fonts/msjhbd.ttc'
def new(): i = Image.new('RGBA', (W, H), (0, 0, 0, 0)); return i, ImageDraw.Draw(i)
K = (12, 10, 10, 255); M = (95, 95, 95, 255)
def ch(d, t, cy, size, fill=K, sw=9): f = ImageFont.truetype(KAI, size); b = d.textbbox((0, 0), t, font=f, stroke_width=sw); d.text((W / 2 - (b[0] + b[2]) / 2, cy - (b[1] + b[3]) / 2), t, font=f, fill=fill, stroke_width=sw, stroke_fill=fill)
def dot(d, x, y, r, fill=K):
    d.ellipse((x - r, y - r, x + r, y + r), fill=fill); q = r * .66; d.ellipse((x - q, y - q, x + q, y + q), fill=(235, 232, 225, 255)); q = r * .42; d.ellipse((x - q, y - q, x + q, y + q), fill=fill)
def stick(d, x, y, h, w=44, fill=K):
    d.rounded_rectangle((x - w / 2, y - h / 2, x + w / 2, y + h / 2), w / 2, fill=fill); d.rectangle((x - w * .62, y - 9, x + w * .62, y + 9), fill=fill); d.line((x, y - h * .36, x, y + h * .36), fill=(235, 232, 225, 255), width=8)
def face(n):
    i, d = new(); s, v = n[0], n[1:]
    if s == 'z': ch(d, v, H / 2, 470, sw=17)
    if s == 'w': b = 46; d.rounded_rectangle((b, b, W - b, H - b), 40, outline=K, width=26); d.rounded_rectangle((b + 52, b + 52, W - b - 52, H - b - 52), 20, outline=K, width=10)
    if s == 'm': ch(d, v, 205, 300, sw=13); ch(d, '\u842c', 510, 310, sw=10)
    if s == 'p':
        v = int(v)
        if v == 1:
            dot(d, W / 2, H / 2, 205)
            for k in range(12): a = k * math.pi / 6; x, y = W / 2 + 112 * math.cos(a), H / 2 + 112 * math.sin(a); d.ellipse((x - 17, y - 17, x + 17, y + 17), fill=K)
        else:
            g = {2: [(1, 0), (1, 2)], 3: [(0, 0), (1, 1), (2, 2)], 4: [(0, 0), (2, 0), (0, 2), (2, 2)], 5: [(0, 0), (2, 0), (1, 1), (0, 2), (2, 2)], 6: [(0, 0), (2, 0), (0, 1), (2, 1), (0, 2), (2, 2)], 9: [(a, b) for a in range(3) for b in range(3)]}[v]
            for a, b in g: dot(d, 110 + a * 150, 140 + b * 220, 72 if v > 4 else 88)
    if s == 's':
        v = int(v)
        if v == 1:                                                    # the one of bamboo is a bird
            d.ellipse((170, 250, 360, 470), fill=K); d.ellipse((120, 120, 260, 260), fill=K); d.polygon([(128, 175), (50, 205), (135, 222)], fill=K); d.polygon([(180, 230), (330, 290), (230, 380)], fill=K); d.ellipse((165, 165, 195, 195), fill=(235, 232, 225, 255))
            for k in range(5): a = math.radians(18 + k * 17); x, y = 300 + 290 * math.cos(a) * .72, 400 + 270 * math.sin(a); d.line((300, 410, x, y), fill=K, width=26); d.ellipse((x - 34, y - 34, x + 34, y + 34), fill=K); d.ellipse((x - 14, y - 14, x + 14, y + 14), fill=(235, 232, 225, 255))
            d.line((250, 460, 230, 610), fill=K, width=16); d.line((290, 460, 285, 610), fill=K, width=16)
        else:
            g = {2: [(1, 0), (1, 1)], 3: [(1, 0), (0, 1), (2, 1)], 4: [(0, 0), (2, 0), (0, 1), (2, 1)], 5: [(0, 0), (2, 0), (1, .5), (0, 1), (2, 1)], 6: [(a, b) for a in range(3) for b in range(2)], 9: [(a, b * .5) for a in range(3) for b in range(3)]}[v]
            for a, b in g: stick(d, 110 + a * 150, 190 + b * 340, 190 if v == 9 else 270)
    i.save(OUT + '/f-' + n.encode('unicode_escape').decode().replace('\\', '') + '.png')
for n in ['s1', 'm\u4e00', 'p9', 'z\u5317', 's9', 'z\u5357', 'z\u6771', 'z\u4e2d', 'p1', 'z\u767c', 'm\u4e5d', 'w0', 'z\u897f', 's5', 'p5', 's3', 'm\u4e94', 'p3', 's6', 'p4', 's4', 'm\u4e09', 'p2', 's2', 'p6']: face(n)
