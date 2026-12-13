"""Cybergrunge, Free periods: the hand that points at the period. Two pictures of one model, seen square from above: the
forearm, which stays put, and the hand, which the page turns about the wrist's pin.

  HAND_SAVE=1 HAND_POSE='{"index":[2,4,3],"middle":[78,96,48],"ring":[82,98,50],"little":[80,96,50],"thumb":[48,22,38,42],
    "palm":[180,0,0,0,0,0],"wrist":[0,0]}' HAND_CAM=x HAND_CAMX=0,80,900,-40,0,0,58 blender -b --factory-startup -P tools/grunge/hand.py -- <dir> 8 10 render hang
  blender -b <dir>/hand-hang-x-scene.blend -P tools/grunge/point.py -- <dir> [samples] [size %]

writes point-hand.png, point-arm.png (greyscale, fingers up) with their masks, and point.json: where the wrist's pin and the
fingertip are, as shares of the picture. tools/grunge/point_print.py prints them."""
import bpy, sys, os, json, math
import numpy as np
from mathutils import Matrix, Vector

a = sys.argv[sys.argv.index('--') + 1:]; OUT = a[0]; SAMPLES = int(a[1]) if len(a) > 1 else 200; PCT = int(a[2]) if len(a) > 2 else 100
sc = bpy.context.scene
for o in list(sc.objects):
    if o.type in ('LIGHT', 'CAMERA'): bpy.data.objects.remove(o)
ARM = ('forearm', 'fa-', 'hatch', 'collar')
obs = [o for o in sc.objects if o.type == 'MESH']
arm = [o for o in obs if o.name.startswith(ARM)]; hand = [o for o in obs if o not in arm]
def span(os_):
    p = np.concatenate([np.array([(o.matrix_world @ v.co)[:] for v in o.data.vertices]) for o in os_]); return p.min(0), p.max(0), p
pin = [o for o in obs if o.name.startswith('wrist-pin-a')][0]; lo, hi, _ = span([pin]); P = (lo + hi) / 2
lo, hi, pts = span(hand); tip = pts[np.linalg.norm((pts - P)[:, :2], axis=1).argmax()]
fwd = np.array([tip[0] - P[0], tip[1] - P[1], 0.0]); ax = np.array([1.0, 0, 0]) if abs(fwd[0]) > abs(fwd[1]) else np.array([0, 1.0, 0]); fwd = ax * np.sign(fwd @ ax)      # the way the arm lies
print('hand', len(hand), 'arm', len(arm), 'pin', P.round(3), 'tip', tip.round(3), 'forward', fwd)

# a different make from Games' hand (the owner: "different hand just so its not repetitive"; no copy and paste): its shells are
# dark paint, worn to the metal at the edges and in patches; the middle finger's are pale, off some other hand; the arm is pale
# below a dark wrist (it had a band of tape round it: the owner wanted that off)
def finish(name, dark, light, lo, hi, scale, rough):
    m_ = bpy.data.materials.new(name); m_.use_nodes = True; t = m_.node_tree; p_ = t.nodes['Principled BSDF']; n = t.nodes.new('ShaderNodeTexNoise'); n.inputs['Scale'].default_value = scale; n.inputs['Detail'].default_value = 9; n.inputs['Roughness'].default_value = .72
    g = t.nodes.new('ShaderNodeNewGeometry'); r = t.nodes.new('ShaderNodeMapRange'); r.inputs[1].default_value = lo; r.inputs[2].default_value = hi; r.inputs[3].default_value = dark; r.inputs[4].default_value = light; t.links.new(g.outputs['Position'], n.inputs['Vector']); t.links.new(n.outputs[0], r.inputs[0])
    c_ = t.nodes.new('ShaderNodeCombineColor'); [t.links.new(r.outputs[0], c_.inputs[k]) for k in range(3)]; t.links.new(c_.outputs[0], p_.inputs['Base Color']); p_.inputs['Roughness'].default_value = rough; p_.inputs['Metallic'].default_value = .35; return m_
DARKP = finish('dark paint', .030, .50, .535, .56, 4.2, .30); PALE = finish('pale', .46, .62, .4, .6, 2.0, .36)
for o in obs:
    for s_ in o.material_slots:
        if s_.material and s_.material.name.startswith('cover'):
            s_.link = 'OBJECT'; s_.material = PALE if o in arm or o.name.startswith('middle') else DARKP

# the camera: square above, the fingers up the picture
H = 4.2; W = 2.1; c = P - fwd * 0.10                                                       # (one unit is 100 mm)
cam = bpy.data.cameras.new('c'); cam.type = 'ORTHO'; cam.ortho_scale = H; cam.sensor_fit = 'VERTICAL'; cam.clip_end = 100
co = bpy.data.objects.new('c', cam); sc.collection.objects.link(co); up = fwd; z = np.array([0, 0, 1.0]); rt = np.cross(up, z)
m = np.eye(4); m[:3, 0] = rt; m[:3, 1] = up; m[:3, 2] = z; m[:3, 3] = c + z * 20; co.matrix_world = Matrix(m.tolist()); sc.camera = co

def area(pos, aim, sx, sy, power, spread=120):
    l = bpy.data.lights.new('l', 'AREA'); l.shape = 'RECTANGLE'; l.size = sx; l.size_y = sy; l.energy = power; l.spread = math.radians(spread)
    o = bpy.data.objects.new('l', l); sc.collection.objects.link(o); pos = Vector(pos); o.location = pos
    o.rotation_euler = (Vector(aim) - pos).to_track_quat('-Z', 'Y').to_euler()
# lit nearly from the front, so that the hand may be turned without its light looking wrong: a big panel overhead, a stronger
# one to the upper left, and a thin one low on the right for an edge
q = lambda r, u, h: c + rt * r + up * u + z * h
area(q(-3.0, 2.6, 4.2), c, 2.2, 2.2, 360); area(q(0.4, -0.4, 8), c, 5, 7, 70); area(q(5.0, 0.4, 1.0), c, 0.8, 6, 200, 80); area(q(-5.0, -1.2, 0.6), c, 0.6, 6, 60, 80)
sc.world.node_tree.nodes['Background'].inputs['Strength'].default_value = 0.0
sc.cycles.samples = SAMPLES; sc.render.resolution_x = round(2400 * W / H); sc.render.resolution_y = 2400; sc.render.resolution_percentage = PCT
sc.render.film_transparent = False
for n in sc.node_tree.nodes:
    if n.bl_idname == 'CompositorNodeOutputFile': fo = n
fo.base_path = OUT
for name, show in (('hand', hand), ('arm', arm)):
    for o in obs: o.hide_render = o not in show; o.pass_index = 1
    fo.file_slots[0].path = 'point-%s-mask-' % name; sc.render.filepath = os.path.join(OUT, 'point-%s.png' % name)
    bpy.ops.render.render(write_still=True)
    mk = os.path.join(OUT, 'point-%s-mask-%04d.png' % (name, sc.frame_current)); os.replace(mk, os.path.join(OUT, 'point-%s-mask.png' % name))
sh = lambda p: [round(float(((p - c) @ rt) / W + .5), 4), round(float(.5 - ((p - c) @ up) / H), 4)]
json.dump({'pin': sh(P), 'tip': sh(tip), 'ratio': W / H}, open(os.path.join(OUT, 'point.json'), 'w')); print(open(os.path.join(OUT, 'point.json')).read())
