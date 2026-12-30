"""Kitchen and bathroom units in CAD millimetres. Source meshes face south."""
from math import cos, sin, pi
from pathlib import Path
import sys

sys.path.insert(0, str(Path(__file__).parent))
import furniture_parts as model
from furniture_parts import cushion as box, post, oval, material, complete

model.segments = 2
model.sides = 12
material('Ceramic', (.88, .905, .93))
material('Enamel', (.77, .80, .82))
material('Steel', (.34, .38, .41))
material('Slate', (.026, .031, .037))
material('Glass', (.055, .11, .14))
material('Panel', (.33, .36, .27))
offsets = {}


def unit(name):
    model.prefix = name
    offsets[name] = len(offsets)*2.1


def cabinet(name, w, d, count):
    unit(name)
    box('Slate', (0, 14, 45), (w-70, d-64, 90), 4)
    box('Panel', (0, 7, 452), (w-9, d-30, 774), 6)
    box('Stone', (0, 0, 862.5), (w, d, 45), 5)
    for i in range(count):
        x = (i-(count-1)/2)*w/count
        box('Panel', (x, 8-d/2, 449), (w/count-4, 16, 746), 4)
        for side in (-1, 1):
            box('Steel', (x+side*w/count*.23, 9-d/2, 774), (12, 18, 14), 2)
        box('Steel', (x, -2-d/2, 774), (w/count*.55, 11, 14), 3)
        box('Slate', (x+w/count*.5-2, 1-d/2, 449), (3, 2, 747), 0)
    complete((w, d, 885))


for args in [('North',1780,580,4), ('West',1537,585,4), ('South',1195,489,3),
             ('Vanity',935,585,2), ('Guest',905,570,2)]:
    cabinet(*args)


def sink(name, w, d, finish):
    unit(name)
    oval(finish, 0, -10, 0, w-20, d-34, 9, 3)
    for side in (-1, 1):
        box(finish, (side*(w/2-10), -10, 16), (20, d-20, 32), 8)
        box(finish, (0, side*(d/2-19)-10, 16), (w-12, 18, 32), 7)
    post('Steel', (0, -32, 8), (0, -32, 11), 29, 29)
    post('Slate', (0, -32, 11), (0, -32, 12), 16, 16)
    # Continuous swan neck, aerator and single lever.
    y = d/2-20
    post('Steel', (0, y, 0), (0, y, 126), 20, 13)
    post('Steel', (0, y, 78), (65, y, 89), 7, 6)
    for i in range(12):
        a,b = i*pi/12,(i+1)*pi/12
        def point(t):
            return (0, y-60+60*cos(t), 124+60*sin(t))
        post('Steel', point(a), point(b), 11, 11)
    post('Steel', (0, y-120, 129), (0, y-120, 105), 12, 14)
    complete((w, d, 195))


sink('Sink',420,305,'Steel')
sink('Basin',415,310,'Ceramic')
sink('Wash',420,305,'Ceramic')
unit('Hob')
box('Slate',(0,0,11),(470,915,22),8)
for y in (-197,197):
    post('Steel',(0,y,21),(0,y,30),146,146)
    post('Slate',(0,y,30),(0,y,36),132,132)
    for i in range(6):
        x,z=cos(i*pi/3),sin(i*pi/3)
        post('Steel',(92*x,y+92*z,39),(165*x,y+165*z,39),7,7)
    post('Steel',(-177,y,22),(-177,y,42),21,19)
complete((470,915,37))

unit('Washer')
box('Enamel', (0, 0, 438), (570, 575, 876), 16)
box('Steel', (0, -286, 784), (555, 16, 125), 6)
box('Enamel', (-173, -296, 784), (176, 14, 112), 4)
box('Slate', (-173, -303, 811), (134, 4, 19), 2)
box('Slate', (154, -296, 784), (214, 8, 93), 4)
for x in range(85, 241, 38):
    box('Steel', (x, -301, 757), (19, 4, 5), 1)
box('Glass', (140, -301, 798), (145, 4, 38), 1)
model.sides = 40
for y, r, m in [(-295, 219, 'Slate'), (-303, 210, 'Steel'), (-311, 191, 'Slate'),
                (-317, 164, 'Steel'), (-321, 158, 'Glass')]:
    post(m, (0, y+14, 411), (0, y, 411), r, r-4)
post('Enamel', (-14, -294, 784), (-14, -319, 784), 45, 40)
box('Slate', (-14, -319, 811), (4, 3, 17), 1)
model.sides = 12
box('Enamel', (0, 0, 882), (570, 583, 26), 8)
box('Steel', (0, -287, 104), (554, 3, 3), 0)
box('Enamel', (180, -290, 54), (105, 9, 77), 4)
complete((570,615,895))

for name,w in [('WC',655),('Toilet',655)]:
    unit(name)
    box('Ceramic',(-243,0,398),(164,384,725),37)
    box('Ceramic',(-243,0,757),(169,395,26),12)
    post('Steel',(-243,0,768),(-243,0,773),22,22)
    oval('Ceramic',9,0,0,429,279,330,36,.62)
    oval('Ceramic',74,0,258,507,415,151,47,.82)
    oval('Steel',74,0,405,480,385,8,3,.82)
    oval('Ceramic',74,0,412,497,404,25,11,.82)
    complete((w,415,770))

for name,w in [('Shower',220),('Spray',225)]:
    unit(name)
    post('Steel',(-94,0,0),(-94,0,2090),12,12)
    post('Steel',(-94,0,2090),(33,0,2090),10,10)
    post('Steel',(33,0,2085),(33,0,2071),83,83)
    post('Slate',(33,0,2071),(33,0,2067),78,78)
    for z in (920,1730):
        post('Steel',(-111,0,z),(-78,0,z),27,17)
    post('Steel',(-75,-79,950),(-75,79,950),23,23)
    complete((w,165,2110))
model.export('Services', offsets)
