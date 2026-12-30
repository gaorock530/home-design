"""Blender background build. Dimensions match the editor's millimetre presets."""
import sys
from math import cos, sin, pi
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent))
import furniture_parts as model
from furniture_parts import bpy, material, post, complete

material('Shade', (1, .85, .62))
model.segments = 2
model.sides = 24


def profile(mat, rings, folds=0):
    """Revolve a continuous cross-section, including inset rims and fluted fabric."""
    n = 64 if folds else 32
    coords, faces = [], []
    for i, (z, r) in enumerate(rings):
        for j in range(n):
            a = 2*pi*j/n
            radius = (r + folds*(j % 2))/1000
            coords.append((radius*cos(a), radius*sin(a), z/1000))
            if i:
                u, v = n*i+j, n*i+(j+1) % n
                faces.append((u-n, v-n, v, u))
    faces.extend([tuple(reversed(range(n))), tuple(range(len(coords)-n, len(coords)))])
    mesh = bpy.data.meshes.new(mat)
    mesh.from_pydata(coords, [], faces)
    obj = bpy.data.objects.new(mat, mesh)
    model.scene.collection.objects.link(obj)
    bpy.context.view_layer.objects.active = obj
    obj.select_set(True)
    model.finish(mat)


model.prefix = 'Floor'
profile('Walnut', [(0,104),(4,110),(18,110),(23,102),(28,42)])
post('Brass', (0,0,24), (0,0,1320), 12, 8)
profile('Shade', [(1210,157),(1556,108)], 8)
for z, r in [(1206,165),(1556,116),(1564,20)]:
    post('Brass', (0,0,z), (0,0,z+8), r, r)
complete((330,330,1580))

model.prefix = 'Desk'
profile('Stone', [(0,55),(8,64),(36,72),(77,73),(130,58),(164,32),(184,29)])
post('Brass', (0,0,181), (0,0,300), 15, 13)
profile('Shade', [(231,98),(412,78)], 7)
post('Walnut', (0,0,411), (0,0,425), 86, 84)
complete((210,210,425))

model.prefix = 'Drop'
profile('Shade', [(0,80),(18,132),(45,158),(76,170),(118,168),(170,145),(211,108),(235,61)])
profile('Oak', [(227,75),(238,72),(250,39),(270,32)])
post('Brass', (0,0,270), (0,0,290), 23, 23)
complete((340,340,290))

model.prefix = 'Vessel'
profile('Stone', [(0,60),(8,61),(25,79),(75,98),(115,100),(150,96),(195,78),
                  (238,50),(263,43),(302,43),(307,47),(310,44),(310,36),(245,36),(180,58)])
post('Brass', (0,0,10), (0,0,14), 69, 69)
complete((200,200,310))

model.prefix = 'Plate'
profile('Stone', [(0,63),(4,66),(6,85),(18,110),(23,110),(24,107),(11,84),(9,78)])
complete((220,220,24))

model.prefix = 'Sculpture'
model.cushion('Walnut', (0,0,20), (215,150,40), 9)
for x, y, z, r, mat in [(-23,0,151,100,'Brass'), (40,32,220,76,'Stone')]:
    bpy.ops.mesh.primitive_torus_add(major_segments=36, minor_segments=12,
        location=(x/1000,y/1000,z/1000), rotation=(pi/2,.1,.48 if x>0 else -.6),
        major_radius=r/1000, minor_radius=.022)
    model.finish(mat)
complete((270,170,315))
model.export('Decor', {'Floor':0, 'Desk':.42, 'Drop':.8, 'Vessel':1.15, 'Plate':1.47, 'Sculpture':1.82})
