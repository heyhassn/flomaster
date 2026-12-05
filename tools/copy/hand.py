# Redraw a marker drawing the way a hand would: few, long pen-down strokes with one fixed tip per marker.
# The pen walks along the direction the original strokes run, stays inside the original's ink, uses up the
# "coats" it lays (1 pass, or 2 where the original is darker), turns sharply at an edge and comes back (zig-zag),
# slides over already-inked paper to reach the next bit, and only lifts when nothing is left nearby.
import sys, json, math, numpy as np, cv2
from PIL import Image
from skimage.morphology import skeletonize
src, out = sys.argv[1], sys.argv[2]
im = np.asarray(Image.open(src).convert('RGB')).astype(np.float32); H, W, _ = im.shape
R, G, B = im[..., 0], im[..., 1], im[..., 2]; L = (R + G + B) / 3
Ls = cv2.GaussianBlur(L, (0, 0), 1.5); Gs = cv2.GaussianBlur(G, (0, 0), 1.5)
ink = (R + G + B) < 680
orange = ink & (R > 200) & (G > 70) & (B < 140) & (R - B > 120)
purple = ink & ~orange & (B >= G - 2) & (R - B < 25)
maroon = ink & ~orange & ~purple
yy, xx = np.mgrid[0:H, 0:W]
face = maroon & (L < 105) & (xx > 412) & (xx < 716) & (yy > 445) & (yy < 960)
hair = maroon & ~face & (yy < 760)
def clean(m, k=3, amin=60):
    m = cv2.morphologyEx(m.astype(np.uint8), cv2.MORPH_CLOSE, np.ones((k, k), np.uint8))
    m = cv2.morphologyEx(m, cv2.MORPH_OPEN, np.ones((k, k), np.uint8))
    n, lab, st, _ = cv2.connectedComponentsWithStats(m, 8)
    keep = np.zeros(n, bool); keep[1:] = st[1:, cv2.CC_STAT_AREA] > amin
    return cv2.GaussianBlur(keep[lab].astype(np.float32), (0, 0), 1.4) > .5
def tip(mask):
    m = cv2.morphologyEx(mask.astype(np.uint8), cv2.MORPH_OPEN, np.ones((3, 3), np.uint8))
    dt = cv2.distanceTransform(m, cv2.DIST_L2, 5); v = dt[skeletonize(m > 0)]
    v = v[(v > 4) & (v < 18)]; h = np.bincount(np.round(v * 2).astype(int)); return float(np.argmax(h) / 2)
def orient(mask):
    g = cv2.GaussianBlur(np.where(mask, L, 255).astype(np.float32), (0, 0), 1.2)
    gx = cv2.Sobel(g, cv2.CV_32F, 1, 0, ksize=3); gy = cv2.Sobel(g, cv2.CV_32F, 0, 1, ksize=3)
    J = [cv2.GaussianBlur(a, (0, 0), 8) for a in (gx * gx, gx * gy, gy * gy)]
    th = 0.5 * np.arctan2(2 * J[1], J[0] - J[2]) + np.pi / 2
    coh = np.sqrt((J[0] - J[2]) ** 2 + 4 * J[1] ** 2) / (J[0] + J[2] + 1e-3)
    return th, coh
FAMS = [('skin', orange, lambda: Gs < 124, 3), ('hair', hair, lambda: Ls < 66, 5), ('coat', purple, lambda: Ls < 90, 3), ('dark', face, None, 5)]
P = dict(step=3.0, turn=math.radians(18), pri=.35, keep=.12, inside=.72, gmin=.5)
if len(sys.argv) > 3: P.update(json.loads(sys.argv[3]))
PF = {'skin': dict(turn=math.radians(4), pri=.9, lock=1), 'coat': dict(turn=math.radians(5), pri=.9, lock=1), 'hair': dict(turn=math.radians(18), pri=.35), 'dark': dict(turn=math.radians(14), pri=.3)}
def draw(mask, two, r, name):
    P.update(PF[name]); P.setdefault('lock', 0); P['lock'] = PF[name].get('lock', 0)
    FT, FC = orient(mask)
    C0 = mask.astype(np.float32) + (two & mask).astype(np.float32); rem = C0.copy(); inside = (C0 > 0)
    ri = int(math.ceil(r)); dk = (np.hypot(*np.mgrid[-ri:ri + 1, -ri:ri + 1]) <= r).astype(np.float32)
    cur = np.zeros((H, W), np.float32)       # what the stroke being drawn has inked (one pass = one coat, however often the tip passes)
    def paint(x, y):
        xi, yi = int(round(x)), int(round(y)); x0, y0, x1, y1 = max(0, xi - ri), max(0, yi - ri), min(W, xi + ri + 1), min(H, yi + ri + 1)
        if x1 <= x0 or y1 <= y0: return
        np.maximum(cur[y0:y1, x0:x1], dk[y0 - yi + ri:y1 - yi + ri, x0 - xi + ri:x1 - xi + ri], out=cur[y0:y1, x0:x1])
    offs = [(0, 0)] + [(f * r * math.cos(a), f * r * math.sin(a)) for f in (.5, .85) for a in np.linspace(0, 2 * math.pi, 8, endpoint=False)]
    OX = np.array([o[0] for o in offs]); OY = np.array([o[1] for o in offs])
    def at(x, y):
        xi = np.clip(np.round(x + OX).astype(int), 0, W - 1); yi = np.clip(np.round(y + OY).astype(int), 0, H - 1)
        return float(np.clip(rem[yi, xi] - cur[yi, xi], -1, 1).mean()), float(inside[yi, xi].mean())
    def ahead(x, y, t, n0, n1):
        s = 0
        for k in range(n0, n1 + 1):
            f, i = at(x + math.cos(t) * P['step'] * k, y + math.sin(t) * P['step'] * k)
            if i < P['inside']: return None
            s += f
        return s / (n1 - n0 + 1)
    def clear_line(x0, y0, x1, y1):
        n = max(1, int(math.hypot(x1 - x0, y1 - y0) / 3))
        return all(at(x0 + (x1 - x0) * k / n, y0 + (y1 - y0) * k / n)[1] >= P['inside'] for k in range(n + 1))
    disc = (dk / dk.sum()).astype(np.float32); fit = cv2.filter2D(mask.astype(np.float32), -1, disc)
    N0 = int(r / P['step']) + 1; LOOK = N0 + max(3, int(r * 1.3 / P['step']))
    strokes = []; phase = 1; FIT = .8; tries = 0
    while len(strokes) < 400 and tries < 900:
        tries += 1
        gain = cv2.filter2D(np.clip(rem, 0, 1), -1, disc) * (fit > FIT)
        y, x = np.unravel_index(np.argmax(gain), gain.shape)
        if gain[y, x] < (P['gmin'] if phase == 1 else .2):
            if phase == 2: break
            phase = 2; FIT = .6; continue     # second sweep: short strokes into the gaps the long ones left
        x, y = float(x), float(y)
        cand = [FT[int(y), int(x)] + a for a in (0, math.pi)] + list(np.linspace(0, 2 * math.pi, 16, endpoint=False))
        sc = [(ahead(x, y, t, 1, LOOK) or -9) for t in cand]; th = cand[int(np.argmax(sc))]
        path = [(x, y)]; paint(x, y); lifts = 0
        for _ in range(6000):
            best, bt = -9, None; base = th
            if P['lock']:   # colouring: the hand keeps its angle, legs run straight along the original's direction
                f = FT[int(np.clip(y, 0, H - 1)), int(np.clip(x, 0, W - 1))]; f = f if math.cos(f - th) >= 0 else f + math.pi
                base = th + math.atan2(math.sin(f - th), math.cos(f - th)) * .5
            for d in np.linspace(-P['turn'], P['turn'], 7):
                t = base + d; s = ahead(x, y, t, N0, LOOK)
                if s is None: continue
                px, py = int(np.clip(x + math.cos(t) * r, 0, W - 1)), int(np.clip(y + math.sin(t) * r, 0, H - 1))
                s += P['pri'] * FC[py, px] * abs(math.cos(t - FT[py, px])) - .05 * abs(d) / P['turn']
                if s > best: best, bt = s, t
            if bt is not None and best > P['keep'] + P['pri'] * .3:
                th = bt; x += math.cos(th) * P['step']; y += math.sin(th) * P['step']; path.append((x, y)); paint(x, y); continue
            # end of a leg: turn back sharply, one tip-width over, like a zig-zag
            nx, ny = -math.sin(th), math.cos(th); best, mv = .2, None
            for side in (1, -1):
                for sh in (.8, 1.1, 1.5):
                    for back in (0, .25, -.25):
                        t = th + math.pi + back; qx, qy = x + side * nx * sh * 2 * r, y + side * ny * sh * 2 * r
                        if not clear_line(x, y, qx, qy): continue
                        s = ahead(qx, qy, t, 0, LOOK * 2)
                        if s is not None and s > best: best, mv = s, (qx, qy, t)
            if mv is None:
                # slide over inked paper to the nearest fresh bit, if it is close
                g = cv2.filter2D(np.clip(rem - cur, 0, 1), -1, disc) * (fit > .8)
                x0, y0 = int(max(0, x - 4 * r)), int(max(0, y - 4 * r)); x1, y1 = int(min(W, x + 4 * r)), int(min(H, y + 4 * r))
                sub = g[y0:y1, x0:x1]
                if sub.size and sub.max() > .55:
                    yy2, xx2 = np.unravel_index(np.argmax(sub), sub.shape); qx, qy = float(xx2 + x0), float(yy2 + y0)
                    if clear_line(x, y, qx, qy):
                        cand = [FT[int(qy), int(qx)] + a for a in (0, math.pi)]
                        sc = [(ahead(qx, qy, t, 1, LOOK) or -9) for t in cand]; mv = (qx, qy, cand[int(np.argmax(sc))])
            if mv is None: break
            qx, qy, th = mv; n = max(1, int(math.hypot(qx - x, qy - y) / P['step']))
            for k in range(1, n + 1): px_, py_ = x + (qx - x) * k / n, y + (qy - y) * k / n; path.append((px_, py_)); paint(px_, py_)
            x, y = qx, qy
        a = np.array(path); L_ = float(np.sum(np.hypot(*np.diff(a, axis=0).T))) if len(a) > 1 else 0
        rem -= cur; cur[:] = 0
        if L_ >= (r * 1.5 if phase == 1 else r * .6): strokes.append(a)
    return strokes
data = []
for name, m, two, k in FAMS:
    r = tip(m); m = clean(m, k, 400 if name == 'dark' else 120)
    t2 = clean(two() & m, 3, 120) if two else np.zeros_like(m)
    s = draw(m, t2, r, name)
    data.append({'name': name, 'size': 2 * r, 'strokes': [np.round(a[::2] if len(a) > 4 else a, 1).tolist() for a in s]})
    print(name, 'tip', 2 * r, len(s), 'strokes', flush=True)
json.dump({'W': W, 'H': H, 'fams': data}, open(out, 'w'))
