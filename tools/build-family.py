"""P17, P18 (--fine) P19 (--p19) P20 (--p20) and P21 (--p21) self-contained CAD assets, mm. Front is -Y. Run with Blender in background."""
import sys
from pathlib import Path
from math import cos, sin, pi
import bpy

sys.path.insert(0, str(Path(__file__).parent))
import furniture_parts as model
from furniture_parts import material, cushion as box, post, oval, complete

plus = '--p21' in sys.argv
detail = plus or '--p20' in sys.argv
pro = detail or '--p19' in sys.argv
fine = pro or '--fine' in sys.argv
if fine:
    bpy.context.preferences.filepaths.save_version = 0
model.segments = 2
model.sides = 16
material('Steel', (.38, .41, .44))
material('Black', (.014, .018, .022))
material('Enamel', (.84, .86, .89))
material('Mirror', (.31, .39, .41))
material('Porcelain', (.94, .92, .86))
material('Light', (1., .92, .75))
material('Birch', (.74, .55, .32))
material('Putty', (.77, .73, .67))
material('Pad', (.59, .60, .62))
for key in ['Steel', 'Enamel', 'Mirror', 'Porcelain']:
    m = model.materials[key]
    m.roughness = .04 if key == 'Mirror' else .21
    m.metallic = .91 if key in ('Steel', 'Mirror') else .05

if detail:
    for key, rough in [('Birch',.53),('Enamel',.29),('Porcelain',.16),('Pad',.74)]:
        model.materials[key].roughness = rough

model.prefix = 'Chill'
box('Black', (0, 30, 970), (895, 526, 1898), 12)
box('Steel', (0, 45, 975), (904, 504, 1900), 9)
for side in [-1, 1]:
    for y in [-217, 234]:
        post('Black', (side*390, y, 0), (side*390, y, 38), 23, 28)
    for low, high in [(34, 815), (865, 1921)]:
        box('Enamel', (side*228, -260, (high+low)/2), (449, 74, high-low), 6)
        box('Steel', (side*228, -292, 819 if low == 34 else 862), (445, 10, 6), 2)
    box('Black', (side*229, -230, 840), (420, 12, 40), 5)
if fine:
    # Recessed central finger pulls, door gaskets and inset metal badge.
    for side in (-1, 1):
        box('Black', (side*227, -251, 840), (431, 16, 39), 5)
        for z in (28, 1921):
            box('Steel', (side*349, -227, z), (83, 66, 8), 3)
        box('Black', (side*451, 122, 130), (2, 228, 61), 1)
        for z in range(107, 160, 10):
            box('Steel', (side*452, 122, z), (1, 225, 3), .4)
    bpy.ops.object.text_add(location=(.342, -.298, 1.839), rotation=(pi/2, 0, 0))
    label = bpy.context.object.data
    label.body, label.size, label.extrude, label.resolution_u = 'Haier', .031, .0004, 3
    bpy.ops.object.convert(target='MESH')
    model.finish('Steel')
else:
    box('Steel', (346, -297, 1850), (97, 2, 20), 1)
if pro:
    # Folded skins, recessed handle lips, plinth and levelling feet.
    for side in (-1, 1):
        for bottom, top in [(34,815),(865,1921)]:
            y = -296
            box('Steel',(side*5,y,(top+bottom)/2),(2,3,top-bottom-10),.8)
            box('Black',(side*449,-220,(top+bottom)/2),(5,11,top-bottom-6),1)
        for h in [813,867]:
            box('Steel',(side*228,-275,h),(432,36,5),2)
        post('Steel',(side*389,-211,3),(side*389,-211,31),26,18)
        box('Black',(side*341,58,19),(64,414,19),6)
    box('Black',(0,-200,30),(853,34,29),4)
if detail:
    # Front return on each handle and split gasket inside the shadow gap.
    for side in (-1,1):
        for z in (824,857):
            box('Black',(side*228,-276,z),(439,28,5),2)
            box('Steel',(side*228,-291,z),(435,3,3),1)
        for z,span in [(426,761),(1393,1039)]:
            box('Black',(side*3,-278,z),(4,26,span),1)
        box('Steel',(side*442,-237,842),(16,42,48),3)
        for slot in range(10):
            box('Steel',(side*(51+slot*32),-218,24),(16,3,6),1)
if plus:
    # Distinct top hinge shrouds and stepped finger wells behind the lips.
    for side in (-1,1):
        box('Enamel',(side*385,-157,1918),(121,159,14),6)
        box('Black',(side*228,-264,840),(392,12,26),6)
        box('Steel',(side*228,-273,852),(387,15,3),1)
        box('Black',(side*223,-284,32),(417,19,6),2)
        for x in (53,399):
            post('Steel',(side*x,-275,824),(side*x,-275,827),4,4)
complete((905, 594, 1925))

model.prefix = 'Daily'
box('Putty', (0, 10, 497), (904, 472, 396), 30)
for side in (-1, 1):
    box('Putty', (side*440, 10, 752), (24, 466, 128), 9)
box('Putty', (0, 224, 752), (876, 28, 128), 6)
drawers = [(-112, 658, 430, 235), (-112, 658, 685, 238), (337, 215, 557, 497)]
if fine:
    drawers = [(-112, 658, 431, 252), (-112, 658, 688, 244), (337, 215, 557, 505)]
    for side in (-1, 1):
        box('Putty', (side*439, 0, 557), (30, 477, 511), 14)
    post('Steel', (0, 194, 848), (0, 194, 859), 30, 30)
    box('Steel',(0,129,807),(51,5,21),2)
    for z in (1255, 1995):
        box('Light',(0,242,z),(860,12,8),2)
for x, w, z, h in drawers:
    box('Putty', (x, -233, z), (w, 26, h), 5)
    box('Stone', (x, -246, z+h/2-8), (w-18, 4, 6 if fine else 12), 2)
# Continuous rounded rim, recessed ceramic basin and drain, no solid slab across the opening.
rings = [(910,500,30,811,0), (910,500,30,847,0), (904,494,27,850,0),
         (580,345,52,850,-35), (570,335,47,845,-35), (535,300,50,717,-35),
         (498,265,46,704,-35), (65,65,32,700,-35)]
verts, faces = [], []
for w,d,r,z,dy in rings:
    for i,(sx,sy) in enumerate([(1,1),(-1,1),(-1,-1),(1,-1)]):
        for j in range(7):
            a = pi*(i+j/6)/2
            verts.append(((sx*(w/2-r)+r*cos(a))/1000,(dy+sy*(d/2-r)+r*sin(a))/1000,z/1000))
for i in range(len(rings)-1):
    for j in range(28):
        a,b = 28*i+j,28*i+(j+1)%28
        faces.append((a,b,b+28,a+28))
mesh = bpy.data.meshes.new('R30')
mesh.from_pydata(verts, [], faces)
obj = bpy.data.objects.new('Basin', mesh)
model.scene.collection.objects.link(obj)
bpy.context.view_layer.objects.active = obj
obj.select_set(True)
model.finish('Porcelain')
post('Steel',(0,-35,696),(0,-35,704),34,31)
post('Steel',(0,194,850),(0,194,1010),22,20)
post('Steel',(0,194,953),(0,28,953),13,13)
post('Steel',(0,28,953),(0,28,927),11,10)
post('Steel',(0,194,1005),(-86,194,1005),6,5)
box('Black',(0,127,807),(42,6,13),3)
box('Putty',(0,182,1625),(906,136,750),7)
if pro:
    # The broad middle mirror is twice the width of each wing.
    for x,w in [(-329,213),(0,440),(329,213)]:
        box('Mirror',(x,107,1625),(w,14,726),2)
    for side in (-1,1):
        box('Steel',(side*221,102,1625),(1.5,6,724),.55)
    for z in (552,807):
        box('Black',(-112,-231,z),(645,23,11),3)
        box('Putty',(-112,-242,z-7),(644,7,5),2)
    for z in (1320,1360):
        for t in (-1,1):
            box('Light',(396+t*10,98,z),(1.6,2,21),.7)
            box('Light',(396,98,z+t*10),(20,2,1.6),.7)
    post('Black',(0,28,925),(0,28,930),9,9)
    post('Steel',(0,28,925),(0,28,933),11.5,11.5)
    post('Steel',(0,-35,703),(0,-35,707),29,26)
    box('Putty',(0,183,1273),(886,124,20),4)
for x in ([] if pro else [-292,0,292]):
    box('Mirror',(x,107,1625),(289,14,726),2)
for side in [-1,1]:
    box('Light',(side*444,106,1625),(12,12,747),2)
    box('Light',(0,106,1625+side*369),(886,12,11),2)
for z in [1320,1360]:
    box('Putty' if pro else 'Light',(396,99,z),(17,2,17),2)
# Keep the mounting void under the suspended unit.
if detail:
    # Push drain with a dark sealing ring, slotted overflow and mixer collar.
    post('Black',(0,-35,704),(0,-35,706),30,30)
    post('Steel',(0,-35,706),(0,-35,711),27,24)
    for x in range(-16,17,4):
        box('Steel',(x,123,807),(1,3,10),.45)
    post('Black',(0,194,979),(0,194,983),21,21)
    post('Steel',(0,194,983),(0,194,1009),22,21)
    for side in (-1,1):
        box('Light',(side*446,101,1625),(7,4,719),1)
        box('Steel',(side*438,104,1625),(2,7,719),.7)
    box('Stone',(0,218,315),(762,40,26),3)
if plus:
    # Ceramic splash lip, tap aerator, overflow bezel and dispenser slot.
    box('Porcelain',(0,241,854),(876,15,13),6)
    post('Steel',(0,28,922),(0,28,927),11,12)
    post('Black',(0,28,921),(0,28,923),9,9)
    for z in (799,815):
        box('Steel',(0,122,z),(47,4,2),.8)
    for x in (-340,340):
        oval('Stone',x,172,1262,135,29,5,2)
    box('Enamel',(-340,172,1242),(94,3,38),1)
complete((910,500,1701))

model.prefix = 'Study'
if fine:
    # A single side profile with a curved return under the light hood.
    profile = [(325,740),(125,740),(125,1320),(121,1380),(111,1410),
               (94,1430),(70,1444),(26,1455),(4,1463),(-5,1481),(-5,1546),
               (0,1564),(16,1580),(39,1590),(296,1590),(315,1580),(325,1564)]
    for side in (-1, 1):
        vert = [(x/1000,y/1000,z/1000) for x in (side*491-9,side*491+9) for y,z in profile]
        n = len(profile)
        faces = [(i,i+n,(i+1)%n+n,(i+1)%n) for i in range(n)]
        faces.extend([list(range(n)),list(reversed(range(n,2*n)))])
        mesh = bpy.data.meshes.new('Canopy')
        mesh.from_pydata(vert, [], faces)
        obj = bpy.data.objects.new('Side', mesh)
        model.scene.collection.objects.link(obj)
        bpy.context.view_layer.objects.active = obj
        obj.select_set(True)
        model.finish('Birch', 3)
        post('Black',(side*435-30,296,32),(side*435+30,296,32),29,29)
        box('Steel',(side*435,80,437),(86,112,12),5)
    for i in range(5):
        box('Light',(277+26*i,-4,1542),(5,2,5),1)
    box('Birch',(167,214,909),(622,188,15),5)
    box('Putty',(340,99,885),(172,25,35),3)
    for x in (279,311,343,375):
        box('Black',(x,85,885),(11,4,7),1)
    box('Light',(56,300,1221),(371,7,12),3)
    box('Birch',(44,264,1137),(148,74,57),9)
    for i in range(5):
        post('Steel' if i%2 else 'Birch',(35+i*9,255,1160),(5+i*21,255,1255-i*6),4,3)
for s in [-1,1]:
    x = s*435
    box('Putty',(x,0,36),(90,650,72),32)
    box('Putty',(x,80,245),(83,108,394),10)
    box('Enamel',(x,80,532),(70,97,250),7)
    box('Birch',(s*490,0,647),(22,610,162),11)
    if not fine:
        box('Birch',(s*491,225,1119),(18,200,784),8)
        box('Birch',(s*491,160,1516),(18,330,148),9)
box('Birch',(0,234,330),(870,20,148),6)
box('Putty',(0,0,675),(947,586,89),9)
box('Black',(0,-297,700),(929,6,12),1)
for x,w in [(-350,348),(175,698)]:
    box('Birch',(x,0,727),(w,650,26),10)
box('Putty',(0,312,1160),(968,18,842),4)
box('Birch',(0,211,1326),(972,207,18),5)
box('Birch',(-314,211,1014),(336,209,16),5)
box('Birch',(-148,211,938),(16,209,393),6)
box('Birch',(-314,211,879),(336,209,16),5)
box('Birch',(-318,208,803),(309,188,118),8)
box('Black',(-318,113,826),(78,5,18),3)
box('Enamel',(0,34,1542),(985,65,47),8)
box('Light',(0,29,1520),(951,46,9),4)
box('Black',(330,0,1542),(151,6,25),3)
box('Light',(0,217,1313),(938,34,7),2)
for i in range(7):
    box('Stone' if i%2 else 'Birch',(255+i*33,218,1054 if fine else 878),(31,166,275),3)
    box('Stone',(-338,205,1351+i*20),(215,149,17),2)
if pro:
    # Narrow book spines, magnetic memo board, lamp lens and desk lip.
    box('Putty',(140,-308,747),(358,18,14),6)
    box('Enamel',(0,14,1519),(966,26,10),4)
    box('Light',(0,2,1517),(947,4,6),2)
    for side in (-1,1):
        post('Steel',(side*494,-204,666),(side*512,-204,666),12,12)
        box('Steel',(side*435,26,404),(45,3,6),1)
    for i in range(7):
        box('Putty',(-338,129,1351+i*20),(208,4,11),1)
    for row in range(3):
        for col in range(10):
            post('Stone',(-46+col*24,301,1010+row*22),(-46+col*24,304,1010+row*22),3.1,3.1)
    for i in range(3):
        box('Birch',(-307,204,904+24*i),(278-i*14,180,22),4)
        box('Putty',(-307,113,904+24*i),(268-i*14,3,14),1)
    for i in range(4):
        box('Stone',(327,205,1347+i*21),(225,164,19),3)
if detail:
    # Raised lip, lamp switches, sliding drawer guides and a hanging pencil cup.
    for i in range(5):
        post('Stone',(275+i*27,-4,1542),(275+i*27,-2,1542),3,3)
    for side in (-1,1):
        box('Steel',(side*442,-297,690),(27,10,9),2)
    box('Birch',(108,228,1047),(106,78,96),8)
    box('Stone',(108,228,1095),(96,69,4),1)
    for i in range(5):
        x=76+i*15
        tip=(x+(i-2)*12,216+i%2*18,1180+i%3*15)
        post('Birch' if i%2 else 'Stone',(x,225,1094),tip,5,5)
        post('Birch',tip,(tip[0],tip[1],tip[2]+12),5,1)
    for i in range(7):
        box('Putty',(255+i*33,134,1000),(21,4,12),1)
    box('Enamel',(297,123,903),(220,29,43),5)
    for x in (232,291,350):
        for offset in (-7,7):
            box('Black',(x+offset,107,903),(3,3,12),1)
if plus:
    # Tablet on the inclined book support, rounded bezel, ledge and pen.
    box('Steel',(105,95,874),(239,66,9),3)
    box('Black',(105,75,959),(226,11,154),5,-.21)
    box('Stone',(105,69,959),(211,3,139),1,-.21)
    box('Putty',(105,47,887),(236,13,14),4)
    post('Putty',(37,38,893),(180,38,893),4,4)
    for x in (-461,461):
        box('Steel',(x,23,343),(9,3,46),1)
        for h in range(325,366,10):
            box('Stone',(x,20,h),(7,2,2),.5)
complete((1050,650,1590))

model.prefix = 'Seat'
if fine:
    for s in (-1,1):
        for t in (-1,1):
            post('Putty',(0,0,100),(245*s,262*t,72),55,32)
            post('Steel',(246*s-19,270*t,35),(246*s+19,270*t,35),22,22)
        post('Putty',(s*98,-261,41),(s*98,-261,114),24,24)
        box('Putty',(s*98,-261,34),(76,109,18),8)
        post('Putty',(s*182,83,349),(s*182,196,600),25,18)
    oval('Putty',0,60,65,413,385,85,27)
    for i in range(-9,10):
        box('Pad',(i*15,-270,137),(6,87,3),1)
    # A bowed perimeter surrounding narrow open slots, with a flatter front
    # on each rib. Rounded rods almost touching made the entire back dark.
    loops, faces = [], []
    steps = 64
    for depth in (-8,8):
        for width, height in ((182,171),(155,143)):
            for j in range(steps):
                angle = 2*pi*j/steps
                u, v = cos(angle), sin(angle)
                x = width * (1 if u>=0 else -1)*abs(u)**.51
                z = height * (1 if v>=0 else -1)*abs(v)**.51
                y = 181 + depth + z*.07 - .0009*x*x
                loops.append((x/1000,y/1000,(719+z)/1000))
    for i in range(steps):
        j = (i+1)%steps
        for a,b in [(0,1),(1,3),(3,2),(2,0)]:
            faces.append((i+a*steps,j+a*steps,j+b*steps,i+b*steps))
    mesh = bpy.data.meshes.new('Lumbar')
    mesh.from_pydata(loops, [], faces)
    obj = bpy.data.objects.new('Frame', mesh)
    model.scene.collection.objects.link(obj)
    bpy.context.view_layer.objects.active = obj
    obj.select_set(True)
    model.finish('Putty', 4)
    for side in (-1,1):
        # Pad post pivot and seat rail.
        post('Putty',(side*173,-42,363),(side*241,-42,399),21,22)
        post('Putty',(side*217,-42,400),(side*263,-42,400),31,31)
        post('Steel',(side*263,-42,400),(side*267,-42,400),22,22)
        post('Putty',(side*100,229,650),(side*100,185,651),23,19)
else:
    oval('Putty',0,0,68,580,524,77,25)
for s in [-1,1]:
    for t in [-1,1]:
        post('Black',(246*s-18,270*t,35),(246*s+18,270*t,35),35,35)
        box('Putty',(248*s,237*t,93),(96,181,55),20)
    box('Putty',(s*242,-42,487),(34,59,200),12)
    box('Putty',(s*242,-58,585),(85,210,29),13)
    post('Putty',(s*100,154,365),(s*100,241,683),21,16)
box('Putty',(0,-275,114),(354,141,45),20)
post('Steel',(0,60,112),(0,60,371),45,39)
oval('Putty',0,-25,335,454,433,59,23)
box('Pad',(0,-25,409),(440,420,82),40)
for i in range(-7 if fine else -8,8 if fine else 9):
    x = i*21
    if fine:
        height = 304*(1-(abs(x)/165)**4)**.25
        box('Putty',(x,181-.0009*x*x,719),(17,13,height),1.6,-.07)
    else:
        box('Putty',(x,192-.0009*x*x,719),(18,28,309-abs(i)**2*.64),7,.12)
if not fine:
    for z in [574,855]:
        box('Putty',(0,196,z),(318,45,39),18)
else:
    post('Putty',(0,224,605),(0,176,566),22,21)
    post('Putty',(0,224,841),(0,190,860),18,18)
box('Putty',(0,228,719),(49,41,342),18)
if pro:
    for s in (-1,1):
        # Split wheel hubs, arm rests and tilt pivots.
        for t in (-1,1):
            post('Putty',(s*264,t*270,35),(s*269,t*270,35),24,24)
            post('Steel',(s*269,t*270,35),(s*271,t*270,35),10,10)
        oval('Pad',s*242,-58,599,79,198,9,4)
        post('Putty',(s*167,113,356),(s*222,113,356),41,41)
        post('Steel',(s*222,113,356),(s*225,113,356),29,29)
        post('Putty',(s*203,113,362),(s*237,-42,399),20,18)
        post('Putty',(s*100,233,673),(s*100,209,728),17,17)
    post('Putty',(0,60,120),(0,60,254),52,52)
    box('Putty',(0,215,228),(371,64,53),17)
    box('Putty',(0,219,719),(245,39,31),11)
if detail:
    # Footboard tread, adjustment tabs and the rim under the removable pad.
    for i in range(-11,12):
        box('Stone',(i*13,-272,137),(5,70,3),1)
    oval('Putty',0,-25,370,451,428,17,7)
    for side in (-1,1):
        box('Steel',(side*260,-65,504),(5,34,10),2)
        box('Putty',(side*167,204,98),(36,120,50),10)
        post('Stone',(side*262,-42,400),(side*268,-42,400),10,10)
    box('Putty',(74,-187,337),(119,45,19),7)
if plus:
    # Split castors with a recessed tread, shell pivots and lift collar.
    post('Putty',(0,60,240),(0,60,265),50,50)
    for side in (-1,1):
        for t in (-1,1):
            post('Stone',(side*244,t*270,35),(side*248,t*270,35),35,35)
            post('Putty',(side*271,t*270,35),(side*273,t*270,35),8,8)
        post('Steel',(side*224,113,356),(side*228,113,356),24,24)
        post('Putty',(side*228,113,356),(side*230,113,356),19,19)
        box('Stone',(side*242,-60,568),(49,142,6),2)
complete((600,680,890))
model.export('FamilyPlus' if plus else 'FamilyCraft' if detail else 'FamilyStudio' if pro else 'FamilyFine' if fine else 'Family', {'Chill':0,'Daily':1.4,'Study':2.8,'Seat':4})
