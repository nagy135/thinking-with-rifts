# The three tools in the player's hand, one per look, in camera space (-z forward, x right), true size. Run: blender -b --python scripts/blender/tools.py
# Pieces: tool.<look>.body | .hand | .a .b (loaded colours) | .turn (moves on a shot, about its own z) | .move (bubble or needle) | .front (slides with the recoil)
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from lib import *
FWD = (0, 180, 0); X = (0, 90, 0); I = Matrix.Identity(4)
def facing(at, n, up=(0, 1, 0)):
    """frame at a point whose +z is n"""
    z = Vector(n).normalized(); x = Vector(up).cross(z).normalized(); y = z.cross(x); m = Matrix((x, y, z)).transposed().to_4x4(); return Matrix.Translation(at) @ m
def screw(p, at, n, mat, r=.0036, slot='t_line', turn=30):
    p.xf = facing(at, n) @ T(rot=(0, 0, turn)); p.lathe([(0, 0), (r, 0), (r, .0008), (r * .7, .0017), (0, .0019)], mat, seg=12); p.box((r * 1.7, r * .3, .0006), slot, at=(0, 0, .0018), r=0); p.xf = I
def slab(p, w, h, z0, z1, mat, r=.01, at=(0, 0), bev=.003, n=3):
    """rounded rectangle, extruded along z"""
    p.prism(fil([(-w / 2, -h / 2), (w / 2, -h / 2), (w / 2, h / 2), (-w / 2, h / 2)], r, 5, True), z0, z1, mat, at=(at[0], at[1], 0), r=bev, n=n)

def glove(name, skin, seam, cuff, gx=.0165, top=-.052, lean=.36, cz=.036, index=True, cuffs='roll', d=.0262):
    """right hand round a grip that leans back by `lean`"""
    h = Part(name, ao=.045, angle=75); ctr = lambda y: cz + (-.045 - y) * lean
    wr, el = (.062, -.118, .128), (.30, -.215, .40)
    g = Part('g')
    g.tube([(.020, -.088, .083), (.040, -.104, .102), wr, (.105, -.137, .180)], [.029, .034, .031, .034], skin, seg=22)
    g.ball(.036, skin, at=(.021, -.094, .078), scale=(.72, 1.22, .95), rot=(18, 0, 0)); g.ball(.024, skin, at=(.029, -.066, .052), scale=(.75, 1, 1.25)); g.ball(.025, skin, at=(-.006, -.070, .083), scale=(1, .9, 1))
    # thumb: over the back strap, along the near side, pointing forward
    g.tube([(.004, -.074, .092), (-.019, -.060, .083), (-.030, -.052, .060), (-.0325, -.050, .036), (-.0305, -.052, .016)], [.0185, .0172, .0148, .0142, .0118], skin, seg=16); g.ball(.0122, skin, at=(-.0302, -.0522, .014))
    h.melt(g, voxel=.0025, smooth=5, tris=5200)
    R = [.0138, .0138, .0130, .0118]
    for i in range(0 if index else 1, 4):
        if i == 0:
            pts = [(.026, -.058, .060), (.0315, -.053, .035), (.0300, -.0535, .008), (.0205, -.057, -.012), (.006, -.0595, -.0185), (-.007, -.060, -.0165)]; rr = [.0145, .0142, .0128, .0125, .0116, .0108]
        else:
            y = top - .030 - (i - 1) * d; c = ctr(y); r = R[i]; w = gx + r * .72; ex = (3 - i) * .0012
            pts = [(w * .85, y + .002, c + .036), (w + .003, y + .001, c + .010), (w * .88, y - .001, c - .018), (.002, y - .002, c - .0305 - ex), (-w * .86, y - .001, c - .019), (-w - .0015, y, c + .003), (-w * .86, y + .001, c + .017)]; rr = [r * 1.1, r * 1.1, r * 1.0, r * 1.06, r * .98, r * .97, r * .86]
        h.tube(pts, rr, skin, seg=16, smooth=5); h.ball(rr[-1] * 1.0, skin, at=pts[-1], seg=16, n=10)
        if i and seam: a, b = Vector(pts[4]), Vector(pts[5]); h.tube([a + Vector((-rr[4] * .6, rr[4] * .82, 0)), b + Vector((-rr[5] * .55, rr[5] * .86, 0)), Vector(pts[6]) + Vector((-rr[6] * .5, rr[6] * .88, 0))], .0007, seam, seg=5)
    if seam:
        h.tube([(-.0445, -.0475, .052), (-.0455, -.0465, .036), (-.0418, -.047, .018)], .0008, seam, seg=5)
    # cuff and sleeve along the forearm
    a, b = Vector((.093, -.131, .164)), Vector(el); L = (b - a).length; h.xf = Matrix.Translation(a) @ (b - a).to_track_quat('Z', 'Y').to_matrix().to_4x4()
    if cuffs == 'roll':
        h.lathe([(.028, -.030), (.040, -.030), (.0435, -.024), (.0425, -.010), (.041, .01), (.028, .01)], skin, seg=40, r=.004, closed=True); h.torus(.0425, .0011, seam, at=(0, 0, -.018), seg=40, n=6)
        prof = [(.030, .002), (.0475, .000), (.0535, .006), (.0540, .016), (.0500, .023)]
        for i in range(14): z = .024 + i * .020; prof += [(.0525 + .0012 * sin(i * 2.3) + i * .0008, z), (.0545 + i * .0008, z + .009)]
        h.lathe(prof + [(.03, .31)], cuff, seg=52, r=.002)
    else:
        prof = [(.026, -.034), (.038, -.034), (.0415, -.030)]; n = 11
        for i in range(n): z = -.028 + i * .0068; prof += [(.0440, z), (.0440, z + .0036), (.0408, z + .0046), (.0408, z + .0062)]
        h.lathe(prof + [(.0455, -.028 + n * .0068), (.049, .052), (.050, .06), (.047, .066)] + [q for i in range(8) for q in ((.0465 + i * .001 + .0015 * sin(i * 1.9), .075 + i * .028), (.0485 + i * .001, .089 + i * .028))] + [(.03, .31)], cuff, seg=52)
    h.xf = I; return h

# ================================================================= bureau: survey instrument
c = Part('tool.bureau.body', ao=.05)
slab(c, .086, .078, -.098, .066, 't_orange', r=.013, bev=.004)
for s in (1, -1):
    c.xf = facing((s * .0425, .001, -.017), (s, 0, 0)); slab(c, .134, .053, -.001, .0032, 't_orange', r=.009, bev=.0022); c.xf = I    # raised side panel
    for z in (-.090, .056):
        for y in (-.031, .032): screw(c, (s * .0428, y, z), (s, 0, 0), 't_chrome', r=.0032, turn=20 + 70 * (y > 0) + z * 400)
    c.box((.004, .0085, .150), 't_dark', at=(s * .0425, -.0345, -.016), r=.0014)
    for i in range(29): c.box((.0010, .0055 if i % 7 == 0 else .0032, .0008), 't_cream', at=(s * .0446, -.0345 - (0 if i % 7 == 0 else .0009), -.084 + i * .0048), r=0)       # chainage scale
c.box((.050, .004, .100), 't_dark', at=(0, .0395, -.040), r=.0018)
for i in range(6): c.box((.034, .003, .004), 't_dark2', at=(0, .0418, -.080 + i * .013), r=.0012)       # cooling ribs
# dark frame: rear plate, front collar
slab(c, .117, .091, .062, .093, 't_dark', r=.015, at=(.006, -.001), bev=.0045); slab(c, .103, .077, .092, .0945, 't_dark2', r=.010, at=(.006, -.001), bev=.0008)
slab(c, .091, .083, -.112, -.094, 't_dark', r=.014, bev=.004)
for x, y in ((-.045, .036), (.057, .036), (-.045, -.038), (.057, -.038)): screw(c, (x, y, .0928), (0, 0, 1), 't_chrome', r=.003, turn=x * 900)
for y in (.0195, -.0175): c.lathe([(.0106, .092), (.0150, .092), (.0150, .0975), (.0136, .0988), (.0106, .0978)], 't_chrome', at=(-.0325, y, 0), seg=36, closed=True, r=.0008)      # bezels
c.cyl(.036, .036, .092, .0965, 't_chrome', at=(.026, -.001, 0), seg=48, b=.0012); c.ticks(.0372, .0398, 40, .0006, .0946, 't_cream', h=.0008, big=5, bigr=.0362, start=0) if False else None
c.lathe([(0, .108), (.038, .108), (.037, .118), (.029, .130), (.0215, .134), (0, .134)], 't_dark', rot=FWD, seg=40, r=.003); c.ring(.0195, .0235, .1325, .1375, 't_chrome', rot=FWD, seg=36, b=.001)
# spirit level across the top
c.box((.098, .009, .036), 't_dark', at=(.004, .0465, .066), r=.0035, n=3)
for s in (1, -1):
    c.box((.017, .031, .036), 't_dark', at=(.004 + s * .0415, .0585, .066), r=.0055, n=3); screw(c, (.004 + s * .0415, .074, .066), (0, 1, 0), 't_chrome', r=.0036, turn=40 * s); c.cyl(.0128, .0128, .031, .0355, 't_chrome', at=(.004, .0605, .066), rot=(0, s * 90, 0), seg=28, b=.001)
c.cyl(.0092, .0092, -.034, .034, 't_vial', at=(.004, .0605, .066), rot=X, seg=24, b=0)
for x in (-.0105, .0105): c.ring(.0088, .00965, x - .0006, x + .0006, 't_line', at=(.004, .0605, .066), rot=X, seg=24, b=0)
c.lathe([(.0112, -.0335), (.0116, -.0335), (.0116, .0335), (.0112, .0335)], 'glassgreen', at=(.004, .0605, .066), rot=X, seg=24, closed=True)
# grip, trigger, guard
g = Part('g'); g.tube([(0, -.030, .030), (0, -.062, .041), (0, -.105, .057), (0, -.150, .073), (0, -.172, .081)], [.0245, .0225, .0225, .024, .0245], 't_walnut', seg=24)
for f in g.bm.verts: f.co.x *= .80
c.add(g); c.lathe([(0, 0), (.0255, 0), (.0262, .005), (.023, .011), (0, .012)], 't_dark', at=(0, -.171, .0805), rot=(70, 0, 0), seg=32, r=.0012, scale=(.82, 1, 1))
c.box((.040, .014, .075), 't_dark', at=(0, -.0425, .024), r=.005); c.tube([(0, -.042, -.040), (0, -.062, -.041), (0, -.080, -.030), (0, -.087, -.006), (0, -.084, .022), (0, -.078, .036)], .0036, 't_dark', seg=10); c.box((.0085, .027, .007), 't_chrome', at=(0, -.060, -.002), rot=(14, 0, 0), r=.003)
p = Part('tool.bureau.front', ao=.03)     # telescoping mast
z = .134
for r, l in ((.0168, .034), (.0134, .036), (.0102, .036), (.0074, .036)): p.lathe([(0, z - .012), (r, z - .012), (r, z + l), (r * .82, z + l + .0018), (0, z + l + .0018)], 't_chrome', rot=FWD, seg=28, r=.0007); p.lathe([(r, z + l - .0062), (r + .0012, z + l - .0056), (r + .0012, z + l - .0012), (r, z + l - .0006)], 't_chrome', rot=FWD, seg=28); z += l
p.lathe([(0, z), (.0044, z), (.0044, z + .014), (.0072, z + .017), (.0072, z + .024), (.004, z + .028), (0, z + .028)], 't_dark', rot=FWD, seg=20, r=.001)
k = Part('tool.bureau.turn', ao=.03)       # knurled wheel, turns about z at its own centre
k.lathe([(0, 0), (.0325, 0), (.0325, .033), (.0305, .0355), (.0265, .0355), (.0255, .0342), (0, .0342)], 't_chrome', seg=56, r=.0012)
for i in range(44): k.xf = T(rot=(0, 0, 360 / 44 * i)); k.box((.0030, .0028, .0270), 't_steel', at=(.0330, 0, .0170), r=.0011, n=1)
k.xf = I; k.ring(.0262, .0300, .0350, .0362, 't_chrome', seg=48, b=.0004); k.box((.0022, .0095, .0009), 't_orange', at=(0, .0190, .0345), r=.0004); k.cyl(.0045, .0045, .034, .0350, 't_chrome', seg=20, b=.0004)
for n, y in (('a', .0195), ('b', -.0175)): q = Part(f'tool.bureau.{n}', ao=0); q.lathe([(0, .093), (.0108, .093), (.0108, .0966), (.0092, .0992), (.0055, .1006), (0, .1010)], 'signal', at=(-.0325, y, 0), seg=30)
b = Part('tool.bureau.move', ao=0); b.ball(.0074, 't_bubble', scale=(1.15, .50, .98), at=(0, .0066, 0), seg=24, n=12)     # bubble, slides along x
glove('tool.bureau.hand', 't_leather', 't_seam', 't_wool')

# ================================================================= tidal: pressure gun
c = Part('tool.tidal.body', ao=.06)
c.lathe([(0, -.078), (.022, -.078), (.041, -.068), (.0535, -.046), (.0575, -.014), (.0560, .022), (.0500, .044), (0, .044)], 't_navy', rot=FWD, seg=64, r=.010)
c.lathe([(.034, .036), (.0555, .036), (.0580, .040), (.0580, .050), (.0555, .054), (.034, .054)], 't_brass', rot=FWD, seg=64, r=.0015, closed=True)
c.lathe([(0, .050), (.0510, .050), (.0480, .090), (.0420, .126), (0, .126)], 't_navy', rot=FWD, seg=56, r=.002)
for i in range(12):      # ribs along the pressure chamber
    a = radians(30 * i + 15); u = Vector((cos(a), sin(a), 0)); c.tube([u * .0520 + Vector((0, 0, -.052)), u * .0500 + Vector((0, 0, -.088)), u * .0436 + Vector((0, 0, -.126))], [.0066, .0062, .0052], 't_brass', seg=8)
c.lathe([(.030, .122), (.0480, .122), (.0500, .126), (.0500, .131), (.0470, .134), (.030, .134)], 't_brass', rot=FWD, seg=56, r=.0014, closed=True)
c.lathe([(.020, .136), (.0560, .136), (.0585, .139), (.0585, .143), (.0555, .146), (.020, .146)], 't_navy', rot=FWD, seg=64, r=.0014, closed=True)
for i in range(8): a = radians(45 * i + 22); screw(c, (.0520 * cos(a), .0520 * sin(a), -.1455), (0, 0, -1), 't_brass', r=.0034); c.ball(.0030, 't_brass', at=(.0578 * cos(a), .0578 * sin(a), -.045), seg=10, n=6)
# seam strap over the back and rivets
c.tube([(0, .0585, -.020), (0, .0600, .010), (0, .0560, .040), (0, .0430, .068)], .0042, 't_brass', seg=8)
for s in (1, -1):    # saddle where the grip meets the body
    c.tube([(s * .040, -.040, -.030), (s * .049, -.025, -.012), (s * .0515, -.017, .014), (s * .0475, -.025, .040), (s * .036, -.043, .056)], .0044, 't_brass', seg=10)
    for q in ((s * .0452, -.034, -.021), (s * .0440, -.034, .048)): screw(c, q, (s, -.5, 0), 't_brass', r=.0046)
# gauge, faces the player
G = facing((-.020, .0350, .0640), (-.50, .46, .80)); c.xf = G
c.lathe([(0, -.040), (.0290, -.036), (.0365, -.004), (.0385, .000), (.0385, .008), (.0350, .0125), (.0320, .0115), (.0310, .0060), (0, .0060)], 't_brass', seg=56, r=.0014); c.cyl(.0308, .0308, .0050, .0066, 't_dial', seg=48, b=0)
c.ticks(.0225, .0275, 31, .0008, .0068, 't_line', h=.0006, start=-45, end=225, big=5, bigr=.0195); c.ticks(.0280, .0296, 9, .0040, .0068, 't_red', h=.0006, start=-45, end=-8); c.ring(.0288, .0294, .0066, .0070, 't_line', seg=48, b=0)
c.box((.012, .0016, .0004), 't_line', at=(0, -.0125, .0068), r=0); c.box((.008, .0012, .0004), 't_line', at=(0, -.0155, .0068), r=0)
c.xf = I
# valve boss
c.lathe([(0, .058), (.0290, .058), (.0290, .082), (.0310, .086), (.0310, .094), (.0270, .098), (.0120, .098), (.0120, .108), (0, .108)], 't_brass', at=(.0250, -.0130, 0), seg=44, r=.0012)
# light sockets on the near flank
for y in (.0135, -.0115): c.xf = facing((-.0548, y, -.0030), (-1, y * 8, .18)); c.lathe([(.0085, -.004), (.0125, -.004), (.0125, .0030), (.0112, .0042), (.0085, .0036)], 't_brass', seg=30, closed=True, r=.0006); c.xf = I
g = Part('g'); g.tube([(0, -.030, .026), (0, -.062, .040), (0, -.105, .057), (0, -.150, .073), (0, -.174, .082)], [.0290, .0225, .0222, .024, .0250], 't_navy', seg=24)
for f in g.bm.verts: f.co.x *= .82
c.add(g); c.lathe([(0, 0), (.0265, 0), (.0275, .005), (.024, .011), (0, .012)], 't_brass', at=(0, -.172, .081), rot=(70, 0, 0), seg=32, r=.0012, scale=(.84, 1, 1)); c.tube([(0, -.060, .017), (0, -.105, .0335), (0, -.165, .055)], .0032, 't_brass', seg=8)
c.tube([(0, -.050, -.034), (0, -.068, -.036), (0, -.083, -.028), (0, -.089, -.006), (0, -.086, .022), (0, -.080, .036)], .0040, 't_brass', seg=10); c.box((.0085, .027, .007), 't_red', at=(0, -.062, -.002), rot=(14, 0, 0), r=.003)
c.tube([(.030, .040, -.030), (.040, .050, -.050), (.040, .052, -.085), (.030, .046, -.120), (.022, .036, -.138)], .0042, 't_copper', seg=10)       # bypass pipe
p = Part('tool.tidal.front', ao=.03)
p.lathe([(0, .140), (.0400, .140), (.0370, .152), (.0310, .164), (.0310, .168), (.0285, .171), (.0225, .192), (.0225, .196), (.0200, .199), (.0135, .232), (.0165, .236), (.0165, .248), (.0140, .252), (.0095, .252), (.0085, .236), (0, .236)], 't_brass', rot=FWD, seg=48, r=.0012)
for z, r in ((.166, .0318), (.194, .0232)): p.ring(r - .003, r + .0008, z - .0018, z + .0018, 't_navy', rot=FWD, seg=44, b=.0006)
k = Part('tool.tidal.turn', ao=.03); n = 12
k.torus(.0345, .0056, 't_red', seg=52, n=12); k.lathe([(0, -.010), (.0105, -.010), (.0105, .002), (.0085, .0050), (.0050, .0062), (0, .0062)], 't_brass', seg=28, r=.0012)
for i in range(6): a = radians(60 * i); k.tube([(.008 * cos(a), .008 * sin(a), -.004), (.020 * cos(a), .020 * sin(a), -.0025), (.0335 * cos(a), .0335 * sin(a), 0)], [.0046, .0032, .0042], 't_red', seg=10)
screw(k, (0, 0, .0060), (0, 0, 1), 't_brass', r=.0040)
for n, y in (('a', .0135), ('b', -.0115)): q = Part(f'tool.tidal.{n}', ao=0); q.xf = facing((-.0548, y, -.0030), (-1, y * 8, .18)); q.ball(.0088, 'signal', at=(0, 0, .0014), scale=(1, 1, .62), seg=26, n=12); q.xf = I
b = Part('tool.tidal.move', ao=0); b.prism([(-.0011, -.0075), (.0011, -.0075), (.0005, .0245), (-.0005, .0245)], .0078, .0086, 't_line', r=0); b.cyl(.0030, .0030, .0070, .0096, 't_brass', seg=18, b=.0005); b.ball(.0021, 't_line', at=(0, -.0080, .0082), scale=(1, 1, .3), seg=12, n=6)
glove('tool.tidal.hand', 't_rubber', None, 't_rubber', cuffs='rib')

# ================================================================= ink: fountain pen pistol
c = Part('tool.ink.body', ao=.05)
pro = fil([(-.118, .030, .006), (.092, .030, .012), (.104, .012, .008), (.104, -.012, .010), (.088, -.030, .012), (.062, -.034, .008), (.030, -.034, .010), (-.018, -.034, .012), (-.040, -.020, .014), (-.118, -.016, .006)], n=5, closed=True)
S = T(rot=(0, -90, 0))    # drawn in the side view: profile x -> tool z
c.xf = S; c.prism(pro, -.0190, .0190, 't_black', r=.0042, n=3); c.xf = I
Sx = facing((-.0190, 0, 0), (-1, 0, 0)); 
for s in (1, -1):
    F = facing((s * .0190, 0, 0), (s, 0, 0)); sg = -s; pz = lambda z: z * sg * -1      # local x runs along +-z
    c.xf = F; lx = (lambda z: -z) if s > 0 else (lambda z: z)
    c.box((.176, .0024, .0012), 't_paper', at=(lx(-.012), .0225, .0002), r=0); c.box((.060, .0020, .0012), 't_paper', at=(lx(-.080), -.0095, .0002), r=0)
    # protractor plate
    P0 = T((lx(.034), -.0245, 0)); c.xf = F @ P0; half = lambda r0, r1, n=28: [(r1 * cos(pi * i / n), r1 * sin(pi * i / n)) for i in range(n + 1)] + [(r0 * cos(pi * i / n), r0 * sin(pi * i / n)) for i in range(n, -1, -1)]
    c.prism([(.0560 * cos(pi * i / 32), .0560 * sin(pi * i / 32)) for i in range(33)], -.002, .0016, 't_black', r=.0006, n=1); c.prism(half(.0365, .0535), .0014, .0026, 't_paper', r=0); c.prism(half(.0545, .0560), .0014, .0032, 't_paper', r=0); c.box((.112, .0030, .0036), 't_paper', at=(0, -.0004, .0012), r=.0006)
    c.ticks(.0470, .0530, 25, .0009, .0028, 't_line', h=.0005, start=0, end=180, big=4, bigr=.0405); c.ticks(.010, .0355, 9, .0009, .0018, 't_paper', h=.0006, start=0, end=180); c.cyl(.0072, .0072, .0014, .0040, 't_paper', seg=24, b=.0006); c.xf = I
    for z, y in ((-.050, .010), (-.108, .008), (.094, .000)): screw(c, (s * .0190, y, z), (s, 0, 0), 't_paper', r=.0032, turn=z * 700)
for i in range(7): c.box((.0385, .0300, .0014), 't_black2', at=(0, .006, -.066 - i * .0050), r=.0004, n=1)       # slide serrations
c.box((.014, .0085, .014), 't_black', at=(0, .0335, .083), r=.003); c.box((.0035, .0060, .0016), 't_paper', at=(0, .0352, .0902), r=0); c.cyl(.0100, .0085, .100, .116, 't_paper', at=(0, .004, 0), seg=28, b=.002); c.ring(.0092, .0112, .1035, .1062, 't_black', at=(0, .004, 0), seg=28, b=.0005)
# engraved collar
c.xf = T((0, .007, 0)); c.lathe([(0, .112), (.0225, .112), (.0245, .116), (.0245, .121), (.0215, .124), (.0215, .140), (.0240, .143), (.0240, .149), (.0195, .154), (.0150, .162), (0, .162)], 't_paper', rot=FWD, seg=44, r=.0012)
for i in range(14): c.xf = T((0, .007, 0)) @ T(rot=(0, 0, 360 / 14 * i)); c.torus(.0036, .0008, 't_line', at=(.0216, 0, -.132), rot=(0, 90, 0), seg=14, n=5); c.box((.0010, .0012, .013), 't_line', at=(.0218, .0048, -.132), rot=(24, 0, 0), r=0)
c.xf = T((0, .007, 0)); 
for z in (.1185, .146): c.ring(.0236, .0248 if z < .13 else .0243, z - .0009, z + .0009, 't_line', rot=FWD, seg=44, b=0)
c.xf = I
# ink wells on the slide
for z in (-.0170, .0190):
    A = T((0, .0300, z), (-90, 0, 0)); c.xf = A
    c.lathe([(0, 0), (.0150, 0), (.0158, .0020), (.0158, .0058), (.0140, .0076), (0, .0076)], 't_black', seg=36, r=.0009); c.ring(.0136, .0164, .0030, .0046, 't_paper', seg=36, b=.0004)
    c.lathe([(0, .0385), (.0140, .0385), (.0150, .0400), (.0150, .0432), (.0125, .0446), (.0105, .0450), (.0155, .0462), (.0165, .0478), (.0165, .0520), (.0150, .0535), (0, .0535)], 't_black', seg=36, r=.0009); c.ring(.0146, .0170, .0488, .0504, 't_paper', seg=36, b=.0003)
    c.lathe([(.0128, .0070), (.0134, .0070), (.0134, .0390), (.0128, .0390)], 'glassclear', seg=32, closed=True); c.xf = I
# guard, trigger, wrapped grip
c.tube([(0, -.032, -.030), (0, -.050, -.042), (0, -.070, -.040), (0, -.084, -.024), (0, -.087, -.002), (0, -.080, .018), (0, -.066, .030)], .0046, 't_black', seg=12); c.tube([(0, -.030, -.004), (0, -.046, -.010), (0, -.062, -.008), (0, -.071, -.013)], [.0050, .0044, .0036, .0030], 't_paper', seg=10)
g = Part('g'); g.tube([(0, -.026, .046), (0, -.062, .050), (0, -.105, .061), (0, -.150, .075), (0, -.172, .083)], [.0225, .0212, .0215, .0232, .0240], 't_verm', seg=24)
for f in g.bm.verts: f.co.x *= .84
c.add(g)
def grip_c(y): t = (-.045 - y); return .048 + max(0, t) * .24 + max(0, t - .05) * .09
for i in range(11):
    y = -.050 - i * .0118
    for w in (1, -1): c.tube([(.0205 * cos(a) * .92, y + w * .0105 * cos(a), grip_c(y) + .0232 * sin(a)) for a in [2 * pi * j / 14 for j in range(14)]], .0024, 't_verm' if w > 0 else 't_verm2', seg=6, closed=True, smooth=2)
c.lathe([(0, 0), (.0260, 0), (.0270, .005), (.024, .012), (0, .013)], 't_black', at=(0, -.171, .082), rot=(70, 0, 0), seg=32, r=.0012, scale=(.86, 1, 1)); c.ring(.024, .0278, .001, .003, 't_paper', at=(0, -.171, .082), rot=(70, 0, 0), seg=32, b=.0004)
p = Part('tool.ink.front', ao=.03)      # the nib: a bent leaf with slit and breather hole
rows = [(-.150, .0130, 0), (-.166, .0165, 0), (-.180, .0182, 0), (-.194, .0170, 0), (-.210, .0128, 0), (-.226, .0078, .0008), (-.240, .0036, .0016), (-.250, .0010, .0022)]
bm = bmesh.new(); L = []; N = 12
for z, w, dy in rows:
    row = []
    for off in (0, -.0013):
        for j in range(N + 1): t = j / N * 2 - 1; row.append(bm.verts.new((w * sin(t * 1.25) / sin(1.25), .007 + dy + off + w * .62 * (cos(t * 1.25) - cos(1.25)), z)))
    L.append(row)
M = N + 1
for A, B in zip(L, L[1:]):
    for j in range(N): bm.faces.new([A[j], A[j + 1], B[j + 1], B[j]]); bm.faces.new([A[M + j], B[M + j], B[M + j + 1], A[M + j + 1]])
    bm.faces.new([A[0], B[0], B[M], A[M]]); bm.faces.new([A[N], A[M + N], B[M + N], B[N]])
for R in (L[0], L[-1]): bm.faces.new([R[j] for j in range(M)] + [R[M + j] for j in range(N, -1, -1)])
bmesh.ops.recalc_face_normals(bm, faces=bm.faces); p.absorb(bm, 't_nib')
ny = lambda z: next(.007 + a[2] + (b[2] - a[2]) * f + (a[1] + (b[1] - a[1]) * f) * .62 * (1 - cos(1.25)) for a, b in zip(rows, rows[1:]) for f in [(a[0] - z) / (a[0] - b[0])] if -.001 <= f <= 1.001)
p.tube([(0, ny(z) + .0001, z) for z in (-.184, -.196, -.210, -.226, -.240, -.249)], .0006, 't_line', seg=6, smooth=1); p.lathe([(0, -.0005), (.0026, -.0005), (.0026, .0006), (0, .0006)], 't_line', at=(0, ny(-.183), -.183), rot=(-90, 0, 0), seg=16)
for s in (1, -1): p.tube([(s * .0085, ny(-.158) - .0024, -.158), (s * .0118, ny(-.178) - .0038, -.178), (s * .0092, ny(-.200) - .0030, -.200), (s * .0040, ny(-.226) - .0010, -.226)], .0005, 't_line', seg=5)
p.tube([(0, .0060, -.150), (0, .0050, -.180), (0, .0060, -.215), (0, .0080, -.236)], [.0090, .0080, .0045, .0012], 't_black', seg=16)       # feed
for n, z in (('a', -.0170), ('b', .0190)): q = Part(f'tool.ink.{n}', ao=0); q.cyl(.0122, .0122, 0, .0300, 'signal', rot=(-90, 0, 0), seg=28, b=.0012)     # liquid, origin at the bottom of the glass
b = Part('tool.ink.move', ao=0); b.prism([(-.0016, -.0100), (.0016, -.0100), (.0009, .0430), (0, .0485), (-.0009, .0430)], .0044, .0054, 't_verm', r=0); b.cyl(.0036, .0036, .0040, .0068, 't_black', seg=18, b=.0005); b.ball(.0044, 't_verm', at=(0, -.0110, .0050), scale=(1, 1, .4), seg=16, n=8)
b = Part('tool.ink.turn', ao=.02); b.cyl(.0062, .0062, 0, .0050, 't_black', seg=20, b=.0010); b.box((.0090, .0014, .0010), 't_paper', at=(0, 0, .0051), r=0)     # cocking disc in the back
glove('tool.ink.hand', 't_cloth', 't_cloth2', 't_cloth2', gx=.0175, cz=.040, lean=.30, cuffs='rib')
# ---- muzzle flash, shown for a moment on a shot
f = Part('tool.flash', ao=0); f.ball(.0065, 'signal', seg=14, n=8)
for i in range(6): a = radians(60 * i); r = .030 if i % 2 else .018; f.tube([(0, 0, 0), (r * .5 * cos(a), r * .5 * sin(a), 0), (r * cos(a), r * sin(a), 0)], [.0030, .0017, .0003], 'signal', seg=6)
export('kit-tools.glb')
