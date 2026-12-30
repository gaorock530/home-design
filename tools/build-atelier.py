"""Blender background build. CAD dimensions in millimetres."""
from math import pi, sin
from pathlib import Path
import sys

sys.path.insert(0, str(Path(__file__).parent))
import furniture_parts as model
from furniture_parts import bpy, material, cushion as box, post, complete

model.segments = 2
model.sides = 16
material('Shade', (1, .91, .79))
material('Steel', (.075, .071, .06))
material('Linen', (.8, .69, .53))

# Drawer fronts face west in the unrotated CAD kit.
model.prefix = 'Console'
for y in (-785, 0, 785):
    for x in (-136, 136):
        post('Steel', (x, y, 0), (x, y, 74), 12, 16)
box('Walnut', (10, 0, 219), (378, 1784, 310), 6)
box('Stone', (0, 0, 380), (405, 1795, 20), 7)
for i in range(4):
    y = (i-1.5)*445
    box('Oak', (-188, y, 220), (22, 440, 294), 4)
    box('Brass', (-201, y, 335), (7, 125, 10), 3)
    if i in (0, 3):
        for j in range(15):
            box('Walnut', (-200, y+(j-7)*27, 198), (4, 6, 220), 2)
complete((405, 1795, 390))

model.prefix = 'Shelf'
box('Oak', (0, 0, 26), (920, 280, 32), 6)
for x in (-310, 310):
    box('Brass', (x, 0, 6), (28, 253, 12), 4)
complete((920, 280, 42))

model.prefix = 'Linear'
box('Steel', (0, 0, 47), (950, 105, 36), 9)
box('Shade', (0, 0, 15), (932, 89, 30), 12)
for x in (-468, 468):
    box('Brass', (x, 0, 31), (11, 104, 51), 4)
complete((950, 105, 65))

model.prefix = 'Spot'
model.sides = 36
post('Steel', (0, 0, 21), (0, 0, 80), 66, 59)
post('Brass', (0, 0, 14), (0, 0, 23), 72, 72)
post('Steel', (0, 0, 6), (0, 0, 15), 61, 65)
post('Shade', (0, 0, 0), (0, 0, 9), 50, 54)
complete((145, 145, 80))

# Solid pleats with a narrower heading, weighted hem and changing fold depth.
model.prefix = 'Drape'
verts, faces = [], []
levels = [0, 16, 76, 720, 1530, 2400, 2520, 2570, 2590]
for j, z in enumerate(levels):
    for i in range(81):
        f = i/80
        x = (f-.5)*(420-54*z/2590)
        y = (36-5*z/2590)*sin(12*pi*f+.35*sin(z/680+f*8))
        verts.append((x/1000, y/1000, (z+4*sin(9*f) if z<20 else z)/1000))
        k = len(verts)-1
        if i and j:
            faces.append((k-82, k-81, k, k-1))
mesh = bpy.data.meshes.new('Pleats')
mesh.from_pydata(verts, [], faces)
obj = bpy.data.objects.new('Pleats', mesh)
model.scene.collection.objects.link(obj)
bpy.context.view_layer.objects.active = obj
obj.select_set(True)
mod = obj.modifiers.new('Lining', 'SOLIDIFY')
mod.thickness = .003
bpy.ops.object.modifier_apply(modifier=mod.name)
model.finish('Linen')
complete((420, 84, 2590))
model.export('Atelier', dict(Console=0, Shelf=1, Linear=2.2, Spot=3, Drape=3.58))
