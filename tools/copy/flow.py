# Copy a marker drawing stroke-for-stroke: per marker colour, follow the direction the original strokes run
# (structure tensor of the image) with evenly spaced streamlines that stay inside the inked area, so the copy
# covers exactly what the original covers. Darker two-coat areas get a second pass on top.
import sys, json, numpy as np, cv2
from PIL import Image
src, out = sys.argv[1], sys.argv[2]
PEN = float(sys.argv[3]) if len(sys.argv) > 3 else 24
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
def mean(m): return [int(v) for v in im[m].mean(0)] if m.any() else None
fams = [  # name, coat-1 mask, coat-2 mask, colour (one coat on white), pen
  ('skin', orange, orange & (Gs < 124), '#fa8915', PEN),
  ('hair', hair, None, '#5e2329', PEN),
  ('coat', purple, None, '#5f4e68', PEN),
  ('dark', face, None, '#45192a', PEN * .8)]
print('dark mean', mean(face))
def clean(m, k=3, amin=40):
    m = cv2.morphologyEx(m.astype(np.uint8), cv2.MORPH_CLOSE, np.ones((k, k), np.uint8))
    m = cv2.morphologyEx(m, cv2.MORPH_OPEN, np.ones((k, k), np.uint8))
    n, lab, st, _ = cv2.connectedComponentsWithStats(m, 8)
    keep = np.zeros(n, bool); keep[1:] = st[1:, cv2.CC_STAT_AREA] > amin
    m = keep[lab].astype(np.float32)
    return cv2.GaussianBlur(m, (0, 0), 1.6) > .5   # smooth the jaggy edge
def orient(mask, gray):
    # stroke direction = perpendicular to the dominant gradient (edges of strokes and of overlaps)
    g = np.where(mask, gray, 255).astype(np.float32)
    g = cv2.GaussianBlur(g, (0, 0), 1.5)
    gx = cv2.Sobel(g, cv2.CV_32F, 1, 0, ksize=3); gy = cv2.Sobel(g, cv2.CV_32F, 0, 1, ksize=3)
    J = [cv2.GaussianBlur(a, (0, 0), 9) for a in (gx * gx, gx * gy, gy * gy)]
    th = 0.5 * np.arctan2(2 * J[1], J[0] - J[2]) + np.pi / 2
    return np.cos(th), np.sin(th)
def streams(mask, ox, oy, sep, pen):
    r = pen / 2
    inside = cv2.distanceTransform(mask.astype(np.uint8), cv2.DIST_L2, 5)
    occ = np.zeros((H, W), np.uint8); res = []
    ys, xs = np.nonzero(mask); order = rng.permutation(len(xs))
    # seed from the deepest points first, so wide areas are laid out before slivers
    order = order[np.argsort(-inside[ys[order], xs[order]], kind='stable')]
    stop_in = max(1.0, min(r * .55, 6))
    def ok(x, y):
        xi, yi = int(round(x)), int(round(y))
        return 0 <= xi < W and 0 <= yi < H and inside[yi, xi] >= stop_in * .0 + 1 and not occ[yi, xi]
    seedmin = 1.5
    for k in order[::3]:
        x0, y0 = float(xs[k]), float(ys[k])
        if occ[ys[k], xs[k]] or inside[ys[k], xs[k]] < seedmin: continue
        line = [(x0, y0)]
        for sgn in (1, -1):
            x, y = x0, y0; px, py = None, None; seg = []
            for _ in range(900):
                xi, yi = int(round(x)), int(round(y))
                dx, dy = ox[yi, xi], oy[yi, xi]
                if px is not None and dx * px + dy * py < 0: dx, dy = -dx, -dy
                if px is None: dx, dy = dx * sgn, dy * sgn
                # mid-point step for smoother curves
                mx, my = x + dx, y + dy; mi, mj = int(round(mx)), int(round(my))
                if not (0 <= mi < W and 0 <= mj < H): break
                ex, ey = ox[mj, mi], oy[mj, mi]
                if ex * dx + ey * dy < 0: ex, ey = -ex, -ey
                nx, ny = x + 2 * ex, y + 2 * ey
                if not ok(nx, ny): break
                seg.append((nx, ny)); px, py = ex, ey; x, y = nx, ny
            line = (seg[::-1] + line) if sgn < 0 else (line + seg)
        a = np.array(line)
        if len(a) < 3:
            if inside[ys[k], xs[k]] < r * .5: continue
            a = np.array([[x0 - .5, y0], [x0 + .5, y0]])
        # pull the ends back so the round end of the pen lands on the inked edge, not past it
        def trim(a):
            while len(a) > 3 and inside[int(round(a[-1][1])), int(round(a[-1][0]))] < r * .6: a = a[:-1]
            return a
        a = trim(trim(a[::-1])[::-1]) if len(a) > 3 else a
        w = float(np.median([inside[int(round(p[1])), int(round(p[0]))] for p in a]))
        size = float(np.clip(2 * w * 1.08, 6, pen))
        res.append({'pts': np.round(a[::2] if len(a) > 4 else a, 1).tolist(), 'size': round(size, 1), '_a': a})
        cv2.polylines(occ, [np.round(a).astype(np.int32).reshape(-1, 1, 2)], False, 1, thickness=max(2, int(sep)))
    # keep long strokes first; a short stroke stays only if it inks a fair amount of paper nobody else did
    res.sort(key=lambda t: -len(t['_a'])); cov = np.zeros((H, W), np.uint8); keep = []
    for t in res:
        a = t.pop('_a'); L = float(np.sum(np.hypot(*np.diff(a, axis=0).T))) if len(a) > 1 else 0
        tmp = np.zeros((H, W), np.uint8); cv2.polylines(tmp, [np.round(a).astype(np.int32).reshape(-1, 1, 2)], False, 1, thickness=max(1, int(t['size'])))
        new = int(((tmp > 0) & (cov == 0) & mask).sum()); area = int((tmp > 0).sum()) or 1
        if new < area * .04: continue
        if t['size'] < 9 and L < 10: continue
        cov |= tmp; keep.append(t)
    return keep
data = []
for name, m1, m2, col, pen in fams:
    m1 = clean(m1, 5 if name in ('hair', 'dark') else 3, 120)
    if col is None: col = '#%02x%02x%02x' % tuple(int(v * .97) for v in mean(m1))
    ox, oy = orient(m1, L)
    s1 = streams(m1, ox, oy, pen * .42, pen)
    s2 = streams(clean(m2 & m1, 5, 220), ox, oy, pen * .42, pen) if m2 is not None else []
    print(name, col, len(s1), '+', len(s2))
    data.append({'name': name, 'color': col, 'strokes': s1})
    if s2: data.append({'name': name + '2', 'color': col, 'strokes': s2})
json.dump({'W': W, 'H': H, 'fams': data}, open(out, 'w'))
