// Procedural paper: a tileable 1024² map the ink engine reads.
//   R  fibres   (long thin strands; ink wicks along them, so stroke edges get tiny hairs)
//   G  grain    (fine tooth the nib skips over when it runs dry)
//   B  mottle   (slow variation in how thirsty the paper is)
//   A  mid-frequency noise (breaks up the edge on a slightly larger scale)
export const PAPER_SIZE = 1024;

function rng(seed: number) {
  let a = seed | 0;
  return () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

function valueNoise(n: number, cells: number, seed: number): Float32Array {
  const r = rng(seed), g = new Float32Array(cells * cells), out = new Float32Array(n * n), c = n / cells;
  for (let i = 0; i < g.length; i++) g[i] = r();
  for (let y = 0; y < n; y++) {
    const gy = y / c, y0 = gy | 0, fy = gy - y0, sy = fy * fy * (3 - 2 * fy), y1 = (y0 + 1) % cells;
    for (let x = 0; x < n; x++) {
      const gx = x / c, x0 = gx | 0, fx = gx - x0, sx = fx * fx * (3 - 2 * fx), x1 = (x0 + 1) % cells;
      const a = g[y0 * cells + x0], b = g[y0 * cells + x1], d = g[y1 * cells + x0], e = g[y1 * cells + x1];
      out[y * n + x] = (a + (b - a) * sx) * (1 - sy) + (d + (e - d) * sx) * sy;
    }
  }
  return out;
}

function normalise(a: Float32Array) {
  let lo = Infinity, hi = -Infinity;
  for (const v of a) { if (v < lo) lo = v; if (v > hi) hi = v; }
  const k = 1 / (hi - lo || 1);
  for (let i = 0; i < a.length; i++) a[i] = (a[i] - lo) * k;
  return a;
}

function fibres(n: number, seed: number): Float32Array {
  const r = rng(seed), out = new Float32Array(n * n), m = n - 1;
  const count = 9000;
  for (let i = 0; i < count; i++) {
    let x = r() * n, y = r() * n;
    let ang = r() * Math.PI * 2;
    const len = 18 + r() * 70, amp = 0.35 + r() * 0.65, curl = (r() - 0.5) * 0.06;
    for (let s = 0; s < len; s++) {
      const xi = x | 0, yi = y | 0, fx = x - xi, fy = y - yi;
      const x0 = xi & m, x1 = (xi + 1) & m, y0 = yi & m, y1 = (yi + 1) & m;
      out[y0 * n + x0] += amp * (1 - fx) * (1 - fy); out[y0 * n + x1] += amp * fx * (1 - fy);
      out[y1 * n + x0] += amp * (1 - fx) * fy; out[y1 * n + x1] += amp * fx * fy;
      x += Math.cos(ang); y += Math.sin(ang); ang += curl + (r() - 0.5) * 0.12;
    }
  }
  // soft-clip so crossings do not dominate
  for (let i = 0; i < out.length; i++) out[i] = 1 - Math.exp(-out[i] * 0.9);
  return normalise(out);
}

export function makePaper(): Uint8Array {
  const n = PAPER_SIZE, px = new Uint8Array(n * n * 4);
  const fib = fibres(n, 11);
  const g1 = valueNoise(n, 512, 21), g2 = valueNoise(n, 256, 22), g3 = valueNoise(n, 128, 23);
  const m1 = valueNoise(n, 8, 31), m2 = valueNoise(n, 16, 32), m3 = valueNoise(n, 32, 33);
  const a1 = valueNoise(n, 64, 41), a2 = valueNoise(n, 128, 42);
  const grain = new Float32Array(n * n), mot = new Float32Array(n * n), mid = new Float32Array(n * n);
  for (let i = 0; i < grain.length; i++) {
    grain[i] = g1[i] * 0.5 + g2[i] * 0.3 + g3[i] * 0.2;
    mot[i] = m1[i] * 0.45 + m2[i] * 0.35 + m3[i] * 0.2;
    mid[i] = a1[i] * 0.6 + a2[i] * 0.4;
  }
  normalise(grain); normalise(mot); normalise(mid);
  for (let i = 0; i < grain.length; i++) {
    px[i * 4] = Math.round(fib[i] * 255); px[i * 4 + 1] = Math.round(grain[i] * 255);
    px[i * 4 + 2] = Math.round(mot[i] * 255); px[i * 4 + 3] = Math.round(mid[i] * 255);
  }
  return px;
}
