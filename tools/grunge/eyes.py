"""Cybergrunge, the Theme finder: nine of Home's mechanical eyes hung up for sale, each from a hook on a rail by its own cables,
each looking its own way. No two are the same make (the owner: "not an obvious copy and paste"): the shell's finish, the iris,
the size, the cables and the hook all differ: see MAKES. One picture, nine cells wide; tools/grunge/eyes_print.py prints each cell in a theme's ink.

  EYE_SAVE=1 blender -b --factory-startup -P tools/grunge/eyeball.py -- <dir> 8 10         (builds the eye and saves its scene)
  blender -b <dir>/eyeball-scene.blend -P tools/grunge/eyes.py -- <dir> [samples] [size %]

writes eyes.png (greyscale, 3240 x 1000) and eyes-mask.png. One unit is the eye's radius."""
import bpy, sys, os, math, random
import numpy as np
from mathutils import Matrix, Vector

a = sys.argv[sys.argv.index('--') + 1:]; OUT = a[0]; SAMPLES = int(a[1]) if len(a) > 1 else 200; PCT = int(a[2]) if len(a) > 2 else 100
sys.argv = ['x']; rng = random.Random(5); sc = bpy.context.scene; rad = math.radians
unit = lambda v: np.asarray(v, float) / np.linalg.norm(v)
N = 9; CW = 2.62; HT = N * CW * 1000 / 3240                                               # cells, a cell's width, the picture's height
# each eye: how far down it hangs (its centre, from the picture's top), where it looks (degrees right, up), its swing (degrees)
HANG = [(4.75, -20, -8, 2), (5.35, 16, -14, -3), (4.45, -6, 6, 1.5), (5.1, 0, -1, 0), (4.6, 26, -6, -2), (5.45, -24, -4, 3), (4.8, 10, 8, -1), (5.25, -12, -18, 2), (4.5, 22, -10, -2.5)]

# each eye's make: shell, iris, size, cables (how many, how thick, which greys), what it hangs by
MAKES = [('plate', 'ring', 1.00, 13, 1.0, (0, 0, 1), 'hook'), ('gloss', 'blades', .93, 6, 1.55, (0, 0, 0), 'chain'), ('china', 'human', 1.04, 17, .72, (2, 2, 1), 'hook'), ('worn', 'ring', 1.07, 11, 1.15, (0, 1, 2), 'hook'),
         ('brushed', 'dots', .90, 8, 1.1, (1, 1, 0), 'loop'), ('band', 'turret', 1.02, 14, .9, (0, 2, 0), 'chain'), ('cast', 'slit', .97, 9, 1.3, (0, 0, 2), 'hook'), ('weave', 'arcs', 1.05, 5, 1.7, (0, 1, 0), 'loop'), ('china2', 'lid', .95, 12, 1.0, (1, 0, 2), 'hook')]

# ── the eye as it was built: its own axes, then everything that is not the eye goes ──
def sph(az, el): az, el = rad(az), rad(el); return np.array([math.cos(el) * math.sin(az), -math.cos(el) * math.cos(az), math.sin(el)])
KEEP = ('shell', 'inner', 'frame', 'screw', 'bezel', 'light-pipe', 'lens', 'glass', 'blade', 'sensor', 'collar', 'gland', 'boot', 'iris')
col = bpy.data.collections.new('eye'); gone = []
for o in list(sc.objects):
    if o.type == 'MESH' and o.name.startswith(KEEP):
        for c in list(o.users_collection): c.objects.unlink(o)
        col.objects.link(o)
    else: gone.append(o.name.split('-')[0]); bpy.data.objects.remove(o)
print('kept', len(col.objects), 'removed', sorted(set(gone)))
AX = sph(-40.0, 22.0)
boot = [o for o in col.objects if o.name.startswith('boot') and 'web' not in o.name][0]
b = np.array([(boot.matrix_world @ v.co)[:] for v in boot.data.vertices]).mean(0) - np.array([0, 0, 1.0008]); COL = unit(b); blen = np.linalg.norm(b)
tx = unit(COL - AX * (COL @ AX)); BASIS = np.stack([tx, np.cross(AX, tx), AX], 1)               # the collar's side, across, the lens

mat = {m.name: m for m in bpy.data.materials}; print(sorted(mat))
def hash_(s_): return sum(ord(c_) * (7 * j + 3) for j, c_ in enumerate(s_))
def plain(name, grey, rough, metal=0.0):
    m = bpy.data.materials.new(name); m.use_nodes = True; p = m.node_tree.nodes['Principled BSDF']
    p.inputs['Base Color'].default_value = (grey, grey, grey, 1); p.inputs['Roughness'].default_value = rough; p.inputs['Metallic'].default_value = metal; return m
RUB = [plain('j0', .018, .42), plain('j1', .10, .5), plain('j2', .42, .5)]; STEEL = plain('steel2', .55, .28, 1.0)
def tube(pts, r, m, cyc=False):
    cu = bpy.data.curves.new('t', 'CURVE'); cu.dimensions = '3D'; cu.bevel_depth = r; cu.bevel_resolution = 5; cu.resolution_u = 8; s = cu.splines.new('NURBS'); s.points.add(len(pts) - 1)
    for p, q in zip(s.points, pts): p.co = (*q, 1)
    s.use_endpoint_u = True; s.order_u = 4; o = bpy.data.objects.new('t', cu); o.pass_index = 1; cu.materials.append(m); sc.collection.objects.link(o); return o

x0 = -N * CW / 2; top = HT / 2; RAIL = (0.0, 2.05, top - .62)
tube([(x0 - 2, RAIL[1], RAIL[2]), (0, RAIL[1], RAIL[2]), (1, RAIL[1], RAIL[2]), (-x0 + 2, RAIL[1], RAIL[2])], .10, STEEL)
SRC = list(col.objects)
def build(name, f):
    """a shell's finish: f(tree, object coordinates, the shader) wires it"""
    m = bpy.data.materials.new(name); m.use_nodes = True; t = m.node_tree; c_ = t.nodes.new('ShaderNodeTexCoord'); f(t, c_.outputs['Object'], t.nodes['Principled BSDF']); return m
def node(t, kind, ins=None, **pr):
    n = t.nodes.new(kind)
    for k, v in pr.items(): setattr(n, k, v)
    for k, v in (ins or {}).items():
        if hasattr(v, 'links'): t.links.new(v, n.inputs[k])
        else: n.inputs[k].default_value = v
    return n
def ramp(t, v, lo, hi, a_, b_):
    r = node(t, 'ShaderNodeMapRange', {0: v, 1: lo, 2: hi, 3: a_, 4: b_}); return r.outputs[0]
def grey(t, v, p): c_ = node(t, 'ShaderNodeCombineColor', {0: v, 1: v, 2: v}); t.links.new(c_.outputs[0], p.inputs['Base Color'])
def bump(t, h, p, s_, d_=.02): b_ = node(t, 'ShaderNodeBump', {'Strength': s_, 'Distance': d_, 'Height': h}); t.links.new(b_.outputs[0], p.inputs['Normal'])
def setp(p, **k):
    for n, v in k.items(): p.inputs[n.replace('_', ' ')].default_value = v
def f_gloss(t, o, p): setp(p, Roughness=.10, Metallic=.2); n = node(t, 'ShaderNodeTexNoise', {'Vector': o, 'Scale': 3.0}); grey(t, ramp(t, n.outputs[0], .3, .7, .012, .05), p)
def f_china(t, o, p, s=3.2, w=.012):
    setp(p, Roughness=.13); n = node(t, 'ShaderNodeTexNoise', {'Vector': o, 'Scale': 4.0}); mx = node(t, 'ShaderNodeVectorMath', {0: o}, operation='ADD'); t.links.new(n.outputs[1], mx.inputs[1])
    v = node(t, 'ShaderNodeTexVoronoi', {'Vector': mx.outputs[0], 'Scale': s}, feature='DISTANCE_TO_EDGE'); grey(t, ramp(t, v.outputs[0], 0.0, w, .05, .78), p)
def f_china2(t, o, p): f_china(t, o, p, 1.3, .02); setp(p, Roughness=.42)
def f_worn(t, o, p):
    n = node(t, 'ShaderNodeTexNoise', {'Vector': o, 'Scale': 2.6, 'Detail': 9.0, 'Roughness': .72}); k = ramp(t, n.outputs[0], .49, .53, 0.0, 1.0); grey(t, ramp(t, k, 0, 1, .035, .52), p); t.links.new(k, p.inputs['Metallic']); t.links.new(ramp(t, k, 0, 1, .55, .30), p.inputs['Roughness']); bump(t, k, p, .5)
def f_brushed(t, o, p):
    s_ = node(t, 'ShaderNodeMapping', {0: o}); s_.inputs['Scale'].default_value = (1.5, 1.5, 70); n = node(t, 'ShaderNodeTexNoise', {'Vector': s_.outputs[0], 'Scale': 2.0, 'Detail': 4.0}); setp(p, Metallic=1.0, Anisotropic=.6); grey(t, ramp(t, n.outputs[0], .3, .7, .22, .62), p); t.links.new(ramp(t, n.outputs[0], .3, .7, .22, .42), p.inputs['Roughness'])
def f_band(t, o, p):
    x = node(t, 'ShaderNodeSeparateXYZ', {0: o}); z_ = x.outputs[2]; setp(p, Roughness=.25); w_ = node(t, 'ShaderNodeTexWave', {'Vector': o, 'Scale': 5.0, 'Distortion': 0.0}, bands_direction='DIAGONAL')
    s1 = node(t, 'ShaderNodeMath', {0: z_, 1: .10}, operation='COMPARE'); s1.inputs[2].default_value = .16; hz = node(t, 'ShaderNodeMath', {0: w_.outputs[0], 1: .5}, operation='GREATER_THAN'); pat = ramp(t, hz.outputs[0], 0, 1, .02, .75); mi = node(t, 'ShaderNodeMix', {0: s1.outputs[0], 2: .40, 3: pat}, data_type='FLOAT'); grey(t, mi.outputs[0], p)
def f_cast(t, o, p): setp(p, Roughness=.42, Metallic=.9); v = node(t, 'ShaderNodeTexVoronoi', {'Vector': o, 'Scale': 8.5}, feature='SMOOTH_F1'); bump(t, v.outputs[0], p, .9, .05); grey(t, ramp(t, v.outputs[0], 0, .6, .50, .22), p)
def f_weave(t, o, p):
    g = [node(t, 'ShaderNodeTexWave', {'Vector': o, 'Scale': 6.5, 'Distortion': 0.0}, bands_direction=d_) for d_ in ('X', 'Y')]; c_ = node(t, 'ShaderNodeTexChecker', {'Vector': o, 'Scale': 13.0}); mi = node(t, 'ShaderNodeMix', {0: c_.outputs[1], 2: g[0].outputs[0], 3: g[1].outputs[0]}, data_type='FLOAT')
    grey(t, ramp(t, mi.outputs[0], 0, 1, .015, .20), p); setp(p, Roughness=.22); bump(t, mi.outputs[0], p, .35)
SHELL = {k[2:]: build(k[2:], v) for k, v in list(globals().items()) if k.startswith('f_')}; SHELL['plate'] = mat['plate']
def emit(g, s_=1.0): m = bpy.data.materials.new('e'); m.use_nodes = True; p = m.node_tree.nodes['Principled BSDF']; p.inputs['Emission Color'].default_value = (g, g, g, 1); p.inputs['Emission Strength'].default_value = s_; return m
LIT = emit(1, 9.0); DIM = emit(.5, .05); BLACK = plain('black', .004, .3); DISH = plain('dish', .05, .35, .8)
def iris_mat(kind):
    """the fibres of an iris, round a pupil: a disc, polar about its own axis; some of its light its own, so it is as bright as the lit rings"""
    m = bpy.data.materials.new('iris-' + kind); m.use_nodes = True; t = m.node_tree; p = t.nodes['Principled BSDF']; o = node(t, 'ShaderNodeTexCoord').outputs['Object']; x = node(t, 'ShaderNodeSeparateXYZ', {0: o}); X_, Y_ = x.outputs[0], x.outputs[1]
    M_ = lambda op, a_, b_=0.0: node(t, 'ShaderNodeMath', {0: a_, 1: b_}, operation=op).outputs[0]
    an = M_('ARCTAN2', Y_, X_); r = M_('SQRT', M_('ADD', M_('MULTIPLY', X_, X_), M_('MULTIPLY', Y_, Y_))); cs = node(t, 'ShaderNodeCombineXYZ', {0: M_('MULTIPLY', M_('COSINE', an), 7.0), 1: M_('MULTIPLY', M_('SINE', an), 7.0), 2: M_('MULTIPLY', r, 5.0)})
    n = node(t, 'ShaderNodeTexNoise', {'Vector': cs.outputs[0], 'Scale': 2.2 if kind == 'human' else 1.3, 'Detail': 5.0, 'Roughness': .65}); f = ramp(t, n.outputs[0], .40, .62, .03, 1.0)
    rim = ramp(t, r, .40, .475, 1.0, .03); col_ = ramp(t, r, .17, .25, 1.4, 1.0); v = M_('MULTIPLY', M_('MULTIPLY', f, rim), col_)
    if kind == 'slit': pu = M_('SUBTRACT', M_('ABSOLUTE', M_('ADD', X_, 0.0)), M_('MULTIPLY', .085, M_('SUBTRACT', 1.0, M_('POWER', M_('ABSOLUTE', M_('DIVIDE', Y_, .40)), 2.0))))
    else: pu = M_('SUBTRACT', r, .165 if kind == 'human' else .11)
    v = M_('MULTIPLY', v, ramp(t, pu, 0.0, .012, 0.0, 1.0)); grey(t, v, p); c_ = node(t, 'ShaderNodeCombineColor', {0: v, 1: v, 2: v}); t.links.new(c_.outputs[0], p.inputs['Emission Color']); p.inputs['Emission Strength'].default_value = 1.5; setp(p, Roughness=.6); return m
def clear():
    m = bpy.data.materials.new('cornea'); m.use_nodes = True; t = m.node_tree; t.nodes.remove(t.nodes['Principled BSDF']); g = node(t, 'ShaderNodeBsdfGlossy', {'Roughness': .03}); tr = node(t, 'ShaderNodeBsdfTransparent'); fr = node(t, 'ShaderNodeFresnel', {'IOR': 1.45}); mx = node(t, 'ShaderNodeMixShader', {0: fr.outputs[0]}); t.links.new(tr.outputs[0], mx.inputs[1]); t.links.new(g.outputs[0], mx.inputs[2]); t.links.new(mx.outputs[0], t.nodes['Material Output'].inputs[0]); return m
IRIS = {k: iris_mat(k) for k in ('human', 'slit', 'lid')}; CORNEA = clear(); WHITE = plain('dim white', .7, .4)
def lathe(prof, m, W, n=96, a0=0.0, a1=2 * math.pi):
    """a profile (radius, height) about the local z of W"""
    full = a1 - a0 > 6.28; V = [(r * math.cos(a0 + (a1 - a0) * k / n), r * math.sin(a0 + (a1 - a0) * k / n), h) for r, h in prof for k in range(n if full else n + 1)]; w_ = n if full else n + 1
    F = [(j * w_ + k, j * w_ + (k + 1) % w_, (j + 1) * w_ + (k + 1) % w_, (j + 1) * w_ + k) for j in range(len(prof) - 1) for k in range(n)]; me = bpy.data.meshes.new('l'); me.from_pydata(V, [], F); o = bpy.data.objects.new('l', me); me.materials.append(m); o.pass_index = 1
    for p in me.polygons: p.use_smooth = True
    e_ = o.modifiers.new('e', 'EDGE_SPLIT'); e_.split_angle = rad(35); sc.collection.objects.link(o); o.matrix_world = W; return o
def cap(r, z0, rise): R_ = (r * r + rise * rise) / (2 * rise); return [(R_ * math.sin(t), z0 + rise - R_ * (1 - math.cos(t))) for t in np.linspace(0.0005, math.asin(min(1, r / R_)), 24)]
ring_ = lambda r, w_, z: [(r - w_, z - .02), (r - w_, z + w_ * .5), (r, z + w_), (r + w_, z + w_ * .5), (r + w_, z - .02)]
def insert(kind, W):
    """what stands in the bezel instead of the first eye's lens: W has the lens's axis as z, the eye's centre as origin"""
    T = lambda x, y, z=0.0: W @ Matrix.Translation((x, y, z))
    if kind in IRIS: lathe([(.0005, .78), (.20, .785), (.48, .83)], IRIS[kind], W); lathe(cap(.50, .84, .17), CORNEA, W); lathe([(.475, .80), (.475, .87), (.52, .88), (.56, .86)], BLACK, W)
    elif kind == 'blades':
        lathe([(.0005, .70), (.30, .70)], LIT, W); lathe([(.50, .80), (.50, .90), (.56, .90)], DISH, W)
        for k in range(8):
            a_ = k * math.pi / 4; me = bpy.data.meshes.new('b'); q_ = [(.085, -.085), (.52, -.30), (.52, .16), (.40, .34), (.10, .075)]; h = [(x * math.cos(a_) - y * math.sin(a_), x * math.sin(a_) + y * math.cos(a_)) for x, y in q_]
            me.from_pydata([(x, y, .78 + .012 * j + (.05 if j == 1 else 0)) for j, (x, y) in enumerate(h)], [], [(0, 1, 2, 3, 4)]); me.materials.append(DISH); o = bpy.data.objects.new('b', me); so = o.modifiers.new('s', 'SOLIDIFY'); so.thickness = .012; o.pass_index = 1; sc.collection.objects.link(o); o.matrix_world = W
    elif kind == 'dots':
        lathe([(.0005, .70), (.20, .70), (.24, .80), (.52, .86)], DISH, W); lathe(cap(.20, .72, .10), CORNEA, W); lathe([(.0005, .715), (.12, .715)], BLACK, W); lathe(ring_(.215, .015, .80), STEEL, W)
        for k in range(16): a_ = k * math.pi / 8; lathe(cap(.040, .85, .035), LIT if k not in (3, 10) else BLACK, T(.40 * math.cos(a_), .40 * math.sin(a_), .0))
    elif kind == 'turret':
        lathe([(.0005, .80), (.54, .84)], DISH, W)
        for k, (r, rr, h) in enumerate(((.25, .205, .16), (.26, .155, .10), (.27, .13, .22))):
            a_ = [.6, 2.75, 4.65][k]; w_ = T(r * math.cos(a_), r * math.sin(a_), .80); lathe([(rr, 0), (rr, h), (rr * .86, h + .015), (rr * .80, h - .03), (rr * .74, h - .10)], STEEL if k != 1 else BLACK, w_); lathe([(.0005, h - .10), (rr * .8, h - .10)], BLACK, w_); lathe(ring_(rr * .52, rr * .10, h - .09), LIT, w_); lathe(cap(rr * .78, h - .06, .05), CORNEA, w_)
    elif kind == 'arcs':
        lathe([(.0005, .76), (.54, .86)], BLACK, W)
        for r, w_, a0, a1 in ((.42, .028, .3, 2.0), (.42, .028, 2.4, 4.0), (.42, .028, 4.4, 6.1), (.30, .016, 1.2, 3.6), (.30, .016, 4.2, 6.6), (.12, .03, 0, 6.2832)): lathe(ring_(r, w_, .80 + r * .14), LIT, W, 72, a0, a1)
for i, (d, az, el, sw) in enumerate(HANG):
    L = sph(az, el); upv = unit(np.array([math.sin(rad(sw)), 0, math.cos(rad(sw))]) - L * (np.array([math.sin(rad(sw)), 0, math.cos(rad(sw))]) @ L))
    M = np.stack([upv, np.cross(L, upv), L], 1) @ BASIS.T
    cx = x0 + (i + .5) * CW; c = np.array([cx + math.tan(rad(sw)) * 1.2, 0, top - d])
    sh, iris, size, nc, thick, greys, hang = MAKES[i]; m = np.eye(4); m[:3, :3] = M * size; m[:3, 3] = c; m = Matrix(m.tolist()); off = Matrix.Translation((0, 0, -1.0008))
    for o in SRC:
        if iris != 'ring' and o.name.startswith(('light-pipe', 'lens', 'glass', 'blade', 'sensor', 'iris')): continue
        if i in (4, 7) and o.name.startswith('screw') and hash_(o.name) % 3 == i % 3: continue                        # (a screw or two lost)
        q = o.copy(); sc.collection.objects.link(q); q.matrix_world = m @ off @ o.matrix_world; q.pass_index = 1
        if o.name.startswith('shell') and sh != 'plate': q.material_slots[0].link = 'OBJECT'; q.material_slots[0].material = SHELL[sh]
        if o.name.startswith('bezel') and i in (2, 5, 8): q.material_slots[0].link = 'OBJECT'; q.material_slots[0].material = STEEL
    roll = (0, .4, .9, 2.1, 1.3, -.5, .12, .7, .05)[i]; lw = np.eye(4); lw[:3, :3] = np.stack([np.cross(upv, L), upv, L], 1) * size; lw[:3, 3] = c; LW = Matrix(lw.tolist()) @ Matrix.Rotation(roll if iris != 'slit' else .10, 4, 'Z')
    if iris != 'ring': insert(iris, LW)
    if iris == 'lid':                                                                      # two lids of plate, the upper one half down
        for a0, a1, r in ((.18, 1.62, 1.035), (2.72, 3.10, 1.035)):
            n_ = 40; V = []; U = np.stack([np.cross(upv, L), L, upv], 1)
            for j in range(13):
                el_ = math.pi / 2 - (a0 + (a1 - a0) * j / 12)
                for k_ in range(n_ + 1): az_ = -1.45 + 2.9 * k_ / n_; V.append(c + size * r * (U @ np.array([math.sin(az_) * math.cos(el_) if abs(el_) < 1.57 else 0, math.cos(az_) * math.cos(el_), math.sin(el_)])))
            me = bpy.data.meshes.new('lid'); me.from_pydata([tuple(v) for v in V], [], [(j * (n_ + 1) + k_, j * (n_ + 1) + k_ + 1, (j + 1) * (n_ + 1) + k_ + 1, (j + 1) * (n_ + 1) + k_) for j in range(12) for k_ in range(n_)]); me.materials.append(SHELL['worn']); o = bpy.data.objects.new('lid', me); so = o.modifiers.new('s', 'SOLIDIFY'); so.thickness = .03; so.offset = 1; be = o.modifiers.new('b', 'BEVEL'); be.width = .008; o.pass_index = 1
            for p in me.polygons: p.use_smooth = True
            sc.collection.objects.link(o)
    # the hook: an S of steel rod over the rail; and the cables: out of the boot the way it points, round, and up to the hook
    hx = cx + rng.uniform(-.12, .12); hz = RAIL[2]; w = .24
    if hang == 'chain':
        for k in range(5):
            tu = k % 2; tube([(hx + (.115 * math.cos(t) if tu else .02), RAIL[1] - .1 * (k > 0) + (.02 if tu else .115 * math.cos(t)), hz - .02 - .245 * k + .165 * math.sin(t) * (1.5 if k == 0 else 1)) for t in np.linspace(0, 2 * math.pi, 17)], .034, STEEL)
    elif hang == 'loop':
        for dx in (-.07, .06): tube([(hx + dx * (1 + .3 * math.sin(t)), RAIL[1] - .05 + .17 * math.cos(t), hz - .52 + .70 * math.sin(t)) for t in np.linspace(0, 2 * math.pi, 21)], .026, RUB[2] if dx < 0 else RUB[0])
    else: tube([(hx, RAIL[1] - w * math.cos(t), hz + w * math.sin(t)) for t in np.linspace(-.5, math.pi, 9)] + [(hx, RAIL[1] + w, hz - .2), (hx, RAIL[1] + .1, hz - .55)] +
         [(hx, RAIL[1] - .1 + .30 * math.cos(t) - .05, hz - .95 - .28 * math.sin(t)) for t in np.linspace(-.6, math.pi + .4, 9)], .055, STEEL)
    col_dir = M @ COL; p0 = c + col_dir * (blen * size + .05); p3 = np.array([hx, RAIL[1] - .15, hz - 1.18]); n = nc; tw = rng.uniform(1.2, 2.2) * rng.choice((-1, 1))
    for k in range(n):
        ring = (0, .085, .165)[0 if k == 0 else (1 if k < 5 else 2)]; ph = k * 2.399; pts = []
        lo = rng.uniform(-.10, .10); slack = rng.uniform(0, .22)
        for t in np.linspace(0, 1, 15):
            q = (1 - t) ** 3 * p0 + 3 * t * (1 - t) ** 2 * (p0 + col_dir * (1.15 + slack)) + 3 * t * t * (1 - t) * (p3 - np.array([lo * 2, 0, 1.7])) + t ** 3 * p3
            an = ph + tw * t * 2; g = ring * (1 + 1.5 * math.sin(math.pi * t) * (.35 + slack)) * (1 - .45 * t ** 3); pts.append(q + np.array([math.cos(an) * g, math.sin(an) * g * .7, math.sin(an) * g * .3]))
        last = pts[-1]                                                                     # over the hook, and down behind in a tail
        tail = rng.uniform(.35, 1.5); pts += [last + np.array([lo * .3, .05, .16 + .5 * ring]), last + np.array([lo * .6, .20, .22 + .5 * ring]), last + np.array([lo, .34, 0]), last + np.array([lo * 1.8, .36, -tail * .6]), last + np.array([lo * 2.6 + rng.uniform(-.12, .12), .34, -tail])]
        r_ = (.052, .043, .034)[k % 3] * thick
        if i == 4 and k == 2: pts = [q + .13 * np.array([math.cos(j * 1.05), math.sin(j * 1.05), 0]) for j, q in enumerate(np.array([np.interp(np.linspace(0, 14, 110), range(15), np.array(pts[:15])[:, d_]) for d_ in range(3)]).T)]      # one coiled, as a telephone's
        tube(pts, r_, RUB[greys[k % 3]])
    tube([p3 + np.array([.2 * math.cos(t), -.03 + .17 * math.sin(t), -.30 + .03 * math.sin(3 * t)]) for t in np.linspace(0, 2 * math.pi, 13)], .035, RUB[2])              # a tie round the bundle

cam = bpy.data.cameras.new('c'); cam.type = 'ORTHO'; cam.ortho_scale = N * CW; cam.sensor_fit = 'HORIZONTAL'; cam.clip_end = 200
co = bpy.data.objects.new('c', cam); sc.collection.objects.link(co); co.location = (0, -40, 0); co.rotation_euler = (math.pi / 2, 0, 0); sc.camera = co
def area(pos, aim, sx, sy, power, spread=100):
    l = bpy.data.lights.new('l', 'AREA'); l.shape = 'RECTANGLE'; l.size = sx; l.size_y = sy; l.energy = power; l.spread = rad(spread)
    o = bpy.data.objects.new('l', l); sc.collection.objects.link(o); o.location = pos; o.rotation_euler = (Vector(aim) - Vector(pos)).to_track_quat('-Z', 'Y').to_euler()
area((-4, -9, 9), (0, 0, -1.2), 26, 1.2, 2300); area((0, 9, 4), (0, 0, -.6), 28, 1.2, 3400); area((0, -14, -7), (0, 0, -1.4), 28, .8, 260); area((0, -26, 1.2), (0, 0, -1.2), 26, 1.0, 300, 60)
for i, (d, az, el, sw) in enumerate(HANG):                                                  # a little light straight down each well
    c = np.array([x0 + (i + .5) * CW, 0, top - d]); L = sph(az, el); s = bpy.data.lights.new('s', 'SPOT'); s.energy = 150; s.spot_size = rad(8); s.spot_blend = .6; s.shadow_soft_size = .2
    s.energy *= (MAKES[i][1] not in IRIS); o = bpy.data.objects.new('s', s); sc.collection.objects.link(o); p = c + unit(L + np.array([-.10, 0, .12])) * 9; o.location = p; o.rotation_euler = (Vector(c + L * .8) - Vector(p)).to_track_quat('-Z', 'Y').to_euler()
sc.cycles.samples = SAMPLES; sc.render.resolution_x = 3240; sc.render.resolution_y = 1000; sc.render.resolution_percentage = PCT
for n in sc.node_tree.nodes:
    if n.bl_idname == 'CompositorNodeOutputFile': fo = n
for n in sc.node_tree.nodes:
    if n.bl_idname == 'CompositorNodeGlare': n.threshold = 4.0; n.mix = -.6
fo.base_path = OUT; fo.file_slots[0].path = 'eyes-mask-'; sc.render.filepath = os.path.join(OUT, 'eyes.png')
bpy.ops.render.render(write_still=True); os.replace(os.path.join(OUT, 'eyes-mask-%04d.png' % sc.frame_current), os.path.join(OUT, 'eyes-mask.png')); print('written')
