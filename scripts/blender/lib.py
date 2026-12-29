# Modelling helpers for the Orthos kit. Coordinates are the game's own: +y up, mounted things face +z, metres.
# Every part becomes one object: bevelled, weighted normals, per-corner ambient occlusion in the colour attribute.
import bpy, bmesh, math, random, os, sys
from math import sin, cos, pi, radians
from mathutils import Vector, Matrix, Euler
from mathutils.bvhtree import BVHTree

bpy.ops.wm.read_factory_settings(use_empty=True)
ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..')
MATS = {}
def material(n):
    if n not in MATS:
        m = bpy.data.materials.new(n); MATS[n] = m
    return MATS[n]

def T(at=(0, 0, 0), rot=(0, 0, 0), scale=(1, 1, 1)):
    s = (scale,) * 3 if isinstance(scale, (int, float)) else scale
    return Matrix.Translation(at) @ Euler([radians(a) for a in rot], 'XYZ').to_matrix().to_4x4() @ Matrix.Diagonal((*s, 1))

def fil(pts, r=.01, n=3, closed=False):
    """round the corners of a 2D profile"""
    out = []; N = len(pts)
    for i, p in enumerate(pts):
        if not closed and i in (0, N - 1): out.append(tuple(p[:2])); continue
        rr = p[2] if len(p) > 2 else r
        a, b, c = Vector(pts[i - 1][:2]), Vector(p[:2]), Vector(pts[(i + 1) % N][:2])
        u, v = a - b, c - b
        if rr <= 0 or u.length < 1e-6 or v.length < 1e-6: out.append(tuple(b)); continue
        d = min(rr, u.length * .48, v.length * .48); p0, p1 = b + u.normalized() * d, b + v.normalized() * d
        for k in range(n + 1): t = k / n; q = p0 * (1 - t) ** 2 + b * 2 * t * (1 - t) + p1 * t * t; out.append((q.x, q.y))
    return out

class Part:
    all = []
    def __init__(s, name, ao=.3, angle=38, weighted=True):
        s.name, s.ao, s.angle, s.weighted = name, ao, angle, weighted; s.bm = bmesh.new(); s.mats = []; s.xf = Matrix.Identity(4); s.lift = {}; Part.all.append(s)     # lift: least occlusion value per material, for big faces whose corners all hide under trim
    def mi(s, mat):
        if mat not in s.mats: s.mats.append(mat)
        return s.mats.index(mat)
    def absorb(s, b, mat, m=None, keep=False):
        """merge a temporary bmesh"""
        b.transform(s.xf @ m if m else s.xf)
        if (s.xf @ m if m else s.xf).determinant() < 0: bmesh.ops.reverse_faces(b, faces=b.faces)
        if not keep:
            i = s.mi(mat)
            for f in b.faces: f.material_index = i
        me = bpy.data.meshes.new('t'); b.to_mesh(me); b.free(); s.bm.from_mesh(me); bpy.data.meshes.remove(me); return s
    # --- primitives
    def box(s, size, mat, at=(0, 0, 0), rot=(0, 0, 0), r=.012, n=2, taper=1):
        b = bmesh.new(); bmesh.ops.create_cube(b, size=1)
        for v in b.verts:
            v.co = Vector((v.co.x * size[0], v.co.y * size[1], v.co.z * size[2]))
            if taper != 1 and v.co.z > 0: v.co.x *= taper; v.co.y *= taper
        r = min(r, min(size) * .49)
        if r > 0: bmesh.ops.bevel(b, geom=b.edges[:], offset=r, segments=n, profile=.5, affect='EDGES', clamp_overlap=True)
        return s.absorb(b, mat, T(at, rot))
    def lathe(s, prof, mat, at=(0, 0, 0), rot=(0, 0, 0), seg=48, r=0, closed=False, scale=(1, 1, 1), arc=360):
        """profile of (radius, z); revolves about z. Open profiles are closed over the axis."""
        big = max(q[0] for q in prof) * max(scale[0], scale[1])
        seg = max(8, min(seg, int(round((24 + big * 34) / 4)) * 4)) if seg > 12 else seg
        p = fil(prof, r, 1 if r < .0045 else 2, closed) if r else [q[:2] for q in prof]
        if not closed:
            if p[0][0] > 1e-6: p = [(0, p[0][1])] + p
            if p[-1][0] > 1e-6: p = p + [(0, p[-1][1])]
        b = bmesh.new(); rings = []
        for (rad, z) in p:
            rings.append([b.verts.new((0, 0, z))] if rad < 1e-6 else [b.verts.new((rad * cos(2 * pi * k / seg), rad * sin(2 * pi * k / seg), z)) for k in range(seg)])
        M = len(rings)
        for i in range(M if closed else M - 1):
            A, B = rings[i], rings[(i + 1) % M]
            for k in range(seg):
                l = (k + 1) % seg; q = [A[k % len(A)], A[l % len(A)], B[l % len(B)], B[k % len(B)]]; u = []
                for v in q:
                    if v not in u: u.append(v)
                if len(u) > 2: b.faces.new(u)
        bmesh.ops.recalc_face_normals(b, faces=b.faces); return s.absorb(b, mat, T(at, rot, scale))
    def cyl(s, r0, r1, z0, z1, mat, at=(0, 0, 0), rot=(0, 0, 0), seg=32, b=.006):
        return s.lathe([(r0, z0), (r1, z1)], mat, at, rot, seg) if b <= 0 else s.lathe([(0, z0), (r0, z0), (r1, z1), (0, z1)], mat, at, rot, seg, r=min(b, abs(z1 - z0) * .4, max(r0, r1) * .5))
    def ring(s, ri, ro, z0, z1, mat, at=(0, 0, 0), rot=(0, 0, 0), seg=64, b=.005):
        return s.lathe([(ri, z0), (ro, z0), (ro, z1), (ri, z1)], mat, at, rot, seg, r=b, closed=True)
    def torus(s, R, r, mat, at=(0, 0, 0), rot=(0, 0, 0), seg=48, n=10):
        return s.lathe([(R + r * cos(2 * pi * k / n), r * sin(2 * pi * k / n)) for k in range(n)], mat, at, rot, seg, closed=True)
    def ball(s, r, mat, at=(0, 0, 0), scale=(1, 1, 1), rot=(0, 0, 0), seg=24, n=14):
        return s.lathe([(r * sin(pi * k / n), -r * cos(pi * k / n)) for k in range(n + 1)], mat, at, rot, seg, scale=scale)
    def prism(s, poly, z0, z1, mat, at=(0, 0, 0), rot=(0, 0, 0), r=.004, n=2, holes=()):
        """extruded 2D polygon"""
        b = bmesh.new(); vs = [b.verts.new((x, y, z0)) for x, y in poly]; f = b.faces.new(vs)
        if f.normal.z > 0 or f.calc_center_median() is None: pass
        ex = bmesh.ops.extrude_face_region(b, geom=[f]); bmesh.ops.translate(b, verts=[v for v in ex['geom'] if isinstance(v, bmesh.types.BMVert)], vec=(0, 0, z1 - z0))
        bmesh.ops.recalc_face_normals(b, faces=b.faces)
        if r > 0: bmesh.ops.bevel(b, geom=[e for e in b.edges if e.calc_face_angle(0) > .5], offset=r, segments=n, profile=.5, affect='EDGES', clamp_overlap=True)
        return s.absorb(b, mat, T(at, rot))
    def tube(s, pts, rad, mat, seg=10, closed=False, smooth=4, cap=True):
        """tube along points (Catmull-Rom), rad = number or list"""
        P = [Vector(p) for p in pts]; R = rad if isinstance(rad, (list, tuple)) else [rad] * len(P); path = []; rr = []
        N = len(P)
        if smooth > 1 and N > 2:
            for i in range(N if closed else N - 1):
                a, b_, c, d = (P[(i - 1) % N], P[i], P[(i + 1) % N], P[(i + 2) % N]) if closed else (P[max(i - 1, 0)], P[i], P[i + 1], P[min(i + 2, N - 1)])
                for k in range(smooth):
                    t = k / smooth; path.append(.5 * ((2 * b_) + (c - a) * t + (2 * a - 5 * b_ + 4 * c - d) * t * t + (3 * b_ - a - 3 * c + d) * t ** 3)); rr.append(R[i] + (R[(i + 1) % N] - R[i]) * t)
            if not closed: path.append(P[-1]); rr.append(R[-1])
        else: path, rr = P, list(R)
        b = bmesh.new(); rings = []; M = len(path); nrm = None
        for i, p in enumerate(path):
            t = ((path[(i + 1) % M] - path[i - 1]) if closed else (path[min(i + 1, M - 1)] - path[max(i - 1, 0)])).normalized()
            if nrm is None: nrm = t.orthogonal().normalized()
            nrm = (nrm - t * nrm.dot(t)).normalized(); bi = t.cross(nrm)
            rings.append([b.verts.new(p + (nrm * cos(2 * pi * k / seg) + bi * sin(2 * pi * k / seg)) * rr[i]) for k in range(seg)])
        for i in range(M if closed else M - 1):
            A, B = rings[i], rings[(i + 1) % M]
            for k in range(seg): b.faces.new([A[k], A[(k + 1) % seg], B[(k + 1) % seg], B[k]])
        if not closed and cap: b.faces.new(rings[0]); b.faces.new(rings[-1])
        bmesh.ops.recalc_face_normals(b, faces=b.faces); return s.absorb(b, mat)
    def leaf(s, at, d, up, L, W, mat, curl=.3, n=4, fold=.25):
        """curved leaf blade, two sided"""
        d = Vector(d).normalized(); u = Vector(up); u = (u - d * u.dot(d)); u = (u if u.length > 1e-3 else d.orthogonal()).normalized(); x = d.cross(u); b = bmesh.new(); rows = []; at = Vector(at)
        for i in range(n + 1):
            t = i / n; w = W * sin(pi * min(1, t * .92 + .06)) ** .8 * .5; c = at + d * (L * t) - u * (curl * L * t * t); rows.append([b.verts.new(c - x * w + u * w * fold), b.verts.new(c), b.verts.new(c + x * w + u * w * fold)])
        for a, c in zip(rows, rows[1:]):
            for k in (0, 1): b.faces.new([a[k], a[k + 1], c[k + 1], c[k]])
        g = bmesh.ops.duplicate(b, geom=b.verts[:] + b.edges[:] + b.faces[:]); fs = [f for f in g['geom'] if isinstance(f, bmesh.types.BMFace)]; bmesh.ops.reverse_faces(b, faces=fs)
        for v in {v for f in fs for v in f.verts}: v.co -= u * .0015
        return s.absorb(b, mat)
    def ticks(s, r0, r1, n, w, z, mat, h=.003, start=0, end=360, big=0, bigr=None):
        """protractor marks"""
        full = abs(end - start) >= 360
        for i in range(n):
            a = radians(start + (end - start) * i / (n if full else n - 1)); ri = (bigr if big and i % big == 0 else r0)
            m = Matrix.Rotation(a, 4, 'Z') @ T(((ri + r1) / 2, 0, z)); b = bmesh.new(); bmesh.ops.create_cube(b, size=1)
            for v in b.verts: v.co = Vector((v.co.x * (r1 - ri), v.co.y * w, v.co.z * h))
            s.absorb(b, mat, m)
        return s
    # --- booleans / organic
    def cut(s, other):
        """subtract another Part (removed from the export); its material stays on the cut faces"""
        Part.all.remove(other); a, b = s.obj('a'), other.obj('b'); m = a.modifiers.new('b', 'BOOLEAN'); m.object = b; m.operation = 'DIFFERENCE'; m.solver = 'EXACT'
        try: m.material_mode = 'TRANSFER'
        except Exception: pass
        for i in range(6):     # the exact solver now and then returns nothing (or a slot without a material); a nudge of some microns helps
            b.location = (3e-6 * i, -4e-6 * i, 5e-6 * i); bpy.context.view_layer.update(); me = bpy.data.meshes.new_from_object(a.evaluated_get(bpy.context.evaluated_depsgraph_get()))
            if len(me.polygons) and all(me.materials) and any(me.materials[p.material_index].name == s.mats[0] for p in me.polygons): break
        else: raise RuntimeError(f'boolean failed in {s.name}')
        s.mats = [x.name for x in me.materials]; s.bm.free(); s.bm = bmesh.new(); s.bm.from_mesh(me)
        bmesh.ops.remove_doubles(s.bm, verts=s.bm.verts, dist=1e-5); bpy.data.objects.remove(a); bpy.data.objects.remove(b); return s
    def add(s, other):
        Part.all.remove(other); idx = [s.mi(m) for m in other.mats]
        for f in other.bm.faces: f.material_index = idx[f.material_index]
        return s.absorb(other.bm, None, None, keep=True)
    def corners(s, size, r, keep, mat, n=4):
        """eight corner guards: the rounded box shell with its middle slabs cut away"""
        k = Part('k'); k.box((size,) * 3, mat, r=r, n=n)
        for a in range(3): t = Part('t'); d = [2, 2, 2]; d[a] = keep * 2; t.box(d, mat, r=0); k.cut(t)
        return s.add(k)
    def melt(s, other, voxel=.004, smooth=6, tris=4000):
        """union of overlapping shapes as one soft skin"""
        Part.all.remove(other); o = other.obj('m'); mat = other.mats[0]
        m = o.modifiers.new('r', 'REMESH'); m.mode = 'VOXEL'; m.voxel_size = voxel; m = o.modifiers.new('s', 'SMOOTH'); m.iterations = smooth; m.factor = .5
        dg = bpy.context.evaluated_depsgraph_get(); n = len(o.evaluated_get(dg).data.polygons) * 2; m = o.modifiers.new('d', 'DECIMATE'); m.ratio = min(1, tris / max(n, 1))
        me = bpy.data.meshes.new_from_object(o.evaluated_get(bpy.context.evaluated_depsgraph_get())); b = bmesh.new(); b.from_mesh(me); bpy.data.objects.remove(o); return s.absorb(b, mat)
    def obj(s, name):
        me = bpy.data.meshes.new(name); s.bm.to_mesh(me)
        for m in s.mats: me.materials.append(material(m))
        o = bpy.data.objects.new(name, me); bpy.context.scene.collection.objects.link(o); bpy.context.view_layer.update(); return o
    # --- finish
    def finish(s, rays=40):
        o = s.obj(s.name); me = o.data
        bm = bmesh.new(); bm.from_mesh(me); bmesh.ops.triangulate(bm, faces=[f for f in bm.faces if len(f.verts) > 4]); bm.to_mesh(me); bm.free()
        me.shade_smooth(); me.set_sharp_from_angle(angle=radians(s.angle))
        if s.weighted:
            m = o.modifiers.new('w', 'WEIGHTED_NORMAL'); m.keep_sharp = True; m.weight = 60
            me2 = bpy.data.meshes.new_from_object(o.evaluated_get(bpy.context.evaluated_depsgraph_get())); o.modifiers.clear(); o.data = me2; me = me2
        o['part'] = s.name
        ca = me.color_attributes.new('Color', 'FLOAT_COLOR', 'CORNER'); me.color_attributes.active_color = ca; me.color_attributes.render_color_index = me.color_attributes.active_color_index
        if s.ao > 0:
            tree = BVHTree.FromPolygons([v.co[:] for v in me.vertices], [p.vertices[:] for p in me.polygons]); rnd = random.Random(3); dirs = []
            for k in range(rays):
                z = 1 - (k + .5) / rays; ph = k * 2.399963; q = math.sqrt(1 - z * z); dirs.append((q * cos(ph), q * sin(ph), z))
            cache = {}; vals = [1.0] * (len(me.loops) * 4); emis = {i for i, m in enumerate(me.materials) if m.name in ('signal', 'lamp', 'lampcool')}
            for p in me.polygons:
                for li in p.loop_indices:
                    vi = me.loops[li].vertex_index; nr = me.corner_normals[li].vector; key = (vi, round(nr.x, 2), round(nr.y, 2), round(nr.z, 2)); a = cache.get(key)
                    if a is None:
                        n = Vector(nr); co = me.vertices[vi].co; c = (Vector(p.center) - co) * .04; org = co + n * (s.ao * .01 + 5e-4) + c; t = n.orthogonal().normalized(); bt = n.cross(t); occ = 0; W = 0
                        for x, y, z in dirs:
                            w = z + .15; W += w; h = tree.ray_cast(org, t * x + bt * y + n * z, s.ao)
                            if h[0] is not None: occ += w * (1 - h[3] / s.ao) ** .7
                        a = max(.12, 1 - occ / W * 1.15); cache[key] = a
                    if p.material_index in emis: a = 1
                    elif s.lift: a = max(a, s.lift.get(me.materials[p.material_index].name.split('.')[0], 0))
                    for c in range(3): vals[li * 4 + c] = a
            ca.data.foreach_set('color', vals)
        return o

# --- chamfered panels, used by the meridian kits
def oct8(w, h, c, x=0, y=0):
    """chamfered rectangle: half width, half height, chamfer"""
    return [(x + a, y + b) for a, b in ((w - c, h), (w, h - c), (w, c - h), (w - c, -h), (c - w, -h), (-w, c - h), (-w, h - c), (c - w, h))]
def gate(w, h, c, y0=0):
    """doorway outline: straight foot, chamfered head"""
    return [(-w, y0), (w, y0), (w, h - c), (w - c, h), (c - w, h), (-w, h - c)]
def ngon(r, n, a0=0): return [(r * cos(a0 + 2 * pi * k / n), r * sin(a0 + 2 * pi * k / n)) for k in range(n)]
def arcs(r0, r1, a0, a1, n=10):
    f = lambda r, k: (r * cos(radians(a0 + (a1 - a0) * k / n)), r * sin(radians(a0 + (a1 - a0) * k / n))); return [f(r1, k) for k in range(n + 1)] + [f(r0, k) for k in range(n, -1, -1)]
def loops(p, L, mat, bev=.006, n=2, closed=True, ang=.3):
    """skin between equally long outlines [(outline, z), ...]; closed = a frame, otherwise a solid with end faces"""
    b = bmesh.new(); R = [[b.verts.new((x, y, z)) for x, y in o] for o, z in L]; m = len(R[0])
    for i in range(len(R) if closed else len(R) - 1):
        A, B = R[i], R[(i + 1) % len(R)]
        for j in range(m):
            q = [A[j], A[(j + 1) % m], B[(j + 1) % m], B[j]]
            if (q[0].co - q[1].co).length > 1e-6 or (q[2].co - q[3].co).length > 1e-6: b.faces.new(q)
    if not closed: b.faces.new(R[0][::-1]); b.faces.new(R[-1])
    bmesh.ops.recalc_face_normals(b, faces=b.faces)
    if bev: bmesh.ops.bevel(b, geom=[e for e in b.edges if e.calc_face_angle(0) > ang], offset=bev, segments=n, profile=.5, affect='EDGES', clamp_overlap=True)
    return p.absorb(b, mat)
def rim(p, o, i, z0, z1, mat, bev=.006, n=2): return loops(p, [(o, z0), (o, z1), (i, z1), (i, z0)], mat, bev, n)

def export(path):
    n = 0; import time; t = time.time(); only = os.environ.get('ONLY')
    if only: Part.all[:] = [p for p in Part.all if any(p.name.startswith(o) for o in only.split(','))]; path = 'dev-' + path
    for p in Part.all: o = p.finish(); k = sum(len(f.vertices) - 2 for f in o.data.polygons); n += k; print(f'KIT {p.name:24s} {k:6d} tris')
    out = os.path.join(ROOT, '.cache', 'models', path); final = os.path.join(ROOT, 'public', 'models', path); [os.makedirs(os.path.dirname(f), exist_ok=True) for f in (out, final)]
    bpy.ops.export_scene.gltf(filepath=out, export_format='GLB', export_yup=False, export_extras=True, export_texcoords=False, export_tangents=False, export_animations=False, export_vertex_color='ACTIVE', export_all_vertex_colors=False, export_active_vertex_color_when_no_material=True)
    import subprocess; subprocess.run(['node', os.path.join(ROOT, 'scripts', 'blender', 'pack.mjs'), out, final], check=True)
    print(f'KIT total {n} tris, {os.path.getsize(out) // 1024} kB, {time.time() - t:.1f} s')
