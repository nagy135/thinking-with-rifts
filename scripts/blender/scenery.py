# Big pieces: loom machinery (act II), overgrowth (act III), drifting fragments (act IV).
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from lib import *
Y = (-90, 0, 0); rnd = random.Random(11); I = Matrix.Identity(4)
def P(n, **k): return Part('prop.' + n, **k)
def gear(n, r0, r1, w=.5):
    p = []
    for i in range(n):
        a = 2 * pi * i / n; s = 2 * pi / n
        for f, r in ((-.5, r0), (-w * .5, r0), (-w * .32, r1), (w * .32, r1), (w * .5, r0)): p.append((r * cos(a + f * s), r * sin(a + f * s)))
    return p
# ---- giant spool
c = P('spool', ao=.8)
c.xf = T(rot=Y); prof = [(.35, .24)] + [q for i in range(17) for q in ((1.02, .28 + i * .145), (1.085, .3525 + i * .145))] + [(1.02, 2.745), (.35, 2.76)]
c.lathe(prof, 'fabric', seg=72, closed=True); [c.lathe([(.2, z), (1.42, z), (1.5, z + .04), (1.5, z + .2), (1.42, z + .24), (.2, z + .24)], 'wood', seg=88, r=.03, closed=True) for z in (0, 2.76)]; [c.ring(1.485, 1.515, z + .08, z + .16, 'brass', seg=88, b=.006) for z in (0, 2.76)]; c.ring(.2, .42, 2.98, 3.06, 'brass', seg=56, b=.012); c.cyl(.2, .2, .1, 3.02, 'graphite', seg=40, b=0)
[c.lathe([(0, 2.98), (.07, 2.98), (.06, 3.03), (0, 3.04)], 'brass', at=(.9 * cos(a), .9 * sin(a), 0), seg=16, r=.008) for a in [k * pi / 4 for k in range(8)]]; c.xf = I
c.tube([(0, 2.6, 1.08), (.5, 2.55, 1.1), (1.0, 1.9, 1.25), (1.35, .8, 1.5), (1.3, .04, 1.9), (.6, .03, 2.2), (.0, .03, 2.05)], .03, 'fabric', seg=8, smooth=6)
# ---- loom: two frames, warp sheet, moving heddles, cloth beam
c = P('loom', ao=1.4)
for s in (1, -1):
    x = s * 6.6; [c.box((.5, 8.6, .55), 'graphite', at=(x, 4.3, z), r=.05, n=3) for z in (-1.9, 1.9)]; c.box((.42, .5, 4.6), 'graphite', at=(x, 8.4, 0), r=.05, n=3); c.box((.4, .4, 4.2), 'graphite', at=(x, 2.2, 0), r=.05); c.box((.8, .3, 5), 'graphite2', at=(x, .15, 0), r=.04)
    [c.box((.56, .1, .61), 'brass', at=(x, y, z), r=.015) for y in (1.0, 5.4, 8.0) for z in (-1.9, 1.9)]
    for (y, z, r, n) in ((3.3, .6, 1.25, 30), (5.5, -.35, .85, 20), (6.75, .75, .6, 14)):
        c.xf = T((x + s * .34, y, z), (0, 90, 0)); g = gear(n, r * .9, r * 1.02); c.prism(g, -.08, .08, 'brass', r=0); c.ring(r * .62, r * .74, -.1, .1, 'brassdark', seg=48, b=.01); c.cyl(r * .2, r * .2, -.16, .18, 'enamel', seg=32, b=.02); c.xf = I
def beam(y, z, r, m, L=12.6): c.cyl(r, r, -L / 2, L / 2, m, at=(0, y, z), rot=(0, 90, 0), seg=40, b=0); [c.lathe([(r * .6, -.09), (r * 1.55, -.09), (r * 1.55, .09), (r * .6, .09)], 'enamel', at=(q * L * .47, y, z), rot=(0, 90, 0), seg=48, r=.02, closed=True) for q in (1, -1)]
beam(8.2, -1.9, .42, 'fabric2'); beam(1.5, 1.95, .5, 'fabric'); beam(8.35, 1.6, .16, 'brass'); beam(2.4, 1.6, .14, 'steel'); c.box((12.8, .45, .4), 'enamel', at=(0, 8.75, 0), r=.08, n=3); c.box((9, .05, .02), 'signal', at=(0, 8.75, .205), r=.005)
for i in range(74):
    x = -5.55 + i * .152; m = 'paper' if i % 6 else 'signaldim'; b = bmesh.new(); pts = [Vector((x, 8.35, 1.44)), Vector((x, 2.4, 1.46))]
    for (p, q) in ((pts[0], pts[1]), (Vector((x, 8.62, -1.9)), Vector((x, 8.5, 1.6)))):
        d = (q - p); vs = [b.verts.new(p + o) for o in (Vector((-.014, 0, 0)), Vector((.014, 0, 0)))] + [b.verts.new(q + o) for o in (Vector((.014, 0, 0)), Vector((-.014, 0, 0)))]; f = b.faces.new(vs); g = b.faces.new([b.verts.new(v.co - Vector((0, 0, .004))) for v in vs[::-1]])
    c.absorb(b, m)
for k in (0, 1):
    h = P(f'loom.slide{k}', ao=0); z = .55 + k * .42; [h.box((11.7, .22, .16), 'enamel', at=(0, y, z), r=.03, n=2) for y in (3.7, 6.9)]; [h.box((.16, 3.4, .14), 'brass', at=(q * 5.78, 5.3, z), r=.02) for q in (1, -1)]; [h.box((.018, 3.0, .03), 'steel', at=(-5.47 + i * .304 + k * .152, 5.3, z), r=0) for i in range(37)]; h.box((3, .03, .01), 'signal', at=(0, 6.9, z + .083), r=.002)
# ---- wheel
c = P('loom_wheel', ao=.4); c.cyl(.3, .22, 0, .3, 'graphite', seg=40, b=.02); c.cyl(.6, .55, 0, .08, 'graphite2', seg=48, b=.02); [c.box((.22, 1.5, .1), 'graphite', at=(0, 0, .05), rot=(0, 0, a), r=.02) for a in (0, 60, 120)]
c = P('loom_wheel.spin', ao=.5); g = gear(48, 2.32, 2.5); b = bmesh.new(); A = [b.verts.new((x, y, .32)) for x, y in g]; n = len(g); B = [b.verts.new((x, y, .58)) for x, y in g]; C = [b.verts.new((2.02 * cos(2 * pi * (i - 2.5) / n), 2.02 * sin(2 * pi * (i - 2.5) / n), .32)) for i in range(n)]; D = [b.verts.new((v.co.x, v.co.y, .58)) for v in C]
for i in range(n): j = (i + 1) % n; b.faces.new([A[i], A[j], B[j], B[i]]); b.faces.new([B[i], B[j], D[j], D[i]]); b.faces.new([D[i], D[j], C[j], C[i]]); b.faces.new([C[i], C[j], A[j], A[i]])
bmesh.ops.recalc_face_normals(b, faces=b.faces); c.absorb(b, 'brass'); c.ring(1.94, 2.06, .35, .55, 'brassdark', seg=96, b=.01); c.ring(2.1, 2.16, .56, .6, 'enamel', seg=96, b=.01); c.lathe([(0, .3), (.42, .3), (.42, .55), (.3, .66), (0, .68)], 'enamel', seg=48, r=.03); c.ring(.43, .47, .38, .46, 'signal', seg=48, b=.01)
for a in range(6): c.xf = T(rot=(0, 0, 60 * a)); c.prism(fil([(.36, -.17), (2.0, -.1), (2.0, .1), (.36, .17)], .01, 1, True), .38, .52, 'graphite', r=.025); c.ring(.1, .16, .36, .54, 'brass', at=(1.2, 0, 0), seg=32, b=.01)
c.xf = I
# ---- shuttle and bobbin rack
c = P('shuttle', ao=.4, angle=60); b = bmesh.new(); n, S = 26, 20; rows = []
for i in range(n + 1):
    t = -1 + 2 * i / n; w = .36 * (1 - abs(t) ** 2.4) + .012; h = .3 * (1 - abs(t) ** 2.8) + .012; rows.append([b.verts.new((t * 1.5, .46 + h * sin(2 * pi * k / S) * (.85 if sin(2 * pi * k / S) > 0 else 1) + .1 * t * t, w * cos(2 * pi * k / S))) for k in range(S)])
for p, q in zip(rows, rows[1:]): [b.faces.new([p[k], p[(k + 1) % S], q[(k + 1) % S], q[k]]) for k in range(S)]
b.faces.new(rows[0]); b.faces.new(rows[-1]); bmesh.ops.recalc_face_normals(b, faces=b.faces); c.absorb(b, 'wood'); k = Part('k'); k.box((1.5, .6, .34), 'wooddark', at=(0, .72, 0), r=.12, n=4); c.cut(k)
c.cyl(.03, .03, -.76, .76, 'steel', at=(0, .56, 0), rot=(0, 90, 0), seg=16, b=0); c.lathe([(.03, -.56)] + [q for i in range(16) for q in ((.13, -.55 + i * .068), (.15, -.516 + i * .068))] + [(.03, .56)], 'signaldim', at=(0, .56, 0), rot=(0, 90, 0), seg=28, closed=True)
for s in (1, -1): c.lathe([(0, 0), (.1, 0), (.07, .12), (.02, .26), (0, .28)], 'brass', at=(s * 1.4, .55, 0), rot=(0, s * 90, 0), seg=28, r=.01); c.box((.1, .3, .7), 'graphite', at=(s * .8, .15, 0), r=.03)
c = P('bobbins', ao=.5); [c.box((.1, 3.0, .5), 'graphite', at=(s * 1.5, 1.5, .28), r=.02) for s in (1, -1)]; [c.box((3.1, .07, .55), 'enamel', at=(0, y, .28), r=.02) for y in (.1, 1.05, 2.0, 2.95)]; c.box((3, 2.9, .03), 'graphite2', at=(0, 1.5, .03), r=0)
for r in range(3):
    for i in range(6): m = rnd.choice(['fabric', 'fabric2', 'signaldim', 'paper', 'book3', 'book1']); x = -1.2 + i * .48; y = .14 + r * .95; c.lathe([(0, 0), (.19, 0), (.19, .05), (.06, .08), (.05, .7), (.12, .74), (.12, .78), (0, .78)], 'wood', at=(x, y, .3), rot=Y, seg=24, r=.01); h = rnd.uniform(.35, .58); c.lathe([(.05, .085), (.17, .1), (.165, .1 + h * .6), (.08, .1 + h), (.05, .1 + h)], m, at=(x, y, .3), rot=Y, seg=26, r=.02, closed=True)
# ---- overgrowth
G = ('leaf', 'leaf', 'leaf2', 'leaf3')
def strand(c, pts, dens, L, W, wall=None, mats=G):
    c.tube(pts, [.012] * (len(pts) - 1) + [.004], 'stem', seg=5, smooth=2); P_ = [Vector(p) for p in pts]
    for a, b in zip(P_, P_[1:]):
        for k in range(max(1, int((b - a).length * dens))):
            p = a.lerp(b, rnd.random()); an = rnd.uniform(0, 2 * pi); d = Vector((cos(an), rnd.uniform(-.7, .15), sin(an)))
            if wall: d = Vector((cos(an), rnd.uniform(-.9, .4), rnd.uniform(.15, .7)))
            c.leaf(p, d, (0, .3, 1) if wall else (0, 1, 0), L * rnd.uniform(.6, 1.2), W * rnd.uniform(.7, 1.2), rnd.choice(mats), curl=rnd.uniform(.2, .8), n=3)
c = P('vine', ao=.35, angle=85, weighted=False)
for k in range(9):
    x = (k - 4) * .16 + rnd.uniform(-.08, .08); pts = [(x * .6, .05, .03)]; y = 0; end = -rnd.uniform(1.2, 3.1)
    while y > end: y -= .3; x += rnd.uniform(-.16, .16) + (k - 4) * .02; pts.append((x, y, .03 + rnd.uniform(0, .05)))
    strand(c, pts, 15, .2, .16, True)
c = P('vines.sway', ao=.3, angle=85, weighted=False)
for k in range(11): x, z = rnd.uniform(-1.3, 1.3), rnd.uniform(-.35, .35); L = rnd.uniform(1.6, 3.9); strand(c, [(x + .05 * sin(i * 1.3 + k), -L * i / 7, z + .05 * cos(i + k)) for i in range(8)], 11, .21, .12)
c = P('vines', ao=.3, angle=85, weighted=False); [c.leaf((rnd.uniform(-1.3, 1.3), -.02, rnd.uniform(-.4, .4)), (rnd.uniform(-1, 1), -.45, rnd.uniform(-1, 1)), (0, 1, 0), .28, .17, rnd.choice(G), n=3) for _ in range(46)]
c = P('hanging_plant.sway', ao=.3, angle=80, weighted=False)
for a in range(3): c.tube([(0, -.02, 0), (.2 * cos(a * 2.094), -1.0, .2 * sin(a * 2.094))], .004, 'brass', smooth=1, seg=5)
c.lathe([(0, -1.24), (.1, -1.24), (.2, -1.1), (.215, -1.0), (.19, -1.0), (.17, -1.05), (0, -1.05)], 'terracotta', rot=Y, seg=36, r=.01); c.ring(.205, .222, -1.02, -.995, 'brass', rot=Y, seg=36, b=.003)
for k in range(9): a = k * .7 + .2; L = rnd.uniform(.5, 1.5); r = .2; strand(c, [(.08 * cos(a), -1.03, .08 * sin(a)), (r * cos(a), -.97, r * sin(a)), (1.35 * r * cos(a), -1.1, 1.35 * r * sin(a)), (1.5 * r * cos(a), -1.1 - L * .5, 1.5 * r * sin(a)), (1.45 * r * cos(a), -1.1 - L, 1.45 * r * sin(a))], 13, .11, .085)
c = P('hanging_plant', ao=0); c.lathe([(0, 0), (.05, 0), (.045, .02), (.0, .03)], 'brass', rot=(90, 0, 0), seg=24, r=.004)
c = P('fern', ao=.35, angle=85, weighted=False)
for i in range(15):
    a = i * 2.4; el = radians(rnd.uniform(38, 78)); L = rnd.uniform(.6, .95); d = Vector((cos(a) * cos(el), sin(el), sin(a) * cos(el))); pts = [d * (L * t) + Vector((0, -.55 * L * t * t, 0)) for t in [k / 6 for k in range(7)]]; c.tube(pts, .004, 'stem', seg=4, smooth=1); side = d.cross(Vector((0, 1, 0))).normalized()
    for k in range(1, 12):
        t = k / 12; p = d * (L * t) + Vector((0, -.55 * L * t * t, 0)); w = .2 * sin(pi * (t * .85 + .12))
        for s in (1, -1): c.leaf(p, side * s + d * .5 - Vector((0, .15, 0)), (0, 1, 0), w, .038, 'leaf2' if i % 3 == 0 else 'leaf', n=2, curl=.35)
c = P('bush', ao=.5, angle=85, weighted=False)
for i in range(210): a = i * 2.4; el = math.asin(rnd.uniform(.05, 1)); r = rnd.uniform(.3, .85); d = Vector((cos(a) * cos(el), sin(el), sin(a) * cos(el))); c.leaf(d * r, d + Vector((rnd.uniform(-.5, .5), -.1, rnd.uniform(-.5, .5))), (0, 1, 0), rnd.uniform(.24, .4), .16, rnd.choice(G), n=3, curl=.5)
[c.tube([(0, 0, 0), Vector((cos(k) * .25, .3, sin(k) * .25)), Vector((cos(k) * .45, .65, sin(k) * .45))], [.02, .013, .006], 'stem', seg=6) for k in range(7)]; [c.ball(.03, 'flower', at=(cos(k * 2.1) * .55, .45 + .2 * sin(k * 3), sin(k * 2.1) * .55), seg=8, n=5) for k in range(9)]
c = P('roots', ao=.2, angle=80, weighted=False)
for k in range(8):
    x = rnd.uniform(-.2, .2); pts = [(x, 0, .02)]; y = 0; n = rnd.randint(5, 9)
    for _ in range(n): y -= .3; x += rnd.uniform(-.13, .13) + (k - 3.5) * .05; pts.append((x, y, .03 + rnd.uniform(0, .05)))
    c.tube(pts, [.05 * (1 - i / (len(pts))) + .006 for i in range(len(pts))], 'wooddark', seg=7, smooth=3)
c = P('rubble', ao=.25, angle=25)
for i in range(16): a, r = rnd.uniform(0, 6.3), rnd.uniform(0, .75); s = rnd.uniform(.08, .3) * (1.1 - r * .6); c.box((s * 1.5, s * .7, s), rnd.choice(['plaster', 'plaster', 'concrete', 'terracotta']), at=(r * cos(a), s * .28, r * sin(a)), rot=(rnd.uniform(-25, 25), rnd.uniform(0, 180), rnd.uniform(-25, 25)), r=s * .08, n=1)
# ---- drifting pieces
c = P('plumbbob.sway', ao=.3); c.cyl(.012, .012, .05, 3.6, 'steel', rot=(90, 0, 0), seg=8, b=0); c.xf = T(rot=(90, 0, 0)); c.lathe([(0, 3.5), (.05, 3.5), (.06, 3.62), (.17, 3.7), (.17, 3.78), (0, 3.78)], 'brass', seg=40, r=.015); c.lathe([(0, 3.78), (.3, 3.78), (.36, 3.86), (.34, 4.0), (.12, 4.6), (0, 4.62)], 'enamel', seg=56, r=.03); c.ring(.335, .37, 3.88, 3.93, 'brass', seg=56, b=.006); c.lathe([(0, 4.55), (.135, 4.55), (.03, 4.9), (0, 5.0)], 'brass', seg=40, r=.006); c.ring(.255, .275, 4.2, 4.225, 'signal', seg=48, b=.003); c.xf = I
c = P('plumbbob', ao=0); c.lathe([(0, 0), (.16, 0), (.15, .05), (.04, .08), (0, .08)], 'brass', rot=(90, 0, 0), seg=32, r=.01)
c = P('arch', ao=.6); N = 20; o = [(-2.05, 0), (-2.05, 3)] + [(2.05 * cos(pi - pi * i / N), 3 + 2.05 * sin(pi * i / N)) for i in range(1, N)] + [(2.05, 3), (2.05, 0)]; q = [(1.45, 0), (1.45, 3)] + [(1.45 * cos(pi * i / N), 3 + 1.45 * sin(pi * i / N)) for i in range(1, N)] + [(-1.45, 3), (-1.45, 0)]
def shell(o_, q_, z0, z1, m, r): b = bmesh.new(); Q = q_[::-1]; n = len(o_); V = [[b.verts.new((x, y, z)) for x, y in p] for p, z in ((o_, z0), (o_, z1), (Q, z1), (Q, z0))]; [b.faces.new([V[k][i], V[k][i + 1], V[(k + 1) % 4][i + 1], V[(k + 1) % 4][i]]) for k in range(4) for i in range(n - 1)]; b.faces.new([V[k][0] for k in range(4)]); b.faces.new([V[k][-1] for k in range(4)]); bmesh.ops.recalc_face_normals(b, faces=b.faces); bmesh.ops.bevel(b, geom=[e for e in b.edges if e.calc_face_angle(0) > 1], offset=r, segments=3, profile=.5, affect='EDGES', clamp_overlap=True); c.absorb(b, m)
shell(o, q, -.4, .4, 'plaster', .04); k = 1.55 / 1.45; shell([(x * 1.0, y) for x, y in [(-1.62, 0), (-1.62, 3)] + [(1.62 * cos(pi - pi * i / N), 3 + 1.62 * sin(pi * i / N)) for i in range(1, N)] + [(1.62, 3), (1.62, 0)]], [(1.53, 0), (1.53, 3)] + [(1.53 * cos(pi * i / N), 3 + 1.53 * sin(pi * i / N)) for i in range(1, N)] + [(-1.53, 3), (-1.53, 0)], -.43, .43, 'brass', .012)
[c.box((.8, .18, .98), 'enamel', at=(s * 1.75, y, 0), r=.03, n=3) for s in (1, -1) for y in (.09, 2.95)]; c.prism([(-.2, 4.35), (.2, 4.35), (.27, 5.2), (-.27, 5.2)], -.48, .48, 'enamel', r=.03)
c = P('stairs_fragment', ao=.4); [c.box((2, .18, .42), 'enamel', at=(0, .5 * i + .4, -.4 * i + 1.0), r=.03, n=3) for i in range(6)]; [c.box((2.0, .5, .06), 'plaster', at=(0, .5 * i + .15, -.4 * i + 1.12), r=.02) for i in range(6)]; [c.tube([(s * .92, .25, 1.2), (s * .92, 2.8, -.85)], .07, 'graphite', smooth=1) for s in (1, -1)]
[c.tube([(.93, .5 * i + .48, -.4 * i + 1.0), (.93, .5 * i + 1.4, -.4 * i + 1.0)], .014, 'brass', smooth=1, seg=8) for i in range(5)]; c.tube([(.93, 1.4, 1.0), (.93, 3.4, -.6)], .024, 'brass', smooth=1); [c.box((rnd.uniform(.1, .3),) * 3, 'plaster', at=(rnd.uniform(-1, 1), rnd.uniform(-.4, .1), rnd.uniform(.9, 1.8)), rot=(rnd.uniform(0, 90), rnd.uniform(0, 90), 0), r=.02, n=1) for _ in range(7)]
c = P('protractor', ao=.2); M_ = 36; oo = [(2 * cos(pi * i / M_), 2 * sin(pi * i / M_)) for i in range(M_ + 1)]; ii = [(1.62 * cos(pi - pi * i / M_), 1.62 * sin(pi - pi * i / M_)) for i in range(M_ + 1)]
c.prism(oo + ii, .06, .12, 'brass', r=.008); c.box((4, .24, .06), 'brass', at=(0, -.1, .09), r=.01); c.ticks(1.84, 1.96, 91, .012, .1215, 'graphite', start=0, end=180, big=5, bigr=1.76); c.box((.014, 1.9, .012), 'signal', at=(.33, .9, .128), rot=(0, 0, -20), r=.003); c.cyl(.07, .07, .0, .16, 'enamel', seg=32, b=.01); [c.cyl(.03, .03, 0, .13, 'graphite', at=(x, -.1, 0), seg=16) for x in (-1.85, 1.85)]
export('kit-scenery.glb')
