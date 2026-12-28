"""Blender 3.4 background script. Export metre-space meshes with identity nodes."""
from math import cos, sin, pi
from pathlib import Path

import bpy
from mathutils import Vector
from contact_ao import bake_occlusion

dest = Path(__file__).resolve().parents[1] / 'assets'
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.context.preferences.filepaths.save_version = 0
scene = bpy.context.scene
scene.unit_settings.system = 'METRIC'
materials = {}
def material(key, color):
    m = bpy.data.materials.new(key)
    m.diffuse_color = (*color, 1)
    m.roughness = .19 if key == 'Piano' else .33 if key in ('Brass', 'Stone') else .78
    m.metallic = .8 if key == 'Brass' else 0
    materials[key] = m


for key, color in [('Fabric', (.43, .48, .33)), ('Cord', (.24, .26, .17)),
                   ('Oak', (.39, .19, .09)), ('Stone', (.95, .92, .84)),
                   ('Walnut', (.18, .074, .035)), ('Brass', (.52, .31, .13))]:
    material(key, color)

prefix = ''
segments = 4
sides = 16
parts = []


def finish(material, bevel=0):
    obj = bpy.context.object
    obj.name = obj.data.name = prefix+'-'+material+'-'+str(len(parts))
    parts.append(obj)
    obj.data.materials.append(materials[material])
    bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
    if bevel:
        mod = obj.modifiers.new('Soft edges', 'BEVEL')
        mod.width, mod.segments = bevel/1000, segments
        bpy.ops.object.modifier_apply(modifier=mod.name)
    bpy.ops.object.shade_smooth()
    obj.data.use_auto_smooth = True
    mod = obj.modifiers.new('Normals', 'WEIGHTED_NORMAL')
    bpy.ops.object.modifier_apply(modifier=mod.name)
    obj.select_set(False)
    return obj


def cushion(material, xyz, size, radius, lean=0):
    bpy.ops.mesh.primitive_cube_add(size=1, location=Vector(xyz)/1000)
    obj = bpy.context.object
    obj.dimensions = Vector(size)/1000
    obj.rotation_euler.x = lean
    finish(material, radius)


def post(material, base, top, r1, r2):
    delta = Vector(top)-Vector(base)
    bpy.ops.mesh.primitive_cone_add(vertices=sides, radius1=r1/1000, radius2=r2/1000,
                                    depth=delta.length/1000, location=(Vector(base)+Vector(top))/2000)
    bpy.context.object.rotation_euler = delta.to_track_quat('Z', 'Y').to_euler()
    finish(material, 1.3)


def oval(material, x, y, z, width, length, h, bevel, exponent=.52):
    verts, faces = [], []
    def signed(f):
        return (1 if f >= 0 else -1)*abs(f)**exponent
    for level in (z, z+h):
        for j in range(48):
            a = 2*pi*j/48
            verts.append(((x+width*.5*signed(cos(a)))/1000,
                          (y+length*.5*signed(sin(a)))/1000, level/1000))
    for j in range(48):
        k = (j+1) % 48
        faces.append((j, k, k+48, j+48))
    faces.extend([list(reversed(range(48))), list(range(48, 96))])
    mesh = bpy.data.meshes.new('Profile')
    mesh.from_pydata(verts, [], faces)
    obj = bpy.data.objects.new('Profile', mesh)
    scene.collection.objects.link(obj)
    bpy.context.view_layer.objects.active = obj
    obj.select_set(True)
    finish(material, bevel)
    obj.select_set(False)


def complete(target):
    # Preserve CAD bounds even with splayed legs and reclined upholstery.
    coords = [v.co for obj in parts for v in obj.data.vertices]
    for i, extent in enumerate(target):
        lo, hi = min(v[i] for v in coords), max(v[i] for v in coords)
        for v in coords:
            v[i] = ((v[i]-lo)/(hi-lo)-(0 if i == 2 else .5))*extent/1000
        assert abs((max(v[i] for v in coords)-min(v[i] for v in coords))*1000-extent) < .01
    for obj in parts:
        obj.data.update()
    bpy.context.view_layer.update()
    bake_occlusion(parts)
    print(prefix, target, 'vertices', len(coords))
    parts.clear()



def export(name, offsets):
    bpy.ops.export_scene.gltf(filepath=str(dest/(name+'-detail.glb')), export_format='GLB',
                              export_yup=True, export_animations=False, export_cameras=False)
    # The web renderer owns placement. Arrange only the editable Blender file.
    for obj in scene.objects:
        obj.location.x = offsets[obj.name.split('-')[0]]
    bpy.ops.wm.save_as_mainfile(filepath=str(dest/(name+'-detail.blend')), compress=True)
