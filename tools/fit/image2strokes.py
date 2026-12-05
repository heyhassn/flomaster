# Turn a marker drawing into Flomaster strokes:  plan (planner.py) -> fit through the ink proxy (fit.py) -> export.
#   python3 image2strokes.py drawing.png config.json out_strokes.json out_colours.json [preview.png]
# config.json describes the markers: each has a name, a rough colour, a pixel rule (numpy expression over
# R,G,B,L and the masks of markers listed before it), an optional rule for its darker two-coat areas, and a
# planning style (fill: zig-zag colouring, scribble: loops, line: outlines/features).
import sys, json, math, numpy as np, cv2, torch
from PIL import Image
sys.path.insert(0, __file__.rsplit('/', 1)[0])
import planner, fit

def load_rgb(path):
    im = Image.open(path)
    if im.mode in ('RGBA', 'LA', 'P'):
        im = im.convert('RGBA'); bg = Image.new('RGBA', im.size, (255, 255, 255, 255)); bg.alpha_composite(im); im = bg
    return np.asarray(im.convert('RGB')).astype(np.float32)

def main(src, cfg_path, out, out_col, preview=None, stages=((.25, 300), (.4, 200), (.55, 200))):
    cfg = json.load(open(cfg_path)); rgb = load_rgb(src); H, W = rgb.shape[:2]
    R, G, B = rgb[..., 0], rgb[..., 1], rgb[..., 2]; L = rgb.mean(-1)
    Ls = cv2.GaussianBlur(L, (0, 0), 1.5); Gs = cv2.GaussianBlur(G, (0, 0), 1.5)
    env = dict(R=R, G=G, B=B, L=L, Ls=Ls, Gs=Gs, np=np)
    planner.setup(rgb)
    fams, cols = [], {}
    for m in cfg['markers']:
        mask = eval(m['rule'], {}, env).astype(bool); env[m['name']] = mask
        two = eval(m['two'], {}, env).astype(bool) if m.get('two') else None
        r = planner.tip(mask); mc = planner.clean(mask, m.get('k', 3), m.get('amin', 120))
        t2 = planner.clean(two & mc, 3, 120) if two is not None else np.zeros_like(mc)
        strokes = planner.draw(mc, t2, r, m['style'])
        fams.append({'name': m['name'], 'size': 2 * r, 'strokes': [np.round(a[::2] if len(a) > 4 else a, 1).tolist() for a in strokes]})
        cols[m['name']] = m['colour']
        print(m['name'], 'tip', 2 * r, 'px', len(strokes), 'strokes', int(mask.sum()), 'px of ink', flush=True)
    init = out + '.init.json'; json.dump({'W': W, 'H': H, 'fams': fams}, open(init, 'w'))
    json.dump(cols, open(out + '.cols.json', 'w'))
    white = out + '.target.png'; Image.fromarray(rgb.astype(np.uint8)).save(white)
    fit.main(white, init, out + '.cols.json', out + '.raw.json', out_col, preview, stages=stages)
    S = json.load(open(out + '.raw.json'))
    for f in S['fams']: f['strokes'] = [fit.export(s, f['size'] / 2) for s in f['strokes']]
    json.dump(S, open(out, 'w'))

if __name__ == '__main__':
    a = sys.argv[1:]; main(*a[:4], a[4] if len(a) > 4 else None)
