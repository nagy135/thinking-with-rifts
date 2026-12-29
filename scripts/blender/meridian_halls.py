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
u = P('spool.pulse', ao=0); u.cyl(.74, .74, .46, 2.54, 'signal', rot=Y, seg=40, b=0)
for i in range(7): z = .60 + i * .30; c.lathe([(.70, z - .085), (.98, z - .085), (1.05, z - .045), (1.05, z + .045), (.98, z + .085), (.70, z + .085)], 'enamel', seg=48, closed=True, r=.010); c.lathe([(1.045, z - .012), (1.062, z - .012), (1.062, z + .012), (1.045, z + .012)], 'brass', seg=48, closed=True)
for a in range(4): c.xf = T(rot=(0, 45 + 90 * a, 0)); c.box((.10, 2.5, .22), 'graphite', at=(1.17, 1.5, 0), r=.03, n=1); c.box((.012, 1.9, .05), 'signal', at=(1.222, 1.5, 0), r=.003, n=1); c.box((.13, .12, .26), 'brass', at=(1.17, .42, 0), r=.02, n=1); c.box((.13, .12, .26), 'brass', at=(1.17, 2.58, 0), r=.02, n=1)
c.xf = I
# ---- rack of cells
c = P('bobbins', ao=.4); [c.box((.12, 3.0, .54), 'graphite', at=(s * 1.5, 1.5, .28), r=.025, n=1) for s in (1, -1)]; c.box((3, 2.96, .04), 'enamel', at=(0, 1.5, .03), r=0); [c.box((.016, 2.7, .012), 'lamp', at=(s * 1.5, 1.5, .551), r=0) for s in (1, -1)]
for y in (.06, 1.02, 1.98, 2.94): c.box((3.0, .09, .52), 'graphite', at=(0, y, .28), r=.015, n=1); c.box((2.9, .014, .010), 'brass', at=(0, y + .02, .542), r=0)
rnd = random.Random(5); U = [P(f'bobbins.pulse{k}', ao=0) for k in (0, 1, 2)]
for r in range(3):
    for i in range(6):
        x, y, on = -1.18 + i * .472, .115 + r * .96, rnd.random() > .28; f = lambda q: c.lathe(q, 'enamel2' if (r + i) % 3 else 'enamel', at=(x, y, .30), rot=Y, seg=8, r=.004)
        f([(0, 0), (.185, 0), (.185, .17), (.150, .21), (0, .21)]); f([(0, .60), (.150, .60), (.185, .64), (.185, .78), (0, .78)]); (U[(i * 2 + r) % 3] if on else c).cyl(.118, .118, .2, .61, 'signal' if on else 'graphite', at=(x, y, .30), rot=Y, seg=12, b=0); [c.box((.020, .42, .020), 'brass', at=(x + .150 * cos(a), y + .405, .30 + .150 * sin(a)), r=0) for a in [pi / 4 + k * pi / 2 for k in range(4)]]; c.cyl(.07, .07, .775, .80, 'brass', at=(x, y, .30), rot=Y, seg=8, b=.004)
# ---- ring machine in place of the loom: 13 x 9 x 5 m, half drums on an axis along x
c = P('loom', ao=1.4); CY = 4.45; N = 44; half = lambda R, z0=-2.15: [(-(z0 + R * cos(-pi / 2 + pi * i / N)), CY + R * sin(-pi / 2 + pi * i / N)) for i in range(N + 1)]
def drum(R, x0, x1, mat, r=.03, n=2): c.prism(half(R), x0, x1, mat, rot=(0, 90, 0), r=r, n=n)
for x0, x1, R in ((-6.5, -5.75, 4.4), (-5.55, -5.25, 4.1), (-3.55, -3.25, 4.1), (-3.05, -2.25, 4.4), (-2.05, -1.75, 4.1), (1.75, 2.05, 4.1), (2.25, 3.05, 4.4), (3.25, 3.55, 4.1), (5.25, 5.55, 4.1), (5.75, 6.5, 4.4)):
    drum(R, x0, x1, 'enamel', .07, 1); m = (x0 + x1) / 2; drum(R + .022, m - .035, m + .035, 'brass', 0); 
    if R > 4.2: drum(R + .012, x0 + .14, x0 + .17, 'lamp', 0); drum(R + .012, x1 - .17, x1 - .14, 'lamp', 0)
drum(3.55, -6.3, 6.3, 'graphite', 0); hull = c
for kk, (x0, x1) in enumerate(((-5.25, -3.55), (-1.75, 1.75), (3.55, 5.25))):
    U = P(f'loom.pulse{kk}', ao=0); k = 3 if x1 - x0 > 2 else 2; w = (x1 - x0) / k
    for i in range(k): a = x0 + i * w; c = U; drum(3.70, a + .12, a + w - .12, 'signal', 0); c = hull; drum(3.80, a - .04 if i else a, a + .06, 'brass', 0)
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
# ---- railings: flat brass hand rail on black blades, a line of light below it
def railing(name, L, posts):
    p = P(name, ao=.12); p.box((L, .022, .060), 'brass', at=(0, 1.030, 0), r=.006, n=1); p.box((L, .010, .012), 'lamp', at=(0, 1.013, 0), r=0); [p.box((L, .014, .010), 'steel', at=(0, y, 0), r=0) for y in (.30, .54, .78)]
    for x in posts: p.prism([(-.045, 0), (.045, 0), (.028, 1.012), (-.028, 1.012)], -.009, .009, 'enamel', at=(x, 0, 0), rot=(0, 90, 0), r=.003, n=1); p.box((.080, .014, .130), 'graphite', at=(x, .007, 0), r=.004, n=1); p.box((.030, .012, .070), 'brass', at=(x, .022, 0), r=.003, n=1)
railing('railing', 2, (-.5, .5)); railing('railing1', 1, (0,))
def screen(c, w, h, x, y, z, needle, r=.02, rows=4, seed=1):
    """dark glass with drawings of light, faces +z; `needle` gets a plumb line that swings from its top"""
    c.prism(oct8(w / 2 + .018, h / 2 + .018, r + .008, x, y), z - .030, z, 'graphite', r=.004, n=1); c.prism(oct8(w / 2, h / 2, r, x, y), z, z + .003, 'm_screen', r=0); rim(c, oct8(w / 2 + .006, h / 2 + .006, r + .003, x, y), oct8(w / 2, h / 2, r, x, y), z, z + .006, 'brass', 0)
    q = z + .0045; R = h * .36; cx = x - w * .5 + R + w * .07; n = random.Random(seed); c.xf = c.xf @ T((cx, y, 0)); c.ticks(R * .90, R, 36, h * .006, q, 'm_holo', h=.002, big=9, bigr=R * .78); c.xf = c.xf @ T((-cx, -y, 0))
    needle.xf = c.xf; needle.box((h * .010, R * .74, .002), 'm_holo', at=(cx, y - R * .02, q + .002), r=0); needle.prism([(cx, y - R * .84), (cx + R * .13, y - R * .56), (cx, y - R * .40), (cx - R * .13, y - R * .56)], q + .001, q + .004, 'm_holo', r=0); needle.xf = I
    x0 = cx + R + w * .06; W = x + w * .45 - x0
    for i in range(rows): yy = y + h * .34 - i * h * .68 / (rows - 1); c.box((W, h * .008, .002), 'm_holo', at=(x0 + W / 2, yy - h * .045, q), r=0); k = W * n.uniform(.3, .95); c.box((k, h * .040, .002), 'glowband', at=(x0 + k / 2, yy, q), r=0)
def lights(c, U, x, y, z, n, dx, dy=0, s=.018):
    for i in range(n): U[i % len(U)].box((s, s, .006), 'signal', at=(x + i * dx, y + i * dy, z), r=0); c.box((s * 1.5, s * 1.5, .004), 'graphite', at=(x + i * dx, y + i * dy, z - .003), r=0)
# ---- terminal: a wedge with a flat light display, 1.3 m
c = P('terminal', ao=.25); c.lift = {'enamel2': .7}; nd = P('terminal.plumb', ao=0); B = [P(f'terminal.blink{k}', ao=0) for k in (0, 1)]
c.prism([(-.24, 0), (.24, 0), (.20, .05), (.10, .62), (.26, .74), (.26, .80), (-.02, .86), (-.02, 1.28), (-.14, 1.28), (-.20, .80)], -.33, .33, 'enamel', rot=(0, -90, 0), r=.010, n=1)
for s in (1, -1): c.prism([(-.20, .06), (.15, .06), (.075, .60), (.20, .75), (-.17, .79)], s * .334 - .010, s * .334 + .010, 'enamel2', rot=(0, -90, 0), r=.004, n=1)
c.box((.68, .014, .44), 'brass', at=(0, .012, 0), r=.004, n=1); screen(c, .56, .33, 0, 1.075, .000, nd, seed=3); c.xf = T((0, .805, .145), (-78, 0, 0)); [c.box((.034, .028, .008), 'enamel2' if (i * 3 + j) % 7 else 'glowband', at=(-.20 + i * .044, -.022 + j * .040, .016), r=0) for i in range(8) for j in range(2)]; c.xf = I
lights(c, B, .20, .800, .271, 3, .035); c.box((.40, .010, .008), 'lamp', at=(0, .40, .146), rot=(-9.5, 0, 0), r=0)
# ---- desk: a console table with a glass display standing on it
c = P('desk', ao=.35); c.lift = {'enamel2': .7}; nd = P('desk.plumb', ao=0); B = [P(f'desk.blink{k}', ao=0) for k in (0, 1)]
c.prism([(-.90, .745), (-.86, .705), (.86, .705), (.90, .745), (.90, .765), (-.90, .765)], -.40, .40, 'graphite', r=.006, n=1); c.box((1.812, .010, .812), 'brass', at=(0, .752, 0), r=.003, n=1); c.box((1.60, .008, .012), 'lamp', at=(0, .702, .36), r=0)
for s in (1, -1): c.prism([(-.34, 0), (.34, 0), (.20, .71), (-.30, .71)], s * .74 - .035, s * .74 + .035, 'enamel2', rot=(0, -90, 0), r=.008, n=1); c.box((.10, .014, .70), 'brass', at=(s * .74, .007, 0), r=.004, n=1)
c.box((1.42, .34, .03), 'enamel', at=(0, .52, -.24), r=.006, n=1); screen(c, .92, .42, 0, 1.03, -.20, nd, r=.035, rows=5, seed=8); c.box((.30, .05, .10), 'graphite', at=(0, .790, -.215), r=.008, n=1)
c.xf = T((0, .766, .14), (-90, 0, 0)); c.prism(oct8(.34, .11, .02), 0, .006, 'm_screen', r=0); [c.box((.040, .030, .003), 'm_holo' if (i + 2 * j) % 5 else 'glowband', at=(-.26 + i * .052, -.05 + j * .048, .0065), r=0) for i in range(11) for j in range(3)]; c.xf = I
c.box((.22, .05, .30), 'enamel2', at=(.66, .790, .02), r=.010, n=1); lights(c, B, .60, .795, .175, 3, .035)
# ---- crate: cargo case, 1 m
c = P('crate', ao=.3); c.lift = {'enamel2': .75}; B = [P(f'crate.blink{k}', ao=0) for k in (0, 1)]; H_ = .5
for x in (1, -1):
    for z in (1, -1): c.box((.11, .96, .11), 'graphite', at=(x * .435, H_, z * .435), r=.024, n=1)
    for y in (.06, .94): c.box((.11, .11, .76), 'graphite', at=(x * .435, y, 0), r=.024, n=1); c.box((.76, .11, .11), 'graphite', at=(0, y, x * .435), r=.024, n=1)
    for y in (.065, .935):
        for z in (1, -1): c.box((.135, .135, .135), 'brass', at=(x * .4325, y, z * .4325), r=.032, n=1)
c.box((.86, .86, .86), 'enamel', at=(0, H_, 0), r=0)
for a in range(4):
    c.xf = T((0, H_, 0), (0, 90 * a, 0)); c.prism([(-.36, -.36), (.36, -.36), (.36, .10), (.20, .26), (-.36, .26)], .428, .462, 'enamel2', r=.006, n=1); c.box((.34, .030, .010), 'lamp', at=(-.17, .325, .436), r=0); c.box((.16, .010, .003), 'graphite', at=(-.24, -.26, .463), r=0); c.box((.16, .010, .003), 'graphite', at=(-.24, -.29, .463), r=0); c.box((.24, .05, .02), 'graphite', at=(0, .02, .463), r=.004, n=1)
c.xf = T((0, .957, 0), (-90, 0, 0)); c.prism(oct8(.35, .35, .10), 0, .028, 'enamel2', r=.006, n=1); c.xf = I
for a in range(2): c.xf = T((0, H_, 0), (0, 180 * a, 0)); [setattr(q, 'xf', c.xf) for q in B]; lights(c, B, .255, .325, .436, 2, .05, s=.026)
c.xf = I; [setattr(q, 'xf', I) for q in B]
# ---- data rack in place of the bookshelf: 1.6 x 2.4 x 0.4
c = P('bookshelf', ao=.25); c.lift = {'enamel2': .7}; B = [P(f'bookshelf.blink{k}', ao=0) for k in (0, 1, 2)]; rnd = random.Random(11)
c.box((1.6, 2.4, .30), 'graphite', at=(0, 1.2, .15), r=.012, n=1); [c.box((.07, 2.4, .40), 'enamel', at=(x, 1.2, .20), r=.014, n=1) for x in (-.765, 0, .765)]; [c.box((1.6, .06, .40), 'enamel', at=(0, y, .20), r=.012, n=1) for y in (.03, 2.37)]; [c.box((.010, 2.2, .006), 'lamp', at=(x, 1.2, .402), r=0) for x in (-.765, .765)]; c.box((1.61, .012, .41), 'brass', at=(0, .066, .20), r=0)
for s in (-1, 1):
    y = .10; i = 0
    while y < 2.25:
        h = rnd.choice((.10, .10, .16, .22)); h = min(h, 2.32 - y); m = 'enamel2' if rnd.random() < .3 else 'enamel'; x = s * .3825; c.box((.66, h - .014, .06), m, at=(x, y + h / 2, .330), r=.005, n=1)
        if h > .15: [c.box((.36, .006, .003), 'graphite' if m == 'enamel2' else 'graphite2', at=(x - .10, y + h * (.3 + .2 * k), .361), r=0) for k in range(3)]
        else: c.box((.20, .012, .012), 'brass', at=(x - .18, y + h / 2, .364), r=0)
        lights(c, [B[(i + j) % 3] for j in range(3)], x + .20, y + h / 2, .364, rnd.choice((1, 2, 3)), .032, s=.013); y += h; i += 1
# ---- seats
c = P('chair', ao=.25); c.lift = {'enamel2': .7}; c.prism([(-.24, .40), (.23, .43), (.26, .46), (.24, .48), (-.17, .46), (-.27, .92), (-.31, .92), (-.27, .43)], -.23, .23, 'enamel2', rot=(0, -90, 0), r=.012, n=1); c.prism([(-.15, .462), (.22, .482), (.21, .505), (-.155, .490)], -.19, .19, 'fabric', rot=(0, -90, 0), r=.008, n=1); c.prism([(-.185, .52), (-.262, .88), (-.244, .885), (-.160, .52)], -.17, .17, 'fabric', rot=(0, -90, 0), r=.006, n=1); c.prism([(-.10, .40), (.08, .41), (.03, .05), (-.05, .05)], -.03, .03, 'graphite', rot=(0, -90, 0), r=.006, n=1); c.lathe([(0, 0), (.25, 0), (.25, .015), (.20, .05), (0, .05)], 'graphite', rot=Y, seg=8, r=.004); c.lathe([(.246, .003), (.256, .003), (.256, .011), (.246, .011)], 'brass', rot=Y, seg=8, closed=True)
c = P('stool', ao=.2); c.lathe([(0, 0), (.20, 0), (.20, .015), (.15, .05), (.05, .05), (.035, .12), (.035, .42), (.09, .48), (0, .48)], 'graphite', rot=Y, seg=8, r=.004); c.lathe([(0, .48), (.19, .48), (.20, .50), (.19, .53), (0, .53)], 'enamel', rot=Y, seg=24, r=.004); c.lathe([(0, .53), (.18, .53), (.17, .56), (0, .565)], 'fabric', rot=Y, seg=24, r=.006); c.lathe([(.198, .497), (.206, .497), (.206, .507), (.198, .507)], 'brass', rot=Y, seg=24, closed=True)
# ---- supply drone in place of the shuttle, parked on two skids, 3 m
c = P('shuttle', ao=.4); c.lift = {'enamel2': .7}; X90 = (0, 90, 0); B = [P(f'shuttle.blink{k}', ao=0) for k in (0, 1)]
loops_ = lambda q, mat, r: (setattr(c, 'xf', T((0, .56, 0), X90)), loops(c, [(oct8(h, w, ch), x) for x, w, h, ch in q], mat, r, 1, closed=False), setattr(c, 'xf', I))
loops_([(-1.45, .16, .12, .05), (-1.10, .30, .22, .10), (.80, .32, .24, .10), (1.40, .14, .10, .04)], 'graphite', .01); loops_([(-.95, .33, .25, .11), (.10, .335, .255, .11)], 'enamel2', .01); loops_([(.16, .335, .255, .11), (.70, .33, .245, .105)], 'enamel2', .01); loops_([(.10, .325, .245, .105), (.16, .325, .245, .105)], 'lamp', 0); loops_([(-1.50, .13, .09, .04), (-1.44, .13, .09, .04)], 'glowband', 0); loops_([(-1.47, .175, .135, .055), (-1.40, .18, .14, .055)], 'brass', .004)
for s in (1, -1): c.box((1.7, .04, .07), 'graphite', at=(0, .03, s * .34), r=.012, n=1); [c.prism([(-.05, .05), (.05, .05), (.03, .42), (-.03, .42)], -.018, .018, 'brass', at=(x, 0, s * .32), r=.004, n=1) for x in (-.6, .6)]; c.xf = T((0, 0, 0), (0, 0 if s > 0 else 180, 0)); [setattr(u, 'xf', c.xf) for u in B]; lights(c, B, .84 if s > 0 else -1.0, .60, .312, 2, .06, s=.03); c.xf = I; [setattr(u, 'xf', I) for u in B]
# ---- clock: a dial of light
c = P('clock', ao=.1); c.prism(oct8(.45, .45, .15), 0, .045, 'graphite', r=.008, n=1); rim(c, oct8(.462, .462, .155), oct8(.435, .435, .145), .01, .060, 'brass', .003, 1); c.prism(oct8(.415, .415, .137), .045, .048, 'm_screen', r=0); c.ticks(.340, .365, 60, .005, .050, 'm_holo', h=.002, big=5, bigr=.315); nd = P('clock.plumb', ao=0); nd.box((.004, .15, .002), 'm_holo', at=(0, -.075, .0505), r=0); nd.prism([(0, -.235), (.022, -.175), (0, -.145), (-.022, -.175)], .050, .053, 'm_holo', r=0)
h = P('clock.hour', ao=0); h.prism([(-.009, .03), (.009, .03), (.006, .20), (-.006, .20)], .054, .057, 'glowband', r=0); h = P('clock.minute', ao=0); h.prism([(-.006, .03), (.006, .03), (.004, .30), (-.004, .30)], .059, .062, 'glowband', r=0)
# ---- clockhand (all looks): great hand of light in front of a dial. Origin = centre, wall behind z = 0. The hub is an open ring of 1.8 m, so a patch in the middle stays free
c = P('clockhand', own=True, ao=.1, angle=20); circ = lambda r: ngon(r, 96); rim(c, circ(1.80), circ(1.70), .02, .07, 'graphite', .008, 1); rim(c, circ(1.83), circ(1.795), .015, .080, 'brass', .004, 1)
for k in range(12): c.xf = T(rot=(0, 0, 30 * k)); c.box((.05, .10, .06), 'brass', at=(0, 1.75, .05), r=.008, n=1)
c.xf = I; h = P('clockhand.hand', own=True, ao=0, angle=20)
rim(h, circ(1.86), circ(1.66), .10, .16, 'graphite', .010, 1); rim(h, circ(1.775), circ(1.735), .155, .168, 'signal', 0); rim(h, circ(1.88), circ(1.855), .095, .170, 'brass', .004, 1)
h.prism([(-.125, 1.84), (.125, 1.84), (.095, 6.70), (0, 7.20), (-.095, 6.70)], .10, .16, 'graphite', r=.010, n=1); h.prism([(-.094, 2.16), (.094, 2.16), (.072, 6.68), (0, 7.06), (-.072, 6.68)], .155, .172, 'signal', r=0)
for s in (1, -1): h.prism([(s * .106, 2.02), (s * .124, 2.02), (s * .094, 6.68), (s * .080, 6.68)][::s], .155, .170, 'brass', r=0)
h.prism([(-.24, 1.80), (.24, 1.80), (.125, 2.16), (-.125, 2.16)], .09, .175, 'brass', r=.012, n=1)
h.prism([(-.10, -1.84), (-.10, -2.70), (.10, -2.70), (.10, -1.84)], .10, .16, 'graphite', r=.010, n=1); h.prism([(-.060, -2.0), (-.060, -2.62), (.060, -2.62), (.060, -2.0)], .155, .172, 'signal', r=0)
h.prism([(-.13, -2.66), (-.33, -2.92), (-.33, -3.30), (0, -3.80), (.33, -3.30), (.33, -2.92), (.13, -2.66)], .08, .18, 'brass', r=.014, n=1); h.prism([(-.24, -2.96), (-.24, -3.27), (0, -3.63), (.24, -3.27), (.24, -2.96)], .17, .188, 'graphite', r=.004, n=1); h.prism([(-.17, -3.01), (-.17, -3.24), (0, -3.50), (.17, -3.24), (.17, -3.01)], .18, .196, 'signal', r=0)
# ---- services: vent, fan, conduits, cable tray
O8 = lambda r: ngon(r, 8, pi / 8)
c = P('vent', ao=.2); rim(c, oct8(.5, .5, .09), oct8(.41, .41, .06), 0, .055, 'graphite', .010, 1); rim(c, oct8(.418, .418, .063), oct8(.400, .400, .056), .020, .060, 'brass', .003, 1); c.prism(oct8(.41, .41, .06), 0, .012, 'rubber', r=0); c.box((.70, .016, .006), 'lamp', at=(0, .335, .015), r=0); c.box((.70, .016, .006), 'lamp', at=(0, -.335, .015), r=0)
for i in range(6): c.box((.80, .105, .014), 'enamel', at=(0, -.275 + i * .11, .040), rot=(38, 0, 0), r=.004, n=1)
for x in (-.455, .455): c.box((.022, .16, .008), 'brass', at=(x, 0, .056), r=.003, n=1)
c = P('fan', ao=.3); rim(c, ngon(1.06, 16, pi / 16), ngon(.90, 16, pi / 16), 0, .24, 'graphite', .022, 1); rim(c, ngon(.925, 16, pi / 16), ngon(.888, 16, pi / 16), .10, .252, 'brass', .005, 1); c.cyl(.92, .92, 0, .012, 'rubber', seg=48, b=0); c.ring(.80, .83, .012, .020, 'lamp', seg=64)
for k in range(3): c.xf = T(rot=(0, 0, 90 + 120 * k)); c.prism([(.12, -.045), (.90, -.022), (.90, .022), (.12, .045)], .205, .235, 'graphite', r=.006, n=1); c.box((.50, .010, .004), 'brass', at=(.50, 0, .2365), r=0)
c.xf = I; c.prism(ngon(.17, 12), .20, .255, 'enamel2', r=.012, n=1); c.ring(.085, .105, .254, .260, 'brass', seg=32); c.cyl(.03, .03, .25, .262, 'lamp', seg=16, b=0)
for k in range(8): c.xf = T(rot=(0, 0, 45 * k)); c.box((.05, .16, .10), 'enamel', at=(.985, 0, .235), r=.012, n=1)
c.xf = I; f = P('fan.spin', ao=.15); f.cyl(.15, .15, .06, .17, 'graphite', seg=32, b=.012)
for k in range(8): f.xf = T(rot=(0, 0, 45 * k)) @ T((0, 0, .11), (26, 0, 0)); f.prism([(.12, -.06), (.50, -.15), (.84, -.13), (.86, .02), (.52, .07), (.12, .05)], -.006, .006, 'enamel', r=.003, n=1); f.prism([(.845, -.128), (.862, .018), (.872, .016), (.857, -.128)], -.007, .007, 'brass', r=0)
f.xf = I
def conduit(c, x, z, r, mat, joints=(), seam=None):
    """eight-sided pipe, 2 m up a wall, with sleeves and an optional line of light"""
    c.xf = T((x, 0, z), Y); c.prism(O8(r), 0, 2, mat, r=0)
    for y in (.03, 1.97, *joints): rim(c, O8(r * 1.22), O8(r * .96), y - .03, y + .03, 'graphite', .006, 1); rim(c, O8(r * 1.26), O8(r * 1.1), y - .008, y + .008, 'brass', .002, 1)
    c.xf = I
    for y in (.5, 1.5): c.box((r * 1.3, .05, z), 'graphite', at=(x, y, z / 2), r=.008, n=1); c.xf = T((x, y, z), Y); rim(c, O8(r * 1.12), O8(r * .96), -.02, .02, 'brass', .003, 1); c.xf = I
    if seam: c.box((.014, seam[1] - seam[0], .006), 'lamp', at=(x, (seam[0] + seam[1]) / 2, z + r * cos(pi / 8)), r=0)
c = P('pipe', ao=.2); conduit(c, 0, .22, .11, 'enamel', (1.0,), (1.12, 1.42))
c = P('pipes', ao=.2); c.lift = {'enamel2': .7}; conduit(c, -.42, .20, .11, 'enamel', (1.0,)); conduit(c, -.12, .15, .07, 'brass'); conduit(c, .10, .15, .07, 'graphite2'); conduit(c, .38, .22, .13, 'enamel2', (1.0,), (1.12, 1.42))
c.box((.40, .24, .07), 'graphite', at=(-.01, 1.0, .235), r=.014, n=1); c.prism(oct8(.17, .09, .025, -.01, 1.0), .268, .273, 'm_screen', r=0); [c.box((.018, h, .002), 'm_holo', at=(-.13 + i * .035, .945 + h / 2, .274), r=0) for i, h in enumerate((.04, .07, .05, .09, .10, .06, .08))]
def cat(x, s, n=9): return [(-1.5 + 3 * i / (n - 1), -s * (1 - (2 * i / (n - 1) - 1) ** 2), x) for i in range(n)]
c = P('cable', ao=0); c.tube(cat(0, .42), .030, 'rubber', smooth=3, seg=10); c.tube(cat(.045, .36), .009, 'brass', smooth=3, seg=6)
for i in range(1, 12): u = i / 6 - 1; c.xf = T((1.5 * u, -.42 * (1 - u * u), 0), (0, 0, math.degrees(math.atan(.84 * u / 1.5)))) @ T(rot=(0, 90, 0)); c.ring(.026, .038, -.020, .020, 'brass' if i % 3 == 0 else 'graphite', seg=16, b=.003)
c.xf = I; [(c.box((.10, .05, .16), 'graphite', at=(x, -.025, 0), r=.012, n=1), c.box((.106, .010, .166), 'brass', at=(x, -.030, 0), r=.002, n=1)) for x in (-1.45, 1.45)]
c = P('cables', ao=.15); c.prism([(-.21, 0), (.21, 0), (.21, .085), (.185, .085), (.165, .022), (-.165, .022), (-.185, .085), (-.21, .085)], 0, 2, 'graphite', at=(0, 2, 0), rot=(90, 0, 0), r=.004, n=1)
for x, r, m in ((-.125, .024, 'rubber'), (-.070, .018, 'rubber'), (-.028, .013, 'brassdark'), (.070, .026, 'rubber'), (.125, .016, 'enamel2')): c.cyl(r, r, 0, 2, m, at=(x, 0, .024 + r), rot=Y, seg=10, b=0)
c.box((.012, 1.94, .010), 'lamp', at=(.018, 1, .030), r=0); [c.box((s * 0 + .010, 1.98, .006), 'brass', at=(s * .197, 1, .086), r=0) for s in (1, -1)]
for y in (.25, 1, 1.75): c.prism([(-.225, 0), (.225, 0), (.225, .075), (.195, .105), (-.195, .105), (-.225, .075)], -.035, .035, 'graphite', at=(0, y, 0), rot=(90, 0, 0), r=.005, n=1); c.box((.26, .010, .004), 'brass', at=(0, y, .106), r=0)
# ---- globe: a ball of light in two orbits, on a slim stem from the ceiling
c = P('globe', ao=.1); c.xf = T(rot=(90, 0, 0)); c.prism(O8(.11), 0, .035, 'graphite', r=.008, n=1); rim(c, O8(.115), O8(.09), .022, .042, 'brass', .003, 1); c.xf = I; c.cyl(.009, .009, -1.30, -.03, 'brass', rot=Y, seg=12, b=0)
c.xf = T((0, -1.30, 0), (90, 0, 0)); c.prism(O8(.075), -.05, .035, 'graphite', r=.010, n=1); rim(c, O8(.082), O8(.06), -.005, .010, 'brass', .003, 1); c.xf = T((0, -1.635, 0)); c.ball(.235, 'globe', seg=40, n=22)
c.xf = T((0, -1.635, 0), (0, 0, 0)); c.ring(.300, .318, -.012, .012, 'brass', seg=72, b=.004); c.xf = T((0, -1.635, 0), (72, 0, 24)); c.ring(.272, .286, -.009, .009, 'graphite2', seg=72, b=.003); c.xf = T((0, -1.955, 0), Y); c.prism(O8(.030), -.02, .03, 'brass', r=.006, n=1); c.xf = I
# ---- lantern: a column of light between two caps, held off the wall
c = P('lantern', ao=.12); c.prism(oct8(.07, .19, .03), 0, .022, 'graphite', r=.005, n=1); rim(c, oct8(.075, .195, .032), oct8(.060, .180, .026), .008, .027, 'brass', .002, 1)
for y in (.155, -.155): c.box((.035, .028, .20), 'graphite', at=(0, y, .11), r=.006, n=1); c.xf = T((0, y, .20), Y); s = 1 if y > 0 else -1; c.prism(O8(.082), -.020, .020, 'graphite', r=.008, n=1); rim(c, O8(.087), O8(.070), -.006, .006, 'brass', .002, 1); c.prism(O8(.050), min(s * .015, s * .045), max(s * .015, s * .045), 'brass', r=.006, n=1); c.xf = I
c.xf = T((0, 0, .20), Y); c.prism(O8(.052), -.138, .138, 'lamp', r=0); c.xf = I
for k in range(4): c.xf = T((0, 0, .20), (0, 45 + 90 * k, 0)); c.box((.008, .29, .010), 'brass', at=(0, 0, .072), r=.002, n=1)
c.xf = I
export('kit-halls.glb')
