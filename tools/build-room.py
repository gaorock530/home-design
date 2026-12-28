"""Blender 3.4. Bed, dining chair, entry cabinet, pendant light."""
import sys
from math import pi, sin, cos
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent))
import furniture_parts as model
from furniture_parts import material, cushion as box, post, complete

model.segments = 3
model.sides = 12
material('Duvet', (.74, .68, .57))
material('Pillow', (.91, .86, .76))
material('Throw', (.19, .27, .23))
material('Shade', (1, .83, .56))
model.prefix = 'Bed'
box('Walnut', (0,0,85), (1660,1530,170), 40)
box('Oak', (0,0,221), (1970,1795,230), 60)
box('Oak', (-929,0,657), (112,1795,746), 53)
for y in (-444,444):
    box('Duvet', (-851,y,720), (87,875,563), 42)
box('Pillow', (32,0,430), (1893,1740,220), 89)
box('Duvet', (310,0,536), (1340,1785,173), 85)
box('Pillow', (-290,0,605), (195,1750,61), 30)
for y in (-402,402):
    box('Pillow', (-591,y,630), (420,741,190), 94, y*.00009)
    box('Duvet', (-590,y,630), (422,743,8), 4, y*.00009)
    box('Throw', (-416,y,691), (162,583,252), 80, -.06)
box('Throw', (627,0,641), (402,1795,53), 25)
for x in (445,459,784,800):
    box('Cord', (x,0,667), (6,1756,4), 1.8)
complete((1970,1795,1030))

model.prefix = 'Chair'
for side in (-1,1):
    for x in (-1,1):
        post('Oak', (x*193,side*193,0), (x*164,side*170,409), 13, 22)
    post('Oak', (-162,side*168,370), (-201,side*191,785), 22, 17)
    box('Walnut', (0,side*155,382), (360,28,66), 12)
box('Oak', (0,0,407), (433,436,42), 19)
box('Fabric', (6,0,438), (433,445,68), 33)
box('Oak', (-190,0,724), (66,441,212), 32)
box('Fabric', (-154,0,724), (44,399,170), 21)
complete((445,445,830))

# Entry hall faces north. Retain a recessed plinth, tall doors and an open niche.
model.prefix = 'Cabinet'
box('Walnut', (0,0,58), (1604,321,116), 9)
box('Oak', (0,-25,1197), (1690,340,2256), 10)
for x in (-634,634):
    box('Oak', (x,170,1210), (414,39,2207), 8)
    box('Brass', (x*.73,192,1120), (12,14,376), 5)
for x in (-211,211):
    box('Oak', (x,170,508), (416,39,804), 7)
    box('Oak', (x,170,1852), (416,39,922), 7)
box('Walnut', (0,146,1148), (844,9,466), 4)
for z in (929,1371):
    box('Oak', (0,170,z), (846,50,25), 5)
box('Brass', (0,186,1353), (815,10,8), 3)
complete((1690,390,2325))

model.prefix = 'Lantern'
model.sides = 32
for i in range(9):
    z = 14+i*39
    a, b = (105+140*sin(pi*j/9)**.73 for j in (i, i+1))
    post('Shade', (0,0,z), (0,0,z+39), a,b)
    post('Oak', (0,0,z), (0,0,z+4), a+2,a+2)
post('Oak', (0,0,360),(0,0,395),110,52)
post('Oak', (0,0,0),(0,0,15),106,106)
complete((490,490,395))
model.export('Residence', {'Chair':-1.6, 'Bed':0, 'Cabinet':2.25, 'Lantern':3.75})
