"""Rebuild the P4 lounge, coffee table and dining table in Blender."""
import sys
from math import cos, sin, pi
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent))
import furniture_parts as model
from furniture_parts import post, cushion, complete, oval

model.prefix = 'Lounge'
for side in [-1, 1]:
    for end in [-1, 1]:
        post('Walnut', (side*362, end*332, 0), (side*327, end*290, 182), 19, 31)
        post('Brass', (side*362, end*332, 0), (side*359, end*328, 17), 20, 21)
    cushion('Fabric', (side*382, 0, 387), (136, 765, 470), 64)
    cushion('Cord', (side*382, -12, 570), (138, 740, 9), 4)
cushion('Walnut', (0, 0, 169), (833, 765, 84), 38)
cushion('Fabric', (0, 9, 252), (870, 770, 164), 69)
cushion('Fabric', (0, -52, 353), (653, 733, 154), 70)
cushion('Cord', (0, -52, 353), (658, 738, 7), 3)
cushion('Fabric', (0, 323, 509), (855, 162, 559), 80, -.12)
cushion('Fabric', (0, 225, 596), (655, 185, 404), 86, -.21)
cushion('Cord', (0, 83, 478), (519, 138, 143), 68, -.19)
complete((900, 835, 795))

model.prefix = 'Coffee'
oval('Walnut', 0, 0, 0, 416, 987, 37, 9)
oval('Brass', 0, 0, 37, 406, 977, 12, 4)
for y in (-273, 273):
    oval('Walnut', 0, y, 49, 322, 359, 293, 12, 1)
    for j in range(24):
        a = 2*pi*j/24
        x1, y1 = 160*cos(a), y+177*sin(a)
        post('Oak', (x1, y1, 51), (x1, y1, 341), 11, 11)
oval('Brass', 0, 0, 340, 603, 1193, 13, 5)
oval('Stone', 0, 0, 353, 625, 1215, 42, 13)
complete((625, 1215, 395))

model.prefix = 'Dining'
for y in (-465, 465):
    oval('Walnut', 0, y, 0, 633, 162, 32, 10)
    for x in (-213, 213):
        post('Oak', (x, y, 32), (x*.47, y, 714), 52, 66)
        post('Brass', (x, y, 32), (x*.986, y, 51), 54, 54)
    cushion('Walnut', (0, y, 688), (660, 126, 70), 22)
cushion('Walnut', (0, 0, 550), (74, 961, 87), 19)
oval('Walnut', 0, 0, 714, 832, 1542, 17, 6, .38)
oval('Oak', 0, 0, 731, 860, 1570, 39, 13, .38)
complete((860, 1570, 770))

model.export('Furniture', {'Coffee': 0, 'Lounge': -1.25, 'Dining': 1.25})
