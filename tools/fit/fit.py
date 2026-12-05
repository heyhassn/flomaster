# Fit fixed-width marker strokes to an image through the differentiable Flomaster proxy.
#   python3 fit.py target.png init_strokes.json colours.json out_strokes.json out_colours.json [preview.png]
# init_strokes.json: {"fams":[{"name":..., "size": nib width px, "strokes": [[[x,y],...], ...]}]}  (e.g. from tools/copy/hand.py)
# Only stroke paths and marker colours move; nib widths stay fixed. Output uses the same format, so
# tools/copy/run2.sh can replay it with the real engine.
import sys, json, math, time, numpy as np, torch, torch.nn.functional as F
from PIL import Image
sys.path.insert(0, __file__.rsplit('/', 1)[0])
from proxy import Renderer, hex2rgb

def resample(poly, sp):
    a = np.asarray(poly, float)
    if len(a) < 2: return np.vstack([a, a + .5])
    d = np.r_[0, np.cumsum(np.hypot(*np.diff(a, axis=0).T))]
    n = max(2, int(round(d[-1] / sp)) + 1)
    s = np.linspace(0, d[-1], n)
    return np.c_[np.interp(s, d, a[:, 0]), np.interp(s, d, a[:, 1])]

def export(P, r, step=2.0, ext=.55):
    # dense points so the engine's midpoint smoothing follows the fitted polyline; ends pushed out a little
    # because the engine's nib end is blunt (shorter) where the proxy's is round
    a = np.asarray(P, float)
    if len(a) >= 2:
        t0 = a[0] - a[1]; t1 = a[-1] - a[-2]
        n0 = np.linalg.norm(t0); n1 = np.linalg.norm(t1)
        if n0 > 1e-3: a[0] = a[0] + t0 / n0 * r * ext
        if n1 > 1e-3: a[-1] = a[-1] + t1 / n1 * r * ext
    return np.round(resample(a, step), 1).tolist()

def load_target(path, size=None):
    im = Image.open(path).convert('RGB')
    if size and im.size != tuple(size): im = im.resize(tuple(size), Image.LANCZOS)
    im = np.asarray(im).astype(np.float32) / 255
    paper = np.percentile(im.reshape(-1, 3), 97, axis=0)
    return torch.tensor(np.clip(im / paper, 0, 1)).permute(2, 0, 1), paper

def main(tgt_path, init_path, col_path, out_path, out_col, preview=None, stages=((.25, 250), (.4, 250))):
    torch.set_num_threads(4)
    init = json.load(open(init_path)); cols = json.load(open(col_path))
    T, paper = load_target(tgt_path, (init['W'], init['H'])); _, H0, W0 = T.shape
    names = [f['name'] for f in init['fams']]; inks = sorted(set(names), key=names.index)
    K = torch.tensor([[-math.log(max(c, 1e-3)) for c in hex2rgb(cols[n])] for n in inks], requires_grad=True)
    strokes = []
    for f in init['fams']:
        r = f['size'] / 2; sp = 2.4 * r
        for s in f['strokes']:
            strokes.append((inks.index(f['name']), r, sp, torch.tensor(resample(s, sp), dtype=torch.float32, requires_grad=True)))
    print(len(strokes), 'strokes,', sum(len(s[3]) for s in strokes), 'control points', flush=True)
    opt = torch.optim.Adam([{'params': [s[3] for s in strokes], 'lr': 1.0}, {'params': [K], 'lr': .01}])
    for scale, iters in stages:
        H, W = int(H0 * scale), int(W0 * scale)
        tgt = F.interpolate(T[None], size=(H, W), mode='area')[0]
        R = Renderer(H, W, len(inks))
        for it in range(iters):
            tau = .9 - .4 * it / max(1, iters - 1)
            t0 = time.time()
            D = R.density([(i, r, P) for i, r, sp, P in strokes], scale, tau)
            img = R.image(D, K.clamp(0, 6))
            err = ((img - tgt) ** 2).mean()
            blur = ((F.avg_pool2d(img[None], 5, 1, 2) - F.avg_pool2d(tgt[None], 5, 1, 2)) ** 2).mean()
            reg = 0
            for i, r, sp, P in strokes:
                if len(P) > 2:
                    seg = (P[1:] - P[:-1]).norm(dim=-1)
                    reg = reg + (((seg - sp) / sp) ** 2).sum() * 2e-4 + (((P[2:] - 2 * P[1:-1] + P[:-2]) / sp) ** 2).sum() * 1e-4
            loss = err + blur + reg / len(strokes)
            opt.zero_grad(); loss.backward(); opt.step()
            if it % 25 == 0 or it == iters - 1:
                print(f'scale {scale} it {it} err {err.item():.5f} blur {blur.item():.5f} {time.time() - t0:.2f}s', flush=True)
        if preview:
            Image.fromarray((img.detach().clamp(0, 1).permute(1, 2, 0).numpy() * paper * 255).astype(np.uint8)).save(preview)
    out = {'W': W0, 'H': H0, 'fams': []}
    for f in init['fams']: pass
    by = {}
    for i, r, sp, P in strokes: by.setdefault(i, []).append(np.round(P.detach().numpy(), 1).tolist())
    sizes = {f['name']: f['size'] for f in init['fams']}
    for i, n in enumerate(inks): out['fams'].append({'name': n, 'size': sizes[n], 'strokes': by.get(i, [])})
    json.dump(out, open(out_path, 'w'))
    kk = K.detach().clamp(0, 6).numpy()
    json.dump({n: '#%02x%02x%02x' % tuple(int(round(255 * math.exp(-v))) for v in kk[i]) for i, n in enumerate(inks)}, open(out_col, 'w'))
    print('colours', json.load(open(out_col)))

if __name__ == '__main__':
    a = sys.argv[1:]
    main(a[0], a[1], a[2], a[3], a[4], a[5] if len(a) > 5 else None)
