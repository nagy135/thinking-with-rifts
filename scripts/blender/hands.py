# The player's figure as seen through rifts. The tools in the hand are in tools.py. Run: blender -b --python scripts/blender/hands.py
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from lib import *
# ---- figure: pivots at the joints, limbs hang to -y, faces -z
def limb(name, L, r0, r1, mat, extra=None, sx=1, sz=1, ao=.12):
    p = Part(name, ao=ao, angle=60); p.lathe([(0, r0 * .9), (r0 * .62, r0 * .72), (r0, 0), (r0 * 1.03, -L * .25), (r1 * 1.05, -L * .75), (r1, -L), (r1 * .6, -L - r1 * .7), (0, -L - r1 * .85)], mat, rot=(-90, 0, 0), seg=26, r=.03, scale=(sx, sz, 1)); extra and extra(p); return p
Y = (-90, 0, 0)
p = Part('avatar.pelvis', ao=.12, angle=60); p.ball(.155, 'suit', at=(0, .03, 0), scale=(1.08, .82, .82), seg=28); p.lathe([(.12, .075), (.165, .075), (.168, .1), (.165, .125), (.12, .125)], 'graphite', rot=Y, seg=40, r=.008, closed=True, scale=(1, .8, 1)); p.box((.06, .045, .02), 'brass', at=(0, .1, -.132), r=.006)
for s in (1, -1): p.box((.035, .09, .1), 'suit2', at=(s * .165, .055, .01), r=.014)
p = Part('avatar.chest', ao=.15, angle=60); p.lathe([(0, 0), (.135, 0), (.15, .08), (.185, .22), (.195, .32), (.175, .4), (.1, .45), (0, .46)], 'suit', rot=Y, seg=36, r=.05, scale=(1, .72, 1)); p.lathe([(.075, .425), (.115, .425), (.12, .445), (.11, .475), (.075, .475)], 'brass', rot=Y, seg=40, r=.006, closed=True)
p.box((.26, .3, .1), 'enamel', at=(0, .25, .155), r=.035, n=4); p.lathe([(0, -.13), (.058, -.13), (.058, -.115), (.036, -.1), (.036, .1), (.058, .115), (.058, .13), (0, .13)], 'brass', at=(0, .27, .235), rot=(0, 90, 0), seg=32, r=.005)
for i in range(9): p.torus(.04, .0105, 'signal', at=(-.084 + i * .021, .27, .235), rot=(0, 90, 0), seg=24, n=6)
p.box((.15, .1, .03), 'graphite', at=(0, .29, -.137), rot=(6, 0, 0), r=.012); p.ring(.018, .026, 0, .008, 'signal', at=(-.03, .295, -.154), rot=(0, 180, 0), seg=28, b=.001); p.box((.045, .007, .006), 'brass', at=(.035, .305, -.155), r=.002); p.box((.045, .007, .006), 'brass', at=(.035, .285, -.154), r=.002)
for s in (1, -1): p.ball(.078, 'suit2', at=(s * .19, .385, 0), scale=(1, .9, 1), seg=24); p.tube([(s * .1, .44, -.06), (s * .11, .36, -.128), (s * .12, .2, -.128), (s * .13, .07, -.105)], .012, 'graphite', seg=8)
p = Part('avatar.head', ao=.12, angle=60); p.ball(.135, 'enamel', at=(0, .13, 0), scale=(.93, 1.08, 1.03), seg=36, n=22); p.ball(.12, 'graphite', at=(0, .135, -.034), scale=(.9, .72, .92), seg=32, n=18); p.torus(.098, .009, 'brass', at=(0, .135, -.088), scale=(1, .8, 1)) if False else p.lathe([(.098 + .008 * cos(2 * pi * k / 8), .008 * sin(2 * pi * k / 8)) for k in range(8)], 'brass', at=(0, .135, -.086), seg=44, closed=True, scale=(1, .79, 1))
for s in (1, -1): p.cyl(.036, .036, .108, .136, 'graphite2', at=(0, .13, .01), rot=(0, s * 90, 0), seg=28); p.ring(.018, .026, .132, .139, 'signal', at=(0, .13, .01), rot=(0, s * 90, 0), seg=28, b=.001)
p.box((.022, .02, .19), 'suit2', at=(0, .272, .012), r=.009); p.cyl(.06, .07, -.02, .03, 'graphite', rot=Y, seg=24)
limb('avatar.uparm', .27, .057, .048, 'suit', lambda p: p.ring(.044, .056, -.2, -.185, 'suit2', rot=Y, seg=28, b=.003))
def fa_(p):
    p.ring(.036, .05, -.235, -.205, 'suit2', rot=Y, seg=28, b=.005); p.ball(.047, 'graphite', at=(0, -.3, -.008), scale=(.7, 1.15, .95), seg=20); p.tube([(0, -.29, -.03), (-.012, -.32, -.055), (-.014, -.35, -.055)], [.02, .017, .013], 'graphite', seg=10); p.ball(.052, 'graphite2', at=(0, 0, .012), scale=(.8, 1, .8), seg=20)
limb('avatar.forearm', .25, .049, .039, 'suit', fa_)
limb('avatar.thigh', .4, .092, .066, 'suit', lambda p: (p.box((.02, .13, .09), 'suit2', at=(0, -.17, -.0), r=.008) if False else None, p.ring(.062, .075, -.33, -.312, 'suit2', rot=Y, seg=30, b=.003)))
def sh_(p): p.ball(.066, 'graphite2', at=(0, .005, -.026), scale=(.82, 1.1, .72), seg=22); p.lathe([(.05, -.42), (.066, -.42), (.07, -.3), (.06, -.27), (.05, -.27)], 'graphite', rot=Y, seg=30, r=.008, closed=True); p.ring(.05, .068, -.275, -.262, 'brass', rot=Y, seg=30, b=.002)
limb('avatar.shin', .4, .066, .05, 'suit', sh_)
p = Part('avatar.boot', ao=.1, angle=60); p.box((.105, .085, .25), 'graphite', at=(0, -.028, -.045), r=.036, n=4); p.box((.112, .024, .265), 'suit2', at=(0, -.06, -.045), r=.01); p.ball(.055, 'graphite', at=(0, .015, .02), scale=(.95, 1, 1), seg=20)
export('kit-hands.glb')
