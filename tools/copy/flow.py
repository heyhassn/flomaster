# Copy a marker drawing with the Flomaster engine, the way the markers themselves could have drawn it.
#   one marker = one colour and ONE tip width (measured from the drawing, never changed per stroke)
#   the centre of the tip only travels where the whole tip fits inside the original's ink, along the direction
#   the original strokes run (structure tensor), so the copy inks the same paper the original inked
#   all strokes of one marker dry as one coat (engine layer), and a second coat goes where the original is darker
# usage: python3 flow.py drawing.png strokes.json [coat2 families, e.g. skin,hair]
import sys, json, numpy as np, cv2
from PIL import Image
from skimage.morphology import skeletonize
src, out = sys.argv[1], sys.argv[2]
COAT2 = set((sys.argv[3] if len(sys.argv) > 3 else 'skin').split(','))
rng = np.random.default_rng(3)
im = np.asarray(Image.open(src).convert('RGB')).astype(np.float32); H, W, _ = im.shape
R, G, B = im[..., 0], im[..., 1], im[..., 2]; L = (R + G + B) / 3
Ls = cv2.GaussianBlur(L, (0, 0), 1.8); Gs = cv2.GaussianBlur(G, (0, 0), 1.8)
ink = (R + G + B) < 680
orange = ink & (R > 200) & (G > 70) & (B < 140) & (R - B > 120)
purple = ink & ~orange & (B >= G - 2) & (R - B < 25)
maroon = ink & ~orange & ~purple
yy, xx = np.mgrid[0:H, 0:W]
face = maroon & (L < 105) & (xx > 412) & (xx < 716) & (yy > 445) & (yy < 960)
hair = maroon & ~face & (yy < 760)
COL = json.loads(sys.argv[4]) if len(sys.argv) > 4 else {}
fams = [('skin', orange, orange & (Gs < 124), COL.get('skin', '#fa8915')),
        ('hair', hair, hair & (Ls < 62), COL.get('hair', '#5e2329')),
        ('coat', purple, purple & (Ls < 88), COL.get('coat', '#5f4e68')),
        ('dark', face, None, COL.get('dark', '#45192a'))]
def clean(m, k=3, amin=40):
    m = cv2.morphologyEx(m.astype(np.uint8), cv2.MORPH_CLOSE, np.ones((k, k), np.uint8))
    m = cv2.morphologyEx(m, cv2.MORPH_OPEN, np.ones((k, k), np.uint8))
    n, lab, st, _ = cv2.connectedComponentsWithStats(m, 8)
    keep = np.zeros(n, bool); keep[1:] = st[1:, cv2.CC_STAT_AREA] > amin
    return cv2.GaussianBlur(keep[lab].astype(np.float32), (0, 0), 1.6) > .5
def tip(mask):
    # the marker's width: the most common half-width along the middle of its thin lines
    dt = cv2.distanceTransform(mask.astype(np.uint8), cv2.DIST_L2, 5); v = dt[skeletonize(mask)]
    v = v[(v > 4) & (v < 18)]; h = np.bincount(np.round(v * 2).astype(int)); return float(np.argmax(h) / 2)
def orient(mask):
    g = cv2.GaussianBlur(np.where(mask, L, 255).astype(np.float32), (0, 0), 1.5)
    gx = cv2.Sobel(g, cv2.CV_32F, 1, 0, ksize=3); gy = cv2.Sobel(g, cv2.CV_32F, 0, 1, ksize=3)
    J = [cv2.GaussianBlur(a, (0, 0), 9) for a in (gx * gx, gx * gy, gy * gy)]
    th = 0.5 * np.arctan2(2 * J[1], J[0] - J[2]) + np.pi / 2
    return np.cos(th), np.sin(th)
def disc_cover(strokes, r):
    c = np.zeros((H, W), np.uint8)
    for a in strokes: cv2.polylines(c, [np.round(a).astype(np.int32).reshape(-1, 1, 2)], False, 1, thickness=int(round(2 * r)))
    for a in strokes: cv2.circle(c, (int(round(a[0][0])), int(round(a[0][1]))), int(round(r)), 1, -1); cv2.circle(c, (int(round(a[-1][0])), int(round(a[-1][1]))), int(round(r)), 1, -1)
    return c > 0
def streams(dom, ox, oy, sep, seeds, occ):
    res = []
    ys, xs = np.nonzero(seeds); order = rng.permutation(len(xs))
    for k in order:
        if occ[ys[k], xs[k]]: continue
        x0, y0 = float(xs[k]), float(ys[k]); line = [(x0, y0)]
        for sgn in (1, -1):
            x, y = x0, y0; px = py = None; seg = []
            for _ in range(1500):
                xi, yi = int(round(x)), int(round(y)); dx, dy = ox[yi, xi], oy[yi, xi]
                if px is None: dx, dy = dx * sgn, dy * sgn
                elif dx * px + dy * py < 0: dx, dy = -dx, -dy
                mi, mj = int(round(x + dx)), int(round(y + dy))
                if not (0 <= mi < W and 0 <= mj < H): break
                ex, ey = ox[mj, mi], oy[mj, mi]
                if ex * dx + ey * dy < 0: ex, ey = -ex, -ey
                nx, ny = x + 2 * ex, y + 2 * ey; ni, nj = int(round(nx)), int(round(ny))
                if not (0 <= ni < W and 0 <= nj < H) or not dom[nj, ni]: break
                seg.append((nx, ny)); px, py = ex, ey; x, y = nx, ny
            line = (seg[::-1] + line) if sgn < 0 else (line + seg)
        a = np.array(line)
        if len(a) == 1: a = np.array([[x0 - .4, y0], [x0 + .4, y0]])
        res.append(a)
        cv2.polylines(occ, [np.round(a).astype(np.int32).reshape(-1, 1, 2)], False, 1, thickness=max(2, int(sep)))
        cv2.circle(occ, (int(x0), int(y0)), max(1, int(sep / 2)), 1, -1)
    return res
def fill(mask, r, ox, oy):
    inside = cv2.distanceTransform(mask.astype(np.uint8), cv2.DIST_L2, 5)
    ridge = skeletonize(mask) & (inside >= r * .3)
    dom = (inside >= r * .82) | cv2.dilate(ridge.astype(np.uint8), np.ones((5, 5), np.uint8)).astype(bool) & (inside >= r * .3)
    strokes = streams(dom, ox, oy, r * 1.0, dom, np.zeros((H, W), np.uint8))
    # whatever the tip could still reach and nobody inked: add strokes there
    for it in range(3):
        cov = disc_cover(strokes, r); miss = mask & ~cov
        if miss.sum() < 30: break
        near = cv2.dilate(miss.astype(np.uint8), cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (int(2 * r), int(2 * r)))).astype(bool)
        extra = streams(dom, ox, oy, r * .8, dom & near, cov.astype(np.uint8) * 0 + (~near).astype(np.uint8))
        good = []
        for a in extra:
            c1 = disc_cover([a], r); new = int((c1 & miss).sum())
            if new > r * r * .15: good.append(a); miss &= ~c1
        if not good: break
        strokes += good
    # drop strokes that add nothing, longest first keeps the long gestures
    strokes.sort(key=lambda a: -len(a)); cov = np.zeros((H, W), bool); keep = []
    for a in strokes:
        c1 = disc_cover([a], r); new = int((c1 & ~cov & mask).sum())
        if new < r * r * .12: continue
        cov |= c1; keep.append(a)
    return keep
data = []
for name, m1, m2, col in fams:
    r = tip(cv2.morphologyEx(m1.astype(np.uint8), cv2.MORPH_OPEN, np.ones((3, 3), np.uint8)) > 0)
    m1 = clean(m1, 5 if name in ('hair', 'dark') else 3, 400 if name == 'dark' else 120)
    ox, oy = orient(m1)
    s1 = fill(m1, r, ox, oy)
    data.append({'name': name, 'color': col, 'size': 2 * r, 'strokes': [np.round(a[::2] if len(a) > 4 else a, 1).tolist() for a in s1]})
    n2 = 0
    if m2 is not None and name in COAT2:
        s2 = fill(clean(m2 & m1, 5, 220), r, ox, oy); n2 = len(s2)
        data.append({'name': name + '2', 'color': col, 'size': 2 * r, 'strokes': [np.round(a[::2] if len(a) > 4 else a, 1).tolist() for a in s2]})
    print(name, 'tip', 2 * r, 'px', len(s1), '+', n2, 'strokes')
json.dump({'W': W, 'H': H, 'fams': data}, open(out, 'w'))
