"""Cybergrunge, Mahjong club: two rows of mahjong tiles standing in a mouth's two arches, seen as the photo sees the teeth
(grin.py). The upper row is the hand called thirteen orphans. The faces are tilefaces.py's.

  blender -b --factory-startup -P tools/grunge/teeth.py -- <work folder> <samples>      → teeth.png"""
import bpy, sys, math
D, N = sys.argv[-2], int(sys.argv[-1]); S = bpy.context.scene
bpy.ops.object.select_all(action='SELECT'); bpy.ops.object.delete()
MM = 3.16                                                      # px of the 1148-wide photo to a millimetre
U = ['s1', 'mu4e00', 'p9', 'zu5317', 's9', 'zu5357', 'zu6771', 'zu4e2d', 'p1', 'zu767c', 'mu4e5d', 'w0', 'zu897f', 'mu4e00']
L = ['s5', 'p5', 's3', 'mu4e94', 'p3', 's6', 'p4', 's4', 'mu4e09', 'p2', 's2', 'p6', 's5', 'p5']
def mat(n, col, rough, coat=0):
    m = bpy.data.materials.new(n); m.use_nodes = True; b = m.node_tree.nodes['Principled BSDF']; b.inputs['Base Color'].default_value = (*col, 1); b.inputs['Roughness'].default_value = rough; b.inputs['Coat Weight'].default_value = coat; b.inputs['Coat Roughness'].default_value = .12; return m
ivory = mat('ivory', (.80, .76, .68), .34, .5)
def facemat(n):
    m = mat(n, (0, 0, 0), .5); t = m.node_tree; i = t.nodes.new('ShaderNodeTexImage'); i.image = bpy.data.images.load(D + '/f-' + n + '.png'); b = t.nodes['Principled BSDF']
    t.links.new(i.outputs['Color'], b.inputs['Base Color']); t.links.new(i.outputs['Alpha'], b.inputs['Alpha']); return m
A, B = 124, 112                                                # the arch, mm: half its width, its depth
def along(s):                                                  # a point and a heading, s mm from the middle
    t = 0; st = .0005 if s > 0 else -.0005; left = abs(s)
    while left > 0: t += st; left -= math.hypot(A * math.cos(t), B * math.sin(t)) * abs(st)
    return A * math.sin(t), B * (1 - math.cos(t)), math.atan2(B * math.sin(t), A * math.cos(t)), t
import random; R = random.Random(4)
def row(names, w, h, d, up):
    for k, n in enumerate(names):
        s = (k - (len(names) - 1) / 2) * (w + 1.5); x, y, a, t = along(s)
        if not up: y += 5
        bpy.ops.mesh.primitive_cube_add(size=1); o = bpy.context.object; o.scale = (w, d, h); bpy.ops.object.transform_apply(scale=True)
        b = o.modifiers.new('b', 'BEVEL'); b.width = 2.7; b.segments = 5; bpy.ops.object.shade_smooth(); o.data.materials.append(ivory)
        bpy.ops.mesh.primitive_plane_add(size=1, rotation=(math.pi / 2, 0, 0)); f = bpy.context.object; f.scale = (w * .86, h * .86, 1); f.location = (0, -d / 2 - .03, 0); f.data.materials.append(facemat(n)); f.parent = o
        z = (h / 2 + .4 if up else -h / 2 - .4) + 5.5 * t * t
        o.location = (x + d / 2 * -math.sin(a) * 1, y + d / 2 * math.cos(a), z + R.uniform(-.5, .5)); o.rotation_euler = (R.uniform(-.012, .012), R.uniform(-.018, .018), a + R.uniform(-.03, .03))
row(U, 25.5, 35, 17, True); row(L, 22.5, 31, 16, False)
bpy.ops.mesh.primitive_uv_sphere_add(radius=1, location=(0, 120, 0)); th = bpy.context.object; th.scale = (104, 100, 60); th.data.materials.append(mat('dark', (.01, .008, .008), .9))
dist = 620; el = math.radians(11); cam = bpy.data.cameras.new('c'); co = bpy.data.objects.new('c', cam); S.collection.objects.link(co); S.camera = co
co.location = (0, -dist * math.cos(el), dist * math.sin(el)); co.rotation_euler = (math.pi / 2 - el, 0, 0); cam.sensor_width = 36; cam.lens = 36 * dist / (1148 / MM); cam.clip_end = 5000
cam.shift_x = (574 - 503) / 1148; cam.shift_y = (455 - 383) / 1148
import mathutils; co.rotation_euler = (mathutils.Matrix.Rotation(math.radians(-1.6), 3, 'Y') @ co.rotation_euler.to_matrix()).to_euler()
def light(loc, size, e): l = bpy.data.lights.new('l', 'AREA'); l.size = size; l.energy = e; o = bpy.data.objects.new('l', l); S.collection.objects.link(o); o.location = loc; o.rotation_euler = (-mathutils.Vector(loc)).to_track_quat('-Z', 'Y').to_euler()
light((190, -420, 330), 220, 2.5e6); light((-320, -380, 60), 260, 3.6e5)
S.world = bpy.data.worlds.new('w'); S.world.use_nodes = True; S.world.node_tree.nodes['Background'].inputs[0].default_value = (1, 1, 1, 1); S.world.node_tree.nodes['Background'].inputs[1].default_value = .10
S.render.engine = 'CYCLES'; S.cycles.samples = N; S.cycles.use_denoising = True
p = bpy.context.preferences.addons['cycles'].preferences; p.compute_device_type = 'OPTIX'; p.get_devices(); [setattr(q, 'use', True) for q in p.devices]; S.cycles.device = 'GPU'
S.render.resolution_x, S.render.resolution_y = 2296, 1532; S.render.film_transparent = True; S.view_settings.view_transform = 'Standard'; S.render.image_settings.color_mode = 'RGBA'; S.render.filepath = D + '/teeth.png'; bpy.ops.render.render(write_still=True)
