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
for z in (-.74, -.05, .64): rim(c, gate(1.002, 3.002, .34, -.005), gate(.980, 2.980, .328, 0), z - .245, z + .245, 'enamel2', .008)      # ceramic lining with hoops of light between
for z in (-.395, .295): rim(c, gate(1.001, 3.001, .34, -.004), gate(.986, 2.986, .331, 0), z - .035, z + .035, 'lampcool', 0)
c.box((2.36, 3.16, .12), 'graphite', at=(0, 1.58, -1.1), r=.03, n=1); c.prism(gate(.99, 2.99, .335), -1.05, -1.035, 'enamel2', r=0); c.box((1.98, .1, 2.16), 'graphite', at=(0, -.045, .1), r=.01); c.box((2.3, .12, 2.3), 'graphite', at=(0, -.075, .05), r=.03)
c.xf = T((0, .006, 0), (-90, 0, 0)); rim(c, oct8(.80, .80, .30), oct8(.76, .76, .285), -.002, .006, 'signal', 0); rim(c, oct8(.86, .86, .322), oct8(.845, .845, .317), -.002, .005, 'brass', 0); c.xf = I
for s in (1, -1): c.box((.030, .050, 1.5), 'brass', at=(s * .90, 1.0, -.1), r=.008, n=1); [c.box((.09, .022, .030), 'graphite', at=(s * .945, 1.0, z), r=.004, n=1) for z in (-.65, -.1, .45)]
c.xf = T((0, 1.62, -1.035)); loops(c, [(oct8(.36, .50, .14), 0), (oct8(.36, .50, .14), .030)], 'graphite', .006, closed=False); rim(c, oct8(.385, .525, .150), oct8(.36, .50, .14), 0, .040, 'brass', .004); c.ticks(.255, .285, 48, .005, .031, 'lampcool', big=12, bigr=.225); c.box((.008, .22, .008), 'signal', at=(0, .01, .036), r=0); c.prism([(0, -.27), (.045, -.135), (0, -.095), (-.045, -.135)], .031, .042, 'signal', r=.002); c.xf = I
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
export('kit-meridian.glb')
