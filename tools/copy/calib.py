# adjust each marker's one-coat colour so the copy's ink matches the original's ink on the pixels both inked
import sys, json, numpy as np
from PIL import Image
a = np.asarray(Image.open(sys.argv[1]).convert('RGB')).astype(float); b = np.asarray(Image.open(sys.argv[2]).convert('RGB').resize((a.shape[1], a.shape[0]), Image.LANCZOS)).astype(float)
cols = json.loads(sys.argv[3])
R, G, B = a[..., 0], a[..., 1], a[..., 2]; L = (R + G + B) / 3; ink = (R + G + B) < 680
orange = ink & (R > 200) & (G > 70) & (B < 140) & (R - B > 120); purple = ink & ~orange & (B >= G - 2) & (R - B < 25); maroon = ink & ~orange & ~purple
yy, xx = np.mgrid[0:a.shape[0], 0:a.shape[1]]
face = maroon & (L < 105) & (xx > 412) & (xx < 716) & (yy > 445) & (yy < 960); hair = maroon & ~face & (yy < 760)
inkb = b.sum(-1) < 640
out = {}
for n, m in [('skin', orange), ('hair', hair), ('coat', purple), ('dark', face)]:
    mm = m & inkb; ta = np.median(a[mm], 0); tb = np.median(b[mm], 0); h = cols[n]
    c = np.array([int(h[i:i + 2], 16) for i in (1, 3, 5)], float)
    Ac = -np.log(np.clip(c / 252, 1e-3, 1)); At = -np.log(np.clip(ta / 252, 1e-3, 1)); Ab = -np.log(np.clip(tb / 252, 1e-3, 1))
    nc = np.clip(252 * np.exp(-Ac * np.clip(At / np.maximum(Ab, 1e-3), .6, 1.7)), 0, 255).astype(int)
    out[n] = '#%02x%02x%02x' % tuple(nc); print(n, ta.astype(int), tb.astype(int), h, '->', out[n], file=sys.stderr)
print(json.dumps(out))
