"""Cybergrunge, the timetable: a mechanical spine, seen from behind, to run down the page with a vertebra to a period.

  blender -b --factory-startup -P tools/grunge/spine.py -- <dir> [samples] [size %]

writes spine.png (greyscale) and spine-mask.png: exactly eight vertebrae's height out of a longer spine, so it repeats down a
strip of any height without a join (the camera is square on and without perspective, the lamps are long and even, and whatever
varies from one vertebra to the next comes round again every eight). tools/grunge/spine_print.py prints it.

One unit is the distance from a vertebra to the next. Each has a waisted steel body between two dark end plates, a ribbed
rubber disc under it, a back plate with a fin that slopes down over the next (a spinous process), two arms (transverse
processes) with a ball joint at each end, and a small piston from each arm's ball to the next arm's. Two rods run the whole
length, held to every back plate by a clamp and a set screw, as a surgeon's are; cables run behind the arms. No two of the
eight are alike (the owner: "not an obvious copy and paste"): each has its own finish, fin, bolts and repairs. See VAR."""
import bpy, bmesh, sys, os, math, random
import numpy as np
from mathutils import Matrix, Vector

a = sys.argv[sys.argv.index('--') + 1:]; OUT = a[0]; SAMPLES = int(a[1]) if len(a) > 1 else 200; PCT = int(a[2]) if len(a) > 2 else 100
os.makedirs(OUT, exist_ok=True); sys.argv = ['x']; sc = bpy.context.scene; rad = math.radians
for o in list(sc.objects): bpy.data.objects.remove(o)

def mat(name, grey, rough, metal=0.0, bump=0.0, scale=40.0, wear=0.0):
    m = bpy.data.materials.new(name); m.use_nodes = True; t = m.node_tree; p = t.nodes['Principled BSDF']; L = t.links.new
    p.inputs['Base Color'].default_value = (grey, grey, grey, 1); p.inputs['Roughness'].default_value = rough; p.inputs['Metallic'].default_value = metal
    g = t.nodes.new('ShaderNodeNewGeometry')
    if bump:
        n = t.nodes.new('ShaderNodeTexNoise'); n.inputs['Scale'].default_value = scale; n.inputs['Detail'].default_value = 6; b = t.nodes.new('ShaderNodeBump'); b.inputs['Strength'].default_value = bump; b.inputs['Distance'].default_value = .004
        L(g.outputs['Position'], n.inputs['Vector']); L(n.outputs['Fac'], b.inputs['Height']); L(b.outputs['Normal'], p.inputs['Normal'])
    if wear and False:                                                                              # paler along the edges, and in streaks
        r = t.nodes.new('ShaderNodeValToRGB'); r.color_ramp.elements[0].position = .50; r.color_ramp.elements[1].position = .60; L(g.outputs['Pointiness'], r.inputs['Fac'])
        x = t.nodes.new('ShaderNodeMix'); x.data_type = 'RGBA'; x.inputs[6].default_value = (grey, grey, grey, 1); x.inputs[7].default_value = (min(1, grey + wear),) * 3 + (1,); L(r.outputs['Color'], x.inputs[0]); L(x.outputs[2], p.inputs['Base Color'])
    return m
STEEL = mat('steel', .50, .34, .85, .25, 30, .35); PALE = mat('pale', .62, .42, .35, .3, 22, .25); DARK = mat('dark', .05, .38, .6, .2, 40, .25); RUB = mat('rubber', .022, .55, 0, .3, 60); CHROME = mat('chrome', .75, .14, 1.0); CAB = [mat('c0', .02, .4), mat('c1', .16, .5), mat('c2', .42, .5)]

def add(name, verts, faces, m, bev=0.0, seg=2, smooth=40):
    me = bpy.data.meshes.new(name); me.from_pydata([tuple(map(float, v)) for v in verts], [], faces); bm = bmesh.new(); bm.from_mesh(me); bmesh.ops.recalc_face_normals(bm, faces=bm.faces); bm.to_mesh(me); bm.free()
    o = bpy.data.objects.new(name, me); sc.collection.objects.link(o); me.materials.append(m); o.pass_index = 1
    if bev: b = o.modifiers.new('b', 'BEVEL'); b.width = bev; b.segments = seg; b.limit_method = 'ANGLE'; b.angle_limit = rad(35)
    for p in me.polygons: p.use_smooth = True
    e = o.modifiers.new('e', 'EDGE_SPLIT'); e.split_angle = rad(smooth); return o
def lathe(prof, m, at, axis=(0, 0, 1), n=72, sx=1.0, sy=1.0, bev=0.0):
    """a profile (radius, height) turned about an axis through `at`"""
    z = np.array(axis, float); z /= np.linalg.norm(z); x = np.cross(z, [0, 1, 0] if abs(z[1]) < .9 else [1, 0, 0]); x /= np.linalg.norm(x); y = np.cross(z, x); V = []; F = []
    for r, h in prof:
        for k in range(n): t = 2 * math.pi * k / n; V.append(np.array(at) + x * r * math.cos(t) * sx + y * r * math.sin(t) * sy + z * h)
    for j in range(len(prof) - 1):
        for k in range(n): F.append((j * n + k, j * n + (k + 1) % n, (j + 1) * n + (k + 1) % n, (j + 1) * n + k))
    F += [tuple(range(n))[::-1], tuple(range((len(prof) - 1) * n, len(prof) * n))]; return add('l', V, F, m, bev)
def rod(p, q, r, m, n=32): p = np.array(p, float); q = np.array(q, float); h = np.linalg.norm(q - p); return lathe([(r * .82, 0), (r, r * .18), (r, h - r * .18), (r * .82, h)], m, p, q - p, n)
def prism(poly, off, d, m, frame, bev=.015):
    """a flat outline (u, v) pushed d along the third axis; frame: origin and three axes"""
    o, u, v, w = [np.array(k, float) for k in frame]; n = len(poly); V = [o + u * a_ + v * b_ + w * (off + s * d) for s in (0, 1) for a_, b_ in poly]
    return add('p', V, [tuple(range(n))[::-1], tuple(range(n, 2 * n))] + [(k, (k + 1) % n, n + (k + 1) % n, n + k) for k in range(n)], m, bev)
def hexbolt(at, axis, r, m=STEEL):
    lathe([(0.001, 0), (r * 1.35, 0), (r * 1.35, r * .22), (r * 1.05, r * .24)], DARK, at, axis, 40); z = np.array(axis, float); z /= np.linalg.norm(z)
    lathe([(r, r * .2), (r, r * .95), (r * .86, r * 1.08), (r * .55, r * 1.08), (r * .5, r * .5), (0.001, r * .5)], m, at, axis, 6 if m is CHROME else 36)
def curve(pts, r, m):
    cu = bpy.data.curves.new('c', 'CURVE'); cu.dimensions = '3D'; cu.bevel_depth = r; cu.bevel_resolution = 5; s = cu.splines.new('NURBS'); s.points.add(len(pts) - 1)
    for p, q in zip(s.points, pts): p.co = (*q, 1)
    s.use_endpoint_u = True; s.order_u = 4; o = bpy.data.objects.new('c', cu); o.pass_index = 1; cu.materials.append(m); sc.collection.objects.link(o)

WORN = mat('worn', .05, .5, .3, .4, 18); t_ = WORN.node_tree; n_ = t_.nodes.new('ShaderNodeTexNoise'); n_.inputs['Scale'].default_value = 5.5; n_.inputs['Detail'].default_value = 9; n_.inputs['Roughness'].default_value = .72; g_ = t_.nodes.new('ShaderNodeNewGeometry')       # dark paint, worn to the metal in places
r_ = t_.nodes.new('ShaderNodeValToRGB'); r_.color_ramp.elements[0].position = .50; r_.color_ramp.elements[0].color = (.04, .04, .04, 1); r_.color_ramp.elements[1].position = .54; r_.color_ramp.elements[1].color = (.5, .5, .5, 1)
t_.links.new(g_.outputs['Position'], n_.inputs['Vector']); t_.links.new(n_.outputs['Fac'], r_.inputs['Fac']); t_.links.new(r_.outputs['Color'], t_.nodes['Principled BSDF'].inputs['Base Color'])
TAPE = mat('tape', .34, .6, 0, .6, 80); IVORY = mat('ivory', .70, .30, 0, .15, 12)
X = (1, 0, 0); Y = (0, 1, 0); Z = (0, 0, 1); rng = random.Random(3)
# the eight: back plate, fin, body, arms (left, right); the fin's length and drop; each arm's tilt; then what is odd about it
VAR = [dict(pl=PALE, fin=PALE, body=STEEL, arm=(PALE, PALE), fl=1.0, fd=1.0, tilt=(0, 2)), dict(pl=STEEL, fin=STEEL, body=STEEL, arm=(STEEL, STEEL), fl=.88, fd=1.15, tilt=(3, -2), tape=-1), dict(pl=WORN, fin=WORN, body=STEEL, arm=(PALE, WORN), fl=1.06, fd=.9, tilt=(-2, 0), noset=1),
       dict(pl=PALE, fin=IVORY, body=WORN, arm=(PALE, PALE), fl=.95, fd=1.25, tilt=(1, 4), clamp=1), dict(pl=IVORY, fin=PALE, body=STEEL, arm=(IVORY, STEEL), fl=1.1, fd=1.0, tilt=(-3, -1), spring=1), dict(pl=STEEL, fin=WORN, body=STEEL, arm=(WORN, PALE), fl=.82, fd=.8, tilt=(2, 1), noinset=1, tie=1),
       dict(pl=PALE, fin=PALE, body=IVORY, arm=(STEEL, PALE), fl=1.0, fd=1.35, tilt=(0, -4), tag=1), dict(pl=WORN, fin=STEEL, body=STEEL, arm=(PALE, IVORY), fl=.92, fd=1.05, tilt=(4, 2), clamp=1, spring=-1)]
P8 = 2 * math.pi / 8
def vertebra(i):
    z = float(i); v = VAR[i % 8]; g = v.get
    lathe([(.50, -.25), (.56, -.235), (.55, -.17), (.475, -.06), (.465, .03), (.475, .09), (.55, .19), (.56, .245), (.50, .26)], v['body'], (0, 0, z), n=96, sy=.86)             # the body
    for s in (-1, 1): lathe([(.50, 0), (.60, .01), (.615, .03), (.60, .05), (.50, .06)], DARK, (0, 0, z + (.262 if s > 0 else -.312)), n=96, sy=.86)
    lathe([(.46, 0)] + [(.50 + (.055 if k % 2 else -.02), .02 + k * .042) for k in range(9)] + [(.46, .39)], RUB, (0, 0, z - .695), n=96, sy=.86)                                # the disc below it
    for k in range(-2, 3): hexbolt((.50 * math.sin(rad(k * 27)), -.43 * math.cos(rad(k * 27)), z + .02), (math.sin(rad(k * 27)), -math.cos(rad(k * 27)), 0), .022)
    # the back plate, and two lugs from the body to it
    for s in (-1, 1): prism([(-.11, -.13), (.11, -.15), (.11, .13), (-.11, .15)], 0, .34, DARK, ((s * .30, -.36, z + .02), X, Z, (0, -1, 0)), .02)
    pl = [(-.47, .16), (-.36, .27), (-.14, .30), (-.08, .22), (.08, .22), (.14, .30), (.36, .27), (.47, .16), (.47, -.08), (.33, -.24), (.17, -.30), (-.17, -.30), (-.33, -.24), (-.47, -.08)]
    prism(pl, 0, .10, v['pl'], ((0, -.66, z), X, Z, (0, -1, 0)), .022)
    if g('clamp'):                                                                         # a hose clamp round the disc below
        lathe([(.60, -.05), (.625, -.05), (.625, .05), (.60, .05)], CHROME, (0, 0, z - .50), n=96, sy=.88); prism([(-.09, -.07), (.09, -.07), (.09, .07), (-.09, .07)], 0, .09, DARK, ((.22 * g('clamp'), -.50, z - .50), X, Z, (0, -1, 0)), .015); rod((.22 - .13, -.60, z - .50), (.22 + .15, -.60, z - .50), .035, CHROME)
    if not g('noinset'): prism([(a_ * .72, b_ * .66) for a_, b_ in pl], 0, .035, STEEL, ((0, -.76, z - .01), X, Z, (0, -1, 0)), .012)
    # the fin: out and down over the next
    prism([(a_ * v['fl'], b_ * (v['fd'] if b_ < 0 else 1)) for a_, b_ in [(0, .17), (.20, .12), (.46, -.16), (.62, -.50), (.60, -.60), (.50, -.60), (.30, -.36), (0, -.25)]], -.055, .11, v['fin'], ((0, -.78, z), (0, -1, 0), Z, X), .02)
    rod((-.075, -.78 - .38 * v['fl'], z - .23 * v['fd']), (.075, -.78 - .38 * v['fl'], z - .23 * v['fd']), .045, CHROME)
    if g('tag'): prism([(-.13, -.06), (.13, -.06), (.13, .06), (-.13, .06)], 0, .02, CHROME, ((-.19, -.765, z - .17), X, Z, (0, -1, 0)), .006); [hexbolt((-.19 + s * .10, -.785, z - .17), (0, -1, 0), .014) for s in (-1, 1)]
    # the rods' clamps and their set screws
    for s in (-1, 1):
        prism([(-.105, -.12), (.105, -.12), (.105, .12), (-.105, .12)], 0, .20, DARK, ((s * .335, -.77, z), X, Z, (0, -1, 0)), .025); (hexbolt((s * .335, -.965, z), (0, -1, 0), .066, CHROME) if g('noset') != s else [rod((s * .335 - .12, -.90 - .055 * math.cos(t), z - .17 + t * .02), (s * .335 + .12, -.90 - .055 * math.cos(t), z - .16 + t * .02), .012, CAB[2]) for t in np.linspace(0, 16, 12)])
    # the arms, their ball joints, the pistons
    for s in (-1, 1):
        ti = 13 + v['tilt'][s > 0]; am_ = v['arm'][s > 0]; u = np.array([s * math.cos(rad(ti)), .12, math.sin(rad(ti))]); u /= np.linalg.norm(u); w = np.cross(u, [0, 1, 0]); w /= np.linalg.norm(w); w *= np.sign(w[2]); d = np.cross(u, w); d *= -np.sign(d[1]); o = (s * .43, -.36, z + .02)
        prism([(0, -.17), (.20, -.10), (.46, -.075), (.60, -.085), (.60, .085), (.46, .075), (.20, .10), (0, .16)], -.07, .16, am_, (o, u, w, d), .02)
        if am_ is not WORN: prism([(.10, -.045), (.40, -.03), (.40, .03), (.10, .045)], .088, .02, DARK, (o, u, w, d), .006)
        e = np.array(o) + u * .66; lathe([(.10 * math.sin(t), -.10 * math.cos(t)) if 0 < t < math.pi else (.001, -.10 * math.cos(t)) for t in np.linspace(0, math.pi, 18)], CHROME, e, d, 40)
        lathe([(.108, -.05), (.135, -.04), (.135, .04), (.108, .05)], DARK, e, d, 40)
        tn = rad(13 + VAR[(i - 1) % 8]['tilt'][s > 0]); un = np.array([s * math.cos(tn), .12, math.sin(tn)]); q = np.array((s * .43, -.36, z - .98)) + un / np.linalg.norm(un) * .66; f = np.array([0, -.10, 0]); up = e + f; dn = q + f
        ax = (dn - up) / np.linalg.norm(dn - up); ln = np.linalg.norm(dn - up); k_ = .40 + .14 * ((i * 5 + (s > 0) * 3) % 8) / 8; rod(up + ax * .05, up + ax * k_, .062, (STEEL, PALE, WORN)[(i + (s > 0)) % 3]); lathe([(.05, 0), (.078, .01), (.078, .06), (.05, .07)], DARK, up + ax * k_, ax, n=32); rod(up + ax * k_, up + ax * (ln - .04), .030, CHROME)
        if g('tape') == s: [lathe([(.066, 0), (.070 + .003 * (j % 2), .01), (.070, .06), (.066, .07)], TAPE, up + ax * (.12 + j * .055), ax + np.array([.12 * (-1) ** j, 0, 0]), n=32) for j in range(5)]
        if g('spring') == s: curve([up + ax * (k_ + .06 + (ln - .16 - k_) * j / 90) + .062 * np.array([math.cos(j * .62), math.sin(j * .62), 0]) for j in range(91)], .012, CHROME)
        if g('tie') == s or (g('tape') and s > 0): lathe([(.19, -.03), (.205, -.03), (.205, .03), (.19, .03)], CAB[2], (s * .82, .03, z - .48), (.12, 0, 1), n=48, sy=.62)
        for e_ in (up, dn + f * .9): rod(e_ + np.array([0, .07, 0]), e_ - np.array([0, .07, 0]), .045, STEEL)
n0, n1 = -3, 12
for i in range(n0, n1): vertebra(i)
for s in (-1, 1):
    rod((s * .335, -.90, n0 - 1), (s * .335, -.90, n1), .052, CHROME)
    for k in range(6):                                                                   # cables behind the arms: each wanders with a period of eight vertebrae
        ph = rng.uniform(0, 6.28); ph2 = rng.uniform(0, 6.28); am = rng.uniform(.03, .075); x = s * (.66 + .062 * k); curve([(x + am * math.sin(P8 * z * (2 + k % 2) + ph) + .035 * math.sin(P8 * z * 5 + ph2), -.02 + .05 * (k % 3) + am * .6 * math.cos(P8 * z * 3 + ph2), z) for z in np.arange(n0 - 1, n1 + .01, .125)], (.034, .024, .045)[k % 3], CAB[(k * 2 + (s > 0)) % 3 if k % 4 else 2])

WD = 2.5; HT = 8.0; cam = bpy.data.cameras.new('c'); cam.type = 'ORTHO'; cam.sensor_fit = 'VERTICAL'; cam.ortho_scale = HT; co = bpy.data.objects.new('c', cam); sc.collection.objects.link(co); co.location = (0, -20, 3.5); co.rotation_euler = (math.pi / 2, 0, 0); sc.camera = co
def area(pos, aim, sx, sy, power, spread=100):
    l = bpy.data.lights.new('l', 'AREA'); l.shape = 'RECTANGLE'; l.size = sx; l.size_y = sy; l.energy = power; l.spread = rad(spread); o = bpy.data.objects.new('l', l); sc.collection.objects.link(o)
    z = Vector(pos) - Vector(aim); z.normalize(); y = Vector((0, 0, 1)); x = y.cross(z).normalized(); y = z.cross(x); m = Matrix((x, y, z)).transposed().to_4x4(); m.translation = pos; o.matrix_world = m
# every lamp is a strip the whole length of the spine, so that each vertebra is lit the same; small lamps above each give the light its downward slant
area((-5.5, -3.6, 4.5), (0, -.4, 4.5), .6, 44, 1150); area((4.5, 1.2, 4.5), (0, -.3, 4.5), .6, 44, 1700); area((1.6, -8, 4.5), (0, 0, 4.5), 1.4, 44, 110)
for i in range(n0 - 2, n1 + 3): area((-1.4, -3.4, i + 2.6), (0, -.6, i), .7, .35, 62, 70)
w = bpy.data.worlds.new('w'); w.use_nodes = True; w.node_tree.nodes['Background'].inputs['Strength'].default_value = 0; sc.world = w
sc.render.engine = 'CYCLES'
try:
    pr = bpy.context.preferences.addons['cycles'].preferences; pr.compute_device_type = 'OPTIX'; pr.get_devices()
    for d_ in pr.devices: d_.use = d_.type == 'OPTIX'
    sc.cycles.device = 'GPU'
except Exception as e: print('no GPU', e)
sc.cycles.samples = SAMPLES; sc.cycles.use_denoising = True; sc.cycles.denoiser = 'OPENIMAGEDENOISE'; sc.render.resolution_y = 3600; sc.render.resolution_x = round(3600 * WD / HT); sc.render.resolution_percentage = PCT
sc.view_settings.view_transform = 'AgX'; sc.view_settings.look = 'AgX - Base Contrast'; s_ = sc.render.image_settings; s_.file_format = 'PNG'; s_.color_mode = 'BW'; s_.color_depth = '16'
bpy.context.view_layer.use_pass_object_index = True; sc.use_nodes = True; nt = sc.node_tree; nt.nodes.clear(); rl = nt.nodes.new('CompositorNodeRLayers'); cp = nt.nodes.new('CompositorNodeComposite'); nt.links.new(rl.outputs['Image'], cp.inputs['Image'])
im = nt.nodes.new('CompositorNodeIDMask'); im.index = 1; im.use_antialiasing = True; nt.links.new(rl.outputs['IndexOB'], im.inputs['ID value']); fo = nt.nodes.new('CompositorNodeOutputFile'); fo.base_path = OUT; fo.format.file_format = 'PNG'; fo.format.color_mode = 'BW'; fo.file_slots[0].path = 'spine-mask-'; fo.file_slots[0].save_as_render = False; nt.links.new(im.outputs['Alpha'], fo.inputs[0])
sc.render.filepath = os.path.join(OUT, 'spine.png'); bpy.ops.render.render(write_still=True); os.replace(os.path.join(OUT, 'spine-mask-%04d.png' % sc.frame_current), os.path.join(OUT, 'spine-mask.png')); print('written')
