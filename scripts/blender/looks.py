# Pieces that exist for one look, and the fittings asked for with it. Run: blender -b --python scripts/blender/looks.py
# `name@look` replaces `name` when that look is on (see src/render/props/kit.ts variant).
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from lib import *
Y = (-90, 0, 0); I = Matrix.Identity(4); FACES = [(0, 0, 0), (0, 180, 0), (0, 90, 0), (0, -90, 0), (90, 0, 0), (-90, 0, 0)]
# ---- ink: ballast cube, cream with vermilion rounds in alternate corners; the bob hangs behind small ports. Flat plates only.
c = Part('cube.body@ink', ao=.2, angle=20, weighted=False); c.lift = {'enamel': 1, 'graphite2': 1}; HR = .158; N = 40
def plate(z, mat, back=False):
    """square with a round hole, as one strip of quads"""
    b = bmesh.new(); I_, O_ = [], []
    for k in range(N): t = 2 * pi * (k + .5) / N; u, v = cos(t), sin(t); m = max(abs(u), abs(v)); I_.append(b.verts.new((HR * u, HR * v, z))); O_.append(b.verts.new((min(z, .4) * u / m, min(z, .4) * v / m, z)))
    cs = {}
    for k in range(N):
        l = (k + 1) % N; p, q = O_[k].co, O_[l].co; f = [I_[k], O_[k], O_[l], I_[l]]
        if abs(p.x - q.x) > 1e-6 and abs(p.y - q.y) > 1e-6: e = min(z, .4); f = [I_[k], O_[k], b.verts.new((e if p.x + q.x > 0 else -e, e if p.y + q.y > 0 else -e, z)), O_[l], I_[l]]
        b.faces.new(f[::-1] if back else f)
    c.absorb(b, mat)
for f in FACES:
    c.xf = T(rot=f); plate(.4, 'enamel'); plate(.352, 'graphite', True)
    c.ring(.150, .176, .345, .4065, 'graphite', seg=48, b=.002); c.ring(.182, .196, .394, .4045, 'signal', seg=48, b=.002)
    for sx, sy in ((1, 1), (-1, 1), (-1, -1), (1, -1)):
        w = T(rot=f) @ Vector((sx, sy, 1))
        if w.x * w.y * w.z < 0: continue
        arc = lambda r: [(sx * (.4 - r * cos(pi / 2 * i / 14)), sy * (.4 - r * sin(pi / 2 * i / 14))) for i in range(15)]
        c.prism([(sx * .4, sy * .4)] + arc(.372), .4, .4022, 'graphite2', r=0); c.prism(arc(.372) + arc(.386)[::-1], .4, .4030, 'graphite', r=0)
    for x, y, w, h in ((0, .3935, .80, .013), (0, -.3935, .80, .013), (.3935, 0, .013, .80), (-.3935, 0, .013, .80)): c.box((w, h, .006), 'graphite', at=(x, y, .4025), r=0)
c.xf = I

# ---- railings: origin on the floor in the middle, run along x
def railing(name, L, posts):
    p = Part(name, ao=.15); n = len(posts)
    p.tube([(-L / 2, 1.02, 0), (L / 2, 1.02, 0)], .026, 'brass', seg=12, smooth=1); p.tube([(-L / 2, .56, 0), (L / 2, .56, 0)], .016, 'brass', seg=8, smooth=1); p.tube([(-L / 2, .14, 0), (L / 2, .14, 0)], .016, 'brass', seg=8, smooth=1)
    for x in posts:
        p.cyl(.021, .021, .02, 1.0, 'brass', at=(x, 0, 0), rot=Y, seg=12, b=0); p.lathe([(0, 0), (.062, 0), (.062, .012), (.034, .022), (.028, .05), (0, .05)], 'brass', at=(x, 0, 0), rot=Y, seg=12)
        for y, r in ((1.02, .036), (.56, .027), (.14, .027)): p.ball(r, 'brass', at=(x, y, 0), seg=12, n=8)
        for a in range(3): p.cyl(.006, .006, .008, .017, 'steel', at=(x + .047 * cos(a * 2.094 + .5), 0, .047 * sin(a * 2.094 + .5)), rot=Y, seg=6, b=0)
railing('prop.railing', 2, (-.5, .5)); railing('prop.railing1', 1, (0,))

# ---- tidal: caged wall lantern, faces +z, origin on the wall
p = Part('prop.lantern', ao=.14); p.box((.13, .34, .02), 'brass', at=(0, 0, .010), r=.008); p.lathe([(0, .018), (.045, .018), (.040, .045), (0, .05)], 'brass', at=(0, .09, 0), seg=28, r=.004)
for y in (.14, -.14): p.cyl(.011, .011, .018, .028, 'steel', at=(0, y, 0), seg=10, b=.002)
p.tube([(0, .09, .04), (0, .17, .10), (0, .235, .16), (0, .225, .20)], .014, 'brass', seg=12); p.xf = T((0, 0, .20))
p.lathe([(0, .225), (.018, .225), (.022, .205), (.060, .185), (.098, .150), (.104, .130), (.096, .125), (0, .125)], 'brass', rot=Y, seg=36, r=.004); p.lathe([(0, -.165), (.030, -.165), (.050, -.150), (.092, -.130), (.096, -.112), (.088, -.106), (0, -.106)], 'brass', rot=Y, seg=36, r=.004); p.ball(.018, 'brass', at=(0, -.172, 0), seg=14, n=8)
for a in range(6): t = radians(60 * a + 30); u = lambda r, y: (r * cos(t), y, r * sin(t)); p.tube([u(.094, -.118), u(.104, -.04), u(.104, .05), u(.096, .130)], .0052, 'brass', seg=6)
for y in (-.035, .055): p.torus(.1045, .0048, 'brass', at=(0, y, 0), rot=Y, seg=36, n=6)
p.lathe([(0, -.106), (.062, -.106), (.080, -.06), (.084, .02), (.074, .10), (.060, .125), (0, .125)], 'lamp', rot=Y, seg=28, r=.01); p.xf = I

# ---- bureau: pendant globe, hangs from the ceiling
p = Part('prop.globe', ao=.12); p.lathe([(0, 0), (.09, 0), (.085, -.03), (.03, -.05), (0, -.05)], 'brass', rot=Y, seg=36, r=.006); p.cyl(.010, .010, -1.28, -.04, 'brass', rot=Y, seg=12, b=0)
p.lathe([(0, -1.24), (.026, -1.25), (.034, -1.29), (.115, -1.325), (.125, -1.345), (.115, -1.36), (0, -1.36)], 'brass', rot=Y, seg=40, r=.005); p.ball(.30, 'globe', at=(0, -1.635, 0), seg=48, n=28); p.lathe([(0, -1.955), (.012, -1.95), (.030, -1.93), (.034, -1.922), (0, -1.920)], 'brass', rot=Y, seg=20, r=.002)

# ---- ink: one sheet of paper, bent by the air; the game scatters many
p = Part('prop.paper.sheet', ao=0, angle=80); bm = bmesh.new(); G = {}
for side in (0, 1):
    for i in range(7):
        for j in range(5): x, z = i / 6 - .5, j / 4 - .5; G[side, i, j] = bm.verts.new((x * .42, .07 * sin(x * 4.2) + .05 * x * z * 4 - side * .0015, z * .297))
    for i in range(6):
        for j in range(4): q = [G[side, i, j], G[side, i, j + 1], G[side, i + 1, j + 1], G[side, i + 1, j]]; bm.faces.new(q if side == 0 else q[::-1])
p.absorb(bm, 'paper')
export('kit-looks.glb')
