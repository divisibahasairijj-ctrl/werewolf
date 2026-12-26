"""Sculpts the first-person hand and revolver as signed distance fields and
writes viewmodel.js, and the loot as loot.js (quantised meshes, baked occlusion).
Run with "hand" or "loot" to rebuild only one of them.
Units: mm. Axes: x right, y up, z back (the barrel points to -z). Bore is y=0."""
import numpy as np, base64, json, sys
from skimage.measure import marching_cubes
import fast_simplification as fs

F = np.float32
def P(f, y, x): return np.array([x, y, -f], F)          # forward, up, right
def length(v): return np.sqrt((v * v).sum(-1))
def smin(a, b, k):
    h = np.clip(k - np.abs(a - b), 0, None) / k
    return np.minimum(a, b) - h * h * k * .25
def smax(a, b, k): return -smin(-a, -b, k)
def cap(p, a, b, ra, rb=None):
    rb = ra if rb is None else rb
    d = b - a; t = np.clip(((p - a) @ d) / (d @ d), 0, 1)
    return length(p - a - t[..., None] * d) - (ra + (rb - ra) * t)
def box(p, c, h, r):
    q = np.abs(p - c) - (np.array(h, F) - r)
    return length(np.maximum(q, 0)) + np.minimum(q.max(-1), 0) - r
def cylz(p, y, f0, f1, r0, r1=None, x=0, e=.8):
    r1 = r0 if r1 is None else r1
    f = -p[..., 2]; t = np.clip((f - f0) / (f1 - f0), 0, 1)
    a = np.hypot(p[..., 0] - x, p[..., 1] - y) - (r0 + (r1 - r0) * t)
    b = np.abs(f - (f0 + f1) / 2) - (f1 - f0) / 2
    a, b = a + e, b + e
    return np.minimum(np.maximum(a, b), 0) + np.hypot(np.maximum(a, 0), np.maximum(b, 0)) - e
def many(fn, xs, k):
    d = fn(*xs[0])
    for x in xs[1:]: d = smin(d, fn(*x), k)
    return d

# ---------------------------------------------------------------- revolver
AX = -11.                                              # cylinder axis height
GRIP = [(-13, -33, 12.5), (-19, -56, 13), (-25, -84, 14), (-34, -110, 16.5), (-41, -123, 17.5)]
def grip(p, grow=0):
    q = p * np.array([1.22, 1, 1], F)
    d = None
    for (f0, y0, r0), (f1, y1, r1) in zip(GRIP, GRIP[1:]):
        c = cap(q, P(f0, y0, 0), P(f1, y1, 0), r0, r1); d = c if d is None else smin(d, c, 5)
    cut = (p[..., 1] * -.93 + p[..., 2] * .36) - 129.5  # flat butt
    return smax(d, cut, 4) - grow
def drum(p):
    d = cylz(p, AX, 1.2, 42, 21, 21, e=1.6)
    for k in range(6):
        a = k * np.pi / 3 + np.pi / 6
        c = np.array([np.cos(a) * 24.2, AX + np.sin(a) * 24.2], F)
        d = smax(d, -cap(p, P(19, c[1], c[0]), P(60, c[1], c[0]), 6.4), 1)
        b = a + np.pi / 6
        d = smax(d, -cylz(p, AX + np.sin(b) * 12.3, 6, 60, 5.3, x=np.cos(b) * 12.3, e=.2), .8)
        d = np.maximum(d, -box(p, P(7.5, AX + np.sin(b) * 21.4, np.cos(b) * 21.4), (2.2, 2.2, 3), .8))
    return d
def frame(p):
    x, y, f = p[..., 0], p[..., 1], -p[..., 2]
    body = box(p, P(22, 14.2, 0), (7.2, 3.4, 31), 2.6)                              # top strap
    body = smin(body, box(p, P(48.5, -11, 0), (9.2, 27, 5), 3), 5)                  # front of window
    body = smin(body, box(p, P(17, -36, 0), (9.4, 3.6, 36), 2.8), 5)                # bottom strap
    sh = np.maximum(length((p - P(2, AX, 0)) * np.array([1, 1, 1.0], F)) - 23.2, f + .2)
    sh = smax(sh, -f - 13.5, 3)                                                     # recoil shield
    body = smin(body, sh, 3)
    body = smin(body, box(p, P(-13, -26, 0), (9.4, 13, 13), 5), 7)
    body = smin(body, smax(grip(p, 1.0), np.abs(x) - 4.6, 1.2), 4)                  # straps
    body = np.maximum(body, -np.maximum(np.abs(x) - 3.6, np.maximum(-y - 22, f + 9))) # hammer slot
    body = np.maximum(body, -np.maximum(np.maximum(np.abs(x) - 1.6, 16.2 - y), f - 60)) # sight groove
    barrel = smin(cylz(p, 0, 44, 176, 9.4, 8.1, e=1.1), cylz(p, 0, 46, 60, 11, 9.4, e=2), 5)
    body = smin(body, barrel, 3)
    rod = cylz(p, -14.6, 50, 131, 5.4, 5.1, e=2.2)
    body = smin(body, rod, 2.5)
    body = smin(body, cylz(p, -14.6, 128, 137, 3, e=1), .6)
    body = np.maximum(body, -cylz(p, 0, 120, 190, 5.1, e=.1))                       # bore
    # front sight: blade with a sloped back
    s = np.maximum(np.maximum(np.abs(x) - 1.5, np.abs(f - 162) - 9), np.maximum(y - 16.5, (y - 8) - (f - 151) * .75))
    body = smin(body, smax(s, 5 - y, .5) - .4, 1.5)
    for sx in (-1, 1):                                                              # screws
        for ff, yy, r in ((-9, -30, 3.1), (13, -36, 2.4), (48, -31, 2.4)):
            c = np.maximum(np.hypot(f - ff, y - yy) - r, np.abs(x - sx * 9.6) - 1.0) - .25
            slot = np.maximum(np.abs((f - ff) * .6 + (y - yy) * .8) - .45, np.abs(x) - 30)
            ring = np.maximum(np.abs(np.hypot(f - ff, y - yy) - r - .55) - .35, 8.7 - np.abs(x))
            body = np.maximum(np.minimum(np.maximum(body, -ring), c), -np.maximum(slot, np.maximum(np.hypot(f - ff, y - yy) - r, 9.6 - x * sx)))
    return body
def guard(p):
    x, y, f = p[..., 0], p[..., 1], -p[..., 2]
    r = np.hypot((f - 17) / 24., (y + 50) / 15.5)
    d = (r - 1) * 15.5 / np.maximum(.65, 1)
    ring = np.maximum(np.abs(d) - 1.1, np.abs(x) - 3.6 + .0 * y)
    return np.maximum(ring - .7, y + 38)
TRIG = [(9, -36), (10.5, -44), (12.5, -51), (17, -57)]
def trigger(p):
    q = p * np.array([.55, 1, 1], F)
    return many(lambda a, b: cap(q, P(*a, 0), P(*b, 0), 1.9, 1.7), list(zip(TRIG, TRIG[1:])), 2)
HP = (-12., -24.)
def hammer(p):
    q = p * np.array([.72, 1, 1], F)
    d = many(lambda a, b, r, s: cap(q, P(*a, 0), P(*b, 0), r, s),
             [((-12, -24), (-15, -4), 4.5, 4.2), ((-15, -4), (-15, 6), 4.2, 3.2), ((-15, 6), (-22, 12), 2.6, 2.1), ((-22, 12), (-31, 13.5), 2.1, 1.7)], 4)
    sp = box(p, P(-27.5, 14, 0), (4.6, 1.5, 5.5), 1.3)
    f = -p[..., 2]
    sp = np.maximum(sp, -(np.abs(((f + 40) % 2.0) - 1) - .45 + (15.1 - p[..., 1]) * .9))  # knurling
    d = smin(d, sp, 2)
    return np.maximum(d, np.abs(p[..., 0]) - np.where(p[..., 1] > 9, 6, 3.2))

# ---------------------------------------------------------------- hand
def gc(y): return np.interp(-y, [-g[1] for g in GRIP], [g[0] for g in GRIP])
W = P(-86, -84, 15)
def curl(y, s=1., r=10.):
    c = gc(y)
    return [P(c - 3, y + 5, 31), P(c + 31 * s, y + 1, 20), P(c + 25.5 * s, y - 1, -11), P(c + 5, y - 1, -23)], [r + .9, r, r - .5, r - 1.3]
FING = [curl(-77, 1, 10.), curl(-95.5, .98, 9.7), curl(-112.5, .93, 8.7)]
INDEX = ([P(-4, -47, 30), P(37, -46, 24), P(28, -49, 7), P(20.5, -50, -9)], [10.6, 9.4, 8.6, 7.9])
INDEX2 = [P(-4, -47, 30), P(35, -46.5, 26), P(22, -49.5, 10), P(12.5, -50, -6)]
THUMB = ([P(-70, -70, 2), P(-43, -43, -15), P(-13, -41, -21.5), P(12, -47, -20.5)], [16, 12.5, 10.6, 9.2])
THUMB2 = [P(-70, -70, 2), P(-49, -37, -14), P(-43, -8, -13), P(-29, 13, -4)]
def chain(p, js, rs, k=3):
    return many(lambda a, b, r, s: cap(p, a, b, r, s), list(zip(js, js[1:], rs, rs[1:])), k)
def creases(p, js, rs, n0):
    d = np.zeros(p.shape[:-1], F)
    for i in (1, 2):
        u = js[i + 1] - js[i - 1]; u /= np.linalg.norm(u)
        t = (p - js[i]) @ u
        near = np.exp(-(length(p - js[i]) / (rs[i] * 1.25)) ** 4)
        d += near * .42 * np.cos(t * 1.55) * np.exp(-(t / 6) ** 2)
    return d
def hand(p):
    palm = None
    ks = [INDEX[0][0]] + [f[0][0] for f in FING]
    for m, r in zip(ks, (13.5, 13.5, 13, 12.5)):
        c = cap(p, W, m, 20, r); palm = c if palm is None else smin(palm, c, 7)
    palm = smin(palm, cap(p, P(-56, -78, 2), P(-46, -104, 12), 15, 14), 12)
    palm = smin(palm, cap(p, P(-47, -46, -6), P(-15, -46, 23), 10, 11), 10)
    palm = smin(palm, cap(p, W, W + P(-34, -16, 8), 23.5, 26), 14)
    th = chain(p, *THUMB, 5) + creases(p, *THUMB, 0)
    d = smin(palm, th, 11)
    fingers = None
    for js, rs in FING + [INDEX]:
        c = chain(p, js, rs) + creases(p, js, rs, 0)
        d0 = c; fingers = d0 if fingers is None else smin(fingers, d0, 1.6)
    d = smin(d, fingers, 6)
    # folds where the wrist bends
    t = (p - W) @ ((P(-34, -16, 8)) / 38.4)
    d = d + .8 * np.sin(t * .62 + p[..., 1] * .06) * np.exp(-((t - 4) / 15) ** 2)
    return d
SD = P(-1, -.62, .30); SD = SD / np.linalg.norm(SD)
def sleeve(p, inner=True):
    v = p - W; t = v @ SD
    r = length(v - t[..., None] * SD)
    u = np.cross(SD, np.array([0, 1, 0], F)); u /= np.linalg.norm(u); w = np.cross(SD, u)
    a = np.arctan2(v @ w, v @ u)
    fold = 1.7 * np.sin(t * .105 + 1.3 * np.sin(a + .4) + .6 * np.sin(2 * a)) + .9 * np.sin(t * .23 + 2 * a) + 1.0 * np.sin(3 * a + t * .02)
    fold = fold * np.clip((t - 52) / 26, 0, 1)
    R = 38 + np.clip(t - 26, 0, None) * .055 + fold
    cuff = (t > 26) & (t < 54)
    R = R + 1.9 * np.clip((54 - t) / 1.2, 0, 1)
    d = np.abs(r - R) - 2.6
    for s0 in (30, 50): d = d + .55 * np.exp(-((t - s0) / 1.3) ** 2)                 # stitch lines
    d = smax(d, 26 - t, 1.5)
    return np.maximum(d, t - 330) * .85

# ---------------------------------------------------------------- meshing
def scene(p):
    d = np.minimum(np.minimum(frame(p), drum(p)), np.minimum(grip(p), guard(p)))
    return np.minimum(np.minimum(d, hand(p)), sleeve(p))
def grad(fn, v, e=.25):
    g = np.stack([fn(v + np.eye(3, dtype=F)[i] * e) - fn(v - np.eye(3, dtype=F)[i] * e) for i in range(3)], -1)
    return g / np.maximum(length(g)[:, None], 1e-6)
def build(fn, lo, hi, h, tris, around=None):
    around = around or scene
    ax = [np.arange(lo[i], hi[i], h, dtype=F) for i in range(3)]
    vol = np.concatenate([fn(np.stack(np.meshgrid(c, ax[1], ax[2], indexing='ij'), -1)) for c in np.array_split(ax[0], 12)])
    v, t, _, _ = marching_cubes(vol, 0, spacing=(h,) * 3)
    v = (v + np.array(lo)).astype(F); t = t[:, ::-1]
    if len(t) > tris: v, t = fs.simplify(v, t.astype(np.int64), target_reduction=1 - tris / len(t), agg=6)
    v = v.astype(F); n = grad(fn, v)
    a, b, c = v[t[:, 0]], v[t[:, 1]], v[t[:, 2]]
    if (np.cross(b - a, c - a) * n[t[:, 0]]).sum(-1).mean() < 0: t = t[:, ::-1]
    ao = np.zeros(len(v), F); w = 0
    for i, s in enumerate((2., 5., 10., 18.)):
        k = .75 ** i; ao += k * np.clip((s - around(v + n * s)) / s, 0, 1.4); w += k
    return v, n, np.clip(1 - ao / w * 1.15, .08, 1), t
def segd(v, a, b):
    d = b - a; t = np.clip((v - a) @ d / (d @ d), 0, 1); return length(v - a - t[:, None] * d)
def rot(a, b):
    a = a / np.linalg.norm(a); b = b / np.linalg.norm(b); c = np.cross(a, b); k = a @ b
    K = np.array([[0, -c[2], c[1]], [c[2], 0, -c[0]], [-c[1], c[0], 0]])
    return np.eye(3) + K + K @ K / (1 + k)
def morph(v, js, js2, rs):
    """Linear-blend offsets that carry one finger from pose js to js2."""
    others = [(W, INDEX[0][0], 14), (W, FING[0][0][0], 14), (W, FING[2][0][0], 14), (P(-47, -46, -6), P(-15, -46, 23), 9), (P(-56, -78, 2), P(-46, -104, 12), 14)]
    for f, r in FING + [INDEX, THUMB]:
        if f is not js: others += list(zip(f, f[1:], r))
    ws, ds = [], []
    for a, b, r in others: ws.append(np.exp(-np.clip(segd(v, a, b) - r + 3, 0, None) / 1.6)); ds.append(np.zeros_like(v))
    for i in range(3):
        R = rot(js[i + 1] - js[i], js2[i + 1] - js2[i]).astype(F)
        ws.append(np.exp(-np.clip(segd(v, js[i], js[i + 1]) - rs[i] + 3, 0, None) / 1.6))
        ds.append((v - js[i]) @ R.T + js2[i] - v)
    ws = np.array(ws); ws /= ws.sum(0) + 1e-9
    return (ws[..., None] * np.array(ds)).sum(0)

S = 75.                                                # int16 steps per mm
b64 = lambda a: base64.b64encode(a.tobytes()).decode()
out = {'scale': 1 / S / 1000, 'hammerPivot': [0, HP[1] / 1000, -HP[0] / 1000], 'drumY': AX / 1000, 'muzzleZ': -.176, 'parts': {}}
def put(name, m, morphs=None):
    v, n, ao, t = m
    o = {'p': b64(np.round(v * S).astype('<i2')), 'n': b64(np.round(n * 127).astype('i1')), 'a': b64(np.round(ao * 255).astype('u1')),
         'i': b64(t.astype('<u2' if len(v) < 65536 else '<u4')), 'v': len(v)}
    if morphs: o['m'] = [b64(np.round(d * S).astype('<i2')) for d in morphs]
    out['parts'][name] = o; print(name, len(v), 'verts', len(t), 'tris', file=sys.stderr)
def save(path, var):
    open(path, 'w').write('/* generated by tools/sculpt.py */\nwindow.' + var + '=' + json.dumps(out, separators=(',', ':')) + ';\n')
    out['parts'] = {}

if 'loot' not in sys.argv:
    put('frame', build(frame, (-26, -134, -180), (26, 20, 64), .7, 26000))
    put('drum', build(drum, (-23, -34, -44), (23, 12, 1), .55, 9000))
    put('grip', build(grip, (-18, -136, -4), (18, -18, 66), .9, 3500))
    put('guard', build(guard, (-6, -70, -46), (6, -34, 12), .55, 2600))
    put('trigger', build(trigger, (-6, -62, -22), (6, -32, -4), .5, 900))
    put('hammer', build(hammer, (-8, -31, 4), (8, 18, 38), .45, 3000))
    h = build(hand, (-42, -142, -52), (62, -22, 150), 1.1, 24000)
    put('hand', h, [morph(h[0], INDEX[0], INDEX2, INDEX[1]), morph(h[0], THUMB[0], THUMB2, THUMB[1])])
    put('sleeve', build(sleeve, (-50, -345, 85), (170, -40, 420), 2.0, 12000))
    save('viewmodel.js', 'VIEWMODEL')

# ---------------------------------------------------------------- loot
# Loot sits on y=0, x is its long side.
from PIL import Image, ImageDraw, ImageFont
from scipy.ndimage import distance_transform_edt as edt, map_coordinates

def stamp(w, h, draw, res=8):
    """2D distance field (mm) of artwork drawn white on black, w x h mm."""
    im = Image.new('L', (int(w * res), int(h * res))); draw(ImageDraw.Draw(im), res)
    a = np.array(im) > 127
    f = ((edt(~a) - edt(a)) / res).astype(F)
    def at(x, z): return map_coordinates(f, [(z + h / 2) * res, (x + w / 2) * res], order=1, mode='nearest')
    return at
def gold_art(d, k):
    f = lambda s: ImageFont.truetype('DejaVuSerif-Bold.ttf', int(s * k))
    d.rounded_rectangle((2 * k, 2 * k, 124 * k, 44 * k), 5 * k, outline=255, width=int(1.5 * k))
    st = [(20 + r * np.sin(i * np.pi / 5), 23 - r * np.cos(i * np.pi / 5)) for i in range(10) for r in [11.5 if i % 2 == 0 else 4.8]]
    d.polygon([(x * k, y * k) for x, y in st], fill=255)
    d.text((77 * k, 17 * k), 'FINE GOLD', font=f(12), fill=255, anchor='mm')
    d.text((77 * k, 33 * k), 'No. 0713', font=f(8.5), fill=255, anchor='mm')
ART = None
def bar(p):
    global ART
    ART = ART or stamp(126, 46, gold_art)
    x, y, z = p[..., 0], p[..., 1], p[..., 2]
    in_ = y * .30
    q = np.stack([np.abs(x) - (82 - in_), np.abs(y - 18) - 18, np.abs(z) - (37 - in_)], -1) + 3.2
    d = length(np.maximum(q, 0)) + np.minimum(q.max(-1), 0) - 3.2
    top = 36 - 1.5 * np.exp(-((x / 70) ** 4 + (z / 27) ** 4))                       # sunk as it cooled
    d = smax(d, y - top, 1.5)
    d += .35 * np.sin(x * .09 + 1) * np.sin(z * .13 + y * .11)
    return smax(d, -np.maximum(ART(x, z), 33.1 - y), .5)

def bundle(p):
    x, y, z = p[..., 0], p[..., 1], p[..., 2]
    ax = np.clip((np.abs(x) - 13) / 34, 0, 1); ax = ax * ax * (3 - 2 * ax)
    t = 8.2 + 2.6 * ax                                                              # pinched by the band
    lay = np.floor(y / 1.7)
    j = lambda s: (np.sin(lay * 12.9898 + s) * 43758.5453) % 1 - .5
    curl_ = 5 * np.clip((x + z * .7 - 78) / 26, 0, 1) ** 2 * np.clip((y - 9) / 9, 0, 1)
    q = np.stack([np.abs(x + j(1) * 2.2) - 77, np.abs(y - 11 - curl_) - t, np.abs(z + j(2) * 1.8) - 33], -1) + .7
    return (length(np.maximum(q, 0)) + np.minimum(q.max(-1), 0) - .7) * .9
def band(p):
    a, b = np.abs(p[..., 1] - 11) - 6.9, np.abs(p[..., 2]) - 32.6
    ring = np.hypot(np.maximum(a, 0), np.maximum(b, 0)) + np.minimum(np.maximum(a, b), 0) - 2
    return np.maximum(np.abs(ring) - .55, np.abs(p[..., 0]) - 14)

def gauze(p):
    """A roll standing on end with a loose tail."""
    x, y, z = p[..., 0], p[..., 1] - 23, p[..., 2]
    r = np.hypot(x, z); a = np.arctan2(z, x)
    R = 25 + .9 * a / np.pi
    end = 23 + .75 * np.cos(2 * np.pi * (r / 2.9 - a / (2 * np.pi))) * np.clip((r - 3) / 4, 0, 1) - 1.6 * np.exp(-(r / 4.5) ** 2) + .4 * np.sin(3 * a)
    roll = smax(r - R, np.abs(y) - end, 1.6)
    t = np.clip(x, 0, 46)
    tail = np.hypot(x - t, z - (-25.3 + 2.4 * np.sin(t * .11) + 7 * (t / 46) ** 2)) - .9
    tail = smax(tail, np.abs(y) - 22.3 + .6 * np.sin(x * .5), .8)
    return smin(roll, tail, 1.5) * .85
def bottle(p):
    x, y, z = p[..., 0], p[..., 1], p[..., 2]
    r = np.hypot(x, z)
    prof = np.interp(y, [0, 3, 58, 66, 73, 78, 92, 93, 99, 100], [19, 21, 21, 19, 12, 8.6, 8.2, 10.6, 10.6, 9]).astype(F)
    d = smax((r - prof) * .8, np.abs(y - 50) - 50, 2)
    return d
def cork(p): return smax(np.hypot(p[..., 0], p[..., 2]) - 6.4 - (p[..., 1] - 100) * .08, np.abs(p[..., 1] - 102) - 8, 1.5)
def label(p):
    a = np.arctan2(p[..., 0], p[..., 2])
    return np.maximum(np.maximum(np.abs(np.hypot(p[..., 0], p[..., 2]) - 21.2) - .5, np.abs(p[..., 1] - 31) - 19), (np.abs(a) - 1.75) * 21)

if 'hand' not in sys.argv:
    ground = lambda f: (lambda p: np.minimum(f(p), p[..., 1] + 6))
    put('bar', build(bar, (-86, -2, -41), (86, 40, 41), .62, 15000, ground(bar)))
    b2 = lambda p: np.minimum(bundle(p), band(p))
    put('bundle', build(bundle, (-84, -3, -40), (84, 34, 40), .62, 9000, ground(b2)))
    put('band', build(band, (-16, -1, -37), (16, 23, 37), .5, 2400, ground(b2)))
    put('gauze', build(gauze, (-30, -3, -31), (50, 50, 30), .62, 10000, ground(gauze)))
    b3 = lambda p: np.minimum(np.minimum(bottle(p), cork(p)), label(p))
    put('bottle', build(bottle, (-24, -2, -24), (24, 102, 24), .8, 4000, ground(b3)))
    put('cork', build(cork, (-10, 92, -10), (10, 113, 10), .6, 800, ground(b3)))
    put('label', build(label, (-24, 10, -24), (24, 52, 24), .6, 2000, ground(b3)))
    save('loot.js', 'LOOTMODEL')
