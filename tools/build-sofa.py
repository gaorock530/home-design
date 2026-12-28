"""Blender 3.4: blender -b -t 4 --factory-startup --python-exit-code 1 -P tools/build-sofa.py"""
from math import cos, sin, pi, exp
from pathlib import Path
import sys

import bpy
import numpy as np
from mathutils import Vector
sys.path.insert(0, str(Path(__file__).parent))
from contact_ao import bake_occlusion

dest = Path(__file__).resolve().parents[1] / 'assets'
dest.mkdir(exist_ok=True)
bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
scene.unit_settings.system = 'METRIC'
scene.render.engine = 'CYCLES'
scene.cycles.samples = 16
scene.render.resolution_x, scene.render.resolution_y = 1280, 720
bpy.context.preferences.filepaths.save_version = 0


def image(name, pixels, linear=False):
    size = len(pixels)
    im = bpy.data.images.new(name, width=size, height=size, alpha=False)
    if linear:
        im.colorspace_settings.name = 'Non-Color'
    rgba = np.dstack((pixels, np.ones((size, size))))
    im.pixels.foreach_set(rgba.astype('float32').ravel())
    im.pack()
    return im


# Tileable pebbled grain. 96 mm repeat, normals from the slope of each cell.
def grain():
    rng = np.random.default_rng(17)
    y, x = np.indices((256, 256)) / 8
    seeds = rng.uniform(.12, .88, (32, 32, 2))
    radii = []
    for i in range(-1, 2):
        for j in range(-1, 2):
            dx, dy = seeds[(y.astype(int)+i) % 32, (x.astype(int)+j) % 32].T
            radii.append(np.hypot(x % 1-j-dx.T, y % 1-i-dy.T))
    first, second = np.sort(radii, axis=0)[:2]
    height = .25*np.tanh((second-first)*4) + rng.normal(0, .026, x.shape)
    slopes = np.stack([np.roll(height, 1, k)-np.roll(height, -1, k)
                       for k in (1, 0)] + [np.ones_like(height)], axis=2)
    return image('Leather grain', .5 + .5*slopes/np.linalg.norm(slopes, axis=2, keepdims=True), True)


def checks():
    y, x = np.indices((256, 256))
    def stripe(t):
        return (t < 50)*.42 + ((t >= 65) & (t < 72))*.35 + ((t >= 120) & (t < 126))*.23
    weave = 1 - stripe(x % 128) - stripe(y % 128) + .045*np.cos((x+y)*pi/2)
    return image('Twill', weave[..., None]*np.array([.94, .85, .70]))


def material(name, color, roughness, metal=0, texture=None):
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    nodes, links = mat.node_tree.nodes, mat.node_tree.links
    bsdf = nodes.get('Principled BSDF')
    bsdf.inputs['Base Color'].default_value = (*color, 1)
    bsdf.inputs['Roughness'].default_value = roughness
    bsdf.inputs['Metallic'].default_value = metal
    mat.diffuse_color = (*color, 1)
    if texture:
        tex = nodes.new('ShaderNodeTexImage')
        tex.image, tex.location = texture, (-850, 200)
        if name == 'Leather':
            normal = nodes.new('ShaderNodeNormalMap')
            normal.location = (-510, -80)
            links.new(tex.outputs['Color'], normal.inputs['Color'])
            links.new(normal.outputs['Normal'], bsdf.inputs['Normal'])
        else:
            links.new(tex.outputs['Color'], bsdf.inputs['Base Color'])
    return mat


leather = material('Leather', (.22, .15, .12), .43, texture=grain())
welt = material('Welt', (.12, .072, .052), .52)
cloth = material('Twill', (1, 1, 1), .88, texture=checks())
bronze = material('Bronze', (.12, .085, .055), .23, .86)
linen = material('Linen', (.49, .255, .12), .82)


def part(name, points, faces, mat, uv=None):
    mesh = bpy.data.meshes.new(name)
    mesh.from_pydata([p*.001 for p in points], [], faces)
    mesh.materials.append(mat)
    mesh.update()
    if uv:
        layer = mesh.uv_layers.new()
    for poly in mesh.polygons:
        poly.use_smooth = True
        if uv:
            axis = max(range(3), key=lambda k: abs(poly.normal[k]))
            i, j = [(1, 2), (0, 2), (0, 1)][axis]
            for idx in poly.loop_indices:
                p = uv[mesh.loops[idx].vertex_index]
                layer.data[idx].uv = p[i], p[j]
    scene.collection.objects.link(bpy.data.objects.new(name, mesh))


def pipe(name, path, axis):
    points, faces = [], []
    for i, p in enumerate(path):
        tangent = (path[(i+1) % len(path)]-path[i-1]).normalized()
        side = tangent.cross(axis).normalized()
        up = side.cross(tangent)
        for j in range(6):
            angle = j*pi/3
            points.append(p+2.6*(cos(angle)*up+sin(angle)*side))
            a, b = i*6+j, i*6+(j+1) % 6
            faces.append((a, b, (b+6) % (6*len(path)), (a+6) % (6*len(path))))
    part(name, points, faces, welt)


# Dimensions in mm, +X toward the TV. Welded grids share edge vertices.
def pad(name, center, dims, radius, steps, mat=leather, slope=0, roll=0, seam=None):
    half = Vector(dims)*.5
    def form(p):
        core = Vector(max(-h+radius, min(h-radius, v)) for h, v in zip(half, p))
        q = core+(p-core).normalized()*radius
        a, b, c = [v/h for v, h in zip(q, half)]
        if name in ('Seat', 'Lumbar'):
            s, t = (a, c) if name == 'Seat' else (c, a)
            u = (b+1)*2
            channel = exp(-64*(u-round(u))**2)
            dent = exp(-25*s*s)
            depth = (14*channel + 12*dent + 23*dent*channel - 13*(1-b*b)*(1-s*s))
            q[2 if name == 'Seat' else 0] -= depth*max(0, t)
        elif name == 'Pillow':
            q.x *= 1+.68*(1-b*b)*(1-c*c)
            q.x += a*6*cos(13*b+2*c)*abs(c)**3
            q.z -= 23*exp(-28*b*b)*max(0, c)
        elif name == 'Headrest':
            q.x += 11*a*(1-b*b)*(1-c*c)
        q.x -= slope*q.z
        q.y, q.z = q.y*cos(roll)-q.z*sin(roll), q.y*sin(roll)+q.z*cos(roll)
        return q+Vector(center)

    axes = [np.sin(np.linspace(-pi/2, pi/2, n+1))*h for h, n in zip(half, steps)]
    points, faces, uv, indices = [], [], [], {}
    def vertex(key):
        key = tuple(key)
        if key not in indices:
            p = Vector(t[k] for t, k in zip(axes, key))
            indices[key] = len(points)
            points.append(form(p))
            uv.append(p/(220 if mat == cloth else 96))
        return indices[key]

    for k in range(3):
        i, j = (k+1) % 3, (k+2) % 3
        for end in (0, steps[k]):
            for a in range(steps[i]):
                for b in range(steps[j]):
                    quad = []
                    for x, y in [(a,b), (a+1,b), (a+1,b+1), (a,b+1)]:
                        key = [0]*3
                        key[i], key[j], key[k] = x, y, end
                        quad.append(vertex(key))
                    faces.append(quad if end else quad[::-1])
    part(name, points, faces, mat, uv if mat in (leather, cloth) else None)
    if seam is not None:
        k, offset = seam
        path = []
        for idx in range(4):
            i, j = (k+1+idx % 2) % 3, (k+2-idx % 2) % 3
            for v in axes[i][:-1]:
                p = Vector((0, 0, 0))
                p[k], p[i], p[j] = offset, v*(1 if idx < 2 else -1), half[j]*(1 if idx in (1, 2) else -1)
                path.append(form(p))
        pipe(name+' seam', path, Vector([int(i == k) for i in range(3)]))


for side in (-1, 1):
    y = side*607
    pad('Plinth', (0, side*695, 104), (920, 1380, 124), 32, (8, 12, 6), welt)
    pad('Rail', (-373, y, 407), (204, 1206, 596), 45, (6, 12, 8))
    pad('Seat', (92, y, 274), (760, 1202, 260), 65, (20, 36, 8), seam=(2, 65))
    pad('Lumbar', (-234, y, 513), (218, 1200, 286), 63, (8, 36, 14), slope=.15, seam=(0, 46))
    pad('Headrest', (-315, y, 759.748), (268, 1204, 236), 65, (8, 16, 8), slope=.10, seam=(0, 69))
    pad('Arm', (-6, side*1307, 307), (930, 178, 426), 48, (14, 6, 8))
    pad('Arm cap', (0, side*1302, 527), (945.496, 191.496, 122), 45, (16, 8, 6), seam=(2, 12))
    pad('Pillow', (-6, side*970, 585), (160, 393, 409), 69, (6, 16, 14),
        cloth if side < 0 else linen, slope=.31, roll=-side*.18, seam=(0, 0))
    for x in (-380, 380):
        for pos in (70, 1280):
            pad('Foot', (x, side*pos, 28), (80, 85, 56), 9, (4, 4, 4), bronze)

for axis, bounds in enumerate([(-475, 475), (-1400, 1400), (0, 880)]):
    values = [v.co[axis]*1000 for obj in scene.objects for v in obj.data.vertices]
    print('Bounds in mm', 'XYZ'[axis], min(values), max(values))
    assert max(abs(min(values)-bounds[0]), abs(max(values)-bounds[1])) < .01

bake_occlusion(scene.objects)
bpy.ops.export_scene.gltf(filepath=str(dest/'Sofa-2800-detail.glb'), export_format='GLB',
                          export_yup=True, export_animations=False, export_cameras=False)
for position, energy in [((2, -3, 3), 360), ((-1, 2, 3), 190)]:
    bpy.ops.object.light_add(type='AREA', location=position)
    light = bpy.context.object
    light.data.energy, light.data.size = energy, 2
    light.rotation_euler = (-light.location).to_track_quat('-Z', 'Y').to_euler()
bpy.ops.object.camera_add(location=(4.7, 1.96, 1.95))
scene.camera = bpy.context.object
scene.camera.rotation_euler = (Vector((0,0,.4))-scene.camera.location).to_track_quat('-Z','Y').to_euler()
bpy.ops.wm.save_as_mainfile(filepath=str(dest/'Sofa-2800-detail.blend'), compress=True)

# Optional studio backdrop stays out of the saved furniture assets.
if '--preview' in sys.argv:
    scene.world = bpy.data.worlds.new('Studio')
    scene.world.color = (.34, .32, .3)
    bpy.ops.mesh.primitive_plane_add(size=80, location=(0, 0, -.0003))
    scene.render.filepath = str(dest.parent/'docs'/'sofa-studio.png')
    scene.cycles.use_denoising = True
    bpy.ops.render.render(write_still=True)
