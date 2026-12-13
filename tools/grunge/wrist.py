"""Cybergrunge, the calendar: a real arm, palm up, with a small screen set level into the skin of the wrist and a few small ports
round it (the owner's idea: the arm organic, the fittings discreet). The arm is the photograph
https://www.pexels.com/photo/raised-arm-of-woman-20805383/ by Vera Emilie (Pexels licence; credited in About).

  blender -b --factory-startup -P tools/grunge/wrist.py -- <dir> [samples]

Only the fittings and the hairline where the skin meets them are made here, from straight above, in the photo's own pixels: the
patch of skin with them in it (wrist-a.png), the same patch bare under the same light (wrist-b.png), their masks, and wrist.json
(the glass's corners in the patch). a / b is how the skin's light changes; tools/grunge/props.py (wrist) lays that on the photo
and prints it. Everything lies flush and is bent to the arm, and the skin is at rest: no swelling, nothing pulled, nothing
running under it, no bare holes and no clusters of them. (Turned down before: a mechanical arm; a display standing up out of a
slit, "uncomfortable to look at"; and a screen with nothing else, "just a normal hand with a screen".)"""
import bpy, sys, os, math, json
import numpy as np
from mathutils import Vector
a = sys.argv[sys.argv.index('--') + 1:]; OUT = a[0]; N = int(a[1]) if len(a) > 1 else 200
W, H, UP = 1600, 1900, 660                                # the patch in the photo's pixels, and how much of it is above the screen's middle (props.py's PW, PH, PUP)
R = 640.0                                                 # the arm's own curve across (every fitting is bent to it)
SCREEN = (0, 0, 500, 336, 62)                             # each a plate with round corners: middle, width, height, corner
SLOT, JACK, PADS, SOCKET, SIDE, LAMP = (-168, -262, 150, 58, 29), (2, -262, 80, 80, 40), ((128, -262, 40, 74, 20), (200, -262, 40, 74, 20)), (2, -456, 136, 136, 68), (-338, 4, 30, 196, 15), (330, 92, 30, 30, 15)
ALL = (SCREEN, SLOT, JACK, *PADS, SOCKET, SIDE, LAMP)
sc = bpy.context.scene
for o in list(sc.objects): bpy.data.objects.remove(o)
U = 100.0
base = lambda x: -x * x / (2 * R)
def sd(x, y, s): cx, cy, w, h, r = s; qx, qy = np.abs(x - cx) - w / 2 + r, np.abs(y - cy) - h / 2 + r; return np.hypot(np.maximum(qx, 0), np.maximum(qy, 0)) + np.minimum(np.maximum(qx, qy), 0) - r
def skin(x, y):
    d = np.min([sd(x, y, s) for s in ALL], 0); e = np.maximum(d, 0); return base(x) + 5 * np.exp(-(e / 24) ** 2) - 26 * np.clip(1 - d / 8, 0, 1) ** 2                     # a soft edge, then the hairline
def mesh(name, V, F, mat, idx):
    me = bpy.data.meshes.new(name); me.from_pydata((np.asarray(V, float) / U).tolist(), [], F); me.materials.append(mat); o = bpy.data.objects.new(name, me); sc.collection.objects.link(o); o.pass_index = idx
    for p in me.polygons: p.use_smooth = True
    return o
def sheet(name, f, step, mat, idx, box=None, keep=None):
    x0, x1, y0, y1 = box or (-W / 2 - 60, W / 2 + 61, -(H - UP) - 60, UP + 61); xs, ys = np.arange(x0, x1, step), np.arange(y0, y1, step); X, Y = np.meshgrid(xs, ys); Z = f(X, Y); n = len(xs); V = np.stack([X, Y, Z], -1).reshape(-1, 3)
    i, j = np.meshgrid(np.arange(n - 1), np.arange(len(ys) - 1)); i, j = i.ravel(), j.ravel(); F = np.stack([j * n + i, j * n + i + 1, (j + 1) * n + i + 1, (j + 1) * n + i], -1)
    if keep is not None: F = F[keep(X, Y).reshape(-1)[F].all(1)]
    return mesh(name, V, F.tolist(), mat, idx)
def outline(s, n=26):
    cx, cy, w, h, r = s; P = []
    for k, (sx, sy) in enumerate(((1, 1), (-1, 1), (-1, -1), (1, -1))): P += [(cx + sx * (w / 2 - r) + r * math.cos(math.pi / 2 * (k + i / n)), cy + sy * (h / 2 - r) + r * math.sin(math.pi / 2 * (k + i / n))) for i in range(n + 1)]
    Q = []                                                # (points along the straights too, so that they bend with the arm; none twice)
    for k, p in enumerate(P):
        q = P[(k + 1) % len(P)]; m = math.dist(p, q)
        if m > .01: Q += [(p[0] + (q[0] - p[0]) * i / max(1, int(m // 14)), p[1] + (q[1] - p[1]) * i / max(1, int(m // 14))) for i in range(max(1, int(m // 14)))]
    return np.array(Q)
def ring(s, prof, mat, idx=2, floor=False):
    """rings of a plate's outline, each (inset, height above the skin); floor: closed at the last one"""
    o0 = outline(s); n = len(o0); t = np.roll(o0, -1, 0) - np.roll(o0, 1, 0); nx = np.stack([t[:, 1], -t[:, 0]], -1); nx /= np.linalg.norm(nx, axis=1)[:, None]; V, F = [], []
    for ins, z in prof: p = o0 - nx * ins; V += np.stack([p[:, 0], p[:, 1], base(p[:, 0]) + z], -1).tolist()
    for j in range(len(prof) - 1): F += [(j * n + k, j * n + (k + 1) % n, (j + 1) * n + (k + 1) % n, (j + 1) * n + k) for k in range(n)]
    if floor: F.append(tuple(range((len(prof) - 1) * n, len(prof) * n)))
    ob = mesh('ring', V, F, mat, idx); e = ob.modifiers.new('e', 'EDGE_SPLIT'); e.split_angle = math.radians(50); return ob
def mat(name, v, rough, metal=0.0, sss=0.0, glow=0.0):
    m = bpy.data.materials.new(name); m.use_nodes = True; s = m.node_tree.nodes['Principled BSDF'].inputs; s['Base Color'].default_value = (v, v, v, 1); s['Roughness'].default_value = rough; s['Metallic'].default_value = metal
    if sss: s['Subsurface Weight'].default_value = 1.0; s['Subsurface Radius'].default_value = (1, 1, 1); s['Subsurface Scale'].default_value = sss
    if glow: s['Emission Color'].default_value = (1, 1, 1, 1); s['Emission Strength'].default_value = glow
    return m
SKIN = mat('skin', .5, .55, sss=.08); METAL = mat('metal', .86, .30, .6); STEEL = mat('steel', .42, .34, .7); DARK = mat('dark', .012, .5); GLASS = mat('glass', .006, .06); PALE = mat('pale', .95, .5); GLOW = mat('glow', .9, .4, glow=2.2)
A = sheet('a', skin, 2.5, SKIN, 1); B = sheet('b', lambda x, y: base(x), 12, SKIN, 1)
inner = lambda s, d: (s[0], s[1], s[2] - 2 * d, s[3] - 2 * d, max(s[4] - d, 1)); lip = lambda w, z=4.0: [(1, -24), (1, z - 3), (3.5, z), (w - 2, z), (w, z - 2)]          # a fitting's metal edge, w wide, level with the skin
# the screen
g = inner(SCREEN, 17); P = [ring(SCREEN, lip(13), METAL), ring(SCREEN, [(13, 2), (13.5, -5), (20, -5)], DARK)]
P.append(sheet('pane', lambda x, y: base(x) + 3 - 5 * np.clip(1 + sd(x, y, g) / 12, 0, 1) ** 2, 3, GLASS, 3, (-g[2] / 2 - 3, g[2] / 2 + 4, -g[3] / 2 - 3, g[3] / 2 + 4), lambda x, y: sd(x, y, g) < 0))
# the ports, each a different one
P += [ring(SLOT, lip(11), METAL), ring(SLOT, [(11, 2), (11.5, -16)], STEEL), ring(SLOT, [(11, -16), (12, -16)], DARK, floor=True), ring((SLOT[0], SLOT[1], 92, 11, 5), [(0, -16), (0, -5), (1.5, -4)], STEEL, floor=True)]
P += [ring(JACK, lip(9), METAL), ring(JACK, [(9, 1), (10, -4), (19, -4), (20, 1)], STEEL), ring(JACK, [(20, 1), (21, 3), (25, 3), (26, -2)], METAL), ring(JACK, [(26, -2), (26.5, -18)], DARK, floor=True)]
for s in PADS: P += [ring(s, [(1, -24), (1, 1), (3, 3.5), (6, 3.5), (7.5, .5)], METAL), ring(s, [(7.5, .5), (9, 3)], PALE, floor=True)]
P += [ring(SOCKET, lip(15), METAL), ring(SOCKET, [(15, 2), (16, -12)], STEEL), ring(SOCKET, [(15.5, -12), (17, -12)], DARK, floor=True)]
for k in range(4): q = math.radians(45 + 90 * k); P.append(ring((SOCKET[0] + 27 * math.cos(q), SOCKET[1] + 27 * math.sin(q), 19, 19, 9.5), [(0, -12), (0, -3), (2, -1)], METAL, floor=True))
P.append(ring((SOCKET[0], SOCKET[1] + 56, 22, 14, 3), [(0, -12), (0, 1), (1.5, 2.5)], METAL, floor=True))                                                # (its key)
P += [ring(SIDE, lip(8), METAL), ring(SIDE, [(8, 2), (8.5, -14)], DARK, floor=True)]
P += [ring(LAMP, lip(6), METAL), ring(LAMP, [(6, 1), (7, 2)], GLOW, floor=True)]
# the photo's light: a window to the left, a little above; nothing hard
def area(pos, sx, sy, pw):
    l = bpy.data.lights.new('l', 'AREA'); l.shape = 'RECTANGLE'; l.size = sx; l.size_y = sy; l.energy = pw; o = bpy.data.objects.new('l', l); sc.collection.objects.link(o); o.location = pos; o.rotation_euler = (-Vector(pos)).to_track_quat('-Z', 'Y').to_euler()
area((-17, 7, 8), 7, 11, 3600); area((4, 4, 24), 16, 16, 900)
w = bpy.data.worlds.new('w'); sc.world = w; w.use_nodes = True; w.node_tree.nodes['Background'].inputs['Color'].default_value = (1, 1, 1, 1); w.node_tree.nodes['Background'].inputs['Strength'].default_value = .2
cam = bpy.data.cameras.new('c'); cam.type = 'ORTHO'; cam.ortho_scale = H / U; cam.sensor_fit = 'VERTICAL'; co = bpy.data.objects.new('c', cam); sc.collection.objects.link(co); co.location = (0, (UP - H / 2) / U, 40); sc.camera = co
sc.render.engine = 'CYCLES'; sc.cycles.samples = N; sc.cycles.use_denoising = True; sc.view_settings.view_transform = 'Raw'
pr = bpy.context.preferences.addons['cycles'].preferences
try: pr.compute_device_type = 'OPTIX'; pr.get_devices(); [setattr(d, 'use', True) for d in pr.devices]; sc.cycles.device = 'GPU'
except Exception as e: print('cpu', e)
sc.render.resolution_x, sc.render.resolution_y, sc.render.resolution_percentage = W, H, 100; sc.render.image_settings.file_format = 'PNG'; sc.render.image_settings.color_mode = 'BW'; sc.render.image_settings.color_depth = '16'
sc.view_layers[0].use_pass_object_index = True; sc.use_nodes = True; nt = sc.node_tree; rl = [n for n in nt.nodes if n.bl_idname == 'CompositorNodeRLayers'][0]; fo = nt.nodes.new('CompositorNodeOutputFile'); fo.base_path = OUT; fo.format.file_format = 'PNG'; fo.format.color_mode = 'BW'; fo.file_slots[0].path = 'wrist-all-'; fo.file_slots.new('wrist-glass-')
for k, idx in ((0, 2), (1, 3)):
    m = nt.nodes.new('CompositorNodeIDMask'); m.index = idx; m.use_antialiasing = True; nt.links.new(rl.outputs['IndexOB'], m.inputs['ID value']); nt.links.new(m.outputs['Alpha'], fo.inputs[k])
B.hide_render = True; sc.render.filepath = os.path.join(OUT, 'wrist-a.png'); bpy.ops.render.render(write_still=True)
for n in ('all', 'glass'): os.replace(os.path.join(OUT, 'wrist-%s-%04d.png' % (n, sc.frame_current)), os.path.join(OUT, 'wrist-%s.png' % ('rim' if n == 'all' else n)))
fo.mute = True
for o in sc.objects:
    if o.type == 'MESH': o.hide_render = o != B
sc.render.filepath = os.path.join(OUT, 'wrist-b.png'); bpy.ops.render.render(write_still=True)
json.dump({'glass': [[W / 2 + x * g[2] / 2, UP - y * g[3] / 2] for x, y in ((-1, 1), (1, 1), (1, -1), (-1, -1))]}, open(os.path.join(OUT, 'wrist.json'), 'w')); print('written')
