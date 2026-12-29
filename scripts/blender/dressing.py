# Set dressing for act I and technical rooms. Origin = mount point (see src/render/props/models.ts).
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from lib import *
Y = (-90, 0, 0); rnd = random.Random(7); I = Matrix.Identity(4)
def P(n, **k): return Part('prop.' + n, **k)
# ---- clock: a protractor dial, one brass bob as pendulum mark
c = P('clock', ao=.12); c.lathe([(0, 0), (.45, 0), (.45, .05), (.425, .075), (.4, .075), (.39, .045), (0, .045)], 'enamel', seg=72, r=.012); c.ring(.385, .402, .06, .08, 'brass', seg=72, b=.004); c.ticks(.335, .365, 60, .006, .046, 'graphite', big=5, bigr=.31)
for a in range(4): c.xf = T(rot=(0, 0, 90 * a)); c.box((.05, .022, .004), 'graphite', at=(.315, 0, .047), r=.002, n=1)
c.xf = I; c.cyl(.02, .02, .045, .078, 'brass', seg=24, b=.004); c.cyl(.03, .03, .045, .05, 'graphite', seg=24, b=.002); c.box((.004, .12, .003), 'brass', at=(0, -.17, .0465), r=.001, n=1); c.lathe([(0, 0), (.022, .045), (.022, .06), (0, .068)], 'signal', at=(0, -.285, .047), rot=Y, seg=20, scale=(1, .25, 1))
h = P('clock.hour', ao=0); h.prism([(-.014, -.05), (.014, -.05), (.01, .17), (0, .2), (-.01, .17)], .055, .061, 'graphite', r=.002); h = P('clock.minute', ao=0); h.prism([(-.01, -.06), (.01, -.06), (.006, .27), (0, .3), (-.006, .27)], .064, .069, 'graphite', r=.002)
# ---- pendant lamp: spun shade on a plumb line
c = P('lamp', ao=.3); c.xf = T(rot=(90, 0, 0)); c.lathe([(0, 0), (.07, 0), (.065, .03), (.02, .04), (0, .04)], 'brass', seg=32, r=.005); c.cyl(.005, .005, .03, 1.2, 'graphite', seg=8, b=0); c.lathe([(0, 1.17), (.028, 1.17), (.032, 1.25), (.05, 1.28), (0, 1.28)], 'brass', seg=32, r=.004)
c.lathe([(.045, 1.265), (.06, 1.27), (.12, 1.33), (.24, 1.43), (.33, 1.55), (.335, 1.58), (.325, 1.58), (.232, 1.445), (.115, 1.345), (.045, 1.29)], 'enamel', seg=56, closed=True); c.ring(.322, .34, 1.572, 1.588, 'brass', seg=56, b=.004); c.ball(.085, 'lamp', at=(0, 0, 1.42), seg=24); c.xf = I
c = P('walllamp', ao=.2); c.box((.12, .2, .03), 'graphite', at=(0, 0, .015), r=.012); c.tube([(0, 0, .02), (0, .01, .1), (0, .03, .14)], .014, 'brass'); c.box((.6, .055, .05), 'enamel', at=(0, .05, .15), r=.018, n=3); c.cyl(.022, .022, -.27, .27, 'lamp', at=(0, .012, .152), rot=(0, 90, 0), seg=16)
for s in (1, -1): c.lathe([(0, -.02), (.034, -.02), (.034, .02), (0, .02)], 'brass', at=(s * .285, .02, .152), rot=(0, 90, 0), seg=24, r=.005)
# ---- chair and stool: bent tube, shell seat
def legs(c, w, d, h, r=.011):
    for s in (1, -1): c.tube([(s * w * 1.12, .012, d), (s * w, h, d * .72), (s * w, h, -d * .72), (s * w * 1.12, .012, -d * 1.05)], r, 'brass', smooth=1, seg=12)
    for z in (1, -1): c.tube([(-w * 1.05, h * .45, z * d * .9), (w * 1.05, h * .45, z * d * .9)], r * .7, 'brass', smooth=1, seg=8)
    for s in (1, -1):
        for z in (d, -d * 1.05): c.cyl(.017, .015, 0, .022, 'graphite', at=(s * w * 1.12, 0, z), rot=Y, seg=12, b=.003)
c = P('chair', ao=.25, angle=50); legs(c, .19, .2, .43); c.box((.44, .44, .03), 'enamel', at=(0, .455, 0), rot=(90, 0, 0), r=.014, n=3) if False else c.box((.44, .035, .44), 'enamel', at=(0, .455, 0), r=.016, n=3); c.box((.4, .035, .39), 'fabric', at=(0, .478, 0), r=.017, n=3)
for s in (1, -1): c.tube([(s * .17, .45, -.2), (s * .17, .62, -.235), (s * .165, .86, -.275)], .011, 'brass', seg=10)
c.box((.42, .22, .03), 'enamel', at=(0, .78, -.255), rot=(-9, 0, 0), r=.014, n=3); c.box((.36, .16, .02), 'fabric', at=(0, .78, -.237), rot=(-9, 0, 0), r=.01, n=3)
c = P('stool', ao=.2); c.xf = T(rot=Y); c.lathe([(0, 0), (.21, 0), (.21, .015), (.05, .045), (.028, .1), (.028, .5), (0, .5)], 'graphite', seg=40, r=.01); c.lathe([(0, .5), (.17, .5), (.18, .53), (.17, .56), (0, .565)], 'fabric', seg=40, r=.015); c.ring(.168, .186, .505, .522, 'brass', seg=40, b=.004); c.torus(.13, .009, 'brass', at=(0, 0, .19)); c.xf = I
for a in range(3): c.xf = T(rot=(0, 120 * a, 0)); c.tube([(.02, .19, 0), (.13, .19, 0)], .007, 'brass', smooth=1, seg=8)
c.xf = I
c = P('bench', ao=.25); [c.box((1.96, .05, .13), 'wood', at=(0, .43, z), r=.014, n=3) for z in (-.15, 0, .15)]
for s in (1, -1): c.prism(fil([(-.2, 0), (-.13, 0), (-.09, .33), (.09, .33), (.13, 0), (.2, 0), (.17, .4), (-.17, .4)], .02, 2, True), -.025, .025, 'graphite', at=(s * .75, 0, 0), rot=(0, 90, 0), r=.006); c.box((.06, .015, .4), 'brass', at=(s * .75, .402, 0), r=.004)
# ---- desk with drawers, lamp, papers and a small balance
c = P('desk', ao=.4); c.box((1.8, .045, .8), 'wood', at=(0, .745, 0), r=.014, n=3); c.box((1.7, .06, .7), 'graphite', at=(0, .7, 0), r=.01)
for s in (1, -1):
    for z in (.31, -.31): c.xf = T((s * .8, 0, z), Y); c.cyl(.016, .026, .02, .69, 'enamel', seg=20); c.cyl(.017, .015, 0, .04, 'brass', seg=16)
c.xf = I; c.box((.46, .5, .66), 'enamel', at=(.5, .43, 0), r=.018, n=3)
for i in range(3): c.box((.4, .135, .02), 'enamel2', at=(.5, .59 - i * .155, .332), r=.007); c.lathe([(0, 0), (.012, 0), (.018, .018), (0, .024)], 'brass', at=(.5, .59 - i * .155, .34), seg=16, r=.003)
for i, (x, z, r) in enumerate([(-.2, .08, 8), (-.17, .06, -5), (-.24, .1, 17)]): c.box((.21, .003, .297), 'paper', at=(x, .7695 + i * .003, z), rot=(0, r, 0), r=0)
c.xf = T((-.62, .768, -.16)); c.cyl(.09, .085, 0, .02, 'graphite', rot=Y, seg=32); c.tube([(0, .015, 0), (0, .3, -.03), (.03, .42, .02), (.14, .46, .09)], .008, 'brass', seg=10); c.lathe([(.02, 0), (.085, .1), (.08, .1), (.015, .008)], 'enamel', at=(.13, .475, .085), rot=(75, 0, 35), seg=32, closed=True); c.ball(.03, 'lamp', at=(.15, .425, .1), seg=16)
c.xf = T((.45, .768, -.1)); c.box((.26, .03, .12), 'graphite', at=(0, .015, 0), r=.008); c.cyl(.008, .008, .02, .3, 'brass', rot=Y, seg=12); c.box((.3, .012, .012), 'brass', at=(0, .29, 0), rot=(0, 0, 5), r=.004)
for s in (1, -1): c.tube([(s * .14, .29 + s * .012, 0), (s * .14, .14 + s * .012, 0)], .0015, 'steel', smooth=1, seg=5); c.lathe([(0, 0), (.045, .015), (.05, .02), (0, .008)], 'brass', at=(s * .14, .13 + s * .012, 0), rot=Y, seg=24)
c.xf = I
# ---- terminal: a round-glass oscilloscope console
c = P('terminal', ao=.3); c.prism(fil([(-.28, 0), (.28, 0), (.24, .78), (.34, .86), (.2, 1.28), (-.28, 1.28)], .035, 4, True), -.36, .36, 'enamel', rot=(0, -90, 0), r=.018, n=3); c.box((.64, .06, .5), 'graphite', at=(0, .03, 0), r=.015)
c.xf = T((0, 1.075, .292), (-18.4, 0, 0)); c.cyl(.165, .165, -.02, .012, 'graphite', seg=48); c.ring(.145, .175, .0, .03, 'brass', seg=56, b=.006); c.lathe([(0, .012), (.145, .012), (.1, .024), (0, .03)], 'screen', seg=48); c.tube([(-.11, 0, .0275), (-.07, .02, .029), (-.04, .07, .0285), (-.01, -.06, .0305), (.03, .04, .0305), (.06, -.015, .029), (.11, 0, .0275)], .0024, 'signal', seg=5)
for i in range(3): c.cyl(.019, .017, 0, .024, 'brass', at=(.245, .09 - i * .085, 0), seg=20); c.ticks(.024, .03, 9, .002, .003, 'graphite', start=0, end=0) if False else None
for i in range(4): c.box((.045, .02, .012), 'signal', at=(-.255, .1 - i * .06, .004), r=.004)
c.xf = T((0, .83, .315), (-40, 0, 0)) if False else T((0, .822, .3), (-51, 0, 0)); [c.box((.034, .03, .016), 'graphite2' if (i + j) % 5 else 'brass', at=(-.22 + i * .044, -.02 + j * .038, .006), r=.005, n=1) for i in range(11) for j in range(2)]
c.xf = I; [c.box((.42, .012, .01), 'graphite', at=(0, .3 + i * .035, .262 - i * .0018), rot=(3, 0, 0), r=.003, n=1) for i in range(8)]
# ---- bookshelf
c = P('bookshelf', ao=.3); W, H, D = 1.6, 2.4, .4
for s in (1, -1): c.box((.04, H, D), 'enamel', at=(s * (W / 2 - .02), H / 2, D / 2), r=.01)
c.box((W, .05, D), 'enamel', at=(0, H - .025, D / 2), r=.01); c.box((W, .1, D - .02), 'graphite', at=(0, .05, D / 2), r=.01); c.box((W - .04, H - .06, .015), 'enamel2', at=(0, H / 2, .012), r=0)
for i in range(6):
    y = .1 + i * .375; c.box((W - .06, .028, D - .03), 'wood', at=(0, y, D / 2), r=.006); x = -.74
    if i == 5: break
    while x < .7:
        u = rnd.random()
        if u < .07: x += rnd.uniform(.12, .3); continue
        if u < .12 and x < .5: c.lathe([(0, 0), (.06, 0), (.07, .05), (.03, .14), (.02, .2), (0, .2)], rnd.choice(['brass', 'terracotta', 'enamel2']), at=(x + .08, y + .014, .2), rot=Y, seg=20, r=.008); x += .17; continue
        w, h, d = rnd.uniform(.024, .055), rnd.uniform(.2, .31), rnd.uniform(.17, .24); m = rnd.choice(['book1', 'book2', 'book3', 'book4', 'paper', 'fabric2', 'graphite2']); t = rnd.choice([0, 0, 0, 0, 7]); c.box((w, h, d), m, at=(x + w / 2 + (.02 if t else 0), y + .014 + h / 2, D - .06 - d / 2), rot=(0, 0, -t), r=.004, n=1)
        if w > .035: c.box((w + .001, .008, .002), 'brass', at=(x + w / 2, y + .014 + h * .8, D - .0595), r=0) if not t else None
        x += w + .002 + (.035 if t else 0)
# ---- plants
def soil(c, w, d, y): c.box((w, .03, d), 'soil', at=(0, y, 0), r=.012)
def bush(c, at, n, L, W, spread=60, mats=('leaf', 'leaf2', 'leaf3'), stem=True, up=.3):
    at = Vector(at)
    for i in range(n):
        a = i * 2.4 + rnd.uniform(-.3, .3); el = radians(rnd.uniform(90 - spread, 82)); d = Vector((cos(a) * cos(el), sin(el), sin(a) * cos(el))); l = L * rnd.uniform(.65, 1.1); s = l * up; b = at + d * s
        if stem: c.tube([at, at + d * s * .5 + Vector((0, .01, 0)), b], .0045, 'stem', seg=5, smooth=1)
        c.leaf(b, d, (0, 1, 0), l * (1 - up), W * rnd.uniform(.8, 1.2), rnd.choice(mats), curl=rnd.uniform(.2, .6), n=5)
def pot(c, r, h, mat='enamel', at=(0, 0, 0)): c.lathe([(0, 0), (r * .72, 0), (r, h), (r, h + .012), (r * .9, h + .012), (r * .86, h - .05), (0, h - .05)], mat, at=at, rot=Y, seg=40, r=.01); c.ring(r * .84, r * .88, h * .42, h * .47, 'brass', at=at, rot=Y, seg=40, b=.002); c.cyl(r * .87, r * .87, h - .07, h - .035, 'soil', at=at, rot=Y, seg=24, b=.01)
c = P('plant', ao=.4, angle=80, weighted=False); pot(c, .23, .36)
for k in range(5): a = k * 1.256; top = Vector((cos(a) * .12, .75 + k * .09, sin(a) * .12)); c.tube([(cos(a) * .04, .33, sin(a) * .04), (cos(a) * .07, .55, sin(a) * .05), top], [.012, .009, .006], 'stem', seg=7); bush(c, top, 7, .42, .17, 95, up=.18)
c = P('planter', ao=.4, angle=80, weighted=False); c.box((1.6, .42, .5), 'enamel', at=(0, .25, 0), r=.03, n=3); c.box((1.5, .05, .4), 'graphite', at=(0, .025, 0), r=.01); c.box((1.62, .02, .52), 'brass', at=(0, .4, 0), r=.006); soil(c, 1.5, .41, .455)
for i in range(7): x = -.66 + i * .22; bush(c, (x, .45, rnd.uniform(-.08, .08)), 9, rnd.uniform(.35, .62), .12, 62, mats=[('leaf', 'leaf2'), ('leaf3', 'leaf')][i % 2], up=.22)
for i in range(6): x = rnd.uniform(-.6, .6); h = rnd.uniform(.35, .6); c.tube([(x, .45, .05), (x + .02, .45 + h * .6, .08), (x + .04, .45 + h, .1)], .004, 'stem', seg=5); c.ball(.024, 'flower', at=(x + .04, .45 + h, .1), seg=10, n=6)
# ---- crate: instrument case
c = P('crate', ao=.25); c.box((.96, .96, .96), 'wood', at=(0, .5, 0), r=.02)
for s in (1, -1):
    for a in (0, 90):
        for y in (.06, .94): c.box((.99, .11, .025), 'wooddark', at=(0, y, s * .485) if a == 0 else (s * .485, y, 0), rot=(0, a, 0), r=.007)
        for q in (1, -1): c.box((.11, .8, .025), 'wooddark', at=(q * .44, .5, s * .485) if a == 0 else (s * .485, .5, q * .44), rot=(0, a, 0), r=.007)
        c.box((.98, .11, .02), 'wooddark', at=(0, .5, s * .483) if a == 0 else (s * .483, .5, 0), rot=(0, a, 0), r=.006); [c.cyl(.013, .013, .0, .02, 'steel', at=((x, y, s * .488) if a == 0 else (s * .488, y, x)), rot=(0, (0 if s > 0 else 180) if a == 0 else s * 90, 0), seg=8, b=0) for x in (-.44, .44) for y in (.06, .94)]
for x in (1, -1):
    for y in (.02, .98):
        for z in (1, -1): c.box((.1, .1, .1), 'brass', at=(x * .455, y + (.035 if y < .5 else -.035), z * .455), r=.012)
# ---- technical
def flange(c, y, r, x=0, z=0): c.lathe([(r * .9, -.03), (r * 1.55, -.03), (r * 1.55, .03), (r * .9, .03)], 'graphite2', at=(x, y, z), rot=Y, seg=32, r=.007, closed=True); [c.cyl(.009, .009, -.04, .04, 'brass', at=(x + r * 1.33 * cos(a), y, z + r * 1.33 * sin(a)), rot=Y, seg=8, b=0) for a in [k * pi / 3 for k in range(6)]]
def bracket(c, y, r, x, z): c.box((.06, .035, z), 'graphite', at=(x, y, z / 2), r=.006); c.ring(r * .98, r * 1.14, -.02, .02, 'brass', at=(x, y, z), rot=Y, seg=28, b=.004)
c = P('pipe', ao=.2); c.cyl(.11, .11, 0, 2, 'enamel2', at=(0, 0, .22), rot=Y, seg=28, b=0); flange(c, .03, .11, 0, .22); flange(c, 1.97, .11, 0, .22); bracket(c, 1, .11, 0, .22); c.ring(.108, .114, 1.4, 1.5, 'signaldim', at=(0, 0, .22), rot=Y, seg=28, b=.001)
c = P('pipes', ao=.2)
for i, (x, r, m, z) in enumerate([(-.42, .11, 'enamel2', .2), (-.12, .07, 'brass', .15), (.1, .07, 'graphite2', .15), (.38, .13, 'enamel', .22)]): c.cyl(r, r, 0, 2, m, at=(x, 0, z), rot=Y, seg=24, b=0); bracket(c, .5, r, x, z); bracket(c, 1.5, r, x, z); (flange(c, 1.0, r, x, z) if i % 3 == 0 else None)
c.xf = T((-.12, 1.02, .22)); c.cyl(.035, .03, 0, .08, 'graphite', seg=20); c.torus(.075, .01, 'fabric', at=(0, 0, .08), seg=32); [c.box((.15, .012, .01), 'fabric', at=(0, 0, .08), rot=(0, 0, a), r=.003) for a in (0, 60, 120)]; c.xf = I
def cat(x, s, n=9): return [(-1.5 + 3 * i / (n - 1), -s * (1 - (2 * i / (n - 1) - 1) ** 2), x) for i in range(n)]
c = P('cable', ao=0); c.tube(cat(0, .42), .022, 'rubber', smooth=3, seg=9); c.tube(cat(.05, .55), .013, 'fabric', smooth=3, seg=7); c.tube(cat(-.04, .33), .013, 'brassdark', smooth=3, seg=7); [c.box((.05, .05, .16), 'graphite', at=(x, -.01, 0), r=.01) for x in (-1.5, 1.5)]
c = P('cables', ao=.12)
for i in range(7): x = -.15 + i * .05; m = ['rubber', 'rubber', 'fabric', 'rubber', 'brassdark', 'rubber', 'enamel2'][i]; r = [.02, .016, .012, .022, .012, .017, .014][i]; c.tube([(x + rnd.uniform(-.015, .015), y, .04 + r * .3 + rnd.uniform(0, .012)) for y in (0, .33, .66, 1, 1.33, 1.66, 2)], r, m, smooth=2, seg=8)
[c.box((.42, .035, .02), 'brass', at=(0, y, .072), r=.006) for y in (.33, 1, 1.66)]; [c.box((.03, .035, .08), 'graphite', at=(s * .2, y, .04), r=.006) for y in (.33, 1, 1.66) for s in (1, -1)]
c = P('fan', ao=.35); c.lathe([(.88, 0), (1.06, 0), (1.06, .16), (1.0, .24), (.9, .24), (.88, .2)], 'graphite', seg=80, r=.02, closed=True); c.ring(.965, .99, .235, .25, 'brass', seg=80, b=.004); c.cyl(.88, .88, 0, .01, 'rubber', seg=48, b=0); c.cyl(.13, .11, .2, .27, 'enamel', seg=40, b=.015)
for i in range(3): c.torus(.32 + i * .22, .009, 'steel', at=(0, 0, .235), seg=64, n=6)
for a in range(6): c.xf = T(rot=(0, 0, 60 * a)); c.box((.8, .025, .02), 'steel', at=(.5, 0, .23), r=.006)
c.xf = I; c = P('fan.spin', ao=.15); c.cyl(.16, .16, .06, .17, 'enamel2', seg=40, b=.02)
for a in range(7):
    c.xf = T(rot=(0, 0, 360 / 7 * a)); b = bmesh.new(); rows = []
    for i in range(7): t = i / 6; r = .14 + .72 * t; w = .1 + .13 * sin(pi * min(1, t * .75 + .15)); tw = radians(38 - 20 * t); rows.append([b.verts.new((r, u * w * cos(tw) + .06 * t, .11 + u * w * sin(tw))) for u in (-1, 0, 1)])
    for p, q in zip(rows, rows[1:]): [b.faces.new([p[k], p[k + 1], q[k + 1], q[k]]) for k in (0, 1)]
    ex = bmesh.ops.extrude_face_region(b, geom=b.faces[:]); bmesh.ops.translate(b, verts=[v for v in ex['geom'] if isinstance(v, bmesh.types.BMVert)], vec=(0, 0, .012)); bmesh.ops.recalc_face_normals(b, faces=b.faces); c.absorb(b, 'enamel')
c.xf = I
c = P('vent', ao=.15); c.box((1, 1, .04), 'enamel2', at=(0, 0, .02), r=.02, n=3); c.box((.84, .84, .02), 'rubber', at=(0, 0, .036), r=.004); [c.box((.84, .075, .012), 'enamel', at=(0, -.37 + i * .0925, .058), rot=(-32, 0, 0), r=.005) for i in range(9)]; [c.cyl(.02, .02, .035, .05, 'brass', at=(x, y, 0), seg=12, b=.003) for x in (-.46, .46) for y in (-.46, .46)]
# ---- the station's pots: eight-sided black tubs that stand on a line of light (same plants)
rnd = random.Random(7); O8 = lambda r: ngon(r, 8, pi / 8)
def tub(c, o, h, i, foot):
    c.xf = T(rot=Y); c.prism(foot, 0, .035, 'graphite', r=.006, n=1); c.prism([(x * 1.02, y * 1.02) for x, y in foot], .035, .047, 'lamp', r=0); loops(c, [(o, .047), (o, h), (i, h), (i, h - .06)], 'enamel', .010, 1, closed=False); rim(c, [(x * 1.012, y * 1.012) for x, y in o], [(x * .97, y * .97) for x, y in o], h - .055, h - .040, 'brass', .002, 1); c.xf = I
c = P('plant@meridian', ao=.4, angle=30, weighted=False); tub(c, O8(.24), .36, O8(.205), O8(.19)); c.cyl(.20, .20, .29, .325, 'soil', rot=Y, seg=16, b=.01)
for k in range(5): a = k * 1.256; top = Vector((cos(a) * .12, .75 + k * .09, sin(a) * .12)); c.tube([(cos(a) * .04, .32, sin(a) * .04), (cos(a) * .07, .55, sin(a) * .05), top], [.012, .009, .006], 'stem', seg=7); bush(c, top, 7, .42, .17, 95, up=.18)
c = P('planter@meridian', ao=.4, angle=30, weighted=False); tub(c, oct8(.80, .25, .07), .46, oct8(.755, .205, .052), oct8(.72, .17, .05)); soil(c, 1.49, .39, .415)
for i in range(7): x = -.66 + i * .22; bush(c, (x, .42, rnd.uniform(-.08, .08)), 9, rnd.uniform(.35, .62), .12, 62, mats=[('leaf', 'leaf2'), ('leaf3', 'leaf')][i % 2], up=.22)
export('kit-dressing.glb')
