# Fit fixed-width marker strokes to an image, adding strokes where ink is missing and dropping strokes that
# do not pay for themselves.
#   python3 fit2.py target.png init_strokes.json colours.json out_strokes.json out_colours.json preview.png
# Loop: fit paths + colours -> find where the target has ink the copy lacks -> seed short strokes there along the
# local stroke direction -> fit again; every stroke carries an "exists" weight with a small cost, and strokes
# whose weight falls are removed. Nib widths never change.
import sys, json, math, time, numpy as np, torch, torch.nn.functional as F, cv2
from PIL import Image
sys.path.insert(0, __file__.rsplit('/', 1)[0])
from proxy import Renderer, hex2rgb
from fit import resample, load_target

def save_png(img, paper, path):
    Image.fromarray((img.detach().clamp(0, 1).permute(1, 2, 0).numpy() * paper * 255).astype(np.uint8)).save(path)

def main(tgt_path, init_path, col_path, out_path, out_col, preview, plan=None):
    torch.set_num_threads(4)
    init = json.load(open(init_path)); cols = json.load(open(col_path))
    T, paper = load_target(tgt_path, (init['W'], init['H'])); _, H0, W0 = T.shape
    names = [f['name'] for f in init['fams']]; inks = sorted(set(names), key=names.index)
    rad = {f['name']: f['size'] / 2 for f in init['fams']}
    K = torch.tensor([[-math.log(max(c, 1e-3)) for c in hex2rgb(cols[n])] for n in inks], requires_grad=True)
    S = []   # strokes: [ink, r, sp, P, e]
    def add(i, pts):
        r = rad[inks[i]]; sp = 2.4 * r
        S.append([i, r, sp, torch.tensor(resample(pts, sp), dtype=torch.float32, requires_grad=True), torch.tensor(3.0, requires_grad=True)])
    for f in init['fams']:
        for s in f['strokes']: add(inks.index(f['name']), s)
    plan = plan or [(.25, 200, 0), (.25, 120, 1), (.4, 120, 1), (.4, 120, 1), (.4, 120, 1), (.55, 120, 0)]
    for rnd, (scale, iters, grow) in enumerate(plan):
        H, W = int(H0 * scale), int(W0 * scale)
        tgt = F.interpolate(T[None], size=(H, W), mode='area')[0]
        R = Renderer(H, W, len(inks))
        if grow:
            # where is ink missing, and of which marker?
            with torch.no_grad():
                D = R.density([(i, r, P, torch.sigmoid(e)) for i, r, sp, P, e in S], scale, .6)
                img = R.image(D, K.clamp(0, 6))
            At = -torch.log(tgt.clamp(1e-3, 1)); Ap = -torch.log(img.clamp(1e-3, 1))
            Kd = K.detach().clamp(1e-3, 6); Kn = Kd / Kd.norm(dim=1, keepdim=True)
            proj = torch.einsum('nc,chw->nhw', Kn, At)                        # how much each marker explains the target
            res = At - Ap
            score = torch.einsum('nc,chw->nhw', Kn, res).clamp(min=0)          # missing ink, per marker direction
            own = proj.argmax(0)
            g = cv2.GaussianBlur(cv2.cvtColor((tgt.permute(1, 2, 0).numpy() * 255).astype(np.uint8), cv2.COLOR_RGB2GRAY).astype(np.float32), (0, 0), 1)
            gx = cv2.Sobel(g, cv2.CV_32F, 1, 0); gy = cv2.Sobel(g, cv2.CV_32F, 0, 1)
            J = [cv2.GaussianBlur(a, (0, 0), 4) for a in (gx * gx, gx * gy, gy * gy)]
            th = 0.5 * np.arctan2(2 * J[1], J[0] - J[2]) + np.pi / 2
            added = 0
            for i in range(len(inks)):
                m = (score[i] * (own == i)).numpy()
                r_w = rad[inks[i]] * scale
                m = cv2.GaussianBlur(m, (0, 0), max(1, r_w * .7))
                for _ in range(25):
                    y, x = np.unravel_index(np.argmax(m), m.shape)
                    if m[y, x] < .35: break
                    # extent of the missing blob along the local direction
                    t = th[y, x]; dx, dy = math.cos(t), math.sin(t); L = [0, 0]
                    for k, sg in enumerate((1, -1)):
                        for st in range(1, 60):
                            xx, yy = int(round(x + sg * dx * st)), int(round(y + sg * dy * st))
                            if not (0 <= xx < W and 0 <= yy < H) or m[yy, xx] < .15: break
                            L[k] = st
                    p0 = ((x - dx * L[1]) / scale, (y - dy * L[1]) / scale); p1 = ((x + dx * L[0]) / scale, (y + dy * L[0]) / scale)
                    if math.hypot(p1[0] - p0[0], p1[1] - p0[1]) < .5: p1 = (p0[0] + .5, p0[1])
                    add(i, [p0, p1]); added += 1
                    cv2.circle(m, (int(x), int(y)), int(r_w * 2.5 + 2), 0, -1)
                    cv2.line(m, (int(p0[0] * scale), int(p0[1] * scale)), (int(p1[0] * scale), int(p1[1] * scale)), 0, int(2 * r_w + 2))
            print(f'round {rnd}: added {added} strokes', flush=True)
        opt = torch.optim.Adam([{'params': [s[3] for s in S], 'lr': 1.0}, {'params': [s[4] for s in S], 'lr': .05}, {'params': [K], 'lr': .005}])
        for it in range(iters):
            tau = .8 - .3 * it / max(1, iters - 1); t0 = time.time()
            D = R.density([(i, r, P, torch.sigmoid(e)) for i, r, sp, P, e in S], scale, tau)
            img = R.image(D, K.clamp(0, 6))
            err = ((img - tgt) ** 2).mean()
            blur = ((F.avg_pool2d(img[None], 5, 1, 2) - F.avg_pool2d(tgt[None], 5, 1, 2)) ** 2).mean()
            reg = 0; exist = 0
            for i, r, sp, P, e in S:
                exist = exist + torch.sigmoid(e)
                if len(P) > 2:
                    seg = (P[1:] - P[:-1]).norm(dim=-1)
                    reg = reg + (((seg - sp) / sp) ** 2).sum() * 2e-4 + (((P[2:] - 2 * P[1:-1] + P[:-2]) / sp) ** 2).sum() * 1e-4
            loss = err + blur + reg / len(S) + 2e-6 * exist
            opt.zero_grad(); loss.backward(); opt.step()
            if it % 40 == 0 or it == iters - 1:
                print(f'round {rnd} scale {scale} it {it} err {err.item():.5f} blur {blur.item():.5f} strokes {len(S)} {time.time() - t0:.2f}s', flush=True)
        n0 = len(S); S[:] = [s for s in S if torch.sigmoid(s[4]).item() > .5]
        if len(S) < n0: print(f'round {rnd}: removed {n0 - len(S)} strokes', flush=True)
        save_png(img, paper, preview)
    out = {'W': W0, 'H': H0, 'fams': []}
    by = {}
    for i, r, sp, P, e in S: by.setdefault(i, []).append(np.round(P.detach().numpy(), 1).tolist())
    for i, n in enumerate(inks): out['fams'].append({'name': n, 'size': rad[n] * 2, 'strokes': by.get(i, [])})
    json.dump(out, open(out_path, 'w'))
    kk = K.detach().clamp(0, 6).numpy()
    json.dump({n: '#%02x%02x%02x' % tuple(int(round(255 * math.exp(-v))) for v in kk[i]) for i, n in enumerate(inks)}, open(out_col, 'w'))
    print('done', len(S), 'strokes', json.load(open(out_col)), flush=True)

if __name__ == '__main__':
    a = sys.argv[1:]; main(*a[:6])
