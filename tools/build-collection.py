"""Blender 3.4 · local catalogue from IMG_9187–9215. Millimetres, front at -Y."""
from math import sin, cos, pi, copysign
from pathlib import Path
import sys

sys.path.insert(0, str(Path(__file__).parent))
import furniture_parts as m
from furniture_parts import bpy, material, post, cushion as box, complete, oval

m.segments = 2
for name, color in {
    'Steel': (.39, .43, .47), 'Black': (.009, .011, .014),
    'Slate': (.038, .041, .049), 'Glass': (.014, .019, .026),
    'Trim': (.15, .17, .19), 'Enamel': (.35, .51, .64),
    'Putty': (.88, .87, .83), 'Pad': (.016, .013, .012),
    'Nappa': (.033, .026, .022), 'Cobalt': (.052, .08, .51),
    'Light': (.73, .09, 1), 'Keys': (.82, .91, 1)
}.items():
    material(name, color)
for name in ('Steel', 'Trim', 'Black', 'Cobalt', 'Slate'):
    m.materials[name].metallic = .65
    m.materials[name].roughness = .34
m.materials['Glass'].roughness = .13
m.materials['Nappa'].roughness = .43
m.materials['Trim'].metallic = .64
m.materials['Trim'].roughness = .35
m.materials['Slate'].metallic = .24
m.materials['Slate'].roughness = .47
m.materials['Steel'].metallic = .83


def mesh(mat, points, faces, bevel=0):
    data = bpy.data.meshes.new(mat)
    data.from_pydata([tuple(v/1000 for v in p) for p in points], [], faces)
    obj = bpy.data.objects.new(mat, data)
    m.scene.collection.objects.link(obj)
    bpy.context.view_layer.objects.active = obj
    obj.select_set(True)
    m.finish(mat, bevel)


def panel(mat, corners, z, thickness, bevel):
    n = len(corners)
    faces = [list(reversed(range(n))), list(range(n, 2*n))]
    for i in range(n):
        j = (i+1) % n
        faces.append((i, j, j+n, i+n))
    mesh(mat, [(x, y, h) for h in (z, z+thickness) for x, y in corners], faces, bevel)


def tube(mat, path, radius):
    curve = bpy.data.curves.new('Bend', 'CURVE')
    curve.dimensions = '3D'
    # Thin piping and grill wires need fewer radial vertices than hoses.
    curve.resolution_u = 3 if radius < 5 else 5
    curve.bevel_depth, curve.bevel_resolution = radius/1000, 1 if radius < 5 else 2
    curve.use_fill_caps = True
    spline = curve.splines.new('BEZIER')
    spline.bezier_points.add(len(path)-1)
    for p, xyz in zip(spline.bezier_points, path):
        p.co = tuple(v/1000 for v in xyz)
        p.handle_left_type = p.handle_right_type = 'AUTO'
    obj = bpy.data.objects.new('Bend', curve)
    m.scene.collection.objects.link(obj)
    bpy.context.view_layer.objects.active = obj
    obj.select_set(True)
    bpy.ops.object.convert(target='MESH')
    m.finish(mat)


def digits(x, y, z, text, scale):
    for j, c in enumerate(text):
        for i in {'4': '1235', '2': '02346', '0': '012456', '3': '02356', '5': '01356', '7': '025'}[c]:
            a, b = [(0, 2), (-1, 1), (1, 1), (0, 0), (-1, -1), (1, -1), (0, -2)][int(i)]
            box('Keys', (x+(3*j+a)*scale, y, z+b*scale),
                ((.23 if a else 1.88)*scale, 1, (1.85 if a else .23)*scale), 0)


def desk(kind, w, d):
    m.prefix = kind
    wood, wing = kind == 'ChillDesk', kind == 'Wing'
    if wood:
        oval('Oak', 0, -75, 725, w, 600, 25, 6, .1)
        oval('Oak', 0, 303, 725, w, 144, 25, 5, .1)
    else:
        x, y = w/2, d/2
        cut = 126 if wing else 44
        panel('Slate', [(-x, -y+cut), (cut-x, -y), (x-cut, -y), (x, cut-y),
                        (x, y-18), (x-18, y), (18-x, y), (-x, y-18)], 725, 25, 5)
        if wing:
            box('Trim', (0, y-110, 750), (w-6, 68, 1), .45)
            post('Black', (150-x, y-215, 749), (150-x, y-215, 751), 39, 39)
            for a in (-10, 0, 10):
                box('Trim', (150-x+a, y-215, 751), (4, 14, 1), .3)
        else:
            box('Black', (x-210, y-78, 750), (216, 66, 2), 1)
            for a in range(4):
                cx = x-285+a*50
                box('Trim', (cx, y-78, 751), (36, 40, 2), 1)
                for side in (-1, 1):
                    box('Black', (cx+side*7, y-78, 752), (3, 12, 1), 0)
    # Finger recess in the cable tray and the two-stage cross beam.
    for sign in (-1, 1):
        box('Trim', (sign*w*.193, 0, 693), (18, 184, 62), 2)
    box('Trim', (0, 150, 704), (w*.46, 5, 6), 1)
    if wing:
        box('Black', (0, y-73, 750), (w-58, 6, 1), 0)
        for sign in (-1, 1):
            box('Trim', (sign*780, 0, 609), (79, 52, 10), 2)
    # Under-edge diffuser and aluminium channel. I Chill has an optional task strip.
    box('Trim', (0, 80-d/2, 718), (w-430, 20, 12), 3)
    box('Light', (0, 69-d/2, 715), (w-450, 7, 7), 3)
    for i in range(7):
        box('Black', (i*39-117, 152, 685), (24, 4, 12), 1)
    box('Black', (w/2-200, 38-d/2, 709), (124, 64, 32), 5)
    box('Glass', (w/2-228, 5-d/2, 709), (52, 3, 23), 1)
    digits(w/2-236, 3-d/2, 709, '75', 2)
    # Folded lips retain the cable loom; clips wrap over the rear flange.
    box('Black', (0, 178, 669), (w-524, 48, 4), 1)
    box('Trim', (0, 200, 681), (w-524, 3, 25), 1)
    for side in (-1, 1):
        box('Trim', (side*(w/2-270), 178, 689), (12, 42, 42), 2)
    # Controller bezel, cord strain relief and fasteners on the upper shoes.
    for side in (-1, 1):
        bx = side*(w/2-(180 if wood else 120 if wing else 100))
        for by in (-253, 253):
            post('Trim', (bx, by, 681), (bx, by, 693), 13, 13)
            post('Black', (bx, by, 680), (bx, by, 683), 6, 6)
        tube('Black', [(bx, -143, 675), (bx-side*24, -162, 666),
                       (bx-side*64, -91, 674), (bx-side*90, -32, 691)], 4)
    box('Trim', (w/2-200, 7-d/2, 695), (116, 4, 3), 1)
    # Recessed motor housings with end caps, mounting bolts and thrust collars.
    for sign in (-1, 1):
        x = sign*(w/2-(180 if wood else 120 if wing else 100))
        post('Trim', (x, -41, 676), (x, -131, 676), 28, 28)
        post('Black', (x, -130, 676), (x, -145, 676), 29, 25)
        for dx in (-35, 35):
            post('Steel', (x+dx, -204, 685), (x+dx, -204, 693), 5, 5)
    span = w-360 if wood else 1560 if wing else 1600
    for a in (-66, 66):
        box('Black', (0, a, 693), (span, 44, 56), 4)
    box('Black', (0, 213, 695), (w*.49, 120, 60), 6)
    for sign in (-1, 1):
        x = sign*span/2
        box('Black', (x, 0, 708), (104, 600, 34), 4)
        for a in (-260, 260):
            post('Trim', (x, a, 684), (x, a, 693), 10, 10)
        if wing:
            tube('Black', [(x+sign*48, 0, 481), (x+sign*60, 0, 551),
                           (x+sign*55, 0, 627), (x+sign*40, 0, 687)], 7)
            # Tapered outer casing with four facets meeting at a raised spine.
            points = [(x+sign*u, v, z) for u in (-70, 55)
                      for v, z in [(-360, 0), (360, 0), (196, 488), (-196, 488)]]
            points.append((x+sign*80, 0, 231))
            faces = [(3, 2, 1, 0)]
            for i in range(4):
                j = (i+1) % 4
                faces += [(i, j, j+4, i+4), (i+4, j+4, 8)]
            mesh('Black', points, [f if sign > 0 else f[::-1] for f in faces], 4)
            for v in (-1, 1):
                tube('Trim', [(x+sign*56, v*349, 10), (x+sign*66, v*226, 96),
                              (x+sign*80, 0, 231), (x+sign*56, v*189, 478)], 2)
            box('Light', (x+sign*80, 0, 240), (14, 16, 137), 6)
            box('Trim', (x, 0, 546), (80, 50, 140), 4)
            box('Black', (x, 0, 648), (70, 42, 108), 3)
        else:
            leg = 'Putty' if wood else 'Black'
            box(leg, (x, 0, 32), (90, 660 if wood else 700, 39), 15)
            for y in (-281, 281):
                post('Black', (x, y, 0), (x, y, 16), 30, 30)
            if wood:
                post(leg, (x, 0, 44), (x, 0, 571), 40, 40)
                post('Trim', (x, 0, 562), (x, 0, 575), 41, 41)
                post('Steel', (x, 0, 567), (x, 0, 711), 34, 34)
            else:
                box('Black', (x, 0, 376), (52, 73, 655), 5)
                box('Cobalt', (x, -31, 306), (65, 72, 516), 6)
                for z in (86, 528):
                    box('Cobalt', (x, 25, z), (65, 75, 75), 5)
    # Separate the display from the memory keys.
    for i in range(4):
        box('Trim', (w/2-194+i*15, 3-d/2, 710), (11, 3, 13), 0)
        box('Keys', (w/2-194+i*15, 1-d/2, 710), (4, 1, 2), 0)
    complete((w, d, 750))


desk('ChillDesk', 1400, 750)
desk('XD', 1800, 800)
desk('Wing', 1800, 833)

m.prefix = 'Row'
for y, z in [(-625, 28), (622, 28)]:
    post('Steel', (-155, y, z), (155, y, z), 24, 24)
    for s in (-1, 1):
        post('Black', (s*133, y, z), (s*155, y, z), 28, 28)
box('Steel', (0, 0, 194), (73, 1274, 73), 6, .19)
box('Steel', (0, 607, 162), (49, 49, 282), 5)
box('Trim', (0, 407, 329), (140, 222, 80), 8, .19)
box('Pad', (0, 396, 397), (285, 224, 72), 33, .08)
for s in (-1, 1):
    x = s*91
    box('Black', (x, -529, 188), (132, 55, 275), 11, .44)
    for j in range(-4, 5):
        box('Trim', (x, -502-11*j, 200+j*23), (115, 5, 6), 1, .44)
    for side in (-1, 1):
        post('Trim', (x+side*60, -483, 122), (x+side*60, -461, 91), 9, 9)
    post('Steel', (x-67, -492, 128), (x+67, -492, 128), 12, 12)
    for a in (-38, 38):
        box('Trim', (x+a, -553, 190), (5, 8, 221), 1, .44)
    tube('Pad', [(x-53, -545, 181), (x-41, -466, 219), (x, -444, 233),
                 (x+41, -466, 219), (x+53, -545, 181)], 14)
    post('Trim', (0, -112, 128), (s*229, -112, 128), 23, 23)
    tube('Steel', [(s*217, -112, 128), (s*290, -189, 365),
                   (s*272, -159, 575), (s*228, -95, 660)], 17)
    post('Pad', (s*241, -120, 633), (s*159, 3, 761), 23, 23)
    post('Trim', (s*151, -113, 122), (s*68, 395, 235), 13, 13)
    post('Black', (s*104, 170, 184), (s*68, 398, 235), 23, 23)
    for v, z in [(-112, 128), (396, 235)]:
        post('Steel', (s*47, v, z), (s*80, v, z), 18, 18)
    for v in (346, 451):
        post('Black', (s*56, v, 328), (s*94, v, 328), 29, 29)
        post('Steel', (s*94, v, 328), (s*98, v, 328), 11, 11)
complete((620, 1320, 780))
m.export('Active', {'ChillDesk': -3, 'XD': -1, 'Wing': 1.2, 'Row': 3})


def clear_pack():
    for obj in list(m.scene.objects):
        bpy.data.objects.remove(obj, do_unlink=True)


clear_pack()
m.prefix = 'Heater'
box('Steel', (0, 7, 270), (340, 161, 540), 6)
box('Enamel', (0, -81, 270), (338, 13, 538), 5)
post('Steel', (96, 16, 535), (96, 16, 566), 30, 30)
post('Black', (96, 16, 564), (96, 16, 567), 25, 25)
for x in (-121, 64.5, 110.5):
    post('Brass' if x != 64.5 else 'Trim', (x, 8, -21), (x, 8, 1), 11, 14)
for x in (-168, 168):
    box('Steel', (x, -87, 270), (3, 2, 527), .8)
for x in (-121, 64.5, 110.5):
    post('Black', (x, 8, -22), (x, 8, -20), 8, 8)
    post('Steel', (x, 8, -7), (x, 8, 1), 17, 17)
digits(-7, -88, 206, '42', 5)
post('Keys', (0, -87, 262), (0, -88, 262), 14, 14)
post('Enamel', (0, -88, 262), (0, -89, 262), 13, 13)
for z in range(55, 178, 28):
    box('Keys', (0, -88, z), (9, 1, 3), 0)
for s in (-1, 1):
    for i in range(7):
        box('Trim', (s*169, 16, 404+i*11), (2, 79, 4), .8)
complete((340, 175, 540))

m.prefix = 'Washer'
box('Steel', (0, 20, 416), (594, 545, 718), 5)
box('Slate', (0, -271, 360), (598, 43, 554), 5)
box('Black', (0, -254, 660), (590, 15, 63), 5)
box('Trim', (0, -275, 682), (580, 33, 12), 4)
box('Slate', (0, -271, 732), (598, 43, 86), 4)
digits(-13, -293, 733, '300', 4.5)
for i in (-1, 1):
    for a in range(5):
        x = i*(65+38*a)
        box('Keys', (x, -293, 729), (15, 1, 2), 0)
        post('Keys', (x, -292, 740), (x, -293, 740), 3, 3)
    box('Black', (247*i, 30, 46), (64, 492, 92), 3)
box('Trim', (0, -212, 44), (544, 35, 88), 3)
for j in range(6):
    box('Black', (0, -230, 10+j*12), (504, 2, 5), .8)
box('Trim', (0, -292, 631), (580, 2, 5), .8)
for s in (-1, 1):
    for j in range(5):
        box('Trim', (s*277, -243, 11+j*14), (35, 18, 6), 1)
    for y in (-216, 210):
        post('Black', (s*256, y, 0), (s*256, y, 26), 29, 24)
for x in (-248, 248):
    box('Steel', (x, -280, 80), (53, 8, 6), 2)
    for i in (-14, 0, 14):
        box('Black', (x+i, -264, 54), (8, 3, 36), 1)
box('Black', (0, -292, 687), (570, 3, 4), .6)
box('Steel', (0, -292, 95), (568, 2, 3), .5)
for s in (-1, 1):
    box('Trim', (s*291, -292, 362), (3, 2, 502), .5)
# Recessed handle returns and levelling foot grilles.
for s in (-1, 1):
    box('Black', (s*285, -277, 658), (8, 27, 40), 1)
    for z in (22, 38, 54):
        box('Trim', (s*247, -269, z), (57, 6, 4), 0)
# Dark inset grip, folded steel door edges and the perforated lower plinth.
box('Trim', (0, -279, 663), (534, 12, 6), 2)
for x in (-277, 277):
    box('Steel', (x, -292, 365), (1.5, 1, 512), .4)
    for y in (-178, 172):
        for z in (243, 488):
            box('Trim', (298 if x > 0 else -298, y, z), (2, 88, 6), .7)
    for j in range(4):
        box('Black', (x*.89+j*10-15, -285, 44), (4, 4, 56), .8)
complete((598, 585, 775))

m.prefix = 'Oven'
box('Steel', (0, 32, 227), (566, 504, 438), 6)
for s in (-1, 1):
    for j in range(6):
        box('Trim', (s*283, 33+j*31, 232), (3, 15, 316), 1)
box('Black', (0, -229, 227), (595, 35, 454), 4)
box('Slate', (0, -250, 406), (595, 22, 96), 3)
box('Glass', (0, -262, 406), (136, 4, 49), 2)
digits(-23, -265, 406, '0235', 5)
for a in range(4):
    box('Keys', (-232+a*42, -262, 406), (17, 2, 5), .6)
box('Trim', (189, -262, 406), (116, 4, 63), 2)
box('Slate', (0, -249, 24), (595, 18, 47), 2)
box('Glass', (0, -248, 181), (441, 6, 190), 3)
post('Trim', (139, -251, 187), (139, -254, 187), 64, 64)
for j in range(12):
    a = j*pi/6
    post('Glass', (139+12*cos(a), -255, 187+12*sin(a)),
         (139+55*cos(a+.25), -255, 187+55*sin(a+.25)), 4, 6)
for z in (136, 188, 240):
    box('Trim', (-175, -254, z), (65, 4, 3), 1)
box('Trim', (0, -257, 126), (414, 8, 16), 3)
# Folded front edge of the baking tray, wire shelf and runners.
box('Steel', (0, -262, 133), (411, 4, 3), .8)
for s in (-1, 1):
    box('Steel', (s*206, -255, 166), (3, 3, 134), .7)
    box('Black', (s*223, -255, 182), (6, 8, 193), 1)
for x in range(-195, 196, 26):
    box('Trim', (x, -257, 107), (2, 4, 11), .5)
box('Steel', (0, -258, 102), (410, 3, 2), .5)
for s in (-1, 1):
    box('Trim', (222*s, -260, 324), (25, 35, 19), 4)
box('Steel', (0, -275, 324), (494, 18, 18), 5)
for j in range(7):
    box('Trim', (j*70-210, -250, 349), (59, 3, 4), 1)
for j in range(3):
    for s in (-1, 1):
        box('Trim', (s*208, -253, 174+j*32), (5, 6, 31), 2)
for r in (23, 45, 62):
    ring = [(139+r*cos(j*pi/16), -257, 187+r*sin(j*pi/16)) for j in range(33)]
    tube('Steel', ring, 1.35)
for z in (108, 146, 220):
    box('Steel', (-176, -256, z), (71, 4, 3), 1)
post('Steel', (139, -260, 187), (139, -255, 187), 10, 10)
box('Steel', (0, -260, 137), (395, 3, 3), 1)
# Double glazing surround and the convection fan guard inside the door.
for z in (86, 276):
    box('Black', (0, -261, z), (432, 4, 7), 1)
for s in (-1, 1):
    box('Trim', (s*217, -260, 182), (3, 4, 184), 0)
for i in range(-5, 6):
    span = (62**2-(10*i)**2)**.5
    box('Trim', (139+i*10, -259, 187), (1.8, 2, span*2), 0)
# The water drawer sits inside a recessed bezel next to the display.
box('Black', (189, -265, 406), (111, 2, 59), 1)
box('Slate', (189, -267, 406), (106, 3, 54), 1)
for i in range(4):
    x = -232+i*42
    box('Keys', (x, -263, 420), (2, 2, 7), 0)
    box('Keys', (x, -263, 420), (8, 2, 2), 0)
for i in range(-5, 6):
    span = (62**2-(10*i)**2)**.5
    box('Steel', (139, -260, 187+i*10), (span*2, 1.5, 1.6), 0)
for z in (405, 414):
    box('Keys', (-1, -267, z), (2, 1, 2), 0)
# Return the handle into the side brackets and add a stepped oven gasket.
for s in (-1, 1):
    box('Steel', (s*249, -266, 326), (18, 30, 14), 3)
    box('Trim', (s*227, -254, 182), (4, 5, 204), 1)
    box('Trim', (0, -254, 182+s*102), (454, 5, 4), 1)
for j in range(7):
    box('Black', (-222+74*j, -262, 351), (62, 3, 4), .8)
# Raised fan hub and brushed pull on the water cartridge.
post('Black', (139, -260, 187), (139, -263, 187), 13, 13)
post('Steel', (139, -263, 187), (139, -265, 187), 6, 6)
box('Black', (189, -269, 391), (78, 3, 9), 1)
box('Steel', (189, -271, 395), (81, 4, 3), 1)
complete((595, 568, 454))


def dots(mat, centers, r, horizontal=True):
    pts, faces = [], []
    for x, y, z in centers:
        i = len(pts)
        for j in range(6):
            a = -pi*j/3
            pts.append((x+r*cos(a), y+r*sin(a), z) if horizontal else (x+r*cos(a), y, z-r*sin(a)))
        faces.append(list(range(i, i+6)))
    mesh(mat, pts, faces)


m.prefix = 'Rain'
oval('Trim', 0, 0, 520, 350, 145, 44, 6, .24)
for j in range(4):
    box('Steel', (j*37-88, -73, 541), (35, 9, 19), 3, -.13)
post('Steel', (94, -62, 541), (94, -94, 541), 23, 23)
post('Trim', (0, 21, 558), (0, 21, 1330), 13, 13)
box('Trim', (0, 45, 1319), (42, 56, 44), 6)
tube('Trim', [(0, 21, 1320), (0, 21, 1592), (0, 11, 1637), (0, -31, 1650),
              (0, -375, 1650), (0, -413, 1638), (0, -424, 1590), (0, -424, 1520)], 10)
oval('Trim', 0, -424, 1496, 295, 210, 25, 5, .31)
dots('Keys', [(x, y-424, 1495) for x in range(-126, 127, 18) for y in range(-84, 85, 14)], 2.6)
post('Trim', (-33, 12, 975), (69, 12, 975), 20, 20)
post('Trim', (53, -3, 970), (53, -40, 1132), 13, 18)
post('Trim', (53, -30, 1169), (53, -50, 1169), 55, 55)
dots('Keys', [(53+r*cos(j*pi/12), -51, 1169+r*sin(j*pi/12))
              for r in (18, 28, 38, 46) for j in range(24)], 1.7, False)
tube('Trim', [(53, -3, 970), (130, -44, 619), (159, -32, 345),
              (97, -32, 268), (49, -32, 328), (49, -32, 526)], 7)
tube('Trim', [(-31, -15, 526), (-21, -22, 124), (-91, -22, 7),
              (-155, -22, 113), (-144, -22, 521)], 7)
post('Steel', (-144, -22, 401), (-144, -22, 525), 14, 15)
for x in (-75, 75):
    post('Trim', (x, 66, 541), (x, 73, 541), 29, 29)
    post('Steel', (x, 38, 541), (x, 72, 541), 21, 24)
for z in (1010, 1042, 1294, 1328, 1527):
    y = -424 if z > 1400 else 21
    post('Steel', (0, y, z), (0, y, z+7), 15, 15)
for j in range(12):
    a = j*pi/6
    box('Black', (94+17*cos(a), -94, 541+17*sin(a)), (2, 1, 2), 0)
complete((350, 600, 1660))

m.prefix = 'Bowl'
# Recess the bowl into the cutout. Nominal 180 mm depth for visualization.
box('Black', (0, -36, -177), (746, 374, 6), 3)
for s in (-1, 1):
    box('Slate', (s*370, -36, -82), (6, 374, 180), 2)
    box('Slate', (0, -36+s*184, -82), (736, 6, 180), 2)
box('Slate', (0, 196, 8), (780, 88, 14), 5)
for s in (-1, 1):
    box('Slate', (s*379, -39, 9), (22, 402, 14), 5)
    post('Steel', (s*330, 196, 14), (s*330, 196, 18), 16, 16)
box('Slate', (0, -228, 9), (760, 24, 14), 4)
for s in (-1, 1):
    box('Trim', (s*364, -32, 11), (4, 366, 4), 1)
    box('Trim', (0, -32+s*181, 11), (725, 4, 4), 1)
    box('Slate', (s*360, -32, 8), (5, 359, 5), 2)
for x in (-330, 330):
    post('Trim', (x, 196, 16), (x, 196, 18), 13, 13)
drain_start = len(m.parts)
oval('Trim', 228, 48, 6, 142, 142, 3, 1, .3)
post('Black', (228, 48, 8), (228, 48, 10), 55, 55)
post('Steel', (228, 48, 10), (228, 48, 12), 48, 48)
for j in range(20):
    a = pi*j/10
    post('Black', (228+36*cos(a), 48+36*sin(a), 11),
         (228+36*cos(a), 48+36*sin(a), 13), 3, 3)
drain = m.parts[drain_start:]
# Suspended strainer, with the perforated floor below the sliding rails.
box('Slate', (-236, -31, -85), (210, 352, 6), 2)
for s in (-1, 1):
    box('Slate', (-236+s*103, -31, -31), (5, 355, 106), 2)
    box('Slate', (-236, -31+s*175, -31), (207, 5, 106), 2)
    box('Steel', (-236+s*98, -31, 19), (2, 348, 3), .7)
for z in (-30, -42):
    box('Black', (366, 65, z), (3, 62, 6), 1)
for s in (-1, 1):
    box('Trim', (-236+s*105, -31, 23), (15, 369, 11), 4)
    box('Trim', (-236, -31+s*182, 23), (210, 16, 11), 4)
dots('Black', [(-236+x, y-31, -81) for x in range(-84, 85, 14) for y in range(-154, 155, 14)], 4)
# Flip perforations up towards the viewer.
for face in m.parts[-1].data.polygons:
    face.flip()
post('Black', (0, 196, 12), (0, 196, 142), 23, 16)
tube('Black', [(0, 196, 127), (0, 196, 270), (0, 159, 348),
               (0, 87, 370), (0, 22, 334), (0, 2, 264)], 13)
post('Black', (0, 2, 202), (0, 2, 272), 23, 15)
post('Trim', (0, 196, 70), (54, 196, 70), 16, 16)
box('Black', (54, 196, 100), (10, 14, 77), 4)
post('Trim', (0, 2, 201), (0, 2, 207), 23, 23)
post('Trim', (0, 196, 12), (0, 196, 19), 28, 28)
box('Trim', (0, -17, 235), (12, 6, 22), 3)
# Fine stainless ridges around the basket and a ribbed pull-out nozzle.
grate_start = len(m.parts)
for i in range(11):
    box('Steel', (228, 48+(i-5)*8, 14), (78, 1.4, 1.4), .3)
    box('Steel', (228+(i-5)*8, 48, 14), (1.4, 78, 1.4), .3)
for obj in drain + m.parts[grate_start:]:
    for point in obj.data.vertices:
        point.co.z -= .178
for i in range(4):
    post('Trim', (0, 2, 209+i*3), (0, 2, 210+i*3), 23, 23)
post('Steel', (54, 196, 67), (54, 196, 78), 10, 10)
bowl = m.parts[:]
complete((780, 480, 565))
for obj in bowl:
    for point in obj.data.vertices:
        point.co.z -= .18
    obj.data.update()
m.export('Fittings', {'Bowl': -2, 'Washer': -1, 'Oven': 0, 'Heater': 1, 'Rain': 2})


clear_pack()


def pillow(center, size, tilt=0, seams=False):
    """Rounded leather cushion with depressed double seams on the visible face."""
    x, y, z = center
    w, d, h = size
    pts, faces = [], []
    rings, n = (16, 40) if seams else (10, 20)

    def soft(v):
        return copysign(abs(v)**.43, v)

    for j in range(rings+1):
        lat = pi*(j/rings-.5)
        if seams:
            lat = lat*abs(lat/(pi/2))**.95
        for i in range(n):
            a = i*2*pi/n
            if seams and i >= n//2:
                # Concentrate samples along the two vertical seams.
                f = (i-3*n/4)/(n/4)
                a = 1.5*pi+copysign(abs(f)**2.4*pi/2, f)
            u, v, t = soft(cos(lat)*cos(a)), soft(cos(lat)*sin(a)), soft(sin(lat))
            if seams and v < 0:
                vertical = max(0, 1-abs(abs(u)-.35)*8)
                horizontal = max(0, 1-abs(t)*5)
                v += abs(v)*(.17*(horizontal+vertical)+.21*vertical*horizontal)
                # Soft gathers radiate from the two tuft junctions.
                v += .035*abs(v)*vertical*max(0, 1-abs(t)*2.2)*cos(32*t+9*abs(u))
                v += .022*sin(39*u+6*t)*abs(t)**5*abs(v)
            b, c = d*v/2, h*t/2
            pts.append((x+w*u/2, y+b*cos(tilt)-c*sin(tilt), z+b*sin(tilt)+c*cos(tilt)))
            if j < rings:
                p, q = j*n+i, j*n+(i+1) % n
                faces.append((p, q, q+n, p+n))
    mesh('Nappa', pts, faces)


def sofa(count, wide, extended):
    m.prefix = ('Four' if count == 4 else 'Three')+('Open' if extended else 'Closed')
    seat = (wide-740)/count
    for s in (-1, 1):
        x = s*(wide/2-179)
        for y in (-413, 400):
            post('Black', (x, y, 0), (x, y, 71), 32, 32)
        box('Nappa', (x, 0, 285), (328, 1012, 472), 85)
        pillow((x, 0, 522), (352, 988, 138))
        pillow((x-s*12, -5, 578), (385, 1020, 164), .025)
        # Front arm gusset and hand-stitched rolled edge.
        tube('Nappa', [(x+s*u, v, h) for u, v, h in
                       [(-154, -482, 541), (-111, -504, 574), (-22, -513, 588),
                        (87, -507, 583), (145, -470, 558)]], 3.2)
        tube('Nappa', [(x+s*165, -444, 558), (x+s*174, -263, 571),
                       (x+s*177, 0, 573), (x+s*173, 396, 587)], 4)
        tube('Nappa', [(x+s*164, -434, 293), (x+s*164, -161, 247),
                       (x+s*164, 315, 288)], 4)
        box('Steel', (x+s*164, -184, 419), (7, 99, 42), 3)
        box('Black', (x+s*168, -184, 419), (4, 85, 30), 2)
        # Upholstered outer arm pocket and the recessed switch cluster.
        tube('Nappa', [(x+s*165, v, 186+67*(v/395)**2)
                       for v in (-385, -261, -25, 215, 385)], 3)
        for b in (-21, 0, 21):
            box('Steel', (x+s*171, b-184, 419), (4, 11, 10), 1)
    for j in range(count):
        x = (j-(count-1)/2)*seat
        # A recessed plinth and a leather bead along the seat front.
        box('Black', (x, 56, 80), (seat-32, 744, 42), 7)
        tube('Nappa', [(x+u*seat, -498+68*u*u, 384-55*u*u)
                       for u in (-.43, -.31, 0, .31, .43)], 2.4)
        box('Pad', (x, 50, 182), (seat-4, 831, 255), 36)
        pillow((x, -164, 362), (seat, 196, 686), -pi/2, True)
        back = len(m.parts)
        box('Nappa', (x, 361, 474), (seat-6, 246, 812), 78, -.085)
        pillow((x, 211, 587), (seat, 303, 405), -.34, True)
        pillow((x, 316, 851), (seat-3, 320, 238), -.17)
        for side in (-1, 1):
            post('Trim', (x+seat*side*.32, 306, 691), (x+seat*side*.32, 295, 785), 10, 10)
        # Headrest seam and curved lumbar piping move with each outer back.
        tube('Nappa', [(x+u*seat, 163+44*u*u, 835-14*u*u)
                       for u in (-.43, -.29, 0, .29, .43)], 2.2)
        tube('Nappa', [(x+u*seat, 133+90*u*u, 703-14*u*u)
                       for u in (-.44, -.31, 0, .31, .44)], 2.7)
        # Welt follows the moving headrest. The centre seats stay upright.
        tube('Nappa', [(x+u*seat, 194-31*cos(pi*u), 762+22*u*u)
                       for u in (-.45, -.36, -.21, 0, .21, .36, .45)], 3)
        if j in (0, count-1):
            for part in m.parts[back:]:
                part.data.name += '-BackL' if j == 0 else '-BackR'
        first = len(m.parts)
        if extended and j in (0, count-1):
            for s in (-1, 1):
                post('Trim', (x+s*seat*.39, -302, 113), (x+s*seat*.39, -788, 262), 18, 18)
                post('Black', (x+s*seat*.39, -327, 258), (x+s*seat*.39, -743, 173), 14, 14)
                post('Steel', (x+s*seat*.38, -491, 169), (x+s*seat*.38, -663, 240), 10, 10)
                post('Trim', (x+s*seat*.39-17, -521, 191), (x+s*seat*.39+17, -521, 191), 20, 20)
                vx = x+s*seat*.39
                for vy, vz in ((-337, 123), (-733, 181)):
                    post('Steel', (vx-19, vy, vz), (vx+19, vy, vz), 13, 13)
                    post('Black', (vx-21, vy, vz), (vx+21, vy, vz), 7, 7)
                post('Steel', (x+s*seat*.39, -402, 149), (x+s*seat*.39, -601, 207), 12, 12)
                post('Black', (x+s*seat*.39, -388, 145), (x+s*seat*.39, -501, 178), 20, 20)
            pillow((x, -763, 321), (seat-9, 156, 538), -1.27, True)
        else:
            pillow((x, -431, 195), (seat-6, 168, 296), 0, True)
        if j in (0, count-1):
            for part in m.parts[first:]:
                part.data.name += '-Left' if j == 0 else '-Right'
    complete((wide, 1560 if extended else 1030, 970))
    for suffix in ('BackL', 'BackR', 'Left', 'Right'):
        group = [obj for obj in m.scene.objects if obj.data.name.startswith(m.prefix+'-')
                 and obj.data.name.endswith('-'+suffix)]
        verts = [v.co for obj in group for v in obj.data.vertices]
        assert verts and all(v.z >= -.0001 for v in verts)
        print('JOINT', m.prefix, suffix, len(group),
              [(round(min(v[i] for v in verts)*1000), round(max(v[i] for v in verts)*1000)) for i in range(3)])


for opened in (False, True):
    sofa(3, 3150, opened)
    sofa(4, 3400, opened)
m.export('G513', {'ThreeClosed': -5.4, 'ThreeOpen': -1.9, 'FourClosed': 1.8, 'FourOpen': 5.5})
