"""Cyberpunk, the timetable: a human spine from the back and to one side, from the neck to the small of the back, rebuilt in
places, with a nerve of cable coming out between each vertebra and the next.

  blender -b --factory-startup -P tools/grunge/spine.py -- <dir> [samples] [size %]

writes spine.png (grey and alpha). One picture the height of the window, not a tile. The owner had the first one (square on,
two straight rods and a row of pistons down each side) off for not reading as a spine, so what says "spine" comes first here: the
S of it, the row of points down the back, drums that grow towards the foot, gaps with a nerve in each. The bones are bone and the
machine is what has been done to them: a rod on screws across five of them, one body replaced by a steel cage, bellows for some
of the discs, a socket where each nerve leaves. Millimetres; x across the body, +y to the back, z up."""
import bpy, bmesh, sys, os, math, random
import numpy as np
from mathutils import Matrix, Vector, noise
a = sys.argv[sys.argv.index('--') + 1:]; OUT = a[0]; SAMPLES = int(a[1]) if len(a) > 1 else 160; PCT = int(a[2]) if len(a) > 2 else 100
os.makedirs(OUT, exist_ok=True); sc = bpy.context.scene; rad = math.radians; rng = random.Random(11)
for o in list(sc.objects): bpy.data.objects.remove(o)

def mat(name, grey, rough, metal=0.0, bump=0.0, scale=.4, coat=0.0, ao=0.0):
    m = bpy.data.materials.new(name); m.use_nodes = True; t = m.node_tree; p = t.nodes['Principled BSDF']; L = t.links.new; N = t.nodes.new
    p.inputs['Base Color'].default_value = (grey, grey, grey, 1); p.inputs['Roughness'].default_value = rough; p.inputs['Metallic'].default_value = metal; p.inputs['Coat Weight'].default_value = coat
    g = N('ShaderNodeNewGeometry')
    if bump:
        n = N('ShaderNodeTexNoise'); n.inputs['Scale'].default_value = scale; n.inputs['Detail'].default_value = 8; n.inputs['Roughness'].default_value = .65; b = N('ShaderNodeBump'); b.inputs['Strength'].default_value = bump; b.inputs['Distance'].default_value = .8
        L(g.outputs['Position'], n.inputs['Vector']); L(n.outputs['Fac'], b.inputs['Height']); L(b.outputs['Normal'], p.inputs['Normal'])
    if ao:                                                                                            # dirt where two things meet
        q = N('ShaderNodeAmbientOcclusion'); q.inputs['Distance'].default_value = 5; q.samples = 12; r = N('ShaderNodeValToRGB'); r.color_ramp.elements[0].position = .25; r.color_ramp.elements[0].color = (grey * ao,) * 3 + (1,); r.color_ramp.elements[1].position = .85; r.color_ramp.elements[1].color = (grey,) * 3 + (1,)
        L(q.outputs['AO'], r.inputs['Fac']); L(r.outputs['Color'], p.inputs['Base Color'])
    return m
BONE = mat('bone', .74, .46, 0, .55, .35, .15, .16); DISC = mat('disc', .20, .42, 0, .3, .5, .2); RUB = mat('rubber', .03, .45, 0, .1, .6, .3); STEEL = mat('steel', .55, .26, 1, .08, .5); DARK = mat('dark', .05, .4, .6); CHROME = mat('chrome', .80, .10, 1)
CAB = [mat('c0', .13, .34, 0, 0, 1, .5), mat('c1', .20, .4, 0, 0, 1, .4), mat('c2', .55, .4, 0, 0, 1, .3)]

def mesh(name, V, F, m, M=None, bev=0.0, smooth=40):
    me = bpy.data.meshes.new(name); me.from_pydata([tuple(map(float, v)) for v in V], [], F); bm = bmesh.new(); bm.from_mesh(me); bmesh.ops.recalc_face_normals(bm, faces=bm.faces); bm.to_mesh(me); bm.free()
    o = bpy.data.objects.new(name, me); sc.collection.objects.link(o); me.materials.append(m)
    if M is not None: o.matrix_world = M
    if bev: b = o.modifiers.new('b', 'BEVEL'); b.width = bev; b.segments = 2; b.limit_method = 'ANGLE'; b.angle_limit = rad(35)
    for p in me.polygons: p.use_smooth = True
    if smooth: e = o.modifiers.new('e', 'EDGE_SPLIT'); e.split_angle = rad(smooth)
    return o
def ring(prof, at, axis, n=48, sx=1.0, sy=1.0):
    z = np.array(axis, float); z /= np.linalg.norm(z); x = np.cross([0, 1, 0] if abs(z[1]) < .9 else [0, 0, 1], z); x /= np.linalg.norm(x); y = np.cross(z, x); V, F = [], []
    for r, h in prof: V += [np.array(at, float) + x * r * sx * math.cos(2 * math.pi * k / n) + y * r * sy * math.sin(2 * math.pi * k / n) + z * h for k in range(n)]
    for j in range(len(prof) - 1): F += [(j * n + k, j * n + (k + 1) % n, (j + 1) * n + (k + 1) % n, (j + 1) * n + k) for k in range(n)]
    return V, F + [tuple(range(n))[::-1], tuple(range((len(prof) - 1) * n, len(prof) * n))]
def lathe(prof, m, at, axis=(0, 0, 1), n=48, sx=1.0, sy=1.0, M=None, bev=0.0): V, F = ring(prof, at, axis, n, sx, sy); return mesh('l', V, F, m, M, bev)
def limb(pts, n=16):
    """a fleshless limb through pts: (x, y, z, half width across x, half width the other way)"""
    P = np.array([p[:3] for p in pts], float); V, F = [], []
    for i, p in enumerate(pts):
        d = P[min(i + 1, len(P) - 1)] - P[max(i - 1, 0)]; d /= np.linalg.norm(d); ux = np.array([1., 0, 0]) if abs(d[0]) < .8 else np.array([0., 1, 0]); ux = ux - d * ux.dot(d); ux /= np.linalg.norm(ux); uy = np.cross(d, ux)
        V += [P[i] + ux * p[3] * math.cos(2 * math.pi * k / n) + uy * p[4] * math.sin(2 * math.pi * k / n) for k in range(n)]
    for j in range(len(pts) - 1): F += [(j * n + k, j * n + (k + 1) % n, (j + 1) * n + (k + 1) % n, (j + 1) * n + k) for k in range(n)]
    return V, F + [tuple(range(n))[::-1], tuple(range((len(pts) - 1) * n, len(pts) * n))]
def fused(parts, M, seed, vox=.62, m=None):
    """parts run together into one bone"""
    V, F = [], []
    for v, f in parts: k = len(V); V += list(v); F += [tuple(i + k for i in q) for q in f]
    o = mesh('bone', V, F, m or BONE, M, 0, 0); r = o.modifiers.new('r', 'REMESH'); r.mode = 'VOXEL'; r.voxel_size = vox; r.use_smooth_shade = True; s = o.modifiers.new('s', 'SMOOTH'); s.factor = .5; s.iterations = 7
    for sz, st in (((7, 1.1), (2.2, .45)) if not m else ()):
        t = bpy.data.textures.new('t%d%g' % (seed, sz), 'CLOUDS'); t.noise_scale = sz; t.noise_depth = 2; d = o.modifiers.new('d', 'DISPLACE'); d.texture = t; d.texture_coords = 'GLOBAL'; d.strength = st; d.mid_level = .5
    return o
def cable(pts, rr, m):
    cu = bpy.data.curves.new('c', 'CURVE'); cu.dimensions = '3D'; cu.bevel_depth = 1; cu.bevel_resolution = 4; cu.resolution_u = 8; s = cu.splines.new('NURBS'); s.points.add(len(pts) - 1)
    for p, q, r in zip(s.points, pts, rr): p.co = (*map(float, q), 1); p.radius = r
    s.use_endpoint_u = True; s.order_u = 4; o = bpy.data.objects.new('c', cu); cu.materials.append(m); sc.collection.objects.link(o)

# ── the vertebrae: kind, half width, half depth, height of the body, height of the disc under it ──
C, TH, LU = 'c', 't', 'l'; V_ = []
for k in range(5): V_.append((C, 9.5 + .5 * k, 8 + .35 * k, 11.5 + .5 * k, 4.6))
for k in range(12): V_.append((TH, 12.5 + .65 * k, 12 + .6 * k, 15.5 + .72 * k, 4.2 + .22 * k))
for k in range(7): V_.append((LU, 21 + .55 * k, 17.5 + .35 * k, 25 + .35 * k, 8.4 + .3 * k))
tops = np.cumsum([0] + [v[3] + v[4] for v in V_]); Z0 = -(V_[0][3] + V_[0][4]) * 1.3; LEN = 520.0                  # the window's top and foot, in mm down the column
KU = np.array([-60, 0, 45, 100, 175, 255, 340, 420, 490, 560, 660]); KY = np.array([14, 4, -9, -3, 17, 27, 13, -13, -22, -8, 22]) * 1.0
def yv(u):                                                                                             # how far back the column is, u mm down it
    i = int(np.clip(np.searchsorted(KU, u) - 1, 1, len(KU) - 3)); p = KY[i - 1:i + 3]; t = (u - KU[i]) / (KU[i + 1] - KU[i]); m1 = (p[2] - p[0]) / (KU[i + 1] - KU[i - 1]) * (KU[i + 1] - KU[i]); m2 = (p[3] - p[1]) / (KU[i + 2] - KU[i]) * (KU[i + 1] - KU[i]); return (2 * t**3 - 3 * t**2 + 1) * p[1] + (t**3 - 2 * t**2 + t) * m1 + (-2 * t**3 + 3 * t**2) * p[2] + (t**3 - t**2) * m2
def frame(u): s = (yv(u + 3) - yv(u - 3)) / 6; return Matrix.Translation((0, yv(u), -u)) @ Matrix.Rotation(math.atan(s), 4, 'X')
CAGES, RODS, BELL, MADE, PLATES = (8, 19), (11, 12, 13, 14, 15), (2, 4, 7, 8, 10, 13, 16, 18, 19, 21), (6, 17), (4, 21)
screws = {-1: [], 1: []}; roots = []
for i, (kind, A, B, H, D) in enumerate(V_):
    u = tops[i] + H / 2 + Z0; M = frame(u); j = lambda s: rng.uniform(1 - s, 1 + s)
    drum = ring([(.90, -H / 2), (1.0, -H / 2 + .8), (1.0, -H * .36), (.885, -H * .12), (.875, H * .1), (.985, H * .36), (1.0, H / 2 - .8), (.90, H / 2)], (0, 0, 0), (0, 0, 1), 48, A, B); parts = []
    if i not in CAGES: parts.append(([np.array(v) for v in drum[0]], drum[1]))
    pw = A * .30
    for s in (-1, 1):
        parts.append(limb([(s * A * .60, B * .55, H * .18, pw, H * .24), (s * A * .62, B * 1.25, H * .16, pw * .85, H * .20), (s * A * .62, B * 1.7, H * .10, pw, H * .3)]))     # the pedicle
        parts.append(limb([(s * A * .66, B * 1.45, H * .80, pw * .7, B * .16), (s * A * .68, B * 1.66, H * .45, pw * 1.05, B * .27), (s * A * .66, B * 1.80, -H * .05, pw * 1.0, B * .24), (s * A * .60, B * 1.92, -H * .55, pw * 1.05, B * .25), (s * A * .56, B * 1.95, -H * .80, pw * .7, B * .15)]))     # the two joints, up and down
        tl, tb, tz = {C: (1.25, 1.35, -.05), TH: (1.72, 2.25, .22), LU: (2.15, 1.75, .10)}[kind]
        parts.append(limb([(s * A * .62, B * 1.65, H * .12, H * .22, B * .2), (s * A * (tl * .6 + .2), B * (1.65 + (tb - 1.65) * .5), H * (.1 + tz * .5), H * .155, B * .13), (s * A * tl, B * tb, H * (.1 + tz), H * (.22 if kind == TH else .15), B * (.22 if kind == TH else .10))]))     # the arm to the side
        parts.append(limb([(s * A * .58, B * 1.82, H * .05, H * .34, B * .13), (s * A * .25, B * 2.15, -H * .02, H * .36, B * .13), (0, B * 2.3, -H * .05, H * .34, B * .14)]))       # the roof over the cord
    if kind == C: sp = [(0, B * 2.2, 0, A * .20, H * .26), (0, B * 2.9, -H * .22, A * .13, H * .17), (0, B * (3.35 + .22 * i), -H * .42, A * .24, H * .19)]
    elif kind == TH: q = math.sin(math.pi * min(1, (i - 5) / 10)); sp = [(0, B * 2.15, 0, A * .17, H * .32), (0, B * 2.75, -H * (.28 + .30 * q), A * .105, H * .24), (0, B * 3.30, -H * (.55 + .62 * q), A * .09, H * .17), (0, B * 3.62, -H * (.74 + .80 * q), A * .13, H * .14)]
    else: sp = [(0, B * 2.15, -H * .02, A * .13, H * .34), (0, B * 2.75, -H * .12, A * .085, H * .37), (0, B * 3.25, -H * .2, A * .09, H * .40), (0, B * 3.42, -H * .22, A * .13, H * .34)]
    parts.append(limb([(p[0] + rng.uniform(-.4, .4), p[1] * j(.015), p[2] * j(.06), p[3], p[4]) for p in sp])); fused(parts, M, i, .62, STEEL if i in MADE else None)
    if i in CAGES:                                                                                                 # a steel cage for a body: two plates and a ring of posts round a screw
        for z in (-1, 1): lathe([(.9, 0), (1.0, .7), (1.0, 2.2), (.9, 2.9)], STEEL, (0, 0, (z * H / 2) - (2.9 if z > 0 else 0)), (0, 0, 1), 64, A, B, M)
        lathe([(.46 + (.05 if k % 2 else 0), -H / 2 + 2 + k * (H - 4) / 22) for k in range(23)], CHROME, (0, 0, 0), (0, 0, 1), 48, A, B, M); lathe([(.74, -1.8), (.80, -1.2), (.80, 1.2), (.74, 1.8)], DARK, (0, 0, 0), (0, 0, 1), 10, A, B, M)
        for k in range(9): t = 2 * math.pi * k / 9; lathe([(1.25, -H / 2 + 1), (1.25, H / 2 - 1)], STEEL, (A * .84 * math.cos(t), B * .84 * math.sin(t), 0), (0, 0, 1), 20, M=M)
    u2 = tops[i] + H + D / 2 + Z0; M2 = frame(u2)                                                                # the disc
    A2, B2 = (A, B) if i + 1 >= len(V_) else ((A + V_[i + 1][1]) / 2, (B + V_[i + 1][2]) / 2)
    if i in BELL:
        n = 3 if D < 6 else 4; lathe([((1.02 if k % 2 else .86), -D / 2 - .3 + k * (D + .6) / (2 * n)) for k in range(2 * n + 1)], RUB, (0, 0, 0), (0, 0, 1), 64, A2, B2, M2)
    else: lathe([(.86, -D / 2 - .6), (.97, -D * .25), (1.0, 0), (.97, D * .25), (.86, D / 2 + .6)], DISC, (0, 0, 0), (0, 0, 1), 64, A2, B2, M2)
    for s in (-1, 1):                                                                                             # where the nerve leaves
        p = M2 @ Vector((s * A2 * .80, B2 * 1.16, D * .1)); q = (M2.to_3x3() @ Vector((s * 1.0, -.28, -.30))).normalized(); roots.append((i, s, p, q, A2, B2, H + D))
    if i in RODS:
        for s in (-1, 1):                                                                                         # the screw: a shank, a fork, a set screw
            ax = (M.to_3x3() @ Vector((s * .72, .95, .12))).normalized(); c = M @ Vector((s * A * .98, B * 1.98, H * .10)); lathe([(2.3, -9), (2.3, 0)], STEEL, c, ax, 20); lathe([(4.2, -1), (5.4, .2), (5.5, 8.2), (4.9, 9)], STEEL, c, ax, 40); lathe([(3.5, 8.8), (3.5, 10.4), (2.1, 10.4), (2.0, 8.8), (.01, 8.8)], DARK, c, ax, 6); screws[s].append(np.array(c + ax * 4.6))
for i in PLATES:
    (k0, A0, B0, H0, D0), (k1, A1, B1, H1, D1) = V_[i], V_[i + 1]; M0, M1 = frame(tops[i] + H0 / 2 + Z0), frame(tops[i + 1] + H1 / 2 + Z0); V, F = [], []; nu, nv = 22, 18
    for lay in (1.035, 1.035 + 2.0 / A0):
        for b in range(nv + 1):
            t = b / nv; hw = 21 - 7 * math.sin(math.pi * t) ** 2 - (5 if b in (0, nv) else 0)
            for a_ in range(nu + 1): th = rad(192 + (a_ / nu * 2 - 1) * hw); V.append(np.array(M0 @ Vector((A0 * lay * math.cos(th), B0 * lay * math.sin(th), H0 * .30 - t * H0 * .30))) * (1 - t) + np.array(M1 @ Vector((A1 * lay * math.cos(th), B1 * lay * math.sin(th), (1 - t) * H1 * .30 - H1 * .30))) * t)
    n_ = (nu + 1) * (nv + 1); q_ = lambda a_, b, o_: o_ + b * (nu + 1) + a_
    for b in range(nv):
        for a_ in range(nu): F += [(q_(a_, b, n_), q_(a_ + 1, b, n_), q_(a_ + 1, b + 1, n_), q_(a_, b + 1, n_)), (q_(a_, b, 0), q_(a_, b + 1, 0), q_(a_ + 1, b + 1, 0), q_(a_ + 1, b, 0))]
        F += [(q_(0, b, 0), q_(0, b, n_), q_(0, b + 1, n_), q_(0, b + 1, 0)), (q_(nu, b, 0), q_(nu, b + 1, 0), q_(nu, b + 1, n_), q_(nu, b, n_))]
    for a_ in range(nu): F += [(q_(a_, 0, 0), q_(a_ + 1, 0, 0), q_(a_ + 1, 0, n_), q_(a_, 0, n_)), (q_(a_, nv, 0), q_(a_, nv, n_), q_(a_ + 1, nv, n_), q_(a_ + 1, nv, 0))]
    mesh('plate', V, F, STEEL, None, 0, 40)
    for M_, A_, B_, zz in ((M0, A0, B0, H0 * .16), (M1, A1, B1, -H1 * .16)):
        for t in (181, 203): v = Vector((math.cos(rad(t)), math.sin(rad(t)), 0)); c = M_ @ Vector((A_ * 1.06 * v.x, B_ * 1.06 * v.y, zz)); ax = (M_.to_3x3() @ v); lathe([(A0 * .105, 0), (A0 * .105, 1.9), (A0 * .07, 2.6), (A0 * .06, 1.6), (.01, 1.6)], CHROME, c, ax, 24)
for s in (-1, 1):
    P = screws[s]; d0 = (P[0] - P[1]); d1 = (P[-1] - P[-2]); cable([P[0] + d0 * .42, P[0] + d0 * .2] + P + [P[-1] + d1 * .2, P[-1] + d1 * .42], [3.0] * (len(P) + 4), CHROME)
# ── the nerves ──
def branch(p, d, r, n, m, depth, pull):
    """a cable that wanders off along d, thinning, and parts from itself once or twice at a narrow angle"""
    pts, rr = [np.array(p)], [r]; d = np.array(d, float); f1, f2, a1 = rng.uniform(.5, .9), rng.uniform(0, 6.28), rng.uniform(.10, .24); cut = {max(2, int(n * rng.uniform(.22, .42))), int(n * rng.uniform(.5, .72))} if depth > 1 else {int(n * rng.uniform(.3, .6))} if depth else set()
    for k in range(n):
        d = d + pull * .17 + np.array([.10 * math.cos(k * f1 + f2), 0, a1 * math.sin(k * f1 + f2)]); d /= np.linalg.norm(d); pts.append(pts[-1] + d * 5.4); rr.append(r * (1 - .5 * (k + 1) / n))
        if k in cut: branch(pts[-1], d + np.array([rng.uniform(-.1, .1), 0, rng.choice((-1, 1)) * rng.uniform(.22, .45)]), rr[-1] * .78, max(4, int((n - k) * rng.uniform(.8, 1.1))), m, depth - 1, pull + np.array([0, 0, rng.uniform(-.25, .25)]))
    cable(pts, rr, m)
for i, s, p, q, A2, B2, pitch in roots:
    big = (A2 / 22) ** .8; lathe([(3.2 * big, -3), (3.4 * big, 0), (3.4 * big, 1.6), (2.5 * big, 2.1), (2.5 * big, 4.2), (2.0 * big, 4.6)], STEEL, p, q, 32); lathe([(2.65 * big, 2.5), (2.65 * big, 3.4)], DARK, p, q, 32)
    if s < 0:                                                                                                      # the near side: out, round the front of the column and away
        e = np.array(p + q * 4.2)
        for k in range(3): branch(e + np.array([0, .8 * math.cos(k * 2.1 + i), .8 * math.sin(k * 2.1 + i)]) * big, np.array(q) + np.array([0, -.5, .12 - .22 * k]), (1.9 - .3 * k) * big + .35, rng.choice((11, 13, 15, 17)) - 2 * k + (2 if i < 7 else 0), CAB[(i + k) % 3], 2 if k == 0 else 1, np.array([.05, -1.0, .16 - .20 * k + rng.uniform(-.12, .08)]))
    else:
        e = np.array(p + q * 4.2)
        branch(e, np.array(q) + np.array([0, -.4, rng.uniform(-.2, .2)]), 1.5 * big + .25, 13, CAB[(i + 1) % 3], 1, np.array([0, -1.0, rng.uniform(-.2, .1)]))

# ── the camera: from behind and to the left of the body, so that the back's points are on the left of the picture ──
TH_ = rad(27); c = np.array([-math.cos(TH_), math.sin(TH_), 0]); r = np.array([-math.sin(TH_), -math.cos(TH_), 0]); HT = LEN; WD = .39 * HT; CX = 9.2                  # (three hundredths wider on the left than it was: the longest points ran out of the frame)
cam = bpy.data.cameras.new('c'); cam.type = 'ORTHO'; cam.sensor_fit = 'VERTICAL'; cam.ortho_scale = HT; cam.clip_end = 5000; co = bpy.data.objects.new('c', cam); sc.collection.objects.link(co); sc.camera = co
mid = np.array([0, 0, -LEN / 2]) + r * CX; z = Vector(c); x = Vector(r); y = z.cross(x); m = Matrix((x, y, z)).transposed().to_4x4(); m.translation = Vector(mid + c * 900); co.matrix_world = m
def area(pos, aim, sx, sy, power, spread=110):
    l = bpy.data.lights.new('l', 'AREA'); l.shape = 'RECTANGLE'; l.size = sx; l.size_y = sy; l.energy = power; l.spread = rad(spread); o = bpy.data.objects.new('l', l); sc.collection.objects.link(o)
    z = Vector(pos) - Vector(aim); z.normalize(); y = Vector((0, 0, 1)); x = y.cross(z).normalized(); y = z.cross(x); m = Matrix((x, y, z)).transposed().to_4x4(); m.translation = pos; o.matrix_world = m
at = lambda right, toward, up: tuple(np.array([0, 0, -LEN / 2 + up]) + r * right + c * toward)
for k in range(7): up = LEN / 2 - k * LEN / 6; area(at(-230, 150, up + 150), at(0, 0, up), 60, 60, 3.0e5)           # the key: from the left and above, the same for every bone
area(at(210, -90, 0), at(10, 0, 0), 40, 900, 7.5e5); area(at(60, 420, 0), at(0, 0, 0), 160, 900, 9e4)
w = bpy.data.worlds.new('w'); w.use_nodes = True; w.node_tree.nodes['Background'].inputs['Strength'].default_value = .02; sc.world = w
sc.render.engine = 'CYCLES'
try:
    pr = bpy.context.preferences.addons['cycles'].preferences; pr.compute_device_type = 'OPTIX'; pr.get_devices()
    for d_ in pr.devices: d_.use = d_.type == 'OPTIX'
    sc.cycles.device = 'GPU'
except Exception as e: print('no GPU', e)
sc.cycles.samples = SAMPLES; sc.cycles.use_denoising = True; sc.render.film_transparent = True; sc.render.resolution_y = 3000; sc.render.resolution_x = round(3000 * WD / HT); sc.render.resolution_percentage = PCT
sc.view_settings.view_transform = 'AgX'; sc.view_settings.look = 'AgX - Medium High Contrast'; s_ = sc.render.image_settings; s_.file_format = 'PNG'; s_.color_mode = 'RGBA'; s_.color_depth = '8'
sc.render.filepath = os.path.join(OUT, 'spine.png'); bpy.ops.render.render(write_still=True); print('written')
