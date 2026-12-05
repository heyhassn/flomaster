# Rebuild a marker drawing as the strokes that made it.
# Each marker has ONE tip width. We estimate how many coats every pixel has (1 = one pass, 2 = where two passes
# crossed), then repeatedly trace a pen path that stays inside the ink, runs smoothly (it keeps going straight
# through crossings, the way a hand does) and uses up coats as it goes. Every path is replayed as its own pen
# stroke, so the engine darkens the crossings by itself.
PRI = .5; GMIN = .28; FMIN = .7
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
FAMS = [('skin', orange, lambda: Gs < 124), ('hair', hair, lambda: Ls < 66), ('coat', purple, lambda: Ls < 90), ('dark', face, None)]
def orient(mask):
    g = cv2.GaussianBlur(np.where(mask, L, 255).astype(np.float32), (0, 0), 1.2)
    gx = cv2.Sobel(g, cv2.CV_32F, 1, 0, ksize=3); gy = cv2.Sobel(g, cv2.CV_32F, 0, 1, ksize=3)
    J = [cv2.GaussianBlur(a, (0, 0), 7) for a in (gx * gx, gx * gy, gy * gy)]
    th = 0.5 * np.arctan2(2 * J[1], J[0] - J[2]) + np.pi / 2
    coh = np.sqrt((J[0] - J[2]) ** 2 + 4 * J[1] ** 2) / (J[0] + J[2] + 1e-3)
    return th, coh
def trace(mask, two, r):
    FT, FC = orient(mask)
    C0 = mask.astype(np.float32) + (two & mask).astype(np.float32)        # coats wanted
    rem = C0.copy()
    # sample pattern of the tip: centre + two rings
    offs = [(0, 0)] + [(round(f * r * math.cos(a)), round(f * r * math.sin(a))) for f in (.5, .88) for a in np.linspace(0, 2 * math.pi, 8, endpoint=False)]
    oy = np.array([o[1] for o in offs]); ox = np.array([o[0] for o in offs])
    def at(x, y):
        xi = np.clip(int(round(x)) + ox, 0, W - 1); yi = np.clip(int(round(y)) + oy, 0, H - 1)
        return float(np.clip(rem[yi, xi], -1, 1).mean()), float((C0[yi, xi] > 0).mean())
    disc = cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (int(2 * r) | 1, int(2 * r) | 1)).astype(np.float32); disc /= disc.sum()
    fit = cv2.filter2D(mask.astype(np.float32), -1, disc)                    # how much of the tip fits in the ink here
    strokes = []; STEP = 3.0; MAXT = math.radians(16); LOOK = max(2, int(r * 1.2 / STEP))
    while True:
        gain = cv2.filter2D(np.clip(rem, 0, 1), -1, disc) * (fit > FMIN)
        y0, x0 = np.unravel_index(np.argmax(gain), gain.shape)
        if gain[y0, x0] < GMIN or len(strokes) > 900: break
        # starting direction: the line through the seed that stays in fresh ink longest
        best, th0 = -9, 0
        for th in [FT[y0, x0]] + list(np.linspace(0, math.pi, 24, endpoint=False)):
            s = 0
            for sg in (1, -1):
                for k in range(1, 6):
                    f, i = at(x0 + sg * math.cos(th) * k * r * .5, y0 + sg * math.sin(th) * k * r * .5); s += f * (i > .8)
            s += PRI * 4 * FC[y0, x0] * abs(math.cos(th - FT[y0, x0]))
            if s > best: best, th0 = s, th
        path = [(float(x0), float(y0))]
        for sg in (1, -1):
            x, y, th = float(x0), float(y0), th0 + (0 if sg > 0 else math.pi); seg = []; lost = 0
            for _ in range(2000):
                bs, bd = -9, 0
                for d in np.linspace(-MAXT, MAXT, 9):
                    t = th + d; s = 0; ok = True
                    for k in range(1, LOOK + 1):
                        f, i = at(x + math.cos(t) * STEP * k, y + math.sin(t) * STEP * k)
                        if i < .72: ok = False; break
                        s += f
                    if not ok: continue
                    px, py = int(np.clip(x + math.cos(t) * STEP * LOOK, 0, W - 1)), int(np.clip(y + math.sin(t) * STEP * LOOK, 0, H - 1))
                    s = s / LOOK - .08 * abs(d) / MAXT + PRI * FC[py, px] * abs(math.cos(t - FT[py, px]))
                    if s > bs: bs, bd = s, d
                if bs == -9: break
                lost = lost + 1 if bs < .12 else 0
                if lost > LOOK * 2: break
                th += bd; x += math.cos(th) * STEP; y += math.sin(th) * STEP; seg.append((x, y))
            # drop the tail that ran over used-up ink
            while seg and at(*seg[-1])[0] < .12: seg.pop()
            path = (seg[::-1] + path) if sg < 0 else (path + seg)
        a = np.array(path)
        foot = np.zeros((H, W), np.uint8)
        cv2.polylines(foot, [np.round(a).astype(np.int32).reshape(-1, 1, 2)], False, 1, thickness=int(round(2 * r)))
        cv2.circle(foot, (int(round(a[0][0])), int(round(a[0][1]))), int(round(r)), 1, -1); cv2.circle(foot, (int(round(a[-1][0])), int(round(a[-1][1]))), int(round(r)), 1, -1)
        rem -= foot
        strokes.append(a)
    return strokes
data = []
for name, m, two in FAMS:
    r = tip(m); m = clean(m, 5 if name in ('hair', 'dark') else 3)
    t2 = clean(two() & m, 3, 120) if two else np.zeros_like(m)
    s = trace(m, t2, r)
    data.append({'name': name, 'size': 2 * r, 'strokes': [np.round(a[::2] if len(a) > 4 else a, 1).tolist() for a in s]})
    print(name, 'tip', 2 * r, len(s), 'strokes', flush=True)
json.dump({'W': W, 'H': H, 'fams': data}, open(out, 'w'))
