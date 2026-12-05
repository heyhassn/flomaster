# A differentiable stand-in for the Flomaster ink engine, so strokes can be fitted to an image by gradient descent.
#
# It copies the rules of src/shaders.ts that decide how a drawing looks:
#   - a stroke is a fixed-width line along a polyline (one width per marker, never changes)
#   - inside one pass of the pen the ink is flat: overlapping parts of the same pass take the max, not the sum
#   - when the pen comes back over its own line later in the stroke, or another stroke crosses, the passes add
#   - coats of the same ink saturate: coats(n) = (1 - e^(-n/tau)) / (1 - e^(-1/tau)), tau = 1.8
#   - ink is absorbance (Beer-Lambert): colour = paper * exp(-A), with the engine's soft ceiling on A
# Different inks simply add absorbance here (the engine lets a strong ink partly hide a weak one; that detail
# is left to the real engine at replay).
#
# Strokes are split into "chunks" (one control segment each). Within a chunk coverage is the max over its
# sub-segments; consecutive chunks are joined without double counting (m_k - min(m_k, m_{k-1})), so a straight
# run stays one coat while a zig-zag that comes back over itself darkens, as in the engine.
import math, torch

TAU_COATS = 1.8
SUB = 4                      # sub-segments per control segment

def coats(n):
    return (1 - torch.exp(-n / TAU_COATS)) / (1 - math.exp(-1 / TAU_COATS))

def hex2rgb(h):
    return [int(h[i:i + 2], 16) / 255 for i in (1, 3, 5)]

def seg_dist(px, a, b):
    """px [..., S, S, 2], a/b [..., NS, 2] -> distance from each pixel to the nearest segment [..., S, S]"""
    p = px.unsqueeze(-2)                                   # [..., S, S, 1, 2]
    a = a.unsqueeze(-3).unsqueeze(-3); b = b.unsqueeze(-3).unsqueeze(-3)
    ab = b - a; ap = p - a
    t = ((ap * ab).sum(-1) / ((ab * ab).sum(-1) + 1e-6)).clamp(0, 1)
    q = a + ab * t.unsqueeze(-1)
    d = ((p - q) ** 2).sum(-1).add(1e-6).sqrt()
    return d.min(-1).values

class Renderer:
    def __init__(self, H, W, n_inks, device='cpu'):
        self.H, self.W, self.n = H, W, n_inks; self.dev = device

    def density(self, strokes, scale, tau):
        """strokes: list of (ink index, radius in full px, control points tensor [K,2] full px).
        returns pass density per ink [n_inks, H, W] at the working resolution (H, W)."""
        H, W = self.H, self.W
        curs, prevs, has_prev, inks, radii, centres, wts = [], [], [], [], [], [], []
        for item in strokes:
            ink, r, P = item[:3]; wt = item[3] if len(item) > 3 else None
            Pw = P * scale
            K = Pw.shape[0]
            if K < 2: Pw = torch.cat([Pw, Pw + 0.01]); K = 2
            t = torch.linspace(0, 1, SUB + 1, device=self.dev)[None, :, None]
            dense = (Pw[:-1, None, :] * (1 - t) + Pw[1:, None, :] * t)          # [K-1, SUB+1, 2]
            segs_a = dense[:, :-1]; segs_b = dense[:, 1:]                          # [K-1, SUB, 2]
            n = K - 1
            curs.append(torch.stack([segs_a, segs_b], 1))                         # [n, 2, SUB, 2]
            prev = torch.cat([torch.stack([segs_a[:1], segs_b[:1]], 1), torch.stack([segs_a[:-1], segs_b[:-1]], 1)], 0)
            prevs.append(prev)
            hp = torch.ones(n, device=self.dev); hp[0] = 0; has_prev.append(hp)
            inks.append(torch.full((n,), ink, dtype=torch.long, device=self.dev))
            radii.append(torch.full((n,), r * scale, device=self.dev))
            centres.append(dense.mean(1).detach())
            wts.append(wt.expand(n) if wt is not None else torch.ones(n, device=self.dev))
        cur = torch.cat(curs); prev = torch.cat(prevs); hp = torch.cat(has_prev); ink = torch.cat(inks); rad = torch.cat(radii); cen = torch.cat(centres); wt = torch.cat(wts)
        # one crop size for all chunks: long enough for the longest chunk plus the tip
        seglen = (cur[:, 1, -1] - cur[:, 0, 0]).norm(dim=-1).detach()
        S = int(min(64, math.ceil(float(seglen.quantile(.98)) + 2 * float(rad.max()) + 4 * tau + 2)))
        org = (cen - S / 2).round()
        oy, ox = torch.meshgrid(torch.arange(S, device=self.dev, dtype=torch.float32), torch.arange(S, device=self.dev, dtype=torch.float32), indexing='ij')
        grid = torch.stack([ox, oy], -1)[None] + org[:, None, None, :] + .5     # [N, S, S, 2] pixel centres (x, y)
        out = torch.zeros(self.n * H * W, device=self.dev)
        N = cur.shape[0]; B = 1500
        for i in range(0, N, B):
            sl = slice(i, i + B); g = grid[sl]
            m = torch.sigmoid((rad[sl, None, None] - seg_dist(g, cur[sl, 0], cur[sl, 1])) / tau)
            mp = torch.sigmoid((rad[sl, None, None] - seg_dist(g, prev[sl, 0], prev[sl, 1])) / tau) * hp[sl, None, None]
            c = (m - torch.minimum(m, mp)) * wt[sl, None, None]
            xi = (g[..., 0] - .5).long(); yi = (g[..., 1] - .5).long()
            ok = (xi >= 0) & (xi < W) & (yi >= 0) & (yi < H)
            idx = ink[sl, None, None] * H * W + yi.clamp(0, H - 1) * W + xi.clamp(0, W - 1)
            out = out.index_add(0, idx[ok], c[ok])
        return out.view(self.n, H, W)

    def image(self, D, K):
        """D [n_inks,H,W], K [n_inks,3] absorbance of one coat -> rgb relative to paper [3,H,W]"""
        A = torch.einsum('nc,nhw->chw', K, coats(D))
        A = 3.3 * (1 - torch.exp(-A / 3.3))
        return torch.exp(-A)
