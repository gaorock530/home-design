"""KAWAI CA901EP and AutoFull C3 Pro, modelled from the supplied views."""
import sys
from math import cos, sin, pi
from pathlib import Path

import bpy
sys.path.insert(0, str(Path(__file__).parent))
import furniture_parts as model
from furniture_parts import material, cushion as box, post, complete, finish

for name, color in [('Piano', (.012,.008,.009)), ('Keys', (.95,.931,.86)),
                    ('Ebony', (.005,.004,.004)), ('Trim', (.83,.74,.316)),
                    ('Seat', (.026,.025,.03)), ('Pad', (.009,.009,.012)),
                    ('Steel', (.095,.099,.097))]:
    material(name, color)
model.prefix = 'Kawai'
model.sides = 12
model.segments = 2
box('Piano', (0,151,500), (1424,158,995), 9)
box('Piano', (0,55,871), (1426,122,259), 7)
box('Piano', (0,97,1000), (1445,272,20), 6)
box('Walnut', (0,231,401), (1326,8,448), 3)
for x in range(-552,570,217):
    post('Oak', (x-80,234,200), (x+80,234,592), 12,12)
for side in (-1,1):
    x = side*701
    box('Piano', (x,0,39), (38,469,78), 10)
    box('Piano', (x,-113,347), (34,60,674), 7)
    box('Piano', (x,-27,698), (40,410,129), 9)
    box('Piano', (side*653,-121,723), (56,204,68), 5)
box('Piano', (0,-84,659), (1371,302,75), 8)
box('Brass', (0,-45,780), (1320,12,8), 3)
box('Piano', (0,-27,848), (849,61,13), 5)
# Fifty-two naturals and thirty-six raised accidentals, starting on A.
for i in range(52):
    x = (i-25.5)*24
    box('Keys', (x,-129,718), (23,191,38), 0)
    if i < 51 and i%7 not in (1,4):
        box('Ebony', (x+12,-93,744), (13,117,26), 0)
for x in (-76,0,76):
    box('Brass', (x,6,54), (33,138,15), 7, .08)


def lettering(text, xyz, size):
    bpy.ops.object.text_add(location=tuple(v/1000 for v in xyz), rotation=(pi/2,0,0))
    obj = bpy.context.object
    obj.data.body, obj.data.size, obj.data.align_x = text, size/1000, 'CENTER'
    obj.data.resolution_u = 2
    obj.data.extrude = .0006
    bpy.ops.object.convert(target='MESH')
    finish('Trim')


lettering('K A W A I', (0,-9,808), 25)
complete((1445,470,1010))

model.prefix = 'AutoFull'
model.segments = 3
for i in range(5):
    a = 2*pi*i/5
    x,y = cos(a),sin(a)
    post('Pad', (0,0,152), (303*x,303*y,95), 35,19)
    post('Steel', (303*x,303*y,94), (303*x,303*y,44), 12,12)
    for j in (-1,1):
        cx,cy = 303*x-13*y*j,303*y+13*x*j
        post('Pad',(cx-8*y,cy+8*x,35),(cx+8*y,cy-8*x,35),35,35)
post('Pad',(0,0,99),(0,0,269),48,35)
post('Steel',(0,0,259),(0,0,348),25,25)
box('Pad',(0,0,352),(421,380,68),22)
box('Seat',(0,-42,422),(525,580,115),55)
box('Pad',(0,-43,475),(374,501,32),15)
box('Seat',(0,231,827),(398,102,790),48,-.11)
box('Pad',(0,164,817),(313,82,591),40,-.11)
for side in (-1,1):
    box('Seat',(side*192,-47,471),(104,529,85),41)
    box('Seat',(side*201,161,728),(101,163,483),49,-.12)
    post('Seat',(side*189,208,815),(side*230,224,1000),57,51)
    post('Seat',(side*230,224,1000),(side*142,264,1146),51,51)
    post('Trim',(side*194,145,846),(side*229,160,992),9,11)
    post('Trim',(side*229,160,992),(side*183,187,1084),11,5)
    post('Trim',(side*7,89,716),(side*7,139,992),3,3)
    # Paired inlays on the chest and flared bolster panels.
    for x1,z1,x2,z2,w1,w2 in [(144,951,111,850,3,13), (111,850,131,859,13,10),
                                (131,859,78,723,10,2), (211,999,178,929,2,13),
                                (178,929,204,938,13,10), (204,938,184,868,10,2)]:
        post('Trim',(x1*side,91,z1),(x2*side,91,z2),w1,w2)
    for j in range(3):
        post('Trim',(144*side,91,849-17*j),(134*side,91,857-17*j),3,3)
    post('Steel',(side*189,3,344),(side*309,3,353),16,16)
    post('Steel',(side*309,3,353),(side*309,3,505),13,13)
    post('Pad',(side*309,3,454),(side*309,3,653),24,24)
    box('Pad',(side*309,-23,665),(90,275,30),14)
    post('Pad',(side*240,174,457),(side*276,174,457),52,52)
box('Pad',(0,-128,302),(352,263,54),23)
box('Pad',(0,93,1127),(306,154,164),72)
box('Seat',(0,92,625),(341,144,207),69)
lettering('AutoFull',(0,14,1116),35)
lettering('AutoFull',(0,-334,419),26)
complete((700,700,1230))
model.export('Products', {'Kawai':-.8, 'AutoFull':.62})
