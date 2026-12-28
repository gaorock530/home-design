"""Vertex ambient occlusion for identity-transform Blender model parts."""
from math import cos, sin, sqrt
from mathutils import Vector
from mathutils.bvhtree import BVHTree


def bake_occlusion(objects):
    # Local contact shadows only. Room lighting and ground shadows stay dynamic.
    vertices, faces = [], []
    for obj in objects:
        offset = len(vertices)
        faces.extend([i+offset for i in p.vertices] for p in obj.data.polygons)
        vertices.extend(v.co.copy() for v in obj.data.vertices)
    tree = BVHTree.FromPolygons(vertices, faces)
    samples = []
    for i in range(64):
        r, a = sqrt((i+.5)/64), i*2.399963
        samples.append(Vector((r*cos(a), r*sin(a), sqrt(1-r*r))))
    for obj in objects:
        mesh = obj.data
        colors = mesh.color_attributes.new(name='Contact', type='BYTE_COLOR', domain='POINT')
        for v in mesh.vertices:
            rot = v.normal.to_track_quat('Z', 'Y')
            origin = v.co + v.normal*.001
            total = 0
            for direction in samples:
                distance = tree.ray_cast(origin, rot @ direction, .23)[3]
                if distance is not None:
                    total += 1-distance/.23
            value = (1-.78*total/len(samples))**2.2
            colors.data[v.index].color = (value, value, value, 1)
