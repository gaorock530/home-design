"""Living room and bathroom products from the supplied dimension drawings (mm)."""
from math import cos, sin, exp, pi
from pathlib import Path
import sys

sys.path.insert(0, str(Path(__file__).parent))
import furniture_parts as model
from furniture_parts import bpy, material, cushion as box, post, complete

model.segments = 2
material('Nappa', (.03, .028, .026))
material('Ceramic', (.87, .92, .98))
material('Slate', (.034, .027, .024))
material('Steel', (.08, .078, .075))


def solid(tag, rings, bevel=0, loop=False):
    n = len(rings[0])
    verts = [tuple(v/1000 for v in p) for row in rings for p in row]
    faces = []
    for i in range(0, len(verts)-n, n):
        for j in range(n):
            a, b = i+j, i+(j+1) % n
            faces.append((a, b, b+n, a+n))
    if loop:
        k = len(verts)-n
        faces.extend((k+i, k+(i+1) % n, (i+1) % n, i) for i in range(n))
    else:
        faces.extend([list(reversed(range(n))), list(range(len(verts)-n, len(verts)))])
    mesh = bpy.data.meshes.new(tag)
    mesh.from_pydata(verts, [], faces)
    obj = bpy.data.objects.new(tag, mesh)
    model.scene.collection.objects.link(obj)
    bpy.context.view_layer.objects.active = obj
    obj.select_set(True)
    model.finish(tag, bevel)


def signed(x, e):
    return (1 if x > 0 else -1)*abs(x)**e


def welt(x, y, z, w, d, lean=0):
    """Closed raised seam around the cushion equator, six vertices per section."""
    rings = []
    for j in range(6):
        a = 2*pi*j/6
        row = []
        for i in range(40):
            t = i*pi/20
            u, v = signed(cos(t), .42), signed(sin(t), .42)
            row.append((x+u*(w/2+3*cos(a)), y+v*(d/2+3*cos(a))+lean, z+3*sin(a)))
        rings.append(row)
    solid('Nappa', rings, loop=True)


def pad(x, y, z, w, d, h, lean=0, tuft=False):
    rings = []
    for j in range(-6, 7):
        t = j*pi/12.15
        r, c = cos(t)**.45, signed(sin(t), .45)
        row = []
        steps = 40 if tuft else 28
        for i in range(steps):
            a = 2*pi*i/steps
            u, v = r*signed(cos(a), .42), r*signed(sin(a), .42)
            if tuft and v < 0:
                # Distribute front vertices across the face for actual tufted dimples.
                u = r*signed(cos(a), .92)
                v = -r*max(0, 1-abs(u/r)**5)**.2
                v *= 1-.33*exp(-((abs(u)-.58)**2*32+c*c*19))-.1*exp(-45*c*c)
            row.append((x+u*w/2, y+v*d/2+c*lean, z+c*h/2))
        rings.append(row)
    solid('Nappa', rings)


def sofa(code, width, count):
    model.prefix = code
    single = count == 1
    height, depth, seat = (1000, 910, 460) if single else (920, 1090, 430)
    span = 450 if single else width-710
    arm = (width-span)/2
    pitch = span/count
    box('Steel', (0, 0, 16), (width-192, depth-162, 32), 12)
    box('Nappa', (0, 0, 155), (width-88, depth-115, 256), 47)
    box('Nappa', (0, depth/2-114, 541), (width-(220 if single else 540), 206, height-330), 80)
    if single:
        pad(0, 209, 755, 487, 314, 224, 22)
        box('Nappa', (0, -359, 173), (477, 159, 270), 38)
    for side in (-1, 1):
        x = side*(width-arm)/2
        box('Nappa', (x, 0, 248), (arm+8, depth-55, 446), 72)
        pad(x, -21, 524, arm+72, depth-37, 173)
        welt(x, -21, 524, arm+72, depth-37)
        if single:
            box('Steel', (side*435, -155, 315), (10, 132, 86), 5)
            box('Slate', (side*441, -155, 322), (8, 87, 35), 4)
            pad(x*.86, 246, 700, arm-28, 244, 528, 85)
            post('Steel', (side*403, -155, 315), (side*431, -155, 315), 50, 50)
    for i in range(count):
        x = (i-(count-1)/2)*pitch
        if single:
            pad(x, -depth/2+361, seat-88, pitch+18, 722, 183)
        else:
            for side in (-1, 1):
                pad(x+side*pitch/4, -depth/2+365, seat-84, pitch/2+5, 725, 174)
        welt(x, depth/2-178, height-116, pitch+15, 354)
        if single:
            welt(x, -depth/2+361, seat-88, pitch+18, 722)
        pad(x, depth/2-251, seat+135, pitch+13, 357, 353, 58, not single)
        pad(x, depth/2-178, height-116, pitch+15, 354, 235, 38)
        if single:
            pad(0, -depth/2+85, 155, span+33, 170, 246)
        else:
            for j in (-1, 1):
                pad(x+j*pitch/4, -depth/2+86, 163, pitch/2+6, 170, 267, 4, True)
    complete((width, depth, height))


sofa('Four', 3570, 4)
sofa('Three', 2830, 3)
sofa('Recliner', 880, 1)


def cabinet(code, w, d, drawers, tea=False):
    model.prefix = code
    start = 220 if tea else 0
    cx = start/2
    span = w-start
    box('Slate', (cx, 0, 21), (span-65, d-44, 42), 5)
    box('Walnut', (cx, 10, 185), (span-4, d-20, 318), 24)
    box('Slate', (cx, 0, 351), (span, d, 18), 8)
    # Recessed dark reveal with a narrow brass finger pull under the stone.
    box('Steel', (cx, 13-d/2, 328), (span-20, 14, 29), 3)
    for i in range(drawers):
        center = cx+span*((i+.5)/drawers-.5)
        box('Brass', (center, 5-d/2, 322), (span/drawers-21, 8, 6), 2)
        box('Oak', (center, 10-d/2, 176),
            (span/drawers-6, 20, 284), 8)
    if tea:
        box('Slate', (-w/2+110, 0, 8), (220, d-35, 16), 5)
        for y in (-117, 117):
            box('Steel', (-w/2+75, y, 190), (18, 22, 360), 4)
        box('Slate', (-w/2+200, 0, 374), (400, 300, 12), 5)
        box('Steel', (-w/2+200, 0, 366), (397, 296, 5), 2)
    complete((w, d, 380 if tea else 360))


cabinet('Low', 2000, 300, 3)
cabinet('Long', 2200, 300, 4)
cabinet('Wide', 2400, 300, 5)
cabinet('Tea', 1200, 600, 2, True)

# Flat back, rounded nose, tapered skirt, lid seams and side control.
model.prefix = 'Smartmi'


def profile(z, w, front, rear, incline=0):
    ring = []
    for i in range(48):
        a = 2*pi*i/48
        exponent = .26 if i <= 24 else .84
        y = signed(sin(a), exponent)
        ring.append((w*signed(cos(a), exponent), (rear+front)/2+y*(rear-front)/2, z+y*incline))
    return ring


solid('Ceramic', [profile(0, 153, -235, 284), profile(16, 158, -241, 286),
                  profile(300, 194, -323, 310), profile(361, 200, -337, 342),
                  profile(397, 202, -340, 346, 6)], 5)
for mat, z, h, w in [('Steel', 395, 5, 199), ('Ceramic', 400, 31, 203),
                     ('Steel', 431, 4, 199), ('Ceramic', 435, 18, 204)]:
    solid(mat, [profile(z, w, -346, 347, 9), profile(z+h, w, -346, 347, 9)], 1.5)
box('Steel', (0, 176, 457.5), (400, 3, 2), .7)
for s in (-1, 1):
    post('Steel', (193*s, 201, 418), (204*s, 201, 418), 22, 22)
    post('Ceramic', (204*s, 201, 418), (206*s, 201, 418), 17, 17)
for side in (-1, 1):
    post('Steel', (side*143, -79, 97), (side*166, -79, 97), 16, 16)
    post('Ceramic', (side*166, -79, 97), (side*168, -79, 97), 10, 10)
for x in (-133, 133):
    model.oval('Steel', x, 234, 458, 49, 16, 3, .6)
    model.oval('Slate', x, 234, 461, 43, 11, 1, .3)
complete((410, 693, 465))
model.export('SalonFine', dict(Four=0, Three=3.6, Recliner=6, Low=8, Long=10.4,
                           Wide=13, Tea=15.2, Smartmi=16.4))
