# Test-chamber instruments. Run: blender -b --python scripts/blender/devices.py
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from lib import *

FACES = [(0, 0, 0), (0, 180, 0), (0, 90, 0), (0, -90, 0), (90, 0, 0), (-90, 0, 0)]

# ---- weighted cube: ballast block with a gimballed plumb bob behind six portholes
c = Part('cube.body', ao=.22); c.lift = {'enamel': .82, 'graphite2': .8, 'brass': .6}; c.box((.8, .8, .8), 'enamel', r=.075, n=4)
k = Part('k'); k.ball(.345, 'graphite', seg=40, n=24); c.cut(k)
for i, r in enumerate([(0, 0, 0), (90, 0, 0), (0, 90, 0)]):
    for s in (1, -1): k = Part('k'); k.lathe([(0, s * .2), (.25, s * .2), (.25, s * .5), (0, s * .5)], 'graphite', rot=r, seg=48); c.cut(k)
for f in FACES:
    c.xf = T(rot=f)
    c.lathe([(.24, .37), (.276, .375), (.28, .403), (.27, .41), (.25, .41), (.24, .395)], 'brass', seg=56, closed=True)
    c.ticks(.292, .31, 24, .005, .4005, 'graphite', big=6, bigr=.286)
c.xf = Matrix.Identity(4)
c.corners(.816, .083, .245, 'graphite2')
for ax in range(3):
    for a in range(4):
        base = {0: T(rot=(0, 0, 0)), 1: T(rot=(0, 0, 90)), 2: T(rot=(0, 90, 0))}[ax]; c.xf = base @ T(rot=(45 + 90 * a, 0, 0))
        c.box((.44, .05, .02), 'graphite', at=(0, 0, .5315), r=.006); c.box((.40, .024, .016), 'signal', at=(0, 0, .5385), r=.006)
c.xf = Matrix.Identity(4)
b = Part('cube.bob', ao=.12); b.xf = S = T(scale=1.36)
b.lathe([(0, -.215), (.006, -.205), (.05, -.09), (.082, -.02), (.086, .02), (.07, .05), (.05, .06), (0, .06)], 'signal', rot=(-90, 0, 0), seg=32)
b.lathe([(0, .055), (.056, .055), (.056, .075), (.03, .085), (.018, .11), (.018, .13), (0, .13)], 'brass', rot=(-90, 0, 0), seg=32, r=.004).cyl(.004, .004, .12, .24, 'steel', rot=(-90, 0, 0), seg=8, b=0)
b.torus(.19, .008, 'brass', rot=(90, 0, 0), n=8); b.torus(.105, .005, 'brass', rot=(90, 0, 0), at=(0, .0, 0), n=8)
for a in range(3): b.xf = S @ T(rot=(0, 120 * a, 0)); b.cyl(.004, .004, .085, .19, 'brass', seg=8, b=0)
b.xf = Matrix.Identity(4)

# ---- lens cube: camera-like body, forward is -z
c = Part('lens.body', ao=.22); c.lift = {'enamel2': .82, 'graphite2': .8, 'brass': .6}; c.box((.8, .8, .8), 'enamel2', r=.075, n=4)
k = Part('k'); k.cyl(.285, .285, -.5, .5, 'graphite', seg=56, b=0); c.cut(k)
for r in [(90, 0, 0), (0, 90, 0)]:
    k = Part('k'); k.box((.36, .36, 1), 'graphite', rot=r, r=.09, n=4); c.cut(k)
c.lathe([(.25, -.33), (.33, -.38), (.345, -.41), (.335, -.425), (.285, -.425), (.265, -.4)], 'brass', seg=64, closed=True)   # objective
c.ring(.292, .322, -.431, -.42, 'signal', seg=64, b=.003); c.cyl(.29, .29, .33, .392, 'graphite2', seg=56, b=.01); c.ring(.235, .25, .388, .4, 'brass', seg=56, b=.003); c.cyl(.05, .05, .385, .402, 'brass', seg=28, b=.005); c.ring(.075, .09, .386, .396, 'signal', seg=36, b=.002); c.ticks(.18, .215, 36, .006, .393, 'enamel', big=9, bigr=.13)
for a in range(4):
    c.xf = T(rot=(0, 0, 90 * a))
    c.prism([(-.075, .30), (0, .375), (.075, .30), (.075, .262), (0, .337), (-.075, .262)], .4, .408, 'signal', at=(0, 0, 0), rot=(-90, 0, 0), r=.003)   # chevron, points at -z
    for s in (1, -1): c.box((.03, .014, .5), 'brass', at=(s * .245, .401, .0), r=.005)
c.xf = Matrix.Identity(4); c.corners(.812, .081, .315, 'graphite2')
g = Part('lens.prism', ao=0)
def lens(R, z, t, n=8): return [(R * sin(pi / 2 * i / n), z - t * cos(pi / 2 * i / n)) for i in range(n + 1)]
g.lathe(lens(.268, -.385, .05) + [(.268, -.36), (0, -.36)], 'glass', seg=48)
bm = bmesh.new(); bmesh.ops.create_icosphere(bm, subdivisions=1, radius=.235); bmesh.ops.scale(bm, vec=(1, 1, 1.25), verts=bm.verts); g.absorb(bm, 'glassmint')
bm = bmesh.new(); bmesh.ops.create_icosphere(bm, subdivisions=1, radius=.1); g.absorb(bm, 'signal'); g.angle = 12; g.weighted = False

# ---- floor button: a dial with a thimble-dimpled plate
c = Part('button.base', ao=.12)
c.lathe([(.655, 0), (.86, 0), (.855, .03), (.80, .062), (.665, .062), (.655, .05)], 'enamel', seg=96, r=.008, closed=True); c.ring(.655, .69, .05, .075, 'brass', seg=96, b=.006)
c.ring(.71, .735, .058, .068, 'signal', seg=96, b=.003); c.ticks(.755, .785, 72, .006, .0615, 'graphite', big=6, bigr=.745); c.cyl(.66, .66, 0, .01, 'graphite', seg=64, b=0)
for a in range(4): c.xf = T(rot=(0, 0, 45 + 90 * a)); c.box((.12, .2, .05), 'graphite2', at=(.835, 0, .025), r=.018, n=3); c.cyl(.018, .018, .045, .056, 'brass', at=(.845, .06, 0), seg=16, b=.003).cyl(.018, .018, .045, .056, 'brass', at=(.845, -.06, 0), seg=16, b=.003)
c.xf = Matrix.Identity(4)
c = Part('button.plate', ao=.08); c.lathe([(0, .02), (.64, .02), (.64, .085), (.60, .118), (.455, .118), (.445, .108), (.40, .108), (.39, .118), (0, .124)], 'enamel', seg=96, r=.008); c.ring(.402, .443, .1, .1135, 'signal', seg=96, b=.004)
for i in range(1, 6):
    for j in range(6 * i): a = 2 * pi * j / (6 * i); c.cyl(.017, .013, .119, .1265, 'graphite2', at=(i * .064 * cos(a), i * .064 * sin(a), 0), seg=10, b=0)
c.cyl(.017, .013, .119, .1265, 'graphite2', seg=10, b=0)
for a in range(3): c.xf = T(rot=(0, 0, 120 * a + 90)); c.prism([(.47, -.02), (.56, 0), (.47, .02)], .117, .121, 'graphite2', r=.001)
c.xf = Matrix.Identity(4)

# ---- pedestal: a thimble on a needle
c = Part('pedestal.base', ao=.15); c.lathe([(0, 0), (.21, 0), (.21, .02), (.19, .045), (.09, .06), (.06, .1), (.052, .4), (.052, .74), (.075, .82), (0, .82)], 'graphite', seg=48, r=.02)
c.ring(.05, .068, .15, .17, 'brass', seg=40); c.ring(.05, .062, .185, .195, 'brass', seg=40, b=.003)
c.lathe([(0, .78), (.09, .78), (.1, .8), (.128, .96), (.15, 1.0), (.152, 1.02), (.142, 1.03), (.09, 1.03), (.085, 1.0), (0, 1.0)], 'enamel', seg=56, r=.006); c.ring(.096, .108, .80, .822, 'brass', seg=48, b=.004)
for i in range(3):
    for j in range(18): a = 2 * pi * (j + .5 * (i % 2)) / 18; R = .107 + i * .0075; c.ball(.0085, 'graphite2', at=(R * cos(a), R * sin(a), .85 + i * .033), seg=8, n=6)
for a in range(3): c.xf = T(rot=(0, 0, 120 * a)); c.cyl(.014, .014, .03, .046, 'brass', at=(.165, 0, 0), seg=12, b=.003)
c.xf = Matrix.Identity(4)
c = Part('pedestal.cap', ao=.06); c.lathe([(0, .99), (.074, .99), (.074, 1.045), (.06, 1.058), (.03, 1.062), (0, 1.062)], 'enamel', seg=40, r=.006); c.ring(.034, .05, 1.055, 1.064, 'signal', seg=40, b=.002); c.cyl(.02, .02, 1.05, 1.064, 'brass', seg=20, b=.002)
c = Part('pedestal.ring', ao=0)
for i in range(30): c.xf = T(rot=(0, 0, 12 * i + 6)); c.box((.026, .0165, .008), 'signal', at=(.115, 0, 1.031), r=.003, n=1)
c.xf = Matrix.Identity(4)

# ---- laser emitter: a bobbin case with a needle nozzle
c = Part('laser.base', ao=.15); c.lathe([(0, 0), (.37, 0), (.37, .03), (.34, .06), (.27, .07), (0, .07)], 'graphite', seg=64, r=.012); c.lathe([(0, .06), (.265, .06), (.26, .12), (.2, .2), (.12, .235), (.1, .235), (0, .235)], 'enamel', seg=64, r=.015)
c.ring(.268, .285, .062, .082, 'brass', seg=64, b=.004); c.ring(.105, .125, .228, .25, 'brass', seg=48); c.lathe([(0, .2), (.075, .2), (.07, .29), (.05, .33), (.028, .33), (.026, .3), (0, .3)], 'graphite2', seg=40, r=.005)
c.ring(.03, .044, .322, .336, 'signal', seg=32, b=.003); c.cyl(.026, .026, .29, .306, 'signal', seg=24, b=.002)
for a in range(3):
    c.xf = T(rot=(0, 0, 90 + 120 * a)); c.prism([(.06, .2), (.24, .1), (.262, .115), (.262, .135), (.075, .305), (.06, .3)], -.011, .011, 'brass', rot=(90, 0, 0), r=.004); c.cyl(.016, .016, .05, .072, 'steel', at=(.31, 0, 0), seg=12, b=.003)
for a in range(3): c.xf = T(rot=(0, 0, 30 + 120 * a)); c.box((.014, .07, .012), 'signal', at=(.205, 0, .193), rot=(0, 41, 0), r=.004)
c.xf = Matrix.Identity(4)
# ---- receiver: listening dish
c = Part('receiver.base', ao=.2); c.lathe([(0, .0), (.47, 0), (.47, .05), (.45, .1), (.42, .125), (.385, .125), (.36, .1), (.22, .035), (0, .03)], 'enamel', seg=72, r=.012)
c.lathe([(.12, .032), (.23, .046), (.355, .107), (.365, .104), (.24, .03), (.12, .02)], 'graphite', seg=72, closed=True); c.ring(.372, .392, .115, .132, 'brass', seg=72, b=.004); c.ring(.408, .424, .118, .13, 'signal', seg=72, b=.003)
for a in range(12): c.xf = T(rot=(0, 0, 30 * a)); c.box((.075, .012, .008), 'signal', at=(.3, 0, .084), rot=(0, -26, 0), r=.003, n=1); c.box((.03, .02, .03), 'graphite2', at=(.462, 0, .05), r=.006)
c.xf = Matrix.Identity(4)
c = Part('receiver.core', ao=.1); c.lathe([(0, .02), (.1, .02), (.105, .06), (.06, .09), (0, .09)], 'graphite2', seg=40, r=.008); c.ball(.05, 'signal', at=(0, 0, .105), seg=28)
for a in range(5): c.xf = T(rot=(0, 0, 72 * a)); c.prism([(.055, -.03), (.13, -.05), (.215, .0), (.2, .02), (.12, .005), (.06, .02)], .07, .082, 'brass', rot=(0, -8, 0), r=.004)
c.xf = Matrix.Identity(4)
# ---- relay: free-standing gimbal the beam passes through
c = Part('relay.base', ao=.12); c.lathe([(.31, -.03), (.345, -.03), (.36, 0), (.345, .03), (.31, .03), (.3, 0)], 'enamel', seg=72, r=.008, closed=True); c.ring(.296, .305, -.012, .012, 'signal', seg=72, b=.002); c.ticks(.318, .34, 48, .003, .0305, 'graphite', big=4, bigr=.313)
for s in (1, -1): c.cyl(.03, .024, s * .33, s * .4, 'brass', rot=(90, 0, 0), seg=20) if s > 0 else c.cyl(.024, .03, -.4, -.33, 'brass', rot=(90, 0, 0), seg=20)
c = Part('relay.core', ao=.1); c.torus(.235, .012, 'brass', rot=(0, 90, 0)); c.torus(.17, .009, 'steel', rot=(90, 0, 0)); bm = bmesh.new(); bmesh.ops.create_icosphere(bm, subdivisions=2, radius=.085); c.absorb(bm, 'signal')
c.cyl(.006, .006, -.235, .235, 'brass', rot=(90, 0, 0), seg=8, b=0).cyl(.006, .006, -.17, .17, 'steel', rot=(0, 90, 0), seg=8, b=0)
c = Part('relay.stem', ao=0); c.cyl(.028, .028, 0, 1, 'graphite', rot=(90, 0, 0), seg=24, b=0)
c = Part('relay.foot', ao=.12); c.lathe([(0, 0), (.24, 0), (.24, .02), (.21, .04), (.07, .06), (.045, .12), (.04, .16), (0, .16)], 'enamel', rot=(-90, 0, 0), seg=48, r=.012); c.ring(.036, .052, .15, .172, 'brass', rot=(-90, 0, 0), seg=32)
# ---- bridge emitter: a weaver's reed between two bobbins
c = Part('bridge.base', ao=.12); c.box((1.62, .2, .1), 'graphite', at=(0, 0, .05), r=.02, n=3)
for s in (1, -1): c.box((1.5, .085, .2), 'enamel', at=(0, s * .082, .1), r=.03, n=3); c.box((1.44, .012, .012), 'brass', at=(0, s * .036, .196), r=.004)
c.box((1.4, .045, .16), 'graphite2', at=(0, 0, .08), r=.004); c.box((1.4, .022, .02), 'signal', at=(0, 0, .165), r=.005)
for i in range(29): c.box((.006, .044, .03), 'brass', at=(-.686 + i * .049, 0, .168), r=.0015, n=1)
for s in (1, -1):
    c.xf = T((s * .8, 0, .11)); c.lathe([(0, -.15), (.085, -.15), (.085, -.125), (.05, -.11), (.05, .11), (.085, .125), (.085, .15), (0, .15)], 'brass', rot=(90, 0, 0), seg=40, r=.007)
    for i in range(9): c.torus(.055, .0105, 'signal', at=(0, -.088 + i * .022, 0), rot=(90, 0, 0), seg=28, n=6)
c.xf = Matrix.Identity(4)
# ---- funnel emitter: 2 m ring frame
c = Part('funnel.base', ao=.2); c.ring(1.0, 1.3, 0, .1, 'graphite', seg=96, b=.02); c.ring(1.0, 1.04, .08, .2, 'brass', seg=96, b=.01); c.ring(1.055, 1.085, .09, .175, 'signal', seg=96, b=.006)
for a in range(12):
    c.xf = T(rot=(0, 0, 30 * a + 15)); n = 6; w = 12.4; poly = [(1.11 * cos(radians(-w + 2 * w * i / n)), 1.11 * sin(radians(-w + 2 * w * i / n))) for i in range(n + 1)] + [(1.33 * cos(radians(w - 2 * w * i / n)), 1.33 * sin(radians(w - 2 * w * i / n))) for i in range(n + 1)]
    c.prism(poly, .03, .19, 'enamel', r=.022, n=3); c.xf = T(rot=(0, 0, 30 * a)); c.box((.2, .05, .12), 'graphite2', at=(1.22, 0, .09), r=.015); c.cyl(.016, .016, .14, .158, 'brass', at=(1.22, 0, 0), seg=12, b=.003)
c.xf = Matrix.Identity(4); c.cyl(1.02, 1.02, 0, .012, 'graphite', seg=72, b=0)
c = Part('funnel.rotor', ao=.15); c.lathe([(0, .01), (.17, .01), (.17, .06), (.11, .1), (.04, .15), (0, .16)], 'enamel', seg=48, r=.01); c.ring(.172, .19, .02, .05, 'signal', seg=48, b=.004); c.ring(.93, .965, .03, .06, 'graphite2', seg=96, b=.006); c.ring(.55, .57, .035, .055, 'brass', seg=72, b=.004)
for a in range(7):
    c.xf = T(rot=(0, 0, 360 / 7 * a)); pts = [(.16 + .78 * t, .22 * sin(pi * t) * (1 - .3 * t)) for t in [i / 9 for i in range(10)]]; up = [(x, y + .035 * (1 - .75 * i / 9)) for i, (x, y) in enumerate(pts)]; dn = [(x, y - .035 * (1 - .75 * i / 9)) for i, (x, y) in enumerate(pts)]
    c.prism(up + dn[::-1], .035, .055, 'brass', r=.005); 
c.xf = Matrix.Identity(4)
# ---- launch pad
c = Part('pad.base', ao=.15); c.box((1.6, 1.6, .07), 'graphite', at=(0, 0, .035), r=.03, n=3)
for s in (1, -1): c.box((.15, 1.5, .09), 'enamel', at=(s * .72, 0, .05), r=.028, n=3); c.box((.02, 1.2, .012), 'signal', at=(s * .72, 0, .097), r=.004)
c.box((1.25, .15, .06), 'enamel', at=(0, -.71, .05), r=.022, n=3); c.cyl(.045, .045, -.62, .62, 'brass', at=(0, .68, .09), rot=(0, 90, 0), seg=24)
for s in (1, -1): c.box((.07, .14, .11), 'graphite2', at=(s * .6, .69, .075), r=.02); c.cyl(.028, .028, 0, .22, 'steel', at=(s * .3, .05, .075), rot=(90, 0, 0), seg=16)
c.box((1.1, .9, .01), 'graphite2', at=(0, -.05, .071), r=.003)
c = Part('pad.tongue', ao=.1); c.box((1.14, 1.22, .045), 'enamel', at=(0, -.61, .02), r=.02, n=3); c.box((1.0, 1.04, .01), 'graphite2', at=(0, -.62, .0405), r=.004)
for i in range(3): y = -1.0 + i * .3; c.prism([(-.3, y), (0, y + .22), (.3, y), (.3, y - .075), (0, y + .145), (-.3, y - .075)], .043, .052, 'signal', r=.003)
for s in (1, -1): c.cyl(.022, .022, .038, .05, 'brass', at=(s * .45, -.15, 0), seg=16, b=.003).cyl(.022, .022, .038, .05, 'brass', at=(s * .45, -1.08, 0), seg=16, b=.003)
# ---- curtain posts (unit length, stretched along y)
c = Part('post.mid', ao=0); poly = fil([(-.07, -.055), (.07, -.055), (.07, .055), (-.07, .055)], .02, 3, True)
bm = bmesh.new(); vs = [[bm.verts.new((x, y, z)) for x, z in poly] for y in (-.5, .5)]
for i in range(len(poly)): j = (i + 1) % len(poly); bm.faces.new([vs[0][i], vs[0][j], vs[1][j], vs[1][i]])
bmesh.ops.recalc_face_normals(bm, faces=bm.faces); c.absorb(bm, 'enamel')
for s in (1, -1): c.box((.012, 1, .05), 'graphite', at=(s * .068, 0, 0), r=0); c.box((.012, 1, .014), 'signal', at=(s * .073, 0, 0), r=0)
c = Part('post.cap', ao=.1); c.box((.21, .1, .19), 'graphite', at=(0, .05, 0), r=.025, n=3); c.box((.165, .05, .145), 'brass', at=(0, .115, 0), r=.012); c.box((.18, .016, .16), 'signal', at=(0, .147, 0), r=.004)
# ---- plumb field emitter
c = Part('plumb.emitter', ao=.12); c.lathe([(0, 0), (.17, 0), (.17, .02), (.14, .045), (.07, .06), (0, .06)], 'enamel', seg=48, r=.008); c.lathe([(0, .05), (.062, .05), (.062, .085), (.035, .12), (.022, .16), (.0, .16)], 'brass', seg=36, r=.005); c.lathe([(0, .15), (.018, .15), (.026, .18), (.016, .205), (0, .245)], 'signal', seg=24, r=.004); c.ticks(.12, .135, 24, .003, .0505, 'graphite')
# ---- dropper
c = Part('dropper.tube', ao=.25); c.lathe([(.6, 0), (.82, 0), (.82, .06), (.78, .1), (.64, .12), (.6, .12)], 'enamel', seg=80, r=.015, closed=True); c.ring(.58, .66, .1, .17, 'brass', seg=80, b=.012); c.ring(.585, .665, .5, .66, 'enamel', seg=80, b=.025); c.ring(.655, .675, .56, .6, 'signal', seg=80, b=.006); c.ring(.58, .6, .655, .672, 'brass', seg=80, b=.004); c.ring(.56, .61, .0, .5, 'glass', seg=64, b=0)
for a in range(6): c.xf = T(rot=(0, 0, 60 * a)); c.box((.05, .1, .36), 'graphite2', at=(.63, 0, .33), r=.015); c.cyl(.016, .016, .095, .115, 'brass', at=(.72, 0, 0), seg=12, b=.003)
c.xf = Matrix.Identity(4); c.cyl(.6, .6, .0, .01, 'graphite', seg=48, b=0)
c = Part('dropper.leaf', ao=.0); c.prism([(.04, -.02), (.03, .05), (-.12, .3), (-.34, .34), (-.565, .05), (-.56, 0), (-.3, -.02)], -.008, .008, 'graphite2', r=.004); c.prism([(-.32, .3), (-.545, .045), (-.545, .02), (-.3, .28)], .006, .012, 'signal', r=0); c.cyl(.03, .03, -.012, .014, 'brass', seg=16, b=.003)
# ---- sentry: theodolite. Origin 0.5 m above the floor
c = Part('sentry.tripod', ao=.18)
for a in range(3):
    c.xf = T(rot=(0, 120 * a, 0))
    top, foot = Vector((0, .05, -.085)), Vector((0, -.47, -.4)); d = (foot - top)
    for s in (1, -1): c.tube([top + Vector((s * .045, 0, 0)), top + d * .56 + Vector((s * .03, 0, 0))], .0135, 'enamel', smooth=1)
    c.tube([top + d * .3, top + d * .95], .015, 'graphite', smooth=1, seg=12); c.box((.095, .04, .045), 'brass', at=tuple(top + d * .55), rot=(-math.degrees(math.atan2(-d.z, -d.y)) + 0, 0, 0), r=.01); c.lathe([(0, 0), (.004, .0), (.02, .06), (.02, .09), (0, .09)], 'steel', at=(0, -.5, -.418), rot=(-90 + 31, 0, 0), seg=16); c.box((.13, .05, .04), 'graphite2', at=(0, .055, -.085), r=.012)
c.xf = T(rot=(-90, 0, 0)); c.lathe([(0, .02), (.1, .02), (.115, .05), (.115, .085), (.09, .1), (0, .1)], 'graphite', seg=48, r=.008); c.ring(.1, .118, .098, .11, 'brass', seg=48, b=.003)
c.cyl(.0025, .0025, -.22, .03, 'steel', seg=6, b=0); c.lathe([(0, -.33), (.003, -.32), (.026, -.255), (.026, -.235), (.012, -.22), (0, -.22)], 'signal', seg=20, r=.003); c.xf = Matrix.Identity(4)
c = Part('sentry.head', ao=.15); c.xf = T(rot=(-90, 0, 0)); c.lathe([(0, 0), (.14, 0), (.145, .015), (.145, .04), (.12, .055), (0, .055)], 'enamel', seg=56, r=.008); c.ticks(.147, .15, 60, .003, .028, 'graphite', h=.014); c.ring(.14, .1475, .012, .017, 'brass', seg=56, b=.001); c.xf = Matrix.Identity(4)
for s in (1, -1): c.prism(fil([(-.06, .04), (.06, .04), (.05, .15), (.03, .215), (-.03, .215), (-.05, .15)], .02, 3, True), -.02, .02, 'enamel', at=(s * .138, 0, 0), rot=(0, 90, 0), r=.008); c.cyl(.036, .036, .0, .03, 'brass', at=(s * .15, .16, 0), rot=(0, s * 90, 0), seg=28); c.cyl(.02, .02, .025, .036, 'signal', at=(s * .15, .16, 0), rot=(0, s * 90, 0), seg=20, b=.003)
c = Part('sentry.scope', ao=.15); c.xf = T(rot=(0, 180, 0)); c.lathe([(0, -.2), (.03, -.2), (.034, -.17), (.05, -.15), (.07, -.12), (.078, -.02), (.078, .1), (.07, .16), (.0, .16)], 'enamel', seg=48, r=.01); c.lathe([(.05, .13), (.074, .13), (.082, .17), (.1, .24), (.1, .27), (.088, .27), (.07, .2), (.05, .19)], 'graphite', seg=48, r=.005, closed=True)
c.ring(.086, .104, .262, .276, 'brass', seg=48, b=.004); c.lathe([(0, .2), (.066, .2), (.05, .225), (0, .236)], 'signal', seg=32, r=.004); c.ring(.076, .084, .06, .085, 'brass', seg=48, b=.003); c.ring(.026, .037, -.225, -.19, 'graphite2', seg=32, b=.004)
c.xf = Matrix.Identity(4); c.cyl(.022, .022, -.15, .15, 'steel', rot=(0, 90, 0), seg=20, b=.003); c.box((.03, .03, .16), 'graphite2', at=(0, .092, -.02), r=.008); c.cyl(.011, .011, -.12, .07, 'brass', at=(0, .115, 0), seg=16, b=.003)
# ---- exit lift: interior 2 x 3 x 2, doorway at z = +1, origin at the floor centre
c = Part('exit.shell', ao=.7)
arch = lambda w, h, r: fil([(-w, 0, 0), (w, 0, 0), (w, h, r), (-w, h, r)], r, 6, True)
def frame(o, i, z0, z1, mat, b=.02):
    bm = bmesh.new(); n = len(o); A = [[bm.verts.new((x, y, z)) for x, y in p] for p, z in ((o, z0), (o, z1), (i, z1), (i, z0))]
    for q in range(4):
        for k in range(n): l = (k + 1) % n; bm.faces.new([A[q][k], A[q][l], A[(q + 1) % 4][l], A[(q + 1) % 4][k]])
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    if b: bmesh.ops.bevel(bm, geom=[e for e in bm.edges if e.calc_face_angle(0) > 1.0 and abs((e.verts[0].co - e.verts[1].co).z) < 1e-4], offset=b, segments=3, profile=.5, affect='EDGES', clamp_overlap=True)
    c.absorb(bm, mat)
frame(arch(1.3, 3.3, .42), arch(.985, 2.985, .16), .9, 1.24, 'enamel', .04); frame(arch(1.01, 3.01, .185), arch(.97, 2.97, .15), 1.17, 1.27, 'brass', .012); frame(arch(1.16, 3.16, .32), arch(1.135, 3.135, .3), 1.2, 1.252, 'signal', .006)
frame(arch(1.16, 3.14, .3), arch(.985, 2.985, .12), -1.16, .95, 'enamel2', .03)
for i in range(5): z = -.8 + i * .4; frame(arch(1.0, 3.0, .15), arch(.955, 2.955, .12), z - .035, z + .035, 'graphite2', .01)
for i in range(4): z = -.6 + i * .4; frame(arch(.995, 2.995, .14), arch(.98, 2.98, .13), z - .012, z + .012, 'brass', .004)
c.box((2.3, 3.14, .12), 'enamel2', at=(0, 1.57, -1.1), r=.05, n=3); c.box((1.96, .1, 2.16), 'graphite', at=(0, -.045, .1), r=.01); c.box((2.3, .12, 2.3), 'graphite', at=(0, -.075, .05), r=.03)
c.xf = T((0, .006, 0), (-90, 0, 0)); c.ring(.62, .66, -.002, .006, 'signal', seg=96, b=.002); c.ring(.7, .715, -.002, .005, 'brass', seg=96, b=.001); c.ticks(.73, .78, 72, .008, .001, 'brass', big=6, bigr=.72)
c.prism([(0, .5), (.07, .07), (.5, 0), (.07, -.07), (0, -.5), (-.07, -.07), (-.5, 0), (-.07, .07)], -.002, .005, 'brass', r=.001); c.xf = Matrix.Identity(4)
for sx in (1, -1):
    c.cyl(.045, .045, .12, 2.86, 'lampcool', at=(sx * .9, 0, -.95), rot=(-90, 0, 0), seg=20); c.cyl(.06, .06, .02, .14, 'brass', at=(sx * .9, 0, -.95), rot=(-90, 0, 0), seg=24); c.cyl(.06, .06, 2.84, 2.96, 'brass', at=(sx * .9, 0, -.95), rot=(-90, 0, 0), seg=24)
    c.tube([(sx * .955, 1.0, -.72), (sx * .88, 1.0, -.7), (sx * .88, 1.0, -.6), (sx * .88, 1.0, .6), (sx * .88, 1.0, .7), (sx * .955, 1.0, .72)], .021, 'brass', seg=12)
    for z in (-.45, 0, .45): c.tube([(sx * .955, 1.0, z), (sx * .88, 1.0, z)], .013, 'steel', smooth=1)
c.xf = T((0, 2.955, 0), (90, 0, 0)); c.ring(.5, .62, 0, .03, 'lampcool', seg=72); c.ring(.62, .67, -.01, .045, 'brass', seg=72, b=.008); c.ring(.45, .5, -.01, .045, 'brass', seg=72, b=.008); c.xf = Matrix.Identity(4)
c.xf = T((0, 1.62, -1.035)); c.ring(.44, .5, 0, .03, 'brass', seg=72, b=.006); c.cyl(.45, .45, 0, .012, 'graphite', seg=64, b=0); c.ticks(.385, .425, 48, .006, .014, 'enamel', big=4, bigr=.36); c.box((.008, .4, .012), 'signal', at=(0, .15, .018), r=.002); c.lathe([(0, 0), (.004, .01), (.07, .15), (.075, .19), (.05, .22), (0, .22)], 'signal', at=(0, -.27, .03), rot=(-90, 0, 0), seg=28, r=.006, scale=(1, .35, 1)); c.xf = Matrix.Identity(4)
c.lathe([(0, 0), (.004, .01), (.05, .1), (.055, .13), (.03, .155), (0, .155)], 'brass', at=(0, 3.075, 1.245), rot=(-90, 0, 0), seg=24, r=.005)
c = Part('exit.halo', ao=.2); c.xf = T(rot=(-90, 0, 0)); c.lathe([(0, .14), (.62, .14), (.62, .19), (.46, .21), (.46, .4), (.62, .42), (.62, .47), (0, .47)], 'brass', seg=72, r=.01); c.lathe([(0, .22), (.5, .22), (.5, .39), (0, .39)], 'graphite', seg=64)
for i in range(6): c.torus(.5, .014, 'signal', at=(0, 0, .235 + i * .028), seg=64, n=6)
for a in range(8): c.xf = T(rot=(0, 45 * a, 0)) @ T(rot=(-90, 0, 0)); c.cyl(.05, .05, .465, .49, 'graphite2', at=(.4, 0, 0), seg=20, b=.005)
c.xf = Matrix.Identity(4); c.cyl(.03, .03, .4, 1.6, 'steel', rot=(-90, 0, 0), seg=12, b=0)
c = Part('exit.door', ao=.2); fr = [(.0, 0), (.985, 0), (.985, 2.985), (0, 2.985)]
for (x0, y0, x1, y1) in [(0, 0, .985, 1.05), (0, 2.45, .985, 2.985), (0, 1.05, .16, 2.45), (.72, 1.05, .985, 2.45)]: c.box((x1 - x0, y1 - y0, .045), 'enamel', at=((x0 + x1) / 2, (y0 + y1) / 2, 0), r=.004)
c.box((.6, 1.44, .02), 'glass', at=(.44, 1.75, 0), r=0); c.box((.03, 2.96, .055), 'brass', at=(.015, 1.49, 0), r=.008)
for s in (1, -1): c.box((.014, 2.6, .01), 'signal', at=(.07, 1.49, s * .025), r=.003); c.box((.74, .5, .012), 'graphite2', at=(.52, .55, s * .022), r=.005); c.box((.66, .42, .012), 'enamel', at=(.52, .55, s * .026), r=.005); c.tube([(.13, 1.2, s * .022), (.13, 1.2, s * .06), (.13, 1.55, s * .06), (.13, 1.55, s * .022)], .01, 'brass', smooth=2, seg=8)
export('kit-devices.glb')
