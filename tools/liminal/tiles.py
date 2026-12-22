#!/usr/bin/env python3
"""Draws the faces of the mahjong set in skins/liminal.js.

MAKES images/liminal/mj.webp: 8 across, 6 down, each 240 x 320
      1-9 of circles, the ten that no set has, 1-9 of bamboo, 1-9 of characters,
      east south west north, red green white, four flowers, four seasons, then ivory and green for the sides and the back
      and signs.png, for world.py: what hangs on the wall of the mahjong room and over the streets of the small city
RUN   python3 tools/liminal/tiles.py <LXGW WenKai TC bold .woff2> <where signs.png goes>     (pip install playwright opencv-python)
      the font is open (SIL OFL 1.1): npm i @fontsource/lxgw-wenkai-tc
"""
import asyncio, base64, math, pathlib, sys
import cv2, numpy as np
from playwright.async_api import async_playwright

ROOT = pathlib.Path(__file__).resolve().parents[2]
W, H = 240, 320
INK, RED, GREEN, IVORY = '#1c2f63', '#b3241c', '#17683f', '#efe5c9'
at = lambda x, y, s: f'<g transform="translate({x} {y})">{s}</g>'
turn = lambda a, s: f'<g transform="rotate({a})">{s}</g>'
dot = lambda r, c, x=0, y=0: f'<circle cx="{x:.2f}" cy="{y:.2f}" r="{r:.2f}" fill="{c}"/>'


def pip(R, c, mid=None):
    """one coin: a rim, a gap, a flower, a hole"""
    n, s = 8, dot(R, c) + dot(R * .80, IVORY) + dot(R * .69, c)
    s += ''.join(turn(360 / n * i, f'<ellipse cx="0" cy="{-R * .43:.2f}" rx="{R * .115:.2f}" ry="{R * .185:.2f}" fill="{IVORY}"/>') for i in range(n))
    return s + dot(R * .21, IVORY) + dot(R * .13, mid or c)


def one_circle():
    R = 96; s = dot(R, GREEN) + dot(R * .92, IVORY) + dot(R * .87, GREEN)
    s += ''.join(dot(R * .052, IVORY, R * .775 * math.sin(t), R * .775 * math.cos(t)) for t in (2 * math.pi * i / 28 for i in range(28)))
    s += dot(R * .68, IVORY) + dot(R * .63, INK)
    s += ''.join(turn(30 * i, f'<path d="M0 {-R * .60:.1f}C{R * .13:.1f} {-R * .52:.1f} {R * .11:.1f} {-R * .38:.1f} 0 {-R * .33:.1f}C{-R * .11:.1f} {-R * .38:.1f} {-R * .13:.1f} {-R * .52:.1f} 0 {-R * .60:.1f}Z" fill="{IVORY}"/>') for i in range(12))
    s += dot(R * .32, IVORY) + dot(R * .27, RED) + ''.join(turn(60 * i, f'<ellipse cy="{-R * .165:.1f}" rx="{R * .05:.1f}" ry="{R * .075:.1f}" fill="{IVORY}"/>') for i in range(6))
    return s + dot(R * .07, IVORY)


def circles(n):
    L, M, X, c = 68, 120, 172, 160
    P = {2: (42, [(M, 90, GREEN), (M, 230, INK)]),
         3: (37, [(60, 74, INK), (M, c, RED), (180, 246, GREEN)]),
         4: (40, [(L, 88, INK), (X, 88, GREEN), (L, 232, GREEN), (X, 232, INK)]),
         5: (35, [(62, 76, INK), (178, 76, GREEN), (M, c, RED), (62, 244, GREEN), (178, 244, INK)]),
         6: (34, [(70, 66, GREEN), (170, 66, GREEN), (70, 172, RED), (170, 172, RED), (70, 250, RED), (170, 250, RED)]),
         7: (30, [(54, 56, GREEN), (M, 86, GREEN), (186, 116, GREEN), (76, 190, RED), (164, 190, RED), (76, 262, RED), (164, 262, RED)]),
         8: (30, [(x, y, INK) for y in (52, 124, 196, 268) for x in (76, 164)]),
         9: (30, [(x, y, k) for y, k in ((66, GREEN), (c, RED), (254, INK)) for x in (50, M, 190)]),
         10: (26, [(x, 70, INK) for x in (60, M, 180)] + [(x, c, RED) for x in (34, 91.5, 148.5, 206)] + [(x, 250, GREEN) for x in (60, M, 180)])}
    if n == 1: return at(M, c, one_circle())
    R, q = P[n]; return ''.join(at(x, y, pip(R, k, RED if k != RED else INK)) for x, y, k in q)


def cane(h, c, w=15):
    """a length of bamboo: two joints, thick at the ends, with the light down one side"""
    a, b, k = h / 2, w, w * .62
    half = lambda s: f'M{-b} {s * 5}C{-k} {s * a * .32:.1f} {-k} {s * a * .62:.1f} {-b} {s * (a - 7):.1f}Q{-b} {s * a:.1f} {-b + 7} {s * a:.1f}H{b - 7}Q{b} {s * a:.1f} {b} {s * (a - 7):.1f}C{k} {s * a * .62:.1f} {k} {s * a * .32:.1f} {b} {s * 5}Z'
    return f'<path d="{half(-1)}{half(1)}" fill="{c}"/><rect x="{-b - 1}" y="-4.6" width="{2 * b + 2}" height="9.2" rx="4.6" fill="{c}"/>' + ''.join(f'<path d="M0 {s * 15}V{s * (a - 11):.1f}" stroke="{IVORY}" stroke-width="3.6" stroke-linecap="round"/>' for s in (-1, 1)) + f'<path d="M{-b + 5} 0H{b - 5}" stroke="{IVORY}" stroke-width="2" stroke-linecap="round"/>'


def bird():
    """the one of bamboo is always a bird"""
    f = ''.join(at(112, 176, turn(a, f'<path d="M-6 0C-17 40 -15 {l * .72:.0f} 0 {l}C15 {l * .72:.0f} 17 40 6 0Z" fill="{c}"/><path d="M0 26V{l - 30}" stroke="{IVORY}" stroke-width="2.6" stroke-linecap="round"/>' + at(0, l - 17, dot(7.4, IVORY) + dot(4.4, RED if c != RED else INK)))) for a, l, c in ((40, 104, INK), (-28, 108, INK), (22, 122, GREEN), (-10, 122, GREEN), (6, 130, RED)))
    body = f'<path d="M150 74C176 78 186 104 176 134C166 168 138 194 100 198C84 199 78 190 86 180C104 160 112 140 116 112C120 88 132 72 150 74Z" fill="{GREEN}"/>'
    wing = ''.join(f'<path d="M{150 - i * 4} {118 + i * 17}C{136 - i * 5} {140 + i * 15} {116 - i * 4} {152 + i * 12} {98 - i * 2} {158 + i * 10}C{112 - i * 4} {138 + i * 13} {122 - i * 4} {124 + i * 14} {150 - i * 4} {118 + i * 17}Z" fill="{IVORY}"/>' for i in range(3))
    head = dot(25, GREEN, 146, 70) + f'<path d="M168 60L204 72L168 80Z" fill="{RED}"/>' + dot(8, IVORY, 151, 65) + dot(4.2, INK, 152.5, 65) + ''.join(f'<path d="M{138 - i * 9} {50 + i * 3}Q{134 - i * 12} {30 + i * 5} {122 - i * 12} {24 + i * 9}" stroke="{RED}" stroke-width="5" fill="none" stroke-linecap="round"/>' for i in range(3))
    return f + body + wing + head


def bamboo(n):
    if n == 1: return bird()
    M, U, D = 120, 92, 228
    P = {2: (118, [(M, 90, INK), (M, 230, GREEN)]), 3: (118, [(M, 90, INK), (72, 230, GREEN), (168, 230, GREEN)]),
         4: (118, [(72, 90, INK), (168, 90, GREEN), (72, 230, GREEN), (168, 230, INK)]),
         5: (112, [(56, 90, GREEN), (184, 90, INK), (M, 160, RED), (56, 230, INK), (184, 230, GREEN)]),
         6: (118, [(x, 90, GREEN) for x in (58, M, 182)] + [(x, 230, INK) for x in (58, M, 182)]),
         7: (80, [(M, 60, RED)] + [(x, y, k) for y in (160, 256) for x, k in ((58, GREEN), (M, INK), (182, GREEN))]),
         9: (84, [(x, y, k) for y in (62, 160, 258) for x, k in ((58, GREEN), (M, RED), (182, INK))])}
    if n == 8:                                        # four up in an M, four down in a W
        c = lambda x, y, a, k, h=112: at(x, y, turn(a, cane(h, k, 13)))
        return c(42, 92, 0, GREEN) + c(198, 92, 0, GREEN) + c(94, 92, -34, GREEN, 104) + c(146, 92, 34, GREEN, 104) + c(42, 228, 0, INK) + c(198, 228, 0, INK) + c(94, 228, 34, INK, 104) + c(146, 228, -34, INK, 104)
    h, q = P[n]; return ''.join(at(x, y, cane(h, k)) for x, y, k in q)


word = lambda t, y, s, c: f'<text x="120" y="{y}" font-size="{s}" fill="{c}" stroke="{c}" stroke-width="{s * .028:.1f}" stroke-linejoin="round" text-anchor="middle">{t}</text>'
FACES = [circles(i) for i in range(1, 11)] + [bamboo(i) for i in range(1, 10)] + [word(t, 140, 128, INK) + word('萬', 283, 142, RED) for t in '一二三四五六七八九'] \
    + [word(t, 232, 200, INK) for t in '東南西北'] + [word('中', 236, 212, RED), word('發', 234, 206, GREEN)] \
    + [''.join(f'<rect x="{a}" y="{a}" width="{W - 2 * a}" height="{H - 2 * a}" rx="{r}" fill="none" stroke="{INK}" stroke-width="{s}"/>' for a, r, s in ((34, 14, 9), (50, 8, 3)))]


def blossom(n, c, leaf, season):
    """a flower tile: its number, its name, and a sprig"""
    k = n % 4; petals = (5, 3, 12, 6)[k]; R = (30, 40, 38, 30)[k]
    one = lambda x, y, s: at(x, y, ''.join(turn(360 / petals * i, f'<ellipse cy="{-R * s * .58:.1f}" rx="{R * s * (.36, .26, .15, .24)[k]:.1f}" ry="{R * s * .46:.1f}" fill="{c}"/>') for i in range(petals)) + dot(R * s * .20, IVORY) + dot(R * s * .12, leaf))
    stem = f'<path d="M58 296C96 270 128 232 132 176M112 246C84 236 66 214 62 190M122 220C152 214 176 196 186 172" stroke="{leaf}" stroke-width="7" fill="none" stroke-linecap="round"/>' + ''.join(at(x, y, turn(a, f'<path d="M0 0C14 -10 16 -30 0 -44C-16 -30 -14 -10 0 0Z" fill="{leaf}"/>')) for x, y, a in ((84, 276, -70), (126, 236, 80), (100, 262, 95)))
    return stem + one(134, 158, 1.15) + one(60, 180, .85) + one(188, 164, .85) + f'<text x="52" y="78" font-size="62" fill="{RED if season else INK}" stroke="{RED if season else INK}" stroke-width="2" text-anchor="middle">{"一二三四"[k]}</text><text x="176" y="92" font-size="84" fill="{INK if season else RED}" stroke="{INK if season else RED}" stroke-width="2.4" text-anchor="middle">{("梅蘭菊竹", "春夏秋冬")[season][k]}</text>'


FACES += [blossom(i, (RED, INK, '#c07a16', GREEN)[i], GREEN if i < 3 else INK, 0) for i in range(4)] + [blossom(i, (GREEN, RED, '#c07a16', INK)[i], GREEN if i else INK, 1) for i in range(4)]

# ── what hangs on the wall: name, size it is drawn at, picture (world.py squares each one off and stretches it back) ──
down = lambda t, x, y, s, c, gap=1.02, more='': ''.join(f'<text x="{x}" y="{y + i * s * gap:.0f}" font-size="{s}" fill="{c}" text-anchor="middle" {more}>{w}</text>' for i, w in enumerate(t))
box = lambda x, y, w, h, c, r=0, more='': f'<rect x="{x}" y="{y}" width="{w}" height="{h}" rx="{r}" fill="{c}" {more}/>'


def neon(t, w, h, s, c, c2, top):
    tube = lambda f, k: f'<g stroke="{k}" fill="none" stroke-linejoin="round" stroke-linecap="round" filter="url(#glow)">{f}</g><g stroke="{k}" fill="none" stroke-linejoin="round" opacity=".95">{f}</g>'
    words_ = ''.join(f'<text x="{w / 2}" y="{top + i * s * 1.06:.0f}" font-size="{s}" text-anchor="middle" stroke-width="{s * .045:.1f}" fill="#ffd9cf" fill-opacity=".92">{q}</text>' for i, q in enumerate(t))
    return box(0, 0, w, h, '#0c0a0c', 14) + tube(f'<rect x="12" y="12" width="{w - 24}" height="{h - 24}" rx="16" stroke-width="7"/>', c2) + tube(f'<rect x="26" y="26" width="{w - 52}" height="{h - 52}" rx="9" stroke-width="3.5"/>', c) + tube(words_, c)


def tram():
    G, L = '#12613f', '#0b3d29'; s = box(0, 0, 420, 300, '#141414') + box(10, 14, 400, 118, G, 14) + box(4, 132, 412, 128, G, 10) + box(4, 126, 412, 10, '#d9c98f') + box(4, 236, 412, 7, '#d9c98f')
    for i in range(7): s += box(28 + i * 53, 36, 44, 66, '#e9d9a0', 5) + box(28 + i * 53, 66, 44, 3, L)
    for i in range(6): s += box(76 + i * 46, 152, 38, 62, '#e9d9a0', 5)
    s += box(18, 148, 46, 104, '#241d14', 5) + box(356, 148, 46, 104, '#241d14', 5) + box(150, 108, 120, 20, '#f4efdc', 2) + f'<text x="210" y="125" font-size="18" fill="#111" text-anchor="middle">筲箕灣</text>'
    return s + ''.join(dot(17, '#2b2926', x, 270) + dot(7, '#8f8a7c', x, 270) for x in (120, 172, 250, 302))


def minibus():
    s = box(0, 0, 360, 190, '#141414') + box(6, 22, 348, 136, '#efe6c9', 18) + box(6, 14, 348, 34, '#b1261d', 14) + box(20, 58, 250, 46, '#2c3a3d', 6) + ''.join(box(x, 58, 5, 46, '#efe6c9') for x in (78, 140, 202)) + box(284, 56, 54, 56, '#2c3a3d', 8) + box(210, 60, 46, 96, '#d8cda8', 3) + box(214, 64, 38, 42, '#2c3a3d', 3) + f'<text x="158" y="142" font-size="26" fill="#b1261d" text-anchor="middle">旺角</text><text x="180" y="40" font-size="22" fill="#f6eccb" text-anchor="middle">公共小型巴士</text>'
    return s + ''.join(dot(24, '#1d1b19', x, 158) + dot(10, '#9a9484', x, 158) for x in (84, 276))


def shrine():
    s = box(0, 0, 240, 260, '#8f1811') + box(10, 10, 220, 240, '#c9962e') + box(16, 16, 208, 228, '#a31d14') + box(38, 62, 164, 158, '#3a0906') + box(44, 68, 152, 146, '#c2271a')
    s += down('土地財神', 120, 104, 34, '#f5cf62', 1.0) + f'<text x="120" y="50" font-size="28" fill="#f5cf62" text-anchor="middle">聚寶堂</text>' + down('地出金', 66, 112, 22, '#f5cf62', 1.3) + down('土生玉', 174, 112, 22, '#f5cf62', 1.3)
    return s


def calendar():
    s = box(0, 0, 220, 300, '#f5efdc') + box(0, 0, 220, 54, '#b3241c') + '<text x="110" y="38" font-size="30" fill="#f6d877" text-anchor="middle">恭喜發財</text><text x="110" y="82" font-size="22" fill="#b3241c" text-anchor="middle">十二月大</text><text x="110" y="196" font-size="124" fill="#b3241c" text-anchor="middle" stroke="#b3241c" stroke-width="3">32</text>'
    return s + '<path d="M12 212H208" stroke="#b3241c" stroke-width="2"/><text x="58" y="244" font-size="25" fill="#b3241c" text-anchor="middle">宜</text><text x="58" y="278" font-size="24" fill="#222" text-anchor="middle">打牌</text><text x="162" y="244" font-size="25" fill="#222" text-anchor="middle">忌</text><text x="162" y="278" font-size="24" fill="#222" text-anchor="middle">返學</text><path d="M110 220V290" stroke="#b3241c" stroke-width="1.5"/>'


def rules():
    r = (('雞糊', '零番'), ('平糊', '一番'), ('對對糊', '三番'), ('混一色', '三番'), ('小三元', '五番'), ('清一色', '七番'), ('大三元', '八番'), ('十三么', '十三番'), ('十筒', '？？'))
    return box(0, 0, 260, 380, '#e9dfc0') + box(8, 8, 244, 364, 'none', 0, 'stroke="#b3241c" stroke-width="4"') + '<text x="130" y="54" font-size="38" fill="#b3241c" text-anchor="middle">番數表</text>' + ''.join(f'<text x="28" y="{94 + i * 32}" font-size="25" fill="#1f1b16">{a}</text><text x="232" y="{94 + i * 32}" font-size="25" fill="{RED}" text-anchor="end">{b}</text><path d="M24 {102 + i * 32}H236" stroke="#a99b72" stroke-width="1"/>' for i, (a, b) in enumerate(r))


def harbour():
    r = np.random.default_rng(4); s = '<defs><linearGradient id="k" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#16204a"/><stop offset=".55" stop-color="#8a4a52"/><stop offset="1" stop-color="#e39a55"/></linearGradient></defs>' + box(0, 0, 420, 270, 'url(#k)') + '<path d="M0 150L60 112L120 132L190 84L250 120L318 96L420 140V190H0Z" fill="#2b2744"/>'
    x = 4
    while x < 410:
        w, h = int(r.integers(12, 26)), int(r.integers(34, 104)); s += box(x, 188 - h, w, h, ('#1b1c33', '#22223c', '#14162a')[int(r.integers(3))]) + ''.join(box(x + 3 + a * 5, 188 - h + 5 + b * 7, 2.6, 3.4, '#ffd98a') for a in range((w - 5) // 5) for b in range((h - 8) // 7) if r.random() < .5); x += w + int(r.integers(1, 5))
    s += box(0, 188, 420, 82, '#33365a') + ''.join(box(float(r.integers(0, 400)), float(r.integers(192, 266)), float(r.integers(8, 34)), 1.8, ('#ffca7a', '#e97b5c', '#7fa7c9')[int(r.integers(3))], 0, 'opacity=".65"') for _ in range(70))
    return s + '<g transform="translate(150 150)"><path d="M0 78C30 96 92 96 128 72L118 66H8Z" fill="#241009"/><path d="M34 66V2C60 8 74 34 72 64Z" fill="#a5281c"/><path d="M80 66V-14C112 -6 126 30 118 62Z" fill="#b8301f"/><path d="M10 64V22C26 28 30 46 29 62Z" fill="#a5281c"/><path d="M36 20L64 24M36 36L71 38M36 52L73 52M82 6L112 14M82 26L120 30M82 46L121 48" stroke="#5e130c" stroke-width="2"/></g>'


paper = lambda t: box(0, 0, 100, 440, '#b3241c') + box(6, 6, 88, 428, 'none', 0, 'stroke="#d9a93c" stroke-width="3"') + down(t, 50, 88, 82, '#171210', 1.18)
SIGNS = {'neon': (180, 470, neon('麻雀館', 180, 470, 128, '#ff3b30', '#2fd07a', 146)), 'neon2': (142, 330, neon('茶餐廳', 142, 330, 88, '#35c7e8', '#ff4fa0', 102)), 'neon3': (170, 390, neon('大押', 170, 390, 124, '#ff3b30', '#ffc53a', 156)), 'coupL': (100, 440, paper('出入平安')), 'coupR': (100, 440, paper('龍馬精神')),
         'fu': (256, 256, box(0, 0, 256, 256, '#b3241c') + box(12, 12, 232, 232, 'none', 0, 'stroke="#d9a93c" stroke-width="6"') + turn(45, '<text x="181" y="68" font-size="186" fill="#171210" text-anchor="middle">福</text>')), 'shrine': (240, 260, shrine()), 'tram': (420, 300, tram()), 'minibus': (360, 190, minibus()), 'tung': (220, 300, calendar()), 'rules': (260, 380, rules()), 'harbour': (420, 270, harbour())}


async def signs(b, font, where):
    g = await b.new_page(viewport={'width': 512, 'height': 512}, device_scale_factor=2); out = []
    for n, (w, h, s) in SIGNS.items():
        await g.set_content(f'<style>@font-face{{font-family:K;src:url(data:font/woff2;base64,{base64.b64encode(pathlib.Path(font).read_bytes()).decode()})}}body{{margin:0;background:#0c0a0c}}text{{font-family:K}}svg{{display:block}}</style><svg xmlns="http://www.w3.org/2000/svg" width="{w}" height="{h}"><filter id="glow" x="-30%" y="-30%" width="160%" height="160%"><feGaussianBlur stdDeviation="7"/></filter>{s}</svg>')
        await g.evaluate('document.fonts.load("20px K","福").then(() => document.fonts.ready)'); im = cv2.imdecode(np.frombuffer(await g.screenshot(clip={'x': 0, 'y': 0, 'width': w, 'height': h}), np.uint8), 1); out.append(cv2.resize(im, (256, 256), interpolation=cv2.INTER_AREA))
    cv2.imwrite(where, np.hstack(out))


def page(font):
    # cut into the tile and painted: a dark lip above, a light one below
    cut = '<filter id="cut" x="-5%" y="-5%" width="110%" height="110%"><feOffset in="SourceAlpha" dy="2.2" result="d"/><feFlood flood-color="#fffaf0" flood-opacity=".95"/><feComposite in2="d" operator="in" result="lip"/><feOffset in="SourceAlpha" dy="3.4" result="e"/><feComposite in="SourceAlpha" in2="e" operator="out" result="top"/><feGaussianBlur in="top" stdDeviation=".7" result="t"/><feFlood flood-color="#120c04" flood-opacity=".55"/><feComposite in2="t" operator="in" result="dark"/><feMerge><feMergeNode in="lip"/><feMergeNode in="SourceGraphic"/><feMergeNode in="dark"/></feMerge></filter>'
    s = ''.join(f'<g transform="translate({i % 8 * W} {i // 8 * H})"><g filter="url(#cut)">{f}</g></g>' for i, f in enumerate(FACES))
    return f'<style>@font-face{{font-family:K;src:url(data:font/woff2;base64,{base64.b64encode(pathlib.Path(font).read_bytes()).decode()})}}body{{margin:0;background:{IVORY}}}text{{font-family:K}}svg{{display:block}}</style><svg xmlns="http://www.w3.org/2000/svg" width="{W * 8}" height="{H * 6}">{cut}{s}</svg>'


async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox']); g = await b.new_page(viewport={'width': W * 8, 'height': H * 6}); await g.set_content(page(sys.argv[1])); await g.evaluate('document.fonts.load("20px K","萬").then(() => document.fonts.ready)'); await g.wait_for_timeout(400)
        im = cv2.imdecode(np.frombuffer(await g.screenshot(), np.uint8), 1); await signs(b, sys.argv[1], sys.argv[2]); await b.close()
    r = np.random.default_rng(9); k = len(FACES); n = 40
    cell = lambda i: np.s_[i // 8 * H:i // 8 * H + H, i % 8 * W:i % 8 * W + W]
    im[cell(k)] = (190, 222, 233); im[cell(k + 1)] = (66, 104, 30)
    f = im.astype(np.float32); big = cv2.resize(r.normal(0, 1, (H * 6 // 40, W * 8 // 40)).astype(np.float32), (W * 8, H * 6), interpolation=cv2.INTER_CUBIC)
    f += (big * 1.6 + r.normal(0, 1.5, big.shape).astype(np.float32))[..., None]                                   # handled for thirty years
    x, y = np.meshgrid(np.abs(np.linspace(-1, 1, W)), np.abs(np.linspace(-1, 1, H))); e = np.clip(np.maximum(x ** 5, y ** 7), 0, 1)[..., None].astype(np.float32)
    for i in range(k): f[cell(i)] *= 1 - e * np.float32([.17, .09, .05])                                          # and gone yellow at the edges
    cv2.imwrite(str(ROOT / 'images' / 'liminal' / 'mj.webp'), np.clip(f, 0, 255).astype(np.uint8), [cv2.IMWRITE_WEBP_QUALITY, 86])

asyncio.run(main())
