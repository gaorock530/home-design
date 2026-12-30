"""Blender background build for the studio pack. Dimensions in millimetres."""
from math import cos, sin
from pathlib import Path
import sys

sys.path.insert(0, str(Path(__file__).parent))
import furniture_parts as model
from furniture_parts import bpy, material, cushion as box, post, complete

model.segments = 2
model.sides = 20
material('Leaf', (.055, .21, .085))
material('Sage', (.17, .34, .12))
material('Clay', (.55, .21, .095))
material('Paper', (.91, .82, .66))
material('Shade', (1, .87, .64))


def ellipse(mat, xyz, size, angles=(0, 0, 0)):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=16, ring_count=10,
                                         location=tuple(v/1000 for v in xyz))
    obj = bpy.context.object
    obj.dimensions = tuple(v/1000 for v in size)
    obj.rotation_euler = angles
    model.finish(mat)


model.prefix = 'Plant'
post('Clay', (0, 0, 0), (0, 0, 180), 85, 106)
post('Stone', (0, 0, 166), (0, 0, 187), 110, 110)
post('Walnut', (0, 0, 187), (0, 0, 191), 99, 99)
for j in range(13):
    a = j*2.4
    r, z = 94-5*j, 300+27*j
    x, y = r*cos(a), r*sin(a)
    post('Leaf', (x*.28, y*.28, 188), (x, y, z), 3, 2)
    ellipse('Leaf' if j % 3 else 'Sage', (x, y, z), (16, 89, 195),
            (0, .92-.054*j, a))
complete((330, 330, 720))

model.prefix = 'Books'
for i, cover in enumerate(['Sage', 'Clay', 'Walnut']):
    z, w, d = i*25, 270-i*22, 185-9*i
    box('Paper', (0, 0, z+12.5), (w-9, d-6, 21), 2)
    for h in (1, 24):
        box(cover, (0, 0, z+h), (w, d, 2), .8)
    box(cover, (0, 3-d/2, z+12.5), (w, 6, 24), 2)
    box('Brass', (-w*.29, -d/2, z+12), (48, 1, 5), .4)
complete((270, 185, 75))

model.prefix = 'Cushion'
model.segments = 5
for y in (-36, 36):
    box('Fabric', (0, y, 193), (406, 98, 381), 48)
box('Cord', (0, 0, 193), (410, 8, 385), 4)
complete((410, 165, 385))

model.prefix = 'Frame'
model.segments = 2
box('Paper', (0, 0, 235), (634, 18, 454), 3)
for s in (-1, 1):
    box('Oak', (318*s, 0, 235), (14, 42, 470), 2)
    box('Oak', (0, 0, 235+s*228), (623, 42, 14), 2)
    ellipse('Clay', (97, s*10, 311), (122, 4, 122))
    ellipse('Sage', (-69, s*12, 180), (395, 4, 160), (0, -.28, 0))
    ellipse('Leaf', (79, s*15, 133), (367, 4, 117), (0, .16, 0))
complete((650, 42, 470))

model.prefix = 'Flush'
model.sides = 40
post('Shade', (0, 0, 0), (0, 0, 34), 183, 202)
post('Brass', (0, 0, 32), (0, 0, 41), 210, 210)
post('Oak', (0, 0, 41), (0, 0, 85), 209, 195)
complete((420, 420, 85))

model.prefix = 'Night'
model.sides = 12
for x in (-169, 169):
    for y in (-175, 175):
        post('Walnut', (x, y, 0), (x, y, 138), 13, 20)
box('Oak', (-8, 0, 292), (396, 418, 340), 12)
for z in (209, 375):
    box('Walnut', (194, 0, z), (14, 403, 159), 4)
    box('Brass', (205, 0, z+27), (10, 106, 10), 4)
box('Stone', (0, 0, 470), (420, 430, 20), 7)
complete((420, 430, 480))

# A separate instance so the fixture can be moved, replaced or deleted.
model.prefix = 'Bedlight'
model.sides = 24
post('Brass', (0, 0, 0), (0, 0, 11), 70, 69)
post('Walnut', (0, 0, 11), (0, 0, 24), 64, 51)
ellipse('Clay', (0, 0, 76), (92, 92, 130))
post('Brass', (0, 0, 119), (0, 0, 171), 10, 10)
post('Shade', (0, 0, 154), (0, 0, 253), 88, 73)
post('Brass', (0, 0, 151), (0, 0, 155), 88, 88)
post('Brass', (0, 0, 253), (0, 0, 257), 74, 74)
post('Walnut', (0, 0, 257), (0, 0, 262), 16, 16)
complete((176, 176, 262))
model.export('Studio', {'Plant': 0, 'Books': .45, 'Cushion': .94, 'Frame': 1.62,
                        'Flush': 2.31, 'Night': 2.88, 'Bedlight': 3.33})
