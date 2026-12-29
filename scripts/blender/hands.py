# The Bodkin (camera space: -z forward, x right) and the player figure. Run: blender -b --python scripts/blender/hands.py
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from lib import *
FWD = (0, 180, 0)  # lathe z -> -z

# ---- body: a boat shuttle in enamel with an open thread bay
c = Part('bodkin.body', ao=.05); sh = lambda k=1: [(0, -.135), (.026, -.135), (.043, -.118), (.0505, -.08), (.053, -.03), (.052, .03), (.047, .09), (.038, .15), (.027, .195), (.021, .215), (0, .215)]
c.lathe(sh(), 'enamel', rot=FWD, seg=72, r=.012, scale=(.86, 1, 1))
k = Part('k'); k.box((.056, .09, .118), 'graphite', at=(0, .048, -.02), r=.012, n=3); c.cut(k)
k = Part('k'); k.box((.2, .012, .15), 'graphite', at=(0, -.012, -.01), r=.005); c.cut(k)
for s in (1, -1):
    c.box((.0035, .006, .13), 'signal', at=(s * .0418, -.012, -.01), r=.0015, n=1); c.box((.0036, .0085, .124), 'brass', at=(s * .0292, .0462, -.02), r=.0017)      # bay rails
    c.cyl(.0135, .0135, .024, .044, 'brass', at=(0, .022, -.02), rot=(0, s * 90, 0), seg=32, b=.002); c.cyl(.006, .006, .04, .0465, 'graphite', at=(0, .022, -.02), rot=(0, s * 90, 0), seg=16, b=.001)
c.lathe([(.0345, .102), (.0385, .102), (.0385, .112), (.0345, .112)], 'brass', rot=FWD, seg=64, r=.0015, closed=True, scale=(.92, 1.13, 1)); c.lathe([(0, .195), (.029, .195), (.031, .203), (.031, .222), (.026, .23), (.017, .236), (0, .236)], 'graphite', rot=FWD, seg=48, r=.002)
c.lathe([(.0315, .207), (.0335, .207), (.0335, .218), (.0315, .218)], 'brass', rot=FWD, seg=48, closed=True); c.ticks(.0, .0, 0, .001, 0, 'brass')
# panel seams follow the shell, with two screws and an engraved scale
for z, r in ((.062, .0502), (-.092, .0494)): c.lathe([(r - .002, z - .0007), (r + .0004, z - .0007), (r + .0004, z + .0007), (r - .002, z + .0007)], 'graphite', rot=FWD, seg=72, closed=True, scale=(.86, 1, 1))
for s in (1, -1):
    c.tube([(s * .0438, .012, -.064), (s * .0405, .011, -.092), (s * .033, .009, -.15), (s * .0245, .007, -.19)], .0007, 'graphite', seg=6); c.cyl(.0028, .0028, .040, .0438, 'steel', at=(0, .014, .075), rot=(0, s * 90, 0), seg=14, b=.0006)
    for i in range(12): c.box((.0012, .0055 if i % 4 == 0 else .003, .0007), 'graphite', at=(s * .0428, -.026 - (.001 if i % 4 else 0), -.045 + i * .0075), r=0)
    c.box((.004, .017, .036), 'graphite2', at=(s * .0405, .018, .052), rot=(0, 0, s * 20), r=.0018)
# back dial, faces the player
c.xf = T((0, 0, .134)); c.lathe([(0, -.006), (.0385, -.006), (.0385, .003), (.0345, .0065), (.031, .0065), (.029, .002), (0, .002)], 'graphite', seg=56, r=.0015, scale=(.86, 1, 1)); c.xf = T((0, 0, .1345), scale=(.86, 1, 1)); c.ring(.0325, .0345, .005, .0078, 'brass', seg=56, b=.0008)
c.ticks(.0235, .028, 36, .0007, .0025, 'enamel', h=.001, big=6, bigr=.0215); c.ring(.0165, .0185, .0015, .0035, 'signal', seg=48, b=.0005); c.box((.0014, .026, .0014), 'brass', at=(0, .004, .0045), r=.0004); c.cyl(.004, .004, .001, .0065, 'brass', seg=20, b=.001); c.xf = Matrix.Identity(4)
for i in range(4): c.box((.022, .0022, .005), 'graphite2', at=(0, .0535 - i * .0022, .062 + i * .010), rot=(14, 0, 0), r=.001, n=1)      # thumb ribs
# thread path: spool -> guide eye -> needle eye
c.torus(.0065, .0016, 'brass', at=(0, .0575, -.108), seg=24, n=8); c.cyl(.002, .002, .04, .052, 'brass', at=(0, 0, -.108), rot=(-90, 0, 0), seg=10, b=0)
c.tube([(0, .057, -.045), (0, .0585, -.075), (0, .0575, -.108), (0, .05, -.16), (0, .034, -.222), (0, .014, -.29), (0, .001, -.338)], .00095, 'signal', seg=6)
for i in range(7): c.torus(.0125 - i * .0005, .0019, 'brass', at=(0, 0, -.238 - i * .0042), seg=28, n=6)
# grip
c.tube([(0, -.03, .035), (0, -.065, .05), (0, -.105, .066), (0, -.15, .082)], [.021, .0205, .021, .0225], 'graphite', seg=20); c.lathe([(0, 0), (.0235, 0), (.0245, .004), (.022, .011), (0, .012)], 'brass', at=(0, -.158, .085), rot=(70, 0, 0), seg=32, r=.001)
c.tube([(0, -.047, -.028), (0, -.066, -.022), (0, -.079, -.004), (0, -.083, .02), (0, -.08, .052)], .0032, 'brass', seg=10); c.box((.009, .024, .008), 'steel', at=(0, -.056, .012), rot=(16, 0, 0), r=.003)
# ---- needle with an eye
c = Part('bodkin.needle', ao=.02); c.tube([(0, 0, -.2), (0, 0, -.27), (0, 0, -.32)], [.0058, .0056, .005], 'steel', smooth=2, seg=16); c.tube([(0, .0045, -.318), (0, .0062, -.332), (0, .0062, -.346), (0, .003, -.362)], [.0026, .0021, .0021, .0024], 'steel', seg=10); c.tube([(0, -.0045, -.318), (0, -.0062, -.332), (0, -.0062, -.346), (0, -.003, -.362)], [.0026, .0021, .0021, .0024], 'steel', seg=10)
c.tube([(0, 0, -.357), (0, 0, -.4), (0, 0, -.472)], [.0042, .0031, .0005], 'steel', smooth=3, seg=14); c.ring(.0062, .0085, .206, .212, 'signal', rot=FWD, seg=24, b=.0006)
c = Part('bodkin.tip', ao=0); c.ball(.0026, 'signal', at=(0, 0, -.471), seg=14, n=8)
# ---- spool, turns about x
c = Part('bodkin.spool', ao=.03); X = (0, 90, 0)
for s in (1, -1): c.lathe([(.008, s * .0205), (.036, s * .0205), (.0375, s * .0225), (.0365, s * .0245), (.008, s * .0245)], 'brass', rot=X, seg=48, r=.0008, closed=True)
for a in range(6):
    for s in (1, -1): c.xf = T(rot=(60 * a, 0, 0)); c.cyl(.0045, .0045, s * .0236 - .0012, s * .0236 + .0012, 'graphite', at=(0, .0245, 0), rot=X, seg=14, b=0)
c.xf = Matrix.Identity(4); n = 13; prof = [(.02, -.0205)]
for i in range(n): z = -.0195 + .039 * i / (n - 1); prof += [(.0298, z - .0014), (.0318, z), (.0298, z + .0014)]
c.lathe(prof + [(.02, .0205)], 'signal', rot=X, seg=40, closed=True); c.cyl(.008, .008, -.027, .027, 'steel', rot=X, seg=20, b=.001)
# ---- claw, hinge at the origin, reaches to -z
c = Part('bodkin.claw', ao=.03); c.tube([(0, 0, .012), (0, .0015, -.012), (0, .001, -.045), (0, -.006, -.078), (0, -.0175, -.106)], [.0052, .0058, .0046, .0034, .0012], 'enamel', seg=12); c.cyl(.0062, .0062, -.0075, .0075, 'brass', rot=X, seg=20, b=.001); c.tube([(0, .0062, -.01), (0, .0056, -.045), (0, -.0012, -.075)], .0011, 'signal', seg=6)
# ---- glove
c = Part('bodkin.hand', ao=.06, angle=80)
g = Part('g'); fa = [(.055, -.30, .40), (.038, -.235, .30), (.022, -.175, .205), (.012, -.14, .145)]
g.tube(fa, [.062, .055, .043, .035], 'suit', seg=20); g.ball(.043, 'suit', at=(.011, -.112, .108), scale=(.74, 1.12, .95), rot=(20, 0, 0)); g.ball(.036, 'suit', at=(.013, -.078, .082), scale=(.72, 1, 1)); g.ball(.026, 'suit', at=(-.012, -.088, .098))
R = [.0125, .0125, .0118, .0106]
for i in range(1, 4):   # middle, ring, little wrap around the grip
    y = -.071 - (i - 1) * .024; z = .044 + (i - 1) * .0085; r = R[i]; g.tube([(.024, y, z + .035), (.0315, y - .001, z + .008), (.026, y - .003, z - .019), (.004, y - .004, z - .0305), (-.02, y - .003, z - .02), (-.0285, y - .001, z + .003)], [r * 1.12, r * 1.1, r, r * .98, r * .92, r * .8], 'suit', seg=14)
g.tube([(.022, -.052, .075), (.032, -.045, .045), (.032, -.046, .018), (.021, -.05, -.006), (.0055, -.0535, -.0115)], [.0135, .0132, .012, .0112, .0098], 'suit', seg=14)       # index on the trigger
g.tube([(-.01, -.09, .105), (-.031, -.062, .088), (-.041, -.036, .062), (-.0425, -.02, .034)], [.0165, .0155, .0138, .0115], 'suit', seg=14)      # thumb along the shell
c.melt(g, voxel=.0028, smooth=5, tris=7000)
d = Vector(fa[0]) - Vector(fa[2]); q = d.to_track_quat('Z', 'Y').to_matrix().to_4x4()
c.xf = Matrix.Translation((.0205, -.1705, .198)) @ q; c.lathe([(.036, -.014), (.0475, -.014), (.0505, -.006), (.0505, .014), (.0485, .02), (.036, .02)], 'suit2', seg=48, r=.003, closed=True); c.ring(.047, .0522, -.0205, -.0135, 'brass', seg=48, b=.0015); c.box((.018, .007, .022), 'graphite', at=(0, .0505, .004), r=.003); c.box((.011, .003, .013), 'signal', at=(0, .0545, .004), r=.001, n=1)
c.xf = Matrix.Identity(4)
for i in range(1, 4): y = -.071 - (i - 1) * .024; z = .044 + (i - 1) * .0085; c.ball(.0088, 'suit2', at=(.0355, y, z + .012), scale=(.5, .85, 1.25), seg=14, n=8)     # knuckle pads
ti = Matrix.Translation((.0068, -.0533, -.0112)) @ Vector((.0155, .0035, .0055)).to_track_quat('Z', 'Y').to_matrix().to_4x4(); c.xf = ti; c.lathe([(0, -.0125), (.006, -.0115), (.0098, -.006), (.0112, .004), (.012, .0055), (.012, .0075), (.0095, .0075), (0, .003)], 'brass', seg=28, r=.001); c.xf = Matrix.Identity(4)     # thimble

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
