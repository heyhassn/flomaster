// Scripted "hand" for tests: turns polylines into timed pointer samples and replays them through the engine.
(function () {
  let seed = 7; const R = () => { seed |= 0; seed = seed + 0x6d2b79f5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  const rr = (a, b) => a + (b - a) * R(), gauss = () => (R() + R() + R() - 1.5) / 1.5;
  function curve(cp, seg = 10) { const o = [], P = i => cp[Math.max(0, Math.min(cp.length - 1, i))];
    for (let i = 0; i < cp.length - 1; i++) { const a = P(i - 1), b = P(i), c = P(i + 1), d = P(i + 2);
      for (let k = 0; k < seg; k++) { const t = k / seg, t2 = t * t, t3 = t2 * t; o.push([.5 * (2 * b[0] + (-a[0] + c[0]) * t + (2 * a[0] - 5 * b[0] + 4 * c[0] - d[0]) * t2 + (-a[0] + 3 * b[0] - 3 * c[0] + d[0]) * t3), .5 * (2 * b[1] + (-a[1] + c[1]) * t + (2 * a[1] - 5 * b[1] + 4 * c[1] - d[1]) * t2 + (-a[1] + 3 * b[1] - 3 * c[1] + d[1]) * t3)]); } }
    o.push(cp[cp.length - 1].slice()); return o; }
  // timed samples along a polyline: slows at sharp corners and at both ends
  function rec(pts, o = {}) { const speed = o.speed || 1.4, step = 3, out = [], n = pts.length, sharp = new Array(n).fill(0); sharp[0] = sharp[n - 1] = 1;
    for (let i = 1; i < n - 1; i++) { const ax = pts[i][0] - pts[i - 1][0], ay = pts[i][1] - pts[i - 1][1], bx = pts[i + 1][0] - pts[i][0], by = pts[i + 1][1] - pts[i][1], la = Math.hypot(ax, ay) || 1, lb = Math.hypot(bx, by) || 1; sharp[i] = Math.max(0, Math.min(1, (1 - (ax * bx + ay * by) / (la * lb)) / 1.3)); }
    let t = o.rest0 ?? 40; out.push(pts[0][0], pts[0][1], .5, 0);
    for (let i = 1; i < n; i++) { const a = pts[i - 1], b = pts[i], L = Math.hypot(b[0] - a[0], b[1] - a[1]); if (L < .01) continue; const m = Math.max(1, Math.round(L / step));
      for (let q = 1; q <= m; q++) { const f = q / m, d0 = f * L, d1 = L - d0; let k = 1; k = Math.min(k, 1 - sharp[i - 1] * Math.exp(-d0 / 14) * .8); k = Math.min(k, 1 - sharp[i] * (i === n - 1 ? 1 - (o.flick || 0) : 1) * Math.exp(-d1 / 14) * .8);
        t += (L / m) / (speed * Math.max(.12, k)); out.push(a[0] + (b[0] - a[0]) * f + gauss() * (o.tremor ?? .3), a[1] + (b[1] - a[1]) * f + gauss() * (o.tremor ?? .3), .5, t); } }
    if (o.rest1) out.push(pts[n - 1][0], pts[n - 1][1], .5, t + o.rest1);
    return out; }
  function draw(pts, pen, o = {}) { const F = window.flomaster; F.engine.replay({ pen: Object.assign({ color: '#1e6fe0', nib: 'medium', size: 8, wear: .15 }, pen), pts: rec(pts, o), seed: (R() * 1e6) | 0 }); }
  // back-and-forth colouring of a polygon
  function cut(poly, cx, cy, dx, dy) { const ts = []; for (let i = 0; i < poly.length; i++) { const a = poly[i], b = poly[(i + 1) % poly.length], ex = b[0] - a[0], ey = b[1] - a[1], den = dx * ey - dy * ex; if (Math.abs(den) < 1e-9) continue; const t = ((a[0] - cx) * ey - (a[1] - cy) * ex) / den, u = ((a[0] - cx) * dy - (a[1] - cy) * dx) / den; if (u >= 0 && u < 1) ts.push(t); } return ts.sort((p, q) => p - q); }
  function fill(poly, pen, o = {}) { const ang = o.angle ?? -1.1, size = pen.size || 8, sp = o.spacing || size * .8, dx = Math.cos(ang), dy = Math.sin(ang), nx = -dy, ny = dx; let lo = 1e9, hi = -1e9;
    for (const p of poly) { const q = p[0] * nx + p[1] * ny; lo = Math.min(lo, q); hi = Math.max(hi, q); }
    let q = lo + size * .4, dir = 1, path = [], left = rr(5, 11) | 0; const flush = () => { if (path.length > 1) draw(path, pen, { speed: o.speed || 2.2, flick: .5, rest0: rr(20, 60) }); path = []; };
    while (q < hi - size * .2) { const ts = cut(poly, nx * q, ny * q, dx, dy); if (ts.length >= 2) { const t0 = ts[0] + size * .45 + gauss() * size * .25, t1 = ts[ts.length - 1] - size * .45 + gauss() * size * .25; if (t1 - t0 > size * .3) { const a = [nx * q + dx * t0, ny * q + dy * t0], b = [nx * q + dx * t1, ny * q + dy * t1]; if (dir > 0) path.push(a, b); else path.push(b, a); } dir = -dir; if (--left <= 0) { flush(); left = rr(4, 10) | 0; } } q += sp * (1 + gauss() * (o.jitter ?? .3)); }
    flush(); }
  const ellipse = (cx, cy, rx, ry, n = 40, a0 = 0, a1 = 6.5) => { const o = []; for (let i = 0; i <= n; i++) { const t = a0 + (a1 - a0) * i / n; o.push([cx + Math.cos(t) * rx, cy + Math.sin(t) * ry]); } return o; };
  window.T = { R, rr, gauss, curve, rec, draw, fill, ellipse, setSeed: s => { seed = s; } };
})();
