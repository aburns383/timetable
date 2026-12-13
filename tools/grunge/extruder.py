"""Cybergrunge, Revision: the machine the hand writes with, our own render: a heated nozzle, cooling fins, a window with a feed
screw turning in it, a cable that goes into a plate set level in the skin of the wrist. Seen in the photo's own perspective (the nozzle end about
half as wide as the cable end): the owner had the first one off for looking square to the camera. 100 view px to a unit.

  blender -b --factory-startup -P tools/grunge/extruder.py -- <work folder> <samples>

Writes tool.png (the machine), lead.png (its cable) and port.png (what is set level in the skin, where the cable goes in);
writehand.py lays them on the hand."""
import bpy, sys, math, mathutils
D, N = sys.argv[-2], int(sys.argv[-1]); S = bpy.context.scene; bpy.ops.object.select_all(action='SELECT'); bpy.ops.object.delete()
V = mathutils.Vector; at = lambda x, y, z=0: V((x / 100, -y / 100, z / 100))
def mat(n, c, r, m=0, coat=0):
    k = bpy.data.materials.new(n); k.use_nodes = True; b = k.node_tree.nodes['Principled BSDF']; b.inputs['Base Color'].default_value = (c, c, c, 1); b.inputs['Roughness'].default_value = r; b.inputs['Metallic'].default_value = m; b.inputs['Coat Weight'].default_value = coat; return k
steel, dark, rub, pale = mat('steel', .62, .30, 1), mat('dark', .012, .5), mat('rub', .16, .42, 0, .3), mat('pale', .72, .38, .6)
def lathe(p, axis, prof, m, seg=96):                           # a turned part: prof is (along, radius)
    q = axis.normalized().to_track_quat('Z', 'X'); v, f = [], []
    for a, r in prof: v += [p + q @ V((r / 100 * math.cos(t * 2 * math.pi / seg), r / 100 * math.sin(t * 2 * math.pi / seg), a / 100)) for t in range(seg)]
    for i in range(len(prof) - 1): f += [(i * seg + t, i * seg + (t + 1) % seg, (i + 1) * seg + (t + 1) % seg, (i + 1) * seg + t) for t in range(seg)]
    f += [tuple(range(seg))[::-1], tuple((len(prof) - 1) * seg + t for t in range(seg))]
    me = bpy.data.meshes.new('l'); me.from_pydata(v, [], f); me.update(); o = bpy.data.objects.new('l', me); S.collection.objects.link(o); me.materials.append(m)
    for pl in me.polygons: pl.use_smooth = True
    e = o.modifiers.new('e', 'EDGE_SPLIT'); e.split_angle = math.radians(32); return o
def tube(pts, r, m):
    c = bpy.data.curves.new('c', 'CURVE'); c.dimensions = '3D'; c.bevel_depth = r / 100; c.bevel_resolution = 10; c.resolution_u = 40; s = c.splines.new('BEZIER'); s.bezier_points.add(len(pts) - 1)
    for b, p in zip(s.bezier_points, pts): b.co = at(*p); b.handle_left_type = b.handle_right_type = 'AUTO'
    o = bpy.data.objects.new('c', c); S.collection.objects.link(o); c.materials.append(m); return o
def ribs(p, axis, n, step, r0, r1):                            # strain relief: rings, each a little smaller
    pr = []
    for i in range(n): r = r0 + (r1 - r0) * i / (n - 1); a = i * step; pr += [(a, r - 2.2), (a + .5, r), (a + step * .58, r), (a + step * .64, r - 2.6)]
    return lathe(p, axis, pr, rub)
Z = 46                                                        # the tool's height over the skin
# Seen in perspective: the image of the axis is the photo's pencil line, its scale runs from S0 at the nozzle to S1 at the cable.
S0, S1, X0, X1 = .72, 1.42, 40, 950; al_, be_ = V((1, -.0352, 0)), 100 * math.hypot(1, .0352) ** -1
dt, dr = .27, -.10; tn = lambda q: q / math.sqrt(1 - q * q); t_0 = tn(dt) / (tn(dt) - tn(dr)); d_ = 1 / (tn(dt) - tn(dr)); R_ = S1 / S0      # (in lengths of the tool)
th = math.atan(d_ * (R_ - 1) / (t_0 + R_ * (1 - t_0))); ct, st = math.cos(th), math.sin(th); dep = d_ * ct + t_0 * st; foot = t_0 * ct - d_ * st
L_ = (X1 - X0) / 100 * math.hypot(1, .0352) / ((ct - foot) * S1 + foot * S0); H_ = S0 * dep * L_; a_ = al_.normalized()
Q0 = at(X0, 332.4 + .0352 * (X0 - 100)); C_ = Q0 + a_ * (foot * L_ * S0); CAM = V((C_.x, C_.y, H_)); P0 = C_ - a_ * (foot * L_) + V((0, 0, H_ - dep * L_))
AX = (a_ * ct + V((0, 0, st))).normalized(); UP = (V((0, 0, ct)) - a_ * st).normalized(); SD = AX.cross(UP)
SC = lambda x: S0 + (S1 - S0) * (x - X0) / (X1 - X0); TT = lambda x: (H_ / S0 - H_ / SC(x)) / st                # the scale, and the distance along, at a place in the photo
even = lambda a, b, n: [X0 + (X1 - X0) * (H_ / (H_ / S0 - st * (TT(a) + (TT(b) - TT(a)) * k / (n - 1))) - S0) / (S1 - S0) for k in range(n)]   # evenly spaced on the tool itself
X = lambda x, u=0, s=0: P0 + AX * TT(x) + UP * (u / 100) + SD * (s / 100)                                       # a place on the tool: x along the photo, up, aside
def disc(x, u, sd, prof, m):                                   # a round thing on the tool's side, round as it's seen
    o = lathe(V((0, 0, 0)), UP, prof, m); k = SC(x) * (TT(x + .5) - TT(x - .5)) * 100; c = X(x, u, sd)
    for v in o.data.vertices: q = v.co.copy(); v.co = c + q + AX * (q.dot(AX) * (k - 1))
    return o
print('DEPTH', round(math.degrees(th)), round(L_, 2), [round(v, 2) for v in CAM], round(H_, 2))
def turn(prof, m, a0=0, a1=360, wall=0, flute=None, seg=144):   # a turned part along the tool; a0 to a1 leaves a window (0 is towards us)
    full = a1 - a0 >= 360; n = seg if full else seg + 1; v, f = [], []
    for x, r in prof:
        for t in range(n): a = math.radians(a0 + (a1 - a0) * t / seg); q = r * (flute(x, a) if flute else 1); v.append(X(x, q * math.cos(a), q * math.sin(a)))
    for k in range(len(prof) - 1): f += [(k * n + t, k * n + (t + 1) % n, (k + 1) * n + (t + 1) % n, (k + 1) * n + t) for t in range(seg)]
    if full: f += [tuple(range(n))[::-1], tuple((len(prof) - 1) * n + t for t in range(n))]
    me = bpy.data.meshes.new('t'); me.from_pydata(v, [], f); me.update(); o = bpy.data.objects.new('t', me); S.collection.objects.link(o); me.materials.append(m)
    for pl in me.polygons: pl.use_smooth = True
    if wall: w = o.modifiers.new('w', 'SOLIDIFY'); w.thickness = wall / 100; w.offset = 0; b = o.modifiers.new('b', 'BEVEL'); b.width = .012; b.segments = 2; b.limit_method = 'ANGLE'
    e = o.modifiers.new('e', 'EDGE_SPLIT'); e.split_angle = math.radians(30); return o
def wire(pts, r, m):
    c = bpy.data.curves.new('w', 'CURVE'); c.dimensions = '3D'; c.bevel_depth = r / 100; c.bevel_resolution = 6; c.resolution_u = 16; q = c.splines.new('BEZIER'); q.bezier_points.add(len(pts) - 1)
    for b, p in zip(q.bezier_points, pts): b.co = p; b.handle_left_type = b.handle_right_type = 'AUTO'
    o = bpy.data.objects.new('w', c); S.collection.objects.link(o); c.materials.append(m)
def brick(x, u, sd, lx, lu, ls, m, bev=2.):                    # a block on the tool
    import mathutils as mu
    bpy.ops.mesh.primitive_cube_add(size=1); o = bpy.context.object; o.scale = (TT(x + lx / 2) - TT(x - lx / 2), ls / 100, lu / 100); bpy.ops.object.transform_apply(location=False, rotation=False, scale=True); o.rotation_euler = mu.Matrix((AX, -SD, UP)).transposed().to_euler(); o.location = X(x, u, sd)
    b = o.modifiers.new('b', 'BEVEL'); b.width = bev / 100; b.segments = 3; bpy.ops.object.shade_smooth(); e = o.modifiers.new('e', 'EDGE_SPLIT'); e.split_angle = math.radians(32); o.data.materials.append(m); return o
shell, graph = mat('shell', .78, .30, 0, .7), mat('graph', .07, .34, .5)
hot = bpy.data.materials.new('hot'); hot.use_nodes = True; hb = hot.node_tree.nodes['Principled BSDF']; hb.inputs['Base Color'].default_value = (.9, .9, .9, 1); hb.inputs['Emission Color'].default_value = (1, 1, 1, 1); hb.inputs['Emission Strength'].default_value = 1.5
# the hot end: a lead fed through a glowing nozzle, the block that heats it, fins to keep the heat off the fingers
turn([(30, 1.2), (34, 3.2), (48, 3.4)], graph); turn([(46, 5.2), (48, 6.4), (53, 7.2)], hot); turn([(53, 7.4), (70, 15.5), (72, 15.5)], steel); turn([(72, 18), (73, 19), (81, 19), (82, 18)], steel, flute=lambda x, a: 1 / max(abs(math.cos((a + .26) % (math.pi / 3) - math.pi / 6)), .87) * .93)
brick(96, 0, 1, 24, 40, 50, steel, 2.4); turn([(84, 12), (110, 12)], dark)
for q_ in (-14, 13): disc(96, 20, q_, [(0, 4.6), (1.6, 4.6), (2, 3.6)], dark)
turn([(108, 11), (182, 11)], dark)
for k, x in enumerate(even(114, 168, 6)): q_ = 34 - .5 * k; turn([(x, q_ - 1), (x + .7, q_), (x + 4.6, q_), (x + 5.3, q_ - 1)], shell)
for sg in (-1, 1): wire([X(104, 14, sg * 8), X(120, 34, sg * 9), X(150, 35, sg * 7), X(182, 30, sg * 6)], 2.1, rub)
# the grip the fingers hold: a pale shell, a dark band, two seams
turn([(174, 25), (176, 28), (196, 29), (198, 28)], dark); turn([(198, 28.2), (200, 29), (330, 29), (332, 28.2)], shell); turn([(333, 26.5), (345, 26.5)], dark)
turn([(346, 28.2), (348, 29), (516, 29), (518, 28.2)], shell); turn([(519, 26), (530, 26)], dark)
for x in even(372, 420, 4): brick(x, 28.4, 0, 5.8, 3, 22, dark, 1.4)                                     # (a grille)
brick(468, 28.2, 0, 52, 3.4, 13, dark, 1.6); brick(459, 29.2, 0, 22, 3.4, 8, shell, 1.4)                        # a slide switch, on
# the body behind the hand: a window on the lead and the screw that drives it, the motor, the cable's gland
turn([(531, 29), (534, 34), (556, 34.5), (558, 33.4)], steel, flute=lambda x, a: 1 - .035 * (math.cos(a * 26) > 0))
turn([(559, 33), (561, 34), (760, 34), (762, 33)], shell, a0=50, a1=310, wall=3.4); turn([(559, 31.5), (760, 31.5)], dark, a0=62, a1=298, wall=1)
turn([(557, 9.5), (764, 9.5)], rub); N_ = 9; ev = even(564, 758, N_ * 12 + 1); pts = [X(x, 12.5 * math.cos(k * math.pi / 6), 12.5 * math.sin(k * math.pi / 6)) for k, x in enumerate(ev)]
wire(pts, 2.5, shell); wire([X(560, 12, -21), X(762, 12, -21)], 4.6, graph); wire([X(560, 9, 21), X(762, 9, 21)], 2.4, steel)
brick(668, 11, 0, 30, 24, 56, pale, 2); disc(668, 23, 0, [(0, 6), (1.2, 6), (1.6, 5)], dark)          # the carriage that pushes the lead
turn([(762, 34), (764, 35.5), (772, 35.5), (774, 34)], steel); turn([(774, 33.5), (776, 34.5), (872, 34.5), (876, 32.5)], shell)
for x in even(792, 844, 5): brick(x, 33.2, 0, 5.6, 4, 34, dark, 1.6)
disc(862, 33.6, 0, [(0, 4.4), (1.6, 4.2), (2.2, 3)], hot)
turn([(876, 30), (886, 30)], dark); turn([(886, 30), (888, 32), (918, 32), (926, 28), (932, 21)], steel, flute=lambda x, a: 1 - .03 * (math.cos(a * 20) > .2) * (892 < x < 921))
rb = even(930, 990, 7); turn(sum([[(x, 15.4 - k), (x + .6, 17.4 - k), (x + 5.4, 17.4 - k), (x + 6.2, 14.6 - k)] for k, x in enumerate(rb)], []), rub)
TOOL = [o for o in bpy.data.objects]
import bmesh
# what is set in the skin: level with it, turned with it (the forearm runs down to the right and falls away to its edge, so nothing on
# it is seen square on), no rim standing up. The first ones were drawn face on, with a raised ring, and looked stuck to the hand.
PX, PY, TILT = 792, 560, math.radians(43); a_x = V((.769, -.639, 0)); a_p = V((.639, .769, 0)); a_n = a_p * math.sin(TILT) + V((0, 0, math.cos(TILT))); a_t = a_p * math.cos(TILT) - V((0, 0, math.sin(TILT)))
on = lambda u, v, z=0: at(PX, PY) + (a_x * u + a_t * v + a_n * z) / 100
def flat(u, v, w, h, r, z, m, bev=.5):                         # a level plate with round corners, its face z over the skin
    o_ = []
    for cx, cy, a0 in ((w / 2 - r, h / 2 - r, 0), (-w / 2 + r, h / 2 - r, 90), (-w / 2 + r, -h / 2 + r, 180), (w / 2 - r, -h / 2 + r, 270)): o_ += [(cx, cy, math.radians(a0 + k * 10)) for k in range(10)]
    vs = []
    for dr, dz in ((0, -2), (0, z - bev), (-bev, z)): vs += [on(u + cx + (r + dr) * math.cos(t), v + cy + (r + dr) * math.sin(t), dz) for cx, cy, t in o_]
    n = len(o_); fs = [(k * n + t, k * n + (t + 1) % n, (k + 1) * n + (t + 1) % n, (k + 1) * n + t) for k in range(2) for t in range(n)] + [tuple(range(2 * n, 3 * n))]
    me = bpy.data.meshes.new('f'); me.from_pydata([tuple(q) for q in vs], [], fs); me.update(); o = bpy.data.objects.new('f', me); S.collection.objects.link(o); me.materials.append(m)
skin_, seam = mat('skin_', .62, .42, 0, .25), mat('seam', .006, .6)
flat(0, 0, 124, 56, 17, .5, seam); flat(0, 0, 119, 51, 14.6, 1.0, skin_)                                        # the plate, and the line round it
flat(22, 0, 47, 35, 17, 1.2, seam); flat(22, 0, 43, 31, 15.4, 1.5, steel); flat(22, 0, 31, 21, 10.4, 1.7, seam)    # the way in
for k in range(3): flat(-39 + k * 14, 0, 8.6, 30, 4.3, 1.3, seam); flat(-39 + k * 14, 0, 5.4, 26.8, 2.7, 1.5, steel)
flat(112, -44, 44, 44, 22, .5, seam); flat(112, -44, 40, 40, 20, 1.0, skin_); flat(112, -44, 29, 29, 14.5, 1.2, seam)     # a round port
for k in range(5): a = 2 * math.pi * k / 5 + .5; flat(112 + 8.6 * math.cos(a), -44 + 8.6 * math.sin(a), 5.2, 5.2, 2.6, 1.5, pale)
for k in range(2): flat(148 + k * 14, -44, 8.6, 34, 4.3, .5, seam); flat(148 + k * 14, -44, 5.2, 30.6, 2.6, 1.0, steel)
flat(78, -44, 12, 12, 6, .5, seam); flat(78, -44, 6.6, 6.6, 3.3, 1.0, hot)
PORT = [o for o in bpy.data.objects if o not in TOOL]
pq = lambda u, v, z: (lambda c_: (c_.x * 100, -c_.y * 100, c_.z * 100))(on(u, v, z))
lead = tube([(960, 362.7, 60), (1010, 364.6, 60), (1052, 369, 60), (1114, 396, 56), (1140, 462, 48), (1100, 548, 42), (1020, 604, 36), (934, 622, 26), pq(62, 2, 15), pq(42, 0, 11), pq(27, 0, 3), pq(18, 0, -7)], 8.4, rub)
for b_, w_ in zip(lead.data.splines[0].bezier_points, (1.5, 1.5, 1.46, 1.36, 1.24, 1.12, 1.04, 1, .98, .96, .94, .94)): b_.radius = w_
ribs(on(33, 0, 4), a_x * .90 + a_n * .34, 5, 5.2, 11.4, 9.4)
LEAD = [o for o in bpy.data.objects if o not in TOOL and o not in PORT]
def light(p, s, e, to): l = bpy.data.lights.new('l', 'AREA'); l.size = s; l.energy = e; o = bpy.data.objects.new('l', l); S.collection.objects.link(o); o.location = p; o.rotation_euler = (V(to) - V(p)).to_track_quat('-Z', 'Y').to_euler(); return o
LIT = [light((15, 4, 9), 4, 1500, (8, -5, 0)), light((2, -10, 10), 7, 420, (8, -5, 0))]; mid = X(560)
TOOL += [light(mid + UP * 8 - SD * 7.5 + AX * 3, 3.6, 900, mid), light(mid + UP * 8 + SD * 6 - AX * 3, 7, 330, mid)]
S.world = bpy.data.worlds.new('w'); S.world.use_nodes = True; n = S.world.node_tree; g = n.nodes.new('ShaderNodeTexGradient'); m = n.nodes.new('ShaderNodeMapping'); c = n.nodes.new('ShaderNodeTexCoord'); r = n.nodes.new('ShaderNodeValToRGB'); m.inputs['Rotation'].default_value = (0, 0, math.radians(-40)); n.links.new(c.outputs['Generated'], m.inputs['Vector']); n.links.new(m.outputs['Vector'], g.inputs['Vector']); n.links.new(g.outputs['Fac'], r.inputs['Fac']); n.links.new(r.outputs['Color'], n.nodes['Background'].inputs['Color'])
r.color_ramp.elements[0].color = (.10, .10, .10, 1); r.color_ramp.elements[1].color = (.75, .75, .75, 1); n.nodes['Background'].inputs['Strength'].default_value = .7
cam = bpy.data.cameras.new('c'); co = bpy.data.objects.new('c', cam); S.collection.objects.link(co); S.camera = co
S.render.engine = 'CYCLES'; S.cycles.samples = N; S.cycles.use_denoising = True
p = bpy.context.preferences.addons['cycles'].preferences; p.compute_device_type = 'OPTIX'; p.get_devices(); [setattr(q, 'use', True) for q in p.devices]; S.cycles.device = 'GPU'
S.render.resolution_x, S.render.resolution_y = 1922, 1500; S.render.film_transparent = True; S.view_settings.view_transform = 'Standard'; S.render.image_settings.color_mode = 'RGBA'; 
for name in ('port', 'lead', 'tool'):
    for o in TOOL: o.hide_render = name != 'tool'
    for o in LEAD: o.hide_render = name != 'lead'
    for o in PORT: o.hide_render = name != 'port'
    for o in LIT: o.hide_render = name == 'tool'
    if name != 'tool': cam.type = 'ORTHO'; cam.ortho_scale = 12.81; co.location = (6.405, -5, 20)
    else: cam.type = 'PERSP'; cam.sensor_fit = 'HORIZONTAL'; cam.sensor_width = 36; cam.lens = 36 * H_ / 12.81; co.location = CAM; cam.shift_x = (6.405 - CAM.x) / 12.81; cam.shift_y = (-5 - CAM.y) / 12.81
    S.render.filepath = D + '/' + name + '.png'; bpy.ops.render.render(write_still=True)
