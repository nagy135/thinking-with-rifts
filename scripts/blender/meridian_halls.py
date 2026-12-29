# Furniture and machines of the space station. Run: blender -b --python scripts/blender/meridian_halls.py
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from lib import *
I = Matrix.Identity(4); Y = (-90, 0, 0)
def P(n, own=False, **k): return Part('prop.' + n + ('' if own else '@meridian'), **{'angle': 28, **k})
def tube_light(c, x, y, z, L, w=.05):
    """vertical bar of light in brass holders, y = middle"""
    c.box((w, L, w * .6), 'lamp', at=(x, y, z + w * .5), r=w * .2, n=1); [c.box((w * 1.7, w * 1.5, w * 1.5), 'brass', at=(x, y + s * (L / 2 + w * .5), z + w * .5), r=w * .3, n=1) for s in (1, -1)]
# ---- bench: a slab that floats on light
c = P('bench', ao=.25); c.lift = {'enamel2': .75}
c.prism([(-.98, .36), (-.94, .32), (.94, .32), (.98, .36), (.98, .40), (-.98, .40)], -.225, .225, 'graphite', r=.008); c.box((1.96, .012, .462), 'brass', at=(0, .404, 0), r=.004, n=1); [c.box((w, .055, .44), 'fabric', at=(x, .436, 0), r=.016) for x, w in ((-.655, .64), (0, .64), (.655, .64))]
for s in (1, -1): c.prism([(-.17, 0), (.17, 0), (.10, .33), (-.10, .33)], -.04, .04, 'enamel', at=(s * .66, 0, 0), rot=(0, 90, 0), r=.008); c.box((.10, .016, .38), 'brass', at=(s * .66, .008, 0), r=.004, n=1); c.box((1.70, .010, .012), 'lamp', at=(0, .338, s * .222), r=0)
# ---- energy cell in place of the spool: 3 m, rings round a column of light
c = P('spool', ao=.5); c.xf = T(rot=Y)
for z0, d in ((0, 1), (3.0, -1)): f = lambda *q: [(r, z0 + d * z) for r, z in q]; c.lathe(f((0, 0), (1.50, 0), (1.50, .16), (1.34, .32), (0, .32)), 'graphite', seg=16, r=.02); c.lathe(f((1.485, .045), (1.525, .045), (1.525, .115), (1.485, .115)), 'brass', seg=16, closed=True, r=.004); c.lathe(f((0, .30), (1.12, .30), (1.12, .42), (1.0, .46), (0, .46)), 'enamel', seg=48, r=.012); c.lathe(f((1.10, .335), (1.14, .335), (1.14, .365), (1.10, .365)), 'brass', seg=48, closed=True)
c.cyl(.74, .74, .4, 2.6, 'glowband', seg=48, b=0)
for i in range(7): z = .60 + i * .30; c.lathe([(.70, z - .085), (.98, z - .085), (1.05, z - .045), (1.05, z + .045), (.98, z + .085), (.70, z + .085)], 'enamel', seg=48, closed=True, r=.010); c.lathe([(1.045, z - .012), (1.062, z - .012), (1.062, z + .012), (1.045, z + .012)], 'brass', seg=48, closed=True)
for a in range(4): c.xf = T(rot=(0, 45 + 90 * a, 0)); c.box((.10, 2.5, .22), 'graphite', at=(1.17, 1.5, 0), r=.03, n=1); c.box((.012, 1.9, .05), 'signal', at=(1.222, 1.5, 0), r=.003, n=1); c.box((.13, .12, .26), 'brass', at=(1.17, .42, 0), r=.02, n=1); c.box((.13, .12, .26), 'brass', at=(1.17, 2.58, 0), r=.02, n=1)
c.xf = I
# ---- rack of cells
c = P('bobbins', ao=.4); [c.box((.12, 3.0, .54), 'graphite', at=(s * 1.5, 1.5, .28), r=.025, n=1) for s in (1, -1)]; c.box((3, 2.96, .04), 'enamel', at=(0, 1.5, .03), r=0); [c.box((.016, 2.7, .012), 'lamp', at=(s * 1.5, 1.5, .551), r=0) for s in (1, -1)]
for y in (.06, 1.02, 1.98, 2.94): c.box((3.0, .09, .52), 'graphite', at=(0, y, .28), r=.015, n=1); c.box((2.9, .014, .010), 'brass', at=(0, y + .02, .542), r=0)
rnd = random.Random(5)
for r in range(3):
    for i in range(6):
        x, y, on = -1.18 + i * .472, .115 + r * .96, rnd.random() > .28; f = lambda q: c.lathe(q, 'enamel2' if (r + i) % 3 else 'enamel', at=(x, y, .30), rot=Y, seg=8, r=.004)
        f([(0, 0), (.185, 0), (.185, .17), (.150, .21), (0, .21)]); f([(0, .60), (.150, .60), (.185, .64), (.185, .78), (0, .78)]); c.cyl(.118, .118, .2, .62, 'glowband' if on else 'graphite', at=(x, y, .30), rot=Y, seg=16, b=0); [c.box((.020, .42, .020), 'brass', at=(x + .150 * cos(a), y + .405, .30 + .150 * sin(a)), r=0) for a in [pi / 4 + k * pi / 2 for k in range(4)]]; c.cyl(.07, .07, .775, .80, 'brass', at=(x, y, .30), rot=Y, seg=8, b=.004)
# ---- ring machine in place of the loom: 13 x 9 x 5 m, half drums on an axis along x
c = P('loom', ao=1.4); CY = 4.45; N = 44; half = lambda R, z0=-2.15: [(-(z0 + R * cos(-pi / 2 + pi * i / N)), CY + R * sin(-pi / 2 + pi * i / N)) for i in range(N + 1)]
def drum(R, x0, x1, mat, r=.03, n=2): c.prism(half(R), x0, x1, mat, rot=(0, 90, 0), r=r, n=n)
for x0, x1, R in ((-6.5, -5.75, 4.4), (-5.55, -5.25, 4.1), (-3.55, -3.25, 4.1), (-3.05, -2.25, 4.4), (-2.05, -1.75, 4.1), (1.75, 2.05, 4.1), (2.25, 3.05, 4.4), (3.25, 3.55, 4.1), (5.25, 5.55, 4.1), (5.75, 6.5, 4.4)):
    drum(R, x0, x1, 'enamel', .07, 1); m = (x0 + x1) / 2; drum(R + .022, m - .035, m + .035, 'brass', 0); 
    if R > 4.2: drum(R + .012, x0 + .14, x0 + .17, 'lamp', 0); drum(R + .012, x1 - .17, x1 - .14, 'lamp', 0)
drum(3.55, -6.3, 6.3, 'graphite', 0)
for x0, x1 in ((-5.25, -3.55), (-1.75, 1.75), (3.55, 5.25)):
    k = 3 if x1 - x0 > 2 else 2; w = (x1 - x0) / k
    for i in range(k): a = x0 + i * w; drum(3.70, a + .12, a + w - .12, 'glowband', 0); drum(3.80, a - .04 if i else a, a + .06, 'brass', 0)
    for i in range(23): t = -pi / 2 + pi * (i + .5) / 23; c.xf = T((0, CY + 3.74 * sin(t), -2.15 + 3.74 * cos(t)), (-math.degrees(t), 0, 0)); c.box((x1 - x0, .055, .12), 'graphite', at=((x0 + x1) / 2, 0, 0), r=0)
    c.xf = I
c.box((13.3, .5, 4.9), 'graphite', at=(0, .22, 0), r=.08, n=1); c.box((13.34, .05, 4.94), 'brass', at=(0, .40, 0), r=.01, n=1); [c.box((.42, 8.6, .5), 'graphite', at=(x, 4.4, -2.2), r=.06, n=1) for x in (-6.45, 0, 6.45)]; c.box((13.2, .4, .5), 'graphite', at=(0, 8.8, -2.2), r=.06, n=1)
for s in (1, -1): c.box((.30, 5.6, .16), 'graphite', at=(s * 2.65, 4.45, 2.32), r=.04, n=1); [c.box((.03, 5.2, .02), 'brass', at=(s * 2.65 + q * .10, 4.45, 2.405), r=0) for q in (1, -1)]
for k, s in ((0, 1), (1, -1)): h = P(f'loom.slide{k}', ao=0); h.box((.52, 1.10, .16), 'enamel2', at=(s * 2.65, 4.45, 2.49), r=.05, n=1); h.box((.06, .80, .02), 'signal', at=(s * 2.65, 4.45, 2.575), r=.004, n=1); [h.box((.58, .10, .20), 'brass', at=(s * 2.65, 4.45 + q * .52, 2.49), r=.03, n=1) for q in (1, -1)]
# ---- ring on the wall, 5 m
c = P('loom_wheel', ao=.4); c.lathe([(0, 0), (.62, 0), (.62, .10), (.50, .22), (.30, .22), (.30, .30), (0, .30)], 'graphite', seg=8, r=.015); [c.box((.34, 1.0, .12), 'enamel', at=(2.18 * cos(a), 2.18 * sin(a), .06), rot=(0, 0, math.degrees(a) + 90), r=.03, n=1) for a in [pi / 6 + k * pi / 3 for k in range(6)]]; c.lathe([(2.05, .10), (2.32, .10), (2.32, .24), (2.05, .24)], 'graphite', seg=96, closed=True, r=.02); c.lathe([(2.30, .15), (2.335, .15), (2.335, .19), (2.30, .19)], 'brass', seg=96, closed=True)
c = P('loom_wheel.spin', ao=.4)
for a in range(3):
    c.prism(arcs(2.02, 2.46, 120 * a + 4, 120 * a + 80, 22), .34, .56, 'enamel', r=.025, n=1); c.prism(arcs(2.44, 2.50, 120 * a + 8, 120 * a + 76, 22), .40, .50, 'brass', r=.006); c.prism(arcs(2.18, 2.24, 120 * a + 10, 120 * a + 74, 22), .555, .572, 'lamp', r=0); c.prism(arcs(2.10, 2.38, 120 * a + 84, 120 * a + 116, 10), .38, .52, 'graphite2', r=.02, n=1)
    c.xf = T(rot=(0, 0, 120 * a + 42)); c.prism([(.34, -.15), (2.06, -.07), (2.06, .07), (.34, .15)], .40, .50, 'graphite', r=.02, n=1); c.box((1.30, .018, .010), 'signal', at=(1.2, 0, .504), r=0); c.xf = I
c.lathe([(1.90, .40), (2.04, .40), (2.04, .50), (1.90, .50)], 'graphite', seg=96, closed=True, r=.012); c.lathe([(0, .32), (.44, .32), (.44, .52), (.32, .62), (0, .62)], 'enamel', seg=8, r=.015); c.lathe([(.445, .40), (.465, .40), (.465, .45), (.445, .45)], 'brass', seg=8, closed=True); c.lathe([(0, .61), (.16, .61), (.16, .635), (0, .635)], 'signal', seg=8)
# ---- plumb bob, hangs 5 m
c = P('plumbbob.sway', ao=.3); c.lift = {'enamel2': .7}; dn = (90, 0, 0); c.cyl(.012, .012, .05, 3.5, 'steel', rot=dn, seg=8, b=0)
c.lathe([(0, 3.42), (.055, 3.42), (.075, 3.56), (.17, 3.64), (.17, 3.70), (0, 3.70)], 'brass', rot=dn, seg=8, r=.006); c.lathe([(0, 3.70), (.24, 3.70), (.36, 3.84), (.36, 3.96), (0, 3.96)], 'enamel', rot=dn, seg=8, r=.008); c.lathe([(0, 3.95), (.335, 3.95), (.335, 3.99), (0, 3.99)], 'signal', rot=dn, seg=8); c.lathe([(0, 3.98), (.36, 3.98), (.34, 4.10), (.135, 4.62), (0, 4.62)], 'enamel2', rot=dn, seg=8, r=.008); c.lathe([(0, 4.61), (.128, 4.61), (.128, 4.635), (0, 4.635)], 'graphite', rot=dn, seg=8); c.lathe([(0, 4.63), (.130, 4.63), (.022, 4.95), (0, 5.0)], 'brass', rot=dn, seg=8, r=.004)
for a in range(4): c.xf = T(rot=(0, 45 + 90 * a - 22.5, 0)); c.box((.03, .12, .10), 'brass', at=(.335, -3.90, 0), r=.008, n=1)
c.xf = I
# ---- arch: a free-standing gate, 4 x 5 m
c = P('arch', ao=.6); c.lift = {'enamel2': .7}; rim(c, gate(2.05, 5.05, .85, -.05), gate(1.46, 4.46, .60, -.05), -.34, .34, 'graphite', .03)
for s in (1, -1):
    z = lambda a, b: (a, b) if s > 0 else (-b, -a); rim(c, gate(1.98, 4.98, .82, -.05), gate(1.70, 4.70, .70, -.05), *z(.33, .385), 'enamel', .012); rim(c, gate(1.62, 4.62, .665, -.05), gate(1.50, 4.50, .615, -.05), *z(.33, .40), 'enamel', .012); rim(c, gate(1.69, 4.69, .695, -.05), gate(1.63, 4.63, .67, -.05), *z(.33, .350), 'lamp', 0); rim(c, gate(1.515, 4.515, .622, -.05), gate(1.485, 4.485, .61, -.05), *z(.33, .412), 'brass', .005)
rim(c, gate(1.475, 4.475, .606, -.05), gate(1.452, 4.452, .596, -.05), -.05, .05, 'lamp', 0); [c.box((.72, .34, .84), 'enamel', at=(s * 1.755, .17, 0), r=.05, n=1) for s in (1, -1)]; [c.box((.735, .03, .855), 'brass', at=(s * 1.755, .30, 0), r=.006, n=1) for s in (1, -1)]
# ---- lights
c = P('walllamp', ao=.2); c.prism(oct8(.095, .72, .05), 0, .035, 'graphite', r=.006); rim(c, oct8(.105, .73, .054), oct8(.092, .717, .048), 0, .045, 'brass', .003); tube_light(c, 0, 0, .035, 1.1, .055)
c = P('lightbar', own=True, ao=.2); c.prism(oct8(.13, 1.45, .06), 0, .04, 'graphite', r=.008); rim(c, oct8(.142, 1.462, .065), oct8(.126, 1.446, .058), 0, .052, 'brass', .004); [tube_light(c, x, 0, .04, 2.4, .045) for x in (-.05, .05)]
c = P('lamp', ao=.2); dn = (90, 0, 0); c.lathe([(0, 0), (.09, 0), (.09, .03), (.05, .05), (0, .05)], 'graphite', rot=dn, seg=8, r=.004)
for a in range(3): t = 2 * pi * a / 3; c.tube([(.03 * cos(t), -.04, .03 * sin(t)), (.36 * cos(t), -1.42, .36 * sin(t))], .004, 'brass', smooth=1, seg=6)
c.lathe([(.30, 1.42), (.42, 1.42), (.42, 1.50), (.40, 1.52), (.32, 1.52), (.30, 1.50)], 'enamel', rot=dn, seg=48, closed=True, r=.006); c.lathe([(.325, 1.515), (.395, 1.515), (.390, 1.535), (.330, 1.535)], 'lamp', rot=dn, seg=48, closed=True); c.lathe([(.418, 1.45), (.428, 1.45), (.428, 1.47), (.418, 1.47)], 'brass', rot=dn, seg=48, closed=True)
# ---- ring drive for pits and halls: 5 m across, 4.6 m long, axis along z
c = P('ringdrive', own=True, ao=1.0); c.xf = T((0, 2.6, 0)); rg = lambda R0, R1, z0, z1, mat, r=.02, seg=72: c.lathe([(R0, z0), (R1, z0), (R1, z1), (R0, z1)], mat, seg=seg, closed=True, r=r)
for z in (-2.05, -1.25, 1.25, 2.05): w = .24 if abs(z) > 2 else .15; rg(1.5, 2.5 if abs(z) > 2 else 2.25, z - w, z + w, 'enamel', .05); R = 2.5 if abs(z) > 2 else 2.25; rg(R - .02, R + .018, z - .03, z + .03, 'brass', 0)
for z in (-1.65, 1.65): rg(1.7, 1.95, z - .28, z + .28, 'glowband', 0); [rg(1.9, 2.02, z + q * .1 - .02, z + q * .1 + .02, 'graphite', 0) for q in (-1, 1)]
rg(1.2, 1.62, -2.0, 2.0, 'graphite', 0, 48)
for s in (1, -1): c.xf = T((0, 2.6, s * 2.28)); c.lathe([(1.30, 0), (1.52, 0), (1.52, .05), (1.30, .05)], 'lamp', seg=72, closed=True); c.xf = I; c.prism([(-1.9, 0), (1.9, 0), (1.55, .75), (.9, 1.1), (-.9, 1.1), (-1.55, .75)], s * 1.65 - .30, s * 1.65 + .30, 'graphite', r=.03, n=1); c.box((3.9, .10, .72), 'brass', at=(0, .05, s * 1.65), r=.015, n=1)
c.xf = I
c = P('ringdrive.spin', own=True, ao=.5); c.xf = T((0, 2.6, 0))
for a in range(6): c.prism(arcs(1.66, 2.10, 60 * a + 3, 60 * a + 49, 12), -.95, .95, 'enamel' if a % 2 else 'graphite', r=.03, n=1); c.prism(arcs(2.09, 2.12, 60 * a + 24, 60 * a + 28, 2), -.8, .8, 'lamp', r=0); c.prism(arcs(1.7, 2.0, 60 * a + 49, 60 * a + 63, 5), -.8, .8, 'glowband', r=0); [c.prism(arcs(2.08, 2.125, 60 * a + 5, 60 * a + 47, 12), z - .03, z + .03, 'brass', r=0) for z in (-.8, .8)]
c.xf = I
export('kit-halls.glb')
