"""Acid Graphix's chrome for the poster pages (tools/acid/pages.css), in the same studio and with the same helpers as
tools/acid/render.py (its first half is run from here). Offline only.

  broken   (not used since 13 December 2026) a chain let in from both sides and snapped in the middle, one link opened and falling (Free periods)
  stem     (not used since 13 December 2026) a straight thorny stem, its needle at the right (Revision: a subject's line, as long as its time this week)
  books    a pile of books going soft at the edges, dripping (Resources)
  lens     a magnifying glass, nothing in its ring (Student finder)
  tile     a mahjong tile, the one circle sunk into it (Mahjong)
  mercury  a thread of mercury right across, with drips (Notes)
  thread   (not used since 13 December 2026) the same without drips (Timetable: recess and lunch)
  ringa..ringd   four uneven rings, as if poured (Theme finder: a theme seen through each)

usage: "C:/Program Files/Blender Foundation/Blender 4.2/blender.exe" -b --factory-startup -P tools/acid/pages3d.py -- \
      <scene> <out folder> <hdri> [size px] [samples]      writes <out folder>/<scene>.png; py -I tools/acid/pack3d.py packs them"""
import os
HERE = os.path.dirname(os.path.abspath(__file__))
src = open(os.path.join(HERE, 'render.py'), encoding='utf-8').read()
exec(compile(src[:src.index('# ═════════════════════ the heart')], 'render.py', 'exec'))
src2 = src[src.index('def link_mesh('):src.index('def chain():')]; exec(compile(src2, 'render.py', 'exec'))

# the room these are photographed in is made here rather than taken from a photograph: long soft bands of light, bent a
# little by slow noise, so a flat face has something to reflect. (The HDRI argument is only what render.py's half loads.)
def room(turn):
    L = nt.links; new = nt.nodes.new
    for l in list(bg.inputs['Color'].links): L.remove(l)
    noise = new('ShaderNodeTexNoise'); noise.inputs['Scale'].default_value = 1.15; noise.inputs['Detail'].default_value = 1.0
    sep = new('ShaderNodeSeparateXYZ'); add = new('ShaderNodeMath'); add.operation = 'MULTIPLY_ADD'; add.inputs[1].default_value = 1.15
    ramp = new('ShaderNodeValToRGB'); cr = ramp.color_ramp; cr.interpolation = 'EASE'
    L.new(mp.outputs['Vector'], noise.inputs['Vector']); L.new(mp.outputs['Vector'], sep.inputs['Vector'])
    L.new(noise.outputs['Fac'], add.inputs[0]); L.new(sep.outputs['Z'], add.inputs[2]); half = new('ShaderNodeMath'); half.operation = 'MULTIPLY_ADD'; half.inputs[1].default_value = .42; half.inputs[2].default_value = .26
    L.new(add.outputs[0], half.inputs[0]); L.new(half.outputs[0], ramp.inputs['Fac'])
    stops = [(0, .012), (.17, .05), (.25, .62), (.31, .10), (.42, .03), (.50, .30), (.545, 1.25), (.60, .42), (.68, .07), (.77, .9), (.83, 1.5), (.90, .35), (1, .12)]
    while len(cr.elements) < len(stops): cr.elements.new(.5)
    for e, (q, v) in zip(cr.elements, stops): e.position = q; e.color = (v * .97, v * .95, v * 1.04, 1)
    L.new(ramp.outputs['Color'], bg.inputs['Color'])

def studio(turn, key=1.0):
    mp.inputs['Rotation'].default_value = (math.radians(14), math.radians(-9), math.radians(turn)); room(turn)
    light('key', (-4, -6, 6), (5, 2), (1, 1, 1), 2400 * key)
    light('lilac', (-7, -2, -1), (1.2, 8), (0.72, 0.6, 1.0), 1800)
    light('green', (7, -3, 1), (1.0, 7), (0.72, 1.0, 0.2), 1400)
    light('rim', (0, 5, 4), (6, 0.6), (1, 1, 1), 1200)

def wide(objs, margin=1.02):
    """as frame_and_render, but the picture only as tall as the thing"""
    frame_camera(objs, 1.0); cam = sc.camera; inv = cam.matrix_world.inverted(); dg = bpy.context.evaluated_depsgraph_get(); X, Y = [], []
    for o in objs:
        me = bpy.data.meshes.new_from_object(o.evaluated_get(dg))
        for v in me.vertices:
            p = inv @ (o.matrix_world @ v.co); X.append(p.x / -p.z); Y.append(p.y / -p.z)
        bpy.data.meshes.remove(me)
    w, h = max(X) - min(X), max(Y) - min(Y); big = max(w, h)
    if w >= h: sc.render.resolution_x, sc.render.resolution_y = SIZE, max(8, int(SIZE * (h / w) * 1.03) // 2 * 2)
    else: sc.render.resolution_x, sc.render.resolution_y = int(SIZE * (w / h) * 1.03) // 2 * 2, SIZE
    half = w / 2 * margin if w >= h else h / 2 * margin * (w / h * 1.03)
    cam.data.sensor_fit = 'HORIZONTAL'; cam.data.lens = cam.data.sensor_width / 2 / half
    cam.data.shift_x = (max(X) + min(X)) / 2 / (2 * half); cam.data.shift_y = (max(Y) + min(Y)) / 2 / (2 * half)
    shoot(os.path.join(OUT, SCENE + '.png'))

def melt(objs, voxel=0.02, smooth=8, mat=None, name='m'):
    """several solids run into one, and soften where they meet"""
    bpy.ops.object.select_all(action='DESELECT')
    for o in objs: o.select_set(True)
    bpy.context.view_layer.objects.active = objs[0]; bpy.ops.object.join(); o = bpy.context.view_layer.objects.active; o.name = name
    r = o.modifiers.new('r', 'REMESH'); r.mode = 'VOXEL'; r.voxel_size = voxel; r.use_smooth_shade = True
    s = o.modifiers.new('s', 'SMOOTH'); s.factor = .5; s.iterations = smooth
    d = o.modifiers.new('d', 'SUBSURF'); d.levels = d.render_levels = 1
    if mat: o.data.materials.clear(); o.data.materials.append(mat)
    bpy.context.view_layer.update(); return o

def capsule(a, b, r0, r1, mat, bulge=0.0, seg=40):
    a, b = Vector(a), Vector(b); pts = [a.lerp(b, i / seg) for i in range(seg + 1)]
    def tp(u):
        e = min(1.0, (1 - u) * (b - a).length / max(r1, 1e-4)); cap = math.sqrt(max(0.0, 1 - (1 - e) ** 2)) if e < 1 else 1
        return ((r0 + (r1 - r0) * u) * (1 + bulge * math.exp(-((u - .86) / .12) ** 2))) / r0 * cap
    v, f = tube(pts, r0, ring=28, taper=tp); return mesh_obj('cap', v, f, mat)

def bez(p, n):
    p = [Vector(q) for q in p]; out = []
    for i in range(n + 1):
        t = i / n; q = [x.copy() for x in p]
        while len(q) > 1: q = [q[k].lerp(q[k + 1], t) for k in range(len(q) - 1)]
        out.append(q[0])
    return out

def links(path, pitch, lv, lf, seed, roll0=0.3):
    R = random.Random(seed); acc = [0.0]; parts = []; s = 0.0; j = 0; k = 0; last = None
    for i in range(1, len(path)): acc.append(acc[-1] + (path[i] - path[i - 1]).length)
    while s < acc[-1]:
        while j < len(acc) - 1 and acc[j + 1] < s: j += 1
        p = path[j]; t = (path[min(j + 1, len(path) - 1)] - path[max(j - 1, 0)]).normalized()
        M = t.to_track_quat('Z', 'Y').to_matrix() @ Matrix.Rotation((math.pi / 2 if k % 2 else 0) + R.uniform(-.14, .14) + roll0, 3, 'Z')
        parts.append(([p + M @ Vector(v) for v in lv], lf)); last = (p, M); s += pitch; k += 1
    return parts, last

def broken():
    studio(120); camera(dist=15, lens=80); r, a, L = 0.085, 0.2, 0.34; pitch = L + 2 * (a - r) - 0.012; lv, lf = link_mesh(r, a, L)
    A, _ = links(bez([(-6.2, .5, 1.1), (-3.2, 0, .2), (-1.5, -.2, 1.1), (-1.22, -.3, -1.5)], 2500), pitch, lv, lf, 3)
    B, _ = links(bez([(6.2, .4, 1.5), (3.6, 0, .9), (1.9, -.3, 1.6), (1.55, -.3, -.55)], 2500), pitch, lv, lf, 8, -.2)
    # the link that gave: the same bar, its side parted and pulled open
    P = []; n = 90; per = 2 * math.pi * a + 2 * L
    for i in range(n + 1):
        u = .06 + .88 * i / n; s = (per * u + L / 2) % per
        if s < L: q = Vector((a, 0, -L / 2 + s))
        elif s < L + math.pi * a: t = (s - L) / a; q = Vector((a * math.cos(t), 0, L / 2 + a * math.sin(t)))
        elif s < 2 * L + math.pi * a: q = Vector((-a, 0, L / 2 - (s - L - math.pi * a)))
        else: t = (s - 2 * L - math.pi * a) / a; q = Vector((-a * math.cos(t), 0, -L / 2 - a * math.sin(t)))
        e = abs(u - .5) * 2; q.x += .30 * max(0, e - .45) ** 1.6; q.y += (.22 if u > .5 else -.22) * max(0, e - .5) ** 1.5; P.append(q)
    ov, of = tube(P, r, ring=22); M = Euler((math.radians(22), math.radians(-38), math.radians(28))).to_matrix()
    o = mesh_obj('chain', *join(A + B + [([Vector((.12, -.8, -.62)) + M @ Vector(v) * 1.05 for v in ov], of)]), chrome('chain', base=(.9, .9, .93), rough=.06))
    m = o.modifiers.new('sub', 'SUBSURF'); m.levels = m.render_levels = 1; bpy.context.view_layer.update(); wide([o])

def stem():
    studio(260); camera(dist=16, lens=80); n = 1500; Ln = 11.0; r0 = .075; P = [Vector((-Ln / 2 + Ln * i / (n - 1), .05 * math.sin(i * .011), .045 * math.sin(i * .0093 + 1) + .02 * math.sin(i * .023))) for i in range(n)]
    rad = lambda u: min(1.0, ((1 - u) / .16)) ** .62 if u < 1 else 0.0
    V, F = tube(P, r0, ring=28, taper=rad); parts = [(V, F)]; R = random.Random(4); i = 20; a = 0.0
    while i < n - 60:
        rr = r0 * rad(i / (n - 1)); a += 2.2 + R.uniform(-.3, .3)
        for h in (0, math.pi):
            d = Vector((-.32, math.cos(a + h) * .75, math.sin(a + h))).normalized(); parts.append(thorn(P[i] + Vector((.02, 0, 0)), d, Vector((-R.uniform(.4, .7), 0, 0)), rr * R.uniform(2.6, 4.4), rr * .95, ring=14, seg=16))
        i += R.randint(34, 62)
    o = mesh_obj('stem', *join(parts), chrome('stem', rough=.05)); wide([o], 1.0)

def books():
    """a pile at three quarters: each book two boards and a round back, its pages (ruled, and left sharp) between them, the
    boards gone soft and running off the edge"""
    studio(150, 1.1); camera(dist=15, lens=80, height=4.6); M = chrome('books', rough=.05); R = random.Random(9); z = 0; objs = []; pages = []
    for k, (w, d, h) in enumerate([(3.5, 2.5, .72), (3.1, 2.2, .50), (3.35, 2.4, .86), (2.7, 2.0, .46), (2.95, 2.2, .66), (2.3, 1.8, .56)]):
        rot = Matrix.Rotation(math.radians(-34 + (4, -12, 7, 16, -6, -22)[k]), 3, 'Z'); c = Vector(((0, .12, -.10, .12, -.1, .05)[k], 0, z)); t = .085
        def box(x0, x1, y0, y1, z0, z1):
            V = [c + rot @ Vector((x, y, q)) for x in (x0, x1) for y in (y0, y1) for q in (z0, z1)]
            return mesh_obj('b', V, [(0, 1, 3, 2), (4, 6, 7, 5), (0, 4, 5, 1), (2, 3, 7, 6), (0, 2, 6, 4), (1, 5, 7, 3)], M, smooth=False)
        objs += [box(-w / 2, w / 2, -d / 2, d / 2, 0, t), box(-w / 2, w / 2, -d / 2, d / 2, h - t, h)]
        m = 22; prof = [(-d / 2 - .17 * math.cos(q), h / 2 + (h / 2) * math.sin(q)) for q in (-math.pi / 2 + math.pi * i / m for i in range(m + 1))]; prof += [(-d / 2 + .10, h), (-d / 2 + .10, 0)]; L = len(prof)
        def back(x0, x1, g): return mesh_obj('s', [c + rot @ Vector((x, y - (g if i <= m else 0), q + (g * .5 if q > h / 2 else -g * .5))) for x in (x0, x1) for i, (y, q) in enumerate(prof)], [(i, (i + 1) % L, L + (i + 1) % L, L + i) for i in range(L)] + [tuple(range(L))[::-1], tuple(range(L, 2 * L))], M, smooth=False)
        objs.append(back(-w / 2, w / 2, 0)); objs += [back(w * q - .04, w * q + .04, .045) for q in ((-.34, -.16, .16, .34), (-.36, .36), (-.36, -.12, .12, .36), (-.3, .3), (-.36, -.24, .24, .36), (-.3, 0, .3))[k]]
        # the pages: ruled round three sides
        rows = max(8, int(h / .042)); V, F = [], []
        for i in range(rows * 2 + 1):
            g = .022 if i % 2 else 0; q = t * .6 + (h - t * 1.2) * i / (rows * 2)
            V += [c + rot @ Vector((x, y, q)) for x, y in ((-w / 2 + .11 + g, -d / 2 + .05), (w / 2 - .11 - g, -d / 2 + .05), (w / 2 - .11 - g, d / 2 - .11 - g), (-w / 2 + .11 + g, d / 2 - .11 - g))]
        for i in range(rows * 2): F += [(i * 4 + j, i * 4 + (j + 1) % 4, i * 4 + 4 + (j + 1) % 4, i * 4 + 4 + j) for j in range(4)]
        pages.append(mesh_obj('p', V, F, M, smooth=False))
        for _ in range((8, 3, 5, 2, 4, 3)[k]):
            side = R.random() < .6; u = R.uniform(-.44, .44); q = rot @ (Vector((u * w, -d / 2 - .075, 0)) if side else Vector((w / 2 - .02, u * d, 0))); rr = R.uniform(.05, .085); top = h * .2 if side else t * .5; ln = (R.uniform(.4, 1.25) if k == 0 else R.uniform(.2, .75)); out = rot @ (Vector((0, -.05, 0)) if side else Vector((.05, 0, 0)))
            objs.append(capsule(c + q + Vector((0, 0, top)), c + q + out + Vector((0, 0, -ln)), rr * 1.15, rr * .8, M, bulge=.6))
        z += h + .004
    o = melt(objs, .024, 13, M, 'books'); wide([o] + pages)

def lens():
    studio(120, 1.1); camera(dist=13, lens=80); M = chrome('lens', rough=.05); R0 = 1.7
    ring = [(R0 * math.cos(t), 0, R0 * math.sin(t)) for t in (2 * math.pi * i / 260 for i in range(260))]; objs = []
    v, f = tube(ring, .15, closed=True, ring=36); objs.append(mesh_obj('r', v, f, M))
    d = Vector((math.cos(math.radians(-42)), 0, math.sin(math.radians(-42)))); c = lambda k: tuple(d * k)
    objs += [capsule(c(1.62), c(2.35), .12, .12, M), capsule(c(2.2), c(4.35), .25, .30, M)]
    for k, r in ((2.22, .27), (2.5, .30), (4.1, .33)):
        bpy.ops.mesh.primitive_uv_sphere_add(segments=40, ring_count=24, radius=r, location=c(k)); objs.append(bpy.context.object)
    for an, ln, r in ((-100, .62, .07), (-76, .38, .055), (-128, .3, .05)):
        t = math.radians(an); p = (R0 * math.cos(t), 0, R0 * math.sin(t)); objs.append(capsule(p, (p[0], 0, p[2] - ln), r * 1.2, r, M, bulge=.6))
    o = melt(objs, .022, 9, M, 'lens'); o.rotation_euler = (math.radians(6), 0, math.radians(14)); bpy.context.view_layer.update(); wide([o])

def tile():
    studio(140, 1.1); camera(dist=13, lens=80, height=1.0); hx, hy, hz, rd = 1.0, .62, 1.36, .17; V, F = [], []
    def depth(x, z):
        q = math.hypot(x, z); t = math.atan2(z, x); g = lambda c, w: math.exp(-((q - c) / w) ** 4); s = 0
        s += g(.80, .030) + g(.70, .022) + g(.455, .024) + g(.17, .022)
        if .49 < q < .67: s += .9 * max(0, math.cos(10 * t)) ** 3 * math.exp(-((q - .58) / .075) ** 6)
        if .2 < q < .43: s += .9 * max(0, math.cos(6 * t + .5)) ** 3 * math.exp(-((q - .315) / .085) ** 6)
        s += math.exp(-(q / .075) ** 4); s += .8 * max(math.exp(-((abs(x) - .9) / .012) ** 4) * (abs(z) < 1.25), math.exp(-((abs(z) - 1.25) / .012) ** 4) * (abs(x) < .9)); return -.075 * min(1, s)
    def face(ax, sg, n):
        o0 = len(V); u, v = [(1, 2), (0, 2), (0, 1)][ax]; H = (hx, hy, hz)
        for i in range(n + 1):
            for j in range(n + 1):
                p = [0, 0, 0]; p[ax] = sg * H[ax]; p[u] = -H[u] + 2 * H[u] * i / n; p[v] = -H[v] + 2 * H[v] * j / n
                c = [max(-(H[k] - rd), min(H[k] - rd, p[k])) for k in range(3)]; w = Vector(p) - Vector(c); w = w.normalized() * rd if w.length > 1e-9 else w; q = Vector(c) + w
                if ax == 1 and sg < 0: q.y -= depth(q.x, q.z)
                V.append(q)
        fl = (sg > 0) != (ax == 1)
        for i in range(n):
            for j in range(n):
                a = o0 + i * (n + 1) + j; b = a + n + 1; F.append((a, b, b + 1, a + 1) if fl else (a, a + 1, b + 1, b))
    face(1, -1, 620); face(1, 1, 60)
    for ax in (0, 2): face(ax, -1, 90); face(ax, 1, 90)
    o = mesh_obj('tile', V, F, chrome('tile', rough=.06)); bm = bmesh.new(); bm.from_mesh(o.data); bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-4); bmesh.ops.recalc_face_normals(bm, faces=bm.faces); bm.to_mesh(o.data); bm.free()
    for p in o.data.polygons: p.use_smooth = True
    o.rotation_euler = (math.radians(-5), math.radians(9), math.radians(-27)); bpy.context.view_layer.update(); wide([o])

def mercury():
    studio(100, 1.2); camera(dist=18, lens=80); M = chrome('mercury', rough=.035); n = 900; Ln = 14.0; R = random.Random(11)
    P = [Vector((-Ln / 2 + Ln * i / (n - 1), 0, .05 * math.sin(i * .02) + .03 * math.sin(i * .051 + 2))) for i in range(n)]; hump = [(R.uniform(0, 1), R.uniform(.012, .035), R.uniform(.25, .8)) for _ in range(18)]
    tp = lambda u: 1 + .25 * math.sin(u * 60) * math.sin(u * 17) + sum(h * math.exp(-((u - c) / w) ** 2) for c, w, h in hump)
    v, f = tube(P, .075, ring=30, taper=tp); objs = [mesh_obj('t', v, f, M)]
    for x, ln, r in ((-6.1, .5, .06), (-4.9, 1.25, .075), (-4.55, .45, .05), (-2.7, .75, .065), (-1.2, .35, .05), (.4, 1.0, .07), (2.1, .4, .055), (3.6, 1.45, .08), (3.95, .6, .05), (5.2, .5, .06), (6.3, .85, .065)):
        objs.append(capsule((x, 0, .02), (x, 0, -ln), r * 1.25, r, M, bulge=.75))
    for x, z, r in ((-4.9, -1.62, .085), (3.6, -1.86, .075), (.4, -1.3, .06)):
        bpy.ops.mesh.primitive_uv_sphere_add(segments=40, ring_count=24, radius=r, location=(x, 0, z)); objs.append(bpy.context.object)
    o = melt(objs, .018, 10, M, 'mercury'); wide([o], 1.0)

def thread():
    studio(100, 1.2); camera(dist=18, lens=80); n = 900; Ln = 14.0; P = [Vector((-Ln / 2 + Ln * i / (n - 1), 0, .02 * math.sin(i * .021) + .012 * math.sin(i * .05 + 2))) for i in range(n)]
    v, f = tube(P, .15, ring=40, taper=lambda u: 1 + .16 * math.sin(u * 47) * math.sin(u * 13) + .10 * math.sin(u * 91 + 1)); wide([mesh_obj('t', v, f, chrome('thread', rough=.035))], 1.0)

def ring(seed):
    studio(120 + 40 * seed, 1.1); camera(dist=13, lens=80); M = chrome('ring', rough=.045); R = random.Random(20 + seed); n = 360; A = [(k, R.uniform(-1, 1), R.uniform(0, 6.28)) for k in range(2, 6)]
    P = []; W = []
    for i in range(n):
        t = 2 * math.pi * i / n; w = sum(a * math.sin(k * t + p) for k, a, p in A); P.append((1.7 * math.cos(t) * (1 + .016 * w), .05 * math.sin(2 * t + seed), 1.7 * math.sin(t) * (1 + .016 * w))); W.append(.13 * (1 + .30 * math.sin(t * 2 + A[0][2]) + .22 * math.sin(t * 3 + A[1][2])))
    v, f = tube(P, 1.0, closed=True, ring=36, taper=lambda u: W[min(n - 1, int(round(u * (n - 1))))]); objs = [mesh_obj('r', v, f, M)]
    for _ in range(3 + seed % 2):
        t = math.radians(R.uniform(195, 345)); p = P[int(t / (2 * math.pi) * n) % n]; r = R.uniform(.05, .085); objs.append(capsule(p, (p[0], p[1], p[2] - R.uniform(.25, .7)), r * 1.3, r, M, bulge=.6))
    o = melt(objs, .02, 9, M, 'ring'); wide([o])

{'broken': broken, 'stem': stem, 'books': books, 'lens': lens, 'tile': tile, 'mercury': mercury, 'thread': thread, 'ringa': lambda: ring(0), 'ringb': lambda: ring(1), 'ringc': lambda: ring(2), 'ringd': lambda: ring(3)}[SCENE]()
