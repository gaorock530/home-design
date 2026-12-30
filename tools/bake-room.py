"""Cycles diffuse indirect pass. Run with Blender 3.4 in background mode."""
import json
from pathlib import Path

import bpy
import numpy as np
from mathutils import Vector

root = Path(__file__).resolve().parents[1]
boxes = json.JSONDecoder().raw_decode((root/'app/house.js').read_text().split('const M=')[1])[0]['B']
bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
scene.render.engine = 'CYCLES'
scene.cycles.samples = 192
scene.cycles.max_bounces = 6
scene.cycles.diffuse_bounces = 4
scene.cycles.use_adaptive_sampling = False
scene.cycles.sample_clamp_indirect = 4
scene.render.bake.margin = 0
width, height = 192, 144
target = bpy.data.images.new('Indirect', width, height*2, float_buffer=True)
target.colorspace_settings.name = 'Non-Color'


def surface(name, color):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    m.node_tree.nodes.get('Principled BSDF').inputs['Base Color'].default_value = (*color, 1)
    node = m.node_tree.nodes.new('ShaderNodeTexImage')
    node.image = target
    m.node_tree.nodes.active = node
    return m


plaster = surface('Plaster', (.76, .71, .63))
for name, x, y, z, u, v, t, m in boxes:
    if not name.startswith(('墙体/', '窗框/', '栏杆/', '房门/')):
        continue
    if name.startswith('房门/') and not name.endswith('入户'):
        continue
    if '移门' in name and z == 0 and x not in (4417, 6163, 6784, 10280.36):
        continue
    bpy.ops.mesh.primitive_cube_add(size=1, location=Vector((x+u, y+v, z+t))/2000)
    obj = bpy.context.object
    obj.dimensions = Vector((u-x, v-y, t-z))/1000
    obj.data.materials.append(plaster)

# Both planes face into the rooms. Project their UVs in the same XY direction.
mesh = bpy.data.meshes.new('Receivers')
mesh.from_pydata([(x, y, z) for z in (0, 2.8) for x, y in
                  [(0, 0), (14.4, 0), (14.4, 10.8), (0, 10.8)]], [],
                 [(0, 1, 2, 3), (7, 6, 5, 4)])
receiver = bpy.data.objects.new('Floor and ceiling', mesh)
scene.collection.objects.link(receiver)
mesh.materials.append(surface('Warm limestone', (.54, .46, .36)))
mesh.materials.append(surface('Ceiling', (.82, .82, .81)))
mesh.polygons[1].material_index = 1
uv = mesh.uv_layers.new()
for loop in mesh.loops:
    x, y, z = mesh.vertices[loop.vertex_index].co
    uv.data[loop.index].uv = (x/14.4, y/21.6+(.5 if z else 0))

scene.world = bpy.data.worlds.new('Sky')
scene.world.use_nodes = True
sky = scene.world.node_tree.nodes.get('Background')
sky.inputs[0].default_value = (.84, .91, 1, 1)
bpy.ops.object.light_add(type='SUN')
sun = bpy.context.object
sun.rotation_euler = Vector((.38, 1, -.62)).to_track_quat('-Z', 'Y').to_euler()
sun.data.angle = .11
# Ceiling and fixed task lights only. Mobile bedside and desk lights stay dynamic.
common = [(x, y, 2680, 60) for x, y in [(1800,2400),(5150,3100),(12300,3120),(2100,8150),
          (1380,5930),(4420,7460),(6400,7550),(3110,5750),(6110,5650),(9360,5650),
          (11760,5810),(5450,810),(9030,810),(8720,9770)]]
common += [(4020,3080,1600,22),(6050,8500,1560,28),(10530,2820,2420,25)]
styles = [[(8440,2330,2650,70),(8440,4200,2650,70),(8550,7520,1780,56)],
          [(x,3320,2190,43) for x in (7860,8690,9520)]+[(8550,y,1750,20) for y in (7180,7520,7860)],
          [(x,y,2640,24) for x in (7550,9670) for y in (2310,3290,4270)]+[(8550,7520,1780,62)]]
layers = []
fixtures = []
for i, lights in enumerate([[]]+[common+style for style in styles]):
    for lamp in fixtures:
        bpy.data.objects.remove(lamp, do_unlink=True)
    fixtures = []
    sky.inputs[1].default_value = .68 if i == 0 else 0
    sun.data.energy = 2.7 if i == 0 else 0
    for x, y, z, power in lights:
        bpy.ops.object.light_add(type='AREA', location=Vector((x,y,z))/1000)
        lamp = bpy.context.object
        lamp.data.energy = power
        lamp.data.size = .39
        lamp.data.color = (1, .78 if i != 3 else .9, .56 if i != 3 else .77)
        fixtures.append(lamp)
    bpy.ops.object.select_all(action='DESELECT')
    receiver.select_set(True)
    bpy.context.view_layer.objects.active = receiver
    bpy.ops.object.bake(type='DIFFUSE', pass_filter={'INDIRECT'}, use_clear=True, margin=0)
    data = np.array(target.pixels[:], dtype=np.float32).reshape(2, height, width, 4)[..., :3]
    assert np.isfinite(data).all() and data.mean() > .0001
    # Smooth sampling noise within each receiver before square-root encoding.
    for axis in (1, 2) * (2 if i == 0 else 5):
        pad = [(0,0)]*4
        pad[axis] = (1,1)
        d = np.moveaxis(np.pad(data, pad, 'edge'), axis, 0)
        data = np.moveaxis((d[:-2]+2*d[1:-1]+d[2:])*.25, 0, axis)
    print('INDIRECT', i, np.percentile(data, [10, 50, 90, 99, 100]), flush=True)
    layers.append(np.sqrt(np.clip(data, 0, 1)))
atlas = bpy.data.images.new('GI', width, 8*height, alpha=False)
atlas.colorspace_settings.name = 'Non-Color'
rgb = np.concatenate(layers).reshape(-1, 3)
rgba = np.column_stack((rgb, np.ones(len(rgb), dtype=np.float32)))
atlas.pixels.foreach_set(rgba.ravel())
atlas.filepath_raw = str(root/'assets'/'Room-indirect.png')
atlas.file_format = 'PNG'
atlas.save()
