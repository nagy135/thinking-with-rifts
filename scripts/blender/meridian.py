# Devices as the space station builds them: ceramic plates on black frames, brass edges, light in the seams.
# Run: blender -b --python scripts/blender/meridian.py      `name@meridian` replaces `name` (see src/render/props/kit.ts variant).
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from lib import *
I = Matrix.Identity(4); FACES = [(0, 0, 0), (0, 180, 0), (0, 90, 0), (0, -90, 0), (90, 0, 0), (-90, 0, 0)]
def P(n, **k): return Part(n + '@meridian', **{'angle': 28, **k})
AXES = [T(), T(rot=(0, 0, 90)), T(rot=(0, 90, 0))]
def cage(c, light=.36):
    """twelve chamfered beams with a line of light, eight brass corners"""
    for ax in AXES:
        for a in range(4):
            c.xf = ax @ T(rot=(90 * a, 0, 0)); c.box((.66, .115, .115), 'graphite', at=(0, .3325, .3325), r=.030, n=1)
            c.xf = ax @ T(rot=(45 + 90 * a, 0, 0)); c.box((light, .030, .010), 'signal', at=(0, 0, .5290), r=.003, n=1)
            for s in (1, -1): c.box((.012, .044, .010), 'brass', at=(s * (light / 2 + .022), 0, .5290), r=.002, n=1)
    c.xf = I
    for x in (1, -1):
        for y in (1, -1):
            for z in (1, -1): c.box((.135, .135, .135), 'graphite2', at=(x * .3375, y * .3375, z * .3375), r=.034, n=1)
# ---- weighted cube: a drop of light in a ceramic cage
c = P('cube.body', ao=.2); c.lift = {'enamel': .85, 'graphite2': .8, 'brass': .6, 'graphite': .45}; cage(c)
for f in FACES:
    c.xf = T(rot=f)
    rim(c, oct8(.292, .292, .085), oct8(.232, .232, .096), .366, .401, 'enamel', .006); rim(c, oct8(.290, .290, .085), oct8(.226, .226, .0935), .325, .368, 'graphite', .004); rim(c, oct8(.230, .230, .095), oct8(.217, .217, .090), .330, .366, 'signal', 0)
    rim(c, oct8(.2325, .2325, .0963), oct8(.217, .217, .0900), .372, .394, 'brass', .003)
    for a in range(4): c.xf = T(rot=f) @ T(rot=(0, 0, 90 * a)); c.box((.10, .0050, .003), 'graphite', at=(0, .262, .4010), r=0); c.box((.012, .012, .003), 'graphite2', at=(.078, .262, .4012), rot=(0, 0, 45), r=0)
c.xf = I
b = P('cube.bob', ao=0, angle=15, weighted=False); down = (90, 0, 0)      # lathe z → -y: the drop points down
b.lathe([(0, -.125), (.056, -.085), (.104, -.010), (.092, .045), (.034, .185), (0, .272)], 'signal', rot=down, seg=8)
b.lathe([(.106, -.030), (.122, -.030), (.122, -.002), (.106, -.002)], 'brass', rot=down, seg=8, closed=True, r=.003)
for a in range(4): b.xf = T(rot=(0, 90 * a + 22.5, 0)); b.prism([(.100, -.02), (.150, .06), (.150, .10), (.138, .10), (.138, .066), (.094, .010)], -.005, .005, 'graphite', r=.0015)
b.xf = I; b.lathe([(.138, -.112), (.152, -.112), (.152, -.092), (.138, -.092)], 'brass', rot=down, seg=8, closed=True, r=.003)
# ---- lens cube: forward is -z
c = P('lens.body', ao=.2); c.lift = {'enamel2': .85, 'graphite2': .8, 'brass': .6, 'enamel': .85, 'graphite': .45}; cage(c, .30)
for i, f in enumerate(((0, 90, 0), (0, -90, 0), (90, 0, 0), (-90, 0, 0))):
    c.xf = T(rot=f); rim(c, oct8(.292, .292, .085), oct8(.150, .150, .055), .366, .401, 'enamel2', .006); rim(c, oct8(.290, .290, .085), oct8(.145, .145, .053), .32, .368, 'graphite', .004); rim(c, oct8(.166, .166, .0610), oct8(.148, .148, .054), .385, .406, 'brass', .003)
for a in range(4):      # chevrons on the four long sides point the way
    c.xf = T(rot=(0, 0, 90 * a))
    for k in (0, 1): z = .212 + k * .034; c.prism([(-.05, z - .012), (0, z + .032), (.05, z - .012), (.05, z - .030), (0, z + .014), (-.05, z - .030)], .4005, .4060, 'signal' if k else 'graphite2', rot=(-90, 0, 0), r=.0015)
c.xf = T(rot=(0, 180, 0)); rim(c, oct8(.292, .292, .085), oct8(.236, .236, .098), .34, .401, 'enamel2', .006)
c.lathe([(.205, .30), (.262, .345), (.262, .405), (.250, .418), (.226, .418), (.214, .405)], 'brass', seg=8, rot=(0, 0, 22.5), closed=True, r=.004); c.lathe([(.196, .385), (.214, .385), (.214, .404), (.196, .404)], 'signal', seg=8, rot=(0, 0, 22.5), closed=True)
c.xf = I; loops(c, [(oct8(.292, .292, .085), .34), (oct8(.292, .292, .085), .396)], 'enamel2', .006, closed=False); rim(c, oct8(.15, .15, .055), oct8(.13, .13, .048), .39, .403, 'signal', .002); rim(c, oct8(.20, .20, .073), oct8(.185, .185, .068), .39, .402, 'brass', .002); c.box((.10, .10, .012), 'graphite2', at=(0, 0, .398), rot=(0, 0, 45), r=.004)

# ---- floor button, z is up: an octagonal frame round a ceramic plate
c = P('button.base', ao=.12); c.lift = {'enamel': .6}
q8 = lambda r, n=96: [((r / cos((a + pi / 8) % (pi / 4) - pi / 8)) * cos(a), (r / cos((a + pi / 8) % (pi / 4) - pi / 8)) * sin(a)) for a in [2 * pi * (k + .5) / n for k in range(n)]]; rd = lambda r, n=96: [(r * cos(2 * pi * (k + .5) / n), r * sin(2 * pi * (k + .5) / n)) for k in range(n)]
loops(c, [(q8(.83), 0), (q8(.83), .030), (q8(.77), .066), (rd(.662), .066), (rd(.662), 0)], 'enamel', .005); loops(c, [(rd(.690), .060), (rd(.690), .074), (rd(.660), .074), (rd(.660), .060)], 'brass', .003); c.cyl(.66, .66, 0, .01, 'graphite', seg=64, b=0)
loops(c, [(q8(.842), 0), (q8(.842), .014), (q8(.82), .014), (q8(.82), 0)], 'brass', .003)
for a in range(8): c.prism(arcs(.712, .738, 45 * a + 6, 45 * a + 39), .060, .0705, 'signal', r=.002); c.xf = T(rot=(0, 0, 45 * a)); c.box((.040, .10, .012), 'graphite2', at=(.748, 0, .066), r=.004, n=1); c.xf = I
c = P('button.plate', ao=.08); c.lift = {'enamel': .8}
loops(c, [(rd(.645), .02), (rd(.645), .096), (rd(.625), .116), (rd(.470), .116), (rd(.462), .104), (rd(.436), .104), (rd(.428), .116)], 'enamel', .003, closed=False); loops(c, [(rd(.460), .098), (rd(.460), .1125), (rd(.438), .1125), (rd(.438), .098)], 'signal', 0)
for a in range(3):
    c.xf = T(rot=(0, 0, 120 * a + 90)); c.prism([(.500, -.052), (.500, .052), (.585, .030), (.585, -.030)], .1155, .1195, 'graphite', r=.0015)
    c.prism([(.060, 0), (.130, .045), (.300, 0), (.130, -.045)], .1155, .1200, 'graphite2', r=.0015); c.box((.075, .012, .004), 'graphite', at=(.355, 0, .1175), r=.0010)
c.xf = I

# ---- pedestal, z is up
c = P('pedestal.base', ao=.15); c.lift = {'enamel': .75}; R8 = (0, 0, 22.5)
c.lathe([(0, 0), (.215, 0), (.215, .018), (.165, .052), (.100, .052), (.064, .110), (.056, .72), (.100, .84), (.100, .90), (0, .90)], 'graphite', seg=8, rot=R8, r=.004); c.lathe([(.215, .004), (.223, .004), (.223, .014), (.215, .018)], 'brass', seg=8, rot=R8, closed=True)
for a in range(4):
    c.xf = T(rot=(0, 0, 90 * a))
    c.prism([(-.036, .13), (.036, .13), (.036, .64), (.020, .715), (-.020, .715), (-.036, .64)], .060, .076, 'enamel', rot=(90, 0, 0), r=.003, n=1); c.box((.0060, .003, .40), 'signal', at=(0, -.0765, .37), r=0)
    c.xf = T(rot=(0, 0, 90 * a + 45)); c.box((.030, .006, .012), 'brass', at=(0, -.066, .16), r=.001); c.box((.030, .006, .012), 'brass', at=(0, -.066, .62), r=.001)
c.xf = I; c.lathe([(0, .82), (.118, .82), (.156, .955), (.156, 1.016), (.144, 1.030), (.092, 1.030), (.084, 1.0), (0, 1.0)], 'enamel', seg=8, rot=R8, r=.004); c.lathe([(.120, .815), (.128, .826), (.124, .842), (.112, .842)], 'brass', seg=8, rot=R8, closed=True, r=.001); c.lathe([(.150, .966), (.1605, .966), (.1605, .982), (.150, .982)], 'signal', seg=8, rot=R8, closed=True)
c = P('pedestal.cap', ao=.06); c.lathe([(0, .99), (.074, .99), (.074, 1.046), (.064, 1.060), (.046, 1.060), (.044, 1.055), (0, 1.055)], 'graphite', seg=8, rot=R8, r=.002); c.lathe([(0, 1.05), (.041, 1.05), (.041, 1.0575), (.034, 1.063), (0, 1.063)], 'signal', seg=8, rot=R8); c.lathe([(.0655, 1.046), (.076, 1.046), (.076, 1.054), (.0655, 1.060)], 'brass', seg=8, rot=R8, closed=True)

# ---- exit: a capsule. interior 2 x 3 x 2, doorway at z = +1, origin at the floor centre
c = P('exit.shell', ao=.6); c.lift = {'enamel2': .7, 'lampcool': 1}
rim(c, gate(1.34, 3.34, .52, -.02), gate(1.085, 3.085, .40, -.01), .86, 1.19, 'enamel', .012); rim(c, gate(1.22, 3.22, .465, -.02), gate(1.12, 3.12, .42, -.01), 1.18, 1.235, 'enamel', .010); rim(c, gate(1.105, 3.105, .41, -.02), gate(.985, 2.985, .33, .004), 1.04, 1.13, 'graphite', .006)
rim(c, gate(1.122, 3.122, .42, -.02), gate(1.095, 3.095, .405, -.01), 1.10, 1.250, 'brass', .005); rim(c, gate(1.002, 3.002, .34, -.01), gate(.972, 2.972, .325, .005), 1.05, 1.155, 'brass', .004); rim(c, gate(1.075, 3.075, .395, -.005), gate(1.035, 3.035, .372, -.002), 1.122, 1.144, 'signal', .003); rim(c, gate(1.345, 3.345, .522, -.02), gate(1.325, 3.325, .512, -.01), 1.15, 1.200, 'brass', .004)
for s in (1, -1):
    c.box((.070, 1.90, .024), 'brass', at=(s * 1.17, 1.32, 1.242), r=.006, n=1); c.box((.040, 1.80, .024), 'lampcool', at=(s * 1.17, 1.32, 1.250), r=.004, n=1)
    c.box((.16, .30, .10), 'graphite2', at=(s * 1.255, .15, 1.20), r=.020, n=1)
c.box((.66, .060, .030), 'brass', at=(0, 3.170, 1.238), r=.008, n=1); c.box((.60, .032, .030), 'lampcool', at=(0, 3.170, 1.246), r=.004, n=1)
rim(c, gate(1.20, 3.20, .45, -.05), gate(1.00, 3.00, .34, -.01), -1.16, .92, 'graphite', .02)
for z in (-1.02, -.52, -.02, .48): rim(c, gate(1.27, 3.27, .49, -.05), gate(1.19, 3.19, .445, -.02), z - .07, z + .07, 'enamel', .012)
for z in (-.77, -.27, .23): rim(c, gate(1.212, 3.212, .456, -.05), gate(1.19, 3.19, .445, -.02), z - .012, z + .012, 'brass', 0)
# cabin: satin black lining, hoops and blades of light, brass seams; the back wall is a stepped fan of light around a great gauge
LX, GY = 'lampcool', 1.62
for z in (-.74, -.05, .64): rim(c, gate(1.002, 3.002, .34, -.005), gate(.980, 2.980, .328, 0), z - .245, z + .245, 'enamel', .008); [rim(c, gate(.983, 2.983, .329, 0), gate(.976, 2.976, .326, 0), z + q - .004, z + q + .004, 'brass', 0) for q in (-.225, .225)]
for z in (-.395, .295): rim(c, gate(1.001, 3.001, .34, -.004), gate(.986, 2.986, .331, 0), z - .035, z + .035, LX, 0)
for s in (1, -1):
    for z, y0, y1 in ((-.83, .34, 2.30), (-.74, .34, 2.46), (-.65, .34, 2.30), (-.14, 1.16, 2.30), (-.05, 1.16, 2.46), (.04, 1.16, 2.30), (.64, .34, 2.46)): c.box((.010, y1 - y0, .020), LX, at=(s * .977, (y0 + y1) / 2, z), r=0); c.box((.012, .030, .030), 'brass', at=(s * .976, y0 - .015, z), r=0); c.box((.012, .030, .030), 'brass', at=(s * .976, y1 + .015, z), r=0)
    c.box((.030, .050, 1.5), 'brass', at=(s * .90, 1.0, -.1), r=.008, n=1); [c.box((.09, .022, .030), 'graphite', at=(s * .945, 1.0, z), r=.004, n=1) for z in (-.65, -.1, .45)]; c.box((.010, .006, 1.72), 'brass', at=(s * .977, .20, -.1), r=0)
c.box((2.36, 3.16, .12), 'graphite', at=(0, 1.58, -1.1), r=.03, n=1); c.prism(gate(.99, 2.99, .335), -1.05, -1.035, 'enamel', r=0); c.box((1.98, .1, 2.16), 'graphite', at=(0, -.045, .1), r=.01); c.box((2.3, .12, 2.3), 'graphite', at=(0, -.075, .05), r=.03)
c.prism(oct8(.56, .74, .16, 0, .08), 2.955, 2.972, LX, rot=(-90, 0, 0), r=0); c.xf = T((0, 2.962, -.08), (90, 0, 0)); rim(c, oct8(.60, .78, .175), oct8(.555, .735, .158), -.012, .020, 'brass', .004, 1); [c.box((1.12, .012, .016), 'graphite', at=(0, y, .010), r=0) for y in (-.48, -.32, -.16, 0, .16, .32, .48)]; c.xf = I
c.xf = T((0, .006, 0), (-90, 0, 0)); c.ring(.735, .785, -.002, .006, 'signal', seg=72, b=0); c.ring(.835, .845, -.002, .005, 'brass', seg=72, b=0); c.ring(.560, .568, -.002, .005, 'brass', seg=64, b=0); c.ticks(.665, .705, 72, .006, .003, LX, h=.004, big=6, bigr=.625); c.xf = I
c.xf = T((0, 0, -1.035))
for s in (1, -1):
    for x, w, y0, y1 in ((.715, .046, .30, 2.58), (.795, .028, .30, 2.40), (.862, .018, .30, 2.22), (.918, .010, .30, 2.04)): c.box((w, y1 - y0, .012), LX, at=(s * x, (y0 + y1) / 2, .006), r=0); c.box((w + .012, .022, .020), 'brass', at=(s * x, y0 - .011, .008), r=0); c.box((w + .012, .022, .020), 'brass', at=(s * x, y1 + .011, .008), r=0)
    c.box((.006, 2.40, .008), 'brass', at=(s * .668, 1.44, .004), r=0)
for i, w in enumerate((.86, .62, .38)): c.box((w, .010, .010), 'brass', at=(0, .80 - i * .055, .005), r=0)
# gauge: degrees away from Down, a black glass dial in a brass bezel in front of a ring of light
c.xf = T((0, GY, -1.035)); c.ring(.585, .622, 0, .014, LX, seg=96, b=0); c.lathe([(0, 0), (.568, 0), (.568, .040), (.545, .062), (.505, .062), (.498, .040), (0, .040)], 'graphite', seg=96, r=.004); c.ring(.560, .574, .020, .046, 'brass', seg=96, b=.003); c.ring(.496, .507, .040, .067, 'brass', seg=96, b=.002); c.cyl(.497, .497, .038, .0415, 'm_screen', seg=72, b=0)
c.ticks(.462, .482, 180, .0028, .043, LX, h=.002); c.ticks(.440, .482, 36, .0050, .0432, LX, h=.002); c.ticks(.418, .482, 12, .0085, .0434, LX, h=.002); c.ring(.486, .489, .0415, .0435, 'brass', seg=96, b=0); c.ring(.262, .266, .0415, .0435, 'brass', seg=72, b=0); c.ticks(.245, .258, 60, .0025, .0428, 'brass', h=.002)
SEG = {'0': 'abcdef', '1': 'bc', '2': 'abged', '3': 'abgcd', '5': 'afgcd', '6': 'afgedc', '8': 'abcdefg', '9': 'abcfgd'}
def num(c, txt, x, y, h, z):
    w = h * .52; t = h * .13; adv = w + h * .30; x -= adv * (len(txt) - 1) / 2; Q = {'a': (0, h / 2, 1), 'd': (0, -h / 2, 1), 'g': (0, 0, 1), 'b': (w / 2, h / 4, 0), 'c': (w / 2, -h / 4, 0), 'f': (-w / 2, h / 4, 0), 'e': (-w / 2, -h / 4, 0)}
    for ch in txt:
        for q in SEG[ch]: dx, dy, hor = Q[q]; c.box((w - t * .3, t, .002) if hor else (t, h / 2 - t * .3, .002), LX, at=(x + dx, y + dy, z), r=0)
        x += adv
for a in range(0, 360, 30): num(c, str(min(a, 360 - a)), .360 * sin(radians(a)), -.360 * cos(radians(a)), .036, .0434)
c.xf = T((0, 2.60, -1.035)); [c.prism(arcs(.122, .134, a0, a1, 14), 0, .010, 'brass', r=0) for a0, a1 in ((100, 260), (280, 440))]; c.box((.008, .24, .010), 'brass', at=(0, .055, .005), r=0); c.prism([(-.032, -.040), (.032, -.040), (.032, -.066), (0, -.125), (-.032, -.066)], 0, .012, 'brass', r=.002, n=1); [c.box((.040, .008, .010), 'brass', at=(s * .088, 0, .005), r=0) for s in (1, -1)]; c.xf = I
# its needle, origin on the axis: a slim plumb line with a drop at the tip, hub of brass
n = P('exit.needle', ao=0); n.box((.0070, .40, .006), 'signal', at=(0, -.075, .053), r=0); n.prism([(0, -.412), (.026, -.300), (0, -.262), (-.026, -.300)], .049, .060, 'signal', r=.002, n=1); n.ring(.048, .060, .046, .056, 'brass', seg=40, b=.001); n.cyl(.026, .022, .046, .068, 'brass', seg=32, b=.003); n.prism(ngon(.020, 16), .1, .1005, 'brass', at=(0, .125, -.045), r=0)
c = P('exit.halo', ao=.2); c.xf = T(rot=(-90, 0, 0)); c.lathe([(0, .16), (.60, .16), (.60, .235), (.50, .30), (0, .30)], 'graphite', seg=48, r=.01); c.lathe([(.50, .262), (.575, .262), (.575, .288), (.50, .288)], 'signal', seg=64, closed=True)
for a in range(3): c.xf = T(rot=(0, 120 * a, 0)) @ T(rot=(-90, 0, 0)); c.prism(arcs(.44, .62, 0, 64, 8), .300, .345, 'enamel', r=.006); c.prism(arcs(.60, .635, 4, 60, 8), .285, .335, 'brass', r=.003)
c.xf = I
# leaf: x 0 (centre of the doorway) .. 0.985, 3 m high. Ceramic panels, a slit window, a seam of light where the leaves meet
c = P('exit.door', ao=.12); c.lift = {'enamel': .8, 'graphite': .5}
for x0, y0, x1, y1 in ((0, 0, .235, 2.985), (.365, 0, .985, 2.985), (.235, 0, .365, .62), (.235, 2.42, .365, 2.985)): c.box((x1 - x0, y1 - y0, .040), 'graphite', at=((x0 + x1) / 2, (y0 + y1) / 2, 0), r=0)
c.box((.13, 1.8, .012), 'glass', at=(.30, 1.52, 0), r=0)
for s in (1, -1):
    c.xf = Matrix.Diagonal((1, 1, s, 1))
    c.prism([(.052, .14), (.205, .14), (.205, 2.84), (.052, 2.84)], .018, .032, 'enamel', r=.004, n=1); c.prism([(.395, .14), (.945, .14), (.945, .88), (.700, 1.125), (.395, 1.125)], .018, .032, 'enamel', r=.004, n=1); c.prism([(.395, 1.165), (.716, 1.165), (.945, .936), (.945, 2.62), (.725, 2.84), (.395, 2.84)], .018, .032, 'enamel', r=.004, n=1)
    rim(c, oct8(.078, .918, .034, .30, 1.52), oct8(.062, .902, .027, .30, 1.52), .014, .036, 'brass', .003); c.box((.010, 2.70, .006), 'signal', at=(.030, 1.49, .021), r=0); c.box((.22, .012, .004), 'graphite', at=(.80, .40, .0325), r=0); c.box((.22, .012, .004), 'graphite', at=(.80, .36, .0325), r=0); c.box((.12, .020, .010), 'brass', at=(.12, 1.24, .034), r=.003, n=1)
c.xf = I; c.box((.012, 2.96, .050), 'brass', at=(.006, 1.49, 0), r=.003, n=1)
# ---- sentry: an eye on a slim mast. Origin 0.5 m above the floor; head and scope have their own pivots, forward is -z
c = P('sentry.tripod', ao=.18)
for a in range(3): c.xf = T(rot=(0, 120 * a, 0)); c.prism([(.030, -.12), (.055, -.10), (.300, -.470), (.300, -.500), (.225, -.500), (.225, -.480), (.030, -.250)], -.018, .018, 'enamel', r=.004, n=1); c.box((.085, .014, .050), 'graphite2', at=(.262, -.493, 0), r=.004, n=1); c.box((.004, .10, .008), 'signal', at=(.1500, -.235, 0), rot=(0, 0, 33.5), r=0)
c.xf = I; c.lathe([(0, -.27), (.050, -.27), (.058, -.24), (.058, -.10), (.034, -.06), (.034, .07), (.062, .10), (.062, .118), (0, .118)], 'graphite', rot=(-90, 0, 0), seg=8, r=.003); [c.lathe([(.032, y), (.042, y), (.042, y + .012), (.032, y + .012)], 'brass', rot=(-90, 0, 0), seg=8, closed=True) for y in (-.045, .045)]
c = P('sentry.head', ao=.15); c.lathe([(0, 0), (.120, 0), (.130, .012), (.130, .034), (.110, .046), (0, .046)], 'enamel', rot=(-90, 0, 0), seg=8, r=.003); c.lathe([(.128, .016), (.134, .016), (.134, .024), (.128, .024)], 'signal', rot=(-90, 0, 0), seg=8, closed=True)
for s in (1, -1): c.prism([(-.055, .03), (.055, .03), (.040, .150), (.018, .205), (-.018, .205), (-.040, .150)], s * .122 - .012, s * .122 + .012, 'enamel', rot=(0, 90, 0), r=.004, n=1); c.cyl(.026, .026, -.006, .006, 'brass', at=(s * .136, .16, 0), rot=(0, 90, 0), seg=8, b=.002)
c = P('sentry.scope', ao=.12); c.lift = {'enamel2': .7}
loops(c, [(oct8(.060, .056, .026), .200), (oct8(.082, .076, .034), .150), (oct8(.090, .084, .037), -.120), (oct8(.080, .074, .033), -.170)], 'graphite', .003, closed=False)
for s in (1, -1): c.prism([(-.150, -.034), (-.150, .040), (-.100, .062), (.060, .062), (.110, .030), (.080, -.034)], s * .094 - .006, s * .094 + .006, 'enamel2', rot=(0, -90, 0), r=.003, n=1)
loops(c, [([(.040, .088), (.060, .076), (.060, .098), (.040, .104), (-.040, .104), (-.060, .098), (-.060, .076), (-.040, .088)][::-1], -.150), ([(.040, .088), (.060, .076), (.060, .098), (.040, .104), (-.040, .104), (-.060, .098), (-.060, .076), (-.040, .088)][::-1], .060)], 'enamel2', .003, closed=False)
rim(c, oct8(.084, .078, .035), oct8(.066, .060, .027), -.205, -.165, 'brass', .003); rim(c, oct8(.060, .054, .024), oct8(.046, .040, .018), -.182, -.165, 'graphite', 0); loops(c, [(oct8(.044, .038, .017), -.186), (oct8(.044, .038, .017), -.165)], 'signal', .003, closed=False)
for i in range(5): loops(c, [(oct8(.088, .082, .036), .112 + i * .016), (oct8(.088, .082, .036), .119 + i * .016)], 'graphite2' if i == 4 else 'enamel', .001, closed=False)
c.box((.030, .010, .120), 'signal', at=(0, .1055, -.05), r=.002, n=1)
def seg8(f, **k):
    for a in range(8): yield T(rot=(0, 0, 45 * a))
# ---- funnel: a ring that throws a column of moving air. Frame, and two sets of segments that float in front of it
c = P('funnel.base', ao=.25); c.lift = {'enamel2': .7}; q8 = lambda r, n=64: [((r / cos((a + pi / 8) % (pi / 4) - pi / 8)) * cos(a), (r / cos((a + pi / 8) % (pi / 4) - pi / 8)) * sin(a)) for a in [2 * pi * (k + .5) / n for k in range(n)]]; rd = lambda r, n=64: [(r * cos(2 * pi * (k + .5) / n), r * sin(2 * pi * (k + .5) / n)) for k in range(n)]
loops(c, [(q8(1.27), 0), (q8(1.27), .09), (q8(1.20), .15), (rd(1.05), .15), (rd(1.00), .10), (rd(1.00), 0)], 'graphite', .008, 1); loops(c, [(q8(1.285), .03), (q8(1.285), .055), (q8(1.26), .055), (q8(1.26), .03)], 'brass', 0); loops(c, [(rd(1.062), .14), (rd(1.062), .175), (rd(1.035), .175), (rd(1.035), .14)], 'brass', .003, 1); loops(c, [(rd(1.030), .11), (rd(1.030), .150), (rd(1.002), .130), (rd(1.002), .11)], 'signal', 0)
for a in range(4):
    c.xf = T(rot=(0, 0, 90 * a + 45)); c.prism([(1.10, -.36), (1.215, -.40), (1.215, .40), (1.10, .36)], .10, .185, 'enamel2', r=.010, n=1); [c.box((.050, .012, .006), 'graphite', at=(1.158, y, .186), r=0) for y in (-.06, 0, .06)]
    c.xf = T(rot=(0, 0, 90 * a)); c.box((.13, .34, .06), 'enamel', at=(1.155, 0, .165), r=.012, n=1); c.box((.026, .22, .008), 'signal', at=(1.155, 0, .197), r=0)
c.xf = I; c.cyl(1.02, 1.02, 0, .012, 'graphite', seg=48, b=0); [loops(c, [(rd(r, 48), .010), (rd(r, 48), .022), (rd(r - .012, 48), .022), (rd(r - .012, 48), .010)], 'graphite2', 0) for r in (.92, .74, .52)]
c.lathe([(0, .01), (.26, .01), (.26, .05), (.17, .10), (0, .10)], 'enamel', seg=8, rot=(0, 0, 22.5), r=.006); c.lathe([(0, .10), (.12, .10), (.10, .125), (0, .125)], 'signal', seg=8, rot=(0, 0, 22.5)); c.lathe([(.125, .095), (.150, .095), (.150, .118), (.125, .118)], 'brass', seg=8, rot=(0, 0, 22.5), closed=True)
c = P('funnel.rotor', ao=.10); c.lift = {'enamel2': .7}
for a in range(6): c.prism(arcs(.80, .955, 60 * a + 4, 60 * a + 50, 8), .16, .25, 'enamel2' if a % 2 else 'enamel', r=.012, n=1); c.prism(arcs(.775, .802, 60 * a + 8, 60 * a + 46, 8), .18, .23, 'signal', r=0); c.prism(arcs(.865, .88, 60 * a + 8, 60 * a + 46, 8), .249, .254, 'brass', r=0)
c = P('funnel.inner', ao=.10)
for a in range(3): c.prism(arcs(.46, .60, 120 * a + 8, 120 * a + 88, 12), .24, .31, 'enamel', r=.010, n=1); c.prism(arcs(.598, .616, 120 * a + 14, 120 * a + 82, 12), .26, .29, 'brass', r=0); c.prism(arcs(.438, .461, 120 * a + 14, 120 * a + 82, 12), .255, .295, 'signal', r=0)
R8 = (0, 0, 22.5)
# ---- laser emitter: a lens between three claws
c = P('laser.base', ao=.12); c.lift = {'enamel2': .7}; c.lathe([(0, 0), (.36, 0), (.36, .035), (.30, .075), (0, .075)], 'graphite', seg=8, rot=R8, r=.006); c.lathe([(.352, .008), (.368, .008), (.368, .024), (.352, .024)], 'brass', seg=8, rot=R8, closed=True); c.lathe([(.10, .07), (.23, .07), (.23, .115), (.17, .165), (.10, .165)], 'enamel', seg=8, rot=R8, closed=True, r=.005)
c.lathe([(0, .10), (.10, .10), (.10, .19), (.072, .235), (0, .235)], 'graphite', seg=24, r=.004); c.lathe([(.098, .168), (.112, .168), (.112, .182), (.098, .182)], 'signal', seg=24, closed=True); c.lathe([(0, .23), (.052, .23), (.044, .262), (.022, .282), (0, .286)], 'signal', seg=20); c.lathe([(.050, .225), (.070, .225), (.066, .250), (.050, .250)], 'brass', seg=24, closed=True)
for a in range(3):
    c.xf = T(rot=(0, 0, 90 + 120 * a)); c.prism([(.115, .15), (.225, .11), (.245, .135), (.215, .200), (.100, .335), (.080, .335), (.080, .315), (.135, .230)], -.022, .022, 'enamel2', rot=(90, 0, 0), r=.004, n=1); c.prism([(.078, .318), (.098, .318), (.098, .345), (.070, .345)], -.016, .016, 'brass', rot=(90, 0, 0), r=.002, n=1)
    c.xf = T(rot=(0, 0, 30 + 120 * a)); c.box((.05, .012, .006), 'signal', at=(.315, 0, .070), rot=(0, 33.7, 0), r=0)
# ---- receiver: an open iris, closes round the beam when it is hit (core turns)
c = P('receiver.base', ao=.15); c.lift = {'enamel2': .7}; q24 = lambda r: q8(r, 40); r24 = lambda r: rd(r, 40)
loops(c, [(q24(.455), 0), (q24(.455), .05), (q24(.415), .105), (r24(.335), .105), (r24(.300), .035)], 'graphite', .005, 1, closed=False); loops(c, [(q24(.465), .012), (q24(.465), .028), (q24(.45), .028), (q24(.45), .012)], 'brass', 0); loops(c, [(r24(.345), .10), (r24(.345), .122), (r24(.322), .122), (r24(.322), .10)], 'brass', .003, 1); loops(c, [(r24(.318), .09), (r24(.318), .108), (r24(.298), .100), (r24(.298), .06)], 'signal', 0)
for m in seg8(c): c.xf = m; c.prism(arcs(.358, .392, 6, 39, 4), .100, .118, 'enamel2', r=.003, n=1); c.prism(arcs(.225, .240, 6, 39, 4), .034, .046, 'signal', r=0)
c.xf = I; c.lathe([(0, .03), (.20, .03), (.17, .05), (0, .05)], 'enamel', seg=8, rot=R8, r=.003)
c = P('receiver.core', ao=.08); c.lathe([(0, .05), (.075, .05), (.075, .075), (0, .075)], 'graphite', seg=8, rot=R8, r=.003); c.lathe([(0, .07), (.050, .085), (.034, .125), (0, .145)], 'signal', seg=8, rot=R8)
for a in range(4): c.xf = T(rot=(0, 0, 90 * a)); c.prism([(.070, -.030), (.165, -.075), (.285, -.020), (.285, .010), (.180, -.020), (.080, .025)], .082, .096, 'enamel2', r=.003, n=1); c.box((.10, .006, .003), 'brass', at=(.215, -.030, .097), rot=(0, 0, 17), r=0)
c.xf = I
# ---- relay: ring on a mast, a crystal in a gimbal
c = P('relay.base', ao=.1); c.lift = {'enamel2': .7}; loops(c, [(q24(.355), -.030), (q24(.355), .030), (r24(.305), .030), (r24(.305), -.030)], 'graphite', .005, 1); loops(c, [(r24(.308), -.010), (r24(.308), .010), (r24(.299), .010), (r24(.299), -.010)], 'signal', 0); loops(c, [(q24(.362), -.008), (q24(.362), .008), (q24(.352), .008), (q24(.352), -.008)], 'brass', 0)
for a in range(4):
    for z in (1, -1): c.xf = T(rot=(0, 0, 90 * a + 45)) @ Matrix.Diagonal((1, 1, z, 1)); c.prism(arcs(.314, .344, -32, 32, 6), .028, .038, 'enamel2', r=.002, n=1)
c.xf = I; [c.cyl(.026, .026, y - .03, y + .03, 'brass', rot=(-90, 0, 0), seg=8, b=.003) for y in (.37, -.37)]
c = P('relay.core', ao=.05, angle=15); c.lathe([(.222, -.010), (.240, -.010), (.240, .010), (.222, .010)], 'brass', rot=(0, 90, 0), seg=40, closed=True); c.lathe([(.162, -.008), (.176, -.008), (.176, .008), (.162, .008)], 'graphite2', rot=(90, 0, 0), seg=32, closed=True); c.lathe([(0, -.115), (.075, 0), (0, .115)], 'signal', rot=(-90, 0, 0), seg=6); [c.cyl(.005, .005, a, b_, 'steel', rot=(90, 0, 0), seg=6, b=0) for a, b_ in ((-.235, -.10), (.10, .235))]
c = P('relay.foot', ao=.12); c.lathe([(0, 0), (.24, 0), (.24, .02), (.17, .05), (.06, .05), (.040, .12), (.040, .16), (0, .16)], 'graphite', rot=(-90, 0, 0), seg=8, r=.004); c.lathe([(.236, .004), (.248, .004), (.248, .014), (.236, .014)], 'brass', rot=(-90, 0, 0), seg=8, closed=True); c.lathe([(.038, .13), (.046, .13), (.046, .145), (.038, .145)], 'signal', rot=(-90, 0, 0), seg=8, closed=True)
# ---- bridge source: a slot of light in an armoured bar, long side along x
c = P('bridge.base', ao=.12); c.lift = {'enamel2': .7}; X90 = (0, 90, 0)
c.prism([(0, -.13), (0, .13), (-.06, .13), (-.11, .085), (-.11, -.085), (-.06, -.13)], -.80, .80, 'graphite', rot=X90, r=.006, n=1)
for s in (1, -1):
    c.prism([(-.095, s * .034), (-.095, s * .100), (-.150, s * .072), (-.200, s * .040), (-.200, s * .028)], -.70, .70, 'enamel2', rot=X90, r=.004, n=1); c.box((1.40, .006, .008), 'brass', at=(0, s * .031, .199), r=0); c.box((1.5, .008, .010), 'signal', at=(0, s * .108, .090), rot=(s * -45, 0, 0), r=0)
    c.prism([(0, -.15), (0, .15), (-.10, .15), (-.215, .06), (-.215, -.06), (-.10, -.15)], s * .775 - .045, s * .775 + .045, 'enamel', rot=X90, r=.008, n=1); c.box((.008, .14, .10), 'brass', at=(s * .823, 0, .085), r=.003, n=1); c.box((.045, .016, .008), 'signal', at=(s * .775, 0, .214), r=0)
c.box((1.40, .050, .014), 'signal', at=(0, 0, .125), r=0); [c.box((.010, .056, .060), 'graphite', at=(-.6 + i * .15, 0, .150), r=0) for i in range(9)]
# ---- launch pad: the tongue points at the target
c = P('pad.base', ao=.15); c.lift = {'enamel2': .7}; loops(c, [(oct8(.80, .80, .22), 0), (oct8(.80, .80, .22), .035), (oct8(.76, .76, .20), .070)], 'graphite', .006, 1, closed=False); rim(c, oct8(.815, .815, .226), oct8(.795, .795, .218), .008, .024, 'brass', 0)
for s in (1, -1): c.prism([(s * .615, -.50), (s * .735, -.44), (s * .735, .44), (s * .615, .50)][::s], .060, .095, 'enamel', r=.006, n=1); c.box((.022, .70, .008), 'signal', at=(s * .675, 0, .097), r=0); c.box((.10, .10, .09), 'graphite2', at=(s * .60, .66, .08), r=.014, n=1)
c.cyl(.036, .036, -.56, .56, 'brass', at=(0, .66, .09), rot=X90, seg=12, b=0); rim(c, oct8(.57, .64, .10, 0, -.02), oct8(.55, .62, .092, 0, -.02), .066, .074, 'signal', 0)
c = P('pad.tongue', ao=.08); c.lift = {'enamel': .7}; c.prism([(-.54, 0), (-.54, -1.10), (-.42, -1.22), (.42, -1.22), (.54, -1.10), (.54, 0)], 0, .040, 'enamel', r=.006, n=1); c.prism([(-.47, -.06), (-.47, -1.08), (-.39, -1.16), (.39, -1.16), (.47, -1.08), (.47, -.06)], .038, .044, 'graphite', r=0)
for i in range(3): y = -1.0 + i * .3; c.prism([(-.32, y), (0, y + .20), (.32, y), (.32, y - .085), (0, y + .115), (-.32, y - .085)], .043, .052, 'signal', r=0)
# ---- gravity curtain corner, dropper
c = P('plumb.emitter', ao=.1); c.lathe([(0, 0), (.16, 0), (.16, .02), (.11, .05), (0, .05)], 'graphite', seg=8, rot=R8, r=.003); c.lathe([(.152, .006), (.166, .006), (.166, .015), (.152, .015)], 'brass', seg=8, rot=R8, closed=True); c.lathe([(0, .05), (.055, .05), (.055, .085), (.030, .13), (0, .13)], 'brass', seg=8, rot=R8, r=.002); c.lathe([(0, .13), (.024, .14), (0, .235)], 'signal', seg=8, rot=R8)
c = P('dropper.tube', ao=.25); c.lift = {'enamel2': .7}; loops(c, [(q8(.80, 48), 0), (q8(.80, 48), .06), (q8(.72, 48), .12), (rd(.60, 48), .12), (rd(.60, 48), 0)], 'graphite', .006, 1); loops(c, [(q8(.812, 48), .02), (q8(.812, 48), .04), (q8(.795, 48), .04), (q8(.795, 48), .02)], 'brass', 0)
loops(c, [(q8(.665, 48), .47), (q8(.690, 48), .52), (q8(.690, 48), .62), (q8(.665, 48), .66), (rd(.585, 48), .66), (rd(.585, 48), .47)], 'enamel2', .005, 1); loops(c, [(rd(.60, 48), .655), (rd(.60, 48), .672), (rd(.58, 48), .672), (rd(.58, 48), .655)], 'brass', 0); loops(c, [(q8(.697, 48), .56), (q8(.697, 48), .58), (q8(.685, 48), .58), (q8(.685, 48), .56)], 'signal', 0); c.ring(.56, .60, .0, .5, 'glass', seg=40, b=0); c.cyl(.6, .6, .0, .01, 'graphite', seg=32, b=0)
for a in range(4): c.xf = T(rot=(0, 0, 90 * a)); c.box((.055, .12, .40), 'graphite', at=(.635, 0, .30), r=.010, n=1); c.box((.006, .016, .28), 'signal', at=(.665, 0, .30), r=0)
c.xf = I
export('kit-meridian.glb')
