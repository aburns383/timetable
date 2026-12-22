#!/usr/bin/env python3
"""
Liminal: the room Home is in. Modelled and lit from scratch in Blender
(pip install bpy), then put through something like a camcorder.

It is an ordinary empty office that has been put together by someone who has
only had offices described to them: a doorway you'd have to crawl through, a
hatch into another room halfway up a wall, a pillar that stops before the
ceiling, a wall that stops before the floor, a stair to nothing, a ceiling light
in the carpet, and furniture at three or four different scales.

RUN   python3 tools/liminal/room.py <photos> <wide|tall> <day|night> <out.png> [samples] [scale]
      <photos> has wall.jpg (see gen.py) and cut-redchair.png, cut-bench.png, cut-shell.png, cut out of Unsplash
      photo-1758707844956-46c413db58e8, photo-1535881927320-92f86dff7b1d and photo-1778511503449-ed3fa8095b08
"""
import sys, math, pathlib, tempfile
import bpy
import cv2
import numpy as np

SRC, SHAPE, WHEN, DEST = pathlib.Path(sys.argv[1]).resolve(), sys.argv[2], sys.argv[3], str(pathlib.Path(sys.argv[4]).resolve())
SAMPLES, SCALE = int(sys.argv[5]) if len(sys.argv) > 5 else 64, float(sys.argv[6]) if len(sys.argv) > 6 else 1
NIGHT, TMP, H = WHEN == 'night', pathlib.Path(tempfile.mkdtemp()), 2.7
bpy.ops.wm.read_factory_settings(use_empty=True)
S = bpy.context.scene


def picture(name, im):
    cv2.imwrite(str(TMP / name), im); return bpy.data.images.load(str(TMP / name))


def paper():
    im = cv2.imread(str(SRC / 'wall.jpg'))[300:1500, 700:1900].astype(np.float32)
    g = im.mean(axis=2); g = g / cv2.GaussianBlur(g, (0, 0), 60); g = cv2.GaussianBlur(g, (0, 0), 1.5)
    x = np.arange(1200); stripe = np.where((x // 75) % 2 == 0, 1.0, .925) * np.where(x % 75 < 4, .93, 1)      # a broad stripe on the narrow one
    g = np.clip(1 + (g - 1) * .5, .5, 1.4) * stripe[None]
    blot = roll(np.random.default_rng(4), 1200, 6)
    g = g * (1 - .10 * np.clip(blot - .55, 0, 1) * 2)
    return np.clip(g[..., None] * np.float32([88, 178, 205]), 0, 255).astype(np.uint8)


def roll(r, n, c):
    """soft noise that joins up with itself"""
    g = r.random((c, c)).astype(np.float32); g = np.pad(g, 2, mode='wrap'); k = n // c
    return cv2.resize(g, None, fx=k, fy=k, interpolation=cv2.INTER_CUBIC)[2 * k:2 * k + n, 2 * k:2 * k + n]


def carpet():
    r = np.random.default_rng(1); n = 1024
    f = sum(cv2.resize(r.random((n // c, n // c)).astype(np.float32), (n, n), interpolation=cv2.INTER_CUBIC) * w for c, w in ((1, .5), (3, .5), (8, .25)))
    f = (f - f.mean()) / f.std()
    damp = roll(r, n, 8)
    return np.clip((np.float32([72, 134, 164]) * (1 + .11 * f[..., None])) * (1.04 - .15 * damp[..., None]), 0, 255).astype(np.uint8)


def tiles():
    r = np.random.default_rng(2); im = np.full((512, 1024, 3), 232, np.float32) * np.float32([.86, .97, 1])
    im -= (cv2.GaussianBlur(r.random((512, 1024)).astype(np.float32), (0, 0), 1.2) > .56)[..., None] * 26
    im[:9] = im[-9:] = 150; im[:, :9] = im[:, -9:] = 150
    return np.clip(im, 0, 255).astype(np.uint8)


def material(name, image=None, colour=(.5, .5, .5, 1), rough=.95, glow=0, alpha=False):
    m = bpy.data.materials.new(name); m.use_nodes = True; nt = m.node_tree; nt.nodes.clear()
    out = nt.nodes.new('ShaderNodeOutputMaterial')
    if glow:
        e = nt.nodes.new('ShaderNodeEmission'); e.inputs[0].default_value = colour; e.inputs[1].default_value = glow; nt.links.new(e.outputs[0], out.inputs[0]); return m
    b = nt.nodes.new('ShaderNodeBsdfPrincipled'); b.inputs['Base Color'].default_value = colour; b.inputs['Roughness'].default_value = rough; nt.links.new(b.outputs[0], out.inputs[0])
    if image:
        t = nt.nodes.new('ShaderNodeTexImage'); t.image = image; nt.links.new(t.outputs[0], b.inputs['Base Color'])
        if alpha: nt.links.new(t.outputs[1], b.inputs['Alpha'])
    return m


def quad(p, mat, uv=((0, 0), (1, 0), (1, 1), (0, 1))):
    me = bpy.data.meshes.new('q'); me.from_pydata([tuple(map(float, q)) for q in p], [], [(0, 1, 2, 3)]); me.materials.append(mat)
    l = me.uv_layers.new()
    for i, c in enumerate(uv): l.data[i].uv = c
    o = bpy.data.objects.new('q', me); S.collection.objects.link(o); return o


def box(x0, x1, y0, y1, z0=0, z1=H, mat=None, skirt=True):
    """a wall: papered at two metres to the roll, with a skirting board"""
    m = mat or PAPER; T = 2.
    for a, b in (((x0, y0), (x1, y0)), ((x1, y0), (x1, y1)), ((x1, y1), (x0, y1)), ((x0, y1), (x0, y0))):
        L = math.dist(a, b)
        quad([(*a, z0), (*b, z0), (*b, z1), (*a, z1)], m, ((0, z0 / T), (L / T, z0 / T), (L / T, z1 / T), (0, z1 / T)))
    for z in (z0, z1):
        quad([(x0, y0, z), (x1, y0, z), (x1, y1, z), (x0, y1, z)], EDGE)
    if skirt and z0 == 0 and z1 > 1 and not mat:
        box(x0 - .018, x1 + .018, y0 - .018, y1 + .018, 0, .1, EDGE, False)


def light(x, y, w=1.2, d=.6, on=True, z=H - .012, up=False):
    quad([(x - w / 2, y - d / 2, z), (x + w / 2, y - d / 2, z), (x + w / 2, y + d / 2, z), (x - w / 2, y + d / 2, z)], LIT if on else DEAD)


def thing(name, x, y, tall, z=0, roll=0, flip=False, turn=0, hang=False):
    """a photograph of a piece of furniture, stood in the room"""
    im = cv2.imread(str(SRC / ('cut-' + name + '.png')), -1); h, w = im.shape[:2]; a = tall * w / h
    if name not in PICS: PICS[name] = material(name, bpy.data.images.load(str(SRC / ('cut-' + name + '.png'))), alpha=True, rough=.6)
    c, s, r = math.cos(turn), math.sin(turn), math.radians(roll); pts = []
    for u, v in ((-a / 2, 0), (a / 2, 0), (a / 2, tall), (-a / 2, tall)):
        u, v = u * math.cos(r) - v * math.sin(r), u * math.sin(r) + v * math.cos(r); pts.append((x + u * c, y + u * s, z - v if hang else z + v))
    uv = ((0, 0), (1, 0), (1, 1), (0, 1)); uv = tuple((1 - p, q) for p, q in uv) if flip else uv
    quad(pts, PICS[name], uv)


PICS = {}
PAPER, EDGE = material('paper', picture('paper.png', paper())), material('edge', colour=(.50, .43, .22, 1), rough=.6)
WHITE = material('white', colour=(.62, .58, .42, 1))
LIT = material('lit', colour=(1, .955, .74, 1), glow=9 if not NIGHT else 7); DEAD = material('dead', colour=(.30, .29, .22, 1)); FAINT = material('faint', colour=(1, .93, .66, 1), glow=3)
quad([(-20, -4, 0), (20, -4, 0), (20, 36, 0), (-20, 36, 0)], material('carpet', picture('carpet.png', carpet()), rough=1), ((0, 0), (11, 0), (11, 11), (0, 11)))
quad([(-20.4, -3.9, H), (20.4, -3.9, H), (20.4, 36.3, H), (-20.4, 36.3, H)], material('tiles', picture('tiles.png', tiles())), ((0, 0), (34, 0), (34, 67), (0, 67)))

# the wall straight ahead: a door for nobody, and a hatch into somewhere lit
Y = 7.6
box(-3.6, -2.75, Y, Y + .16); box(-2.75, -2.2, Y, Y + .16, .92, H); box(-2.2, .15, Y, Y + .16, 0, H, None, False)
box(.15, 1.15, Y, Y + .16, 0, 1.28, None, False); box(.15, 1.15, Y, Y + .16, 2.02, H); box(1.15, 1.9, Y, Y + .16, 0, H, None, False)
box(-2.218, 1.918, Y - .018, Y + .178, 0, .1, EDGE, False)
box(-4.2, 2.6, Y + 3.4, Y + 3.55)
# to the left: a wall coming towards you, a gap, more
box(-5.1, -4.94, 1.2, 5.2); box(-8.6, -4.6, 6.4, 6.56); box(-5.4, -5.24, 9, 15)
# to the right: a pillar that gives up, a wall off the floor, a stair to nothing
box(3.35, 4.0, 4.7, 5.35, 0, 2.34); box(4.3, 8.4, 9.2, 9.36, .42, H); box(5.9, 6.06, 1.5, 6.6); box(3.1, 3.26, 10.6, 17)
for i in range(6): box(2.25 + i * .02, 3.05, 7.9 + i * .27, 8.17 + i * .27, 0, .19 * (i + 1), WHITE, False)
box(-14, 14, 20, 20.2); box(-14, -13.8, 0, 20); box(14, 14.2, 0, 20)
box(-1.4, -.7, 13.4, 14.1); box(7.4, 8.1, 12.6, 13.3)

lamps = [(x, y) for y in (.9, 3.9, 6.6, 9.4, 12.4, 15.6, 18.6) for x in (-9.6, -6.6, -2.7, .3, 4.5, 8.1, 11.1)]
if NIGHT:
    for x, y in lamps: light(x, y, on=(x, y) in {(.3, 9.4), (-6.6, 9.4), (4.5, 15.6), (.3, 3.9)})
else:
    for i, (x, y) in enumerate(lamps): light(x + (.18 if i == 17 else 0), y, on=i not in (9, 12, 23, 30))
light(2.05, 5.35, .98, .5, True, .006)                          # one is in the floor

thing('shell', -4.05, 6.7, 2.98, 0, 0, True, .1)                # and none of the furniture agrees how big a person is
thing('redchair', -.55, 5.9, .30); thing('bench', 4.75, 6.3, .95, -.2, 0, False, .06)
thing('shell', -1.75, 6.9, .52, H, 6, True, 0, True); thing('redchair', 7.1, 11.4, 1.9, -.5, -9, True)
thing('redchair', -.3, 12.2, 1.1); thing('redchair', .9, 12.9, .5); thing('shell', -6.9, 9.4, 1.6, -.35, 14)

cam = bpy.data.objects.new('cam', bpy.data.cameras.new('cam')); S.collection.objects.link(cam); S.camera = cam
if SHAPE == 'wide':
    cam.location = (0, -1.55, 1.82); cam.rotation_euler = (math.radians(80.5), math.radians(1.1), 0); cam.data.lens = 14.32; W0, H0 = 2200, 1000
else:
    cam.location = (-.6, -2.3, 1.9); cam.rotation_euler = (math.radians(81), math.radians(1.1), 0); cam.data.lens = 30; W0, H0 = 900, 1240
cam.data.sensor_fit = 'HORIZONTAL' if SHAPE == 'wide' else 'VERTICAL'
R = S.render; R.engine = 'CYCLES'; R.resolution_x, R.resolution_y, R.resolution_percentage = W0, H0, int(100 * SCALE); R.filepath = DEST
S.cycles.samples = SAMPLES; S.cycles.use_denoising = True; S.cycles.max_bounces = 7; S.cycles.diffuse_bounces = 5; S.cycles.device = 'CPU'
S.view_settings.view_transform = 'AgX'; S.view_settings.exposure = .25 if not NIGHT else .1
w = bpy.data.worlds.new('w'); S.world = w; w.use_nodes = True; w.node_tree.nodes['Background'].inputs[0].default_value = (0, 0, 0, 1)
bpy.ops.render.render(write_still=True)
