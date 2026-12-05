// replays tools/copy/strokes.json (injected as window.COPY): every marker keeps one tip size, and all of its
// strokes dry as one coat
window.runScene = function () {
  const E = window.flomaster.engine, C = window.COPY; let seed = 1;
  for (const f of C.fams) { E.beginLayer(); for (const s of f.strokes) {
    const pts = []; let t = 0, prev = null;
    for (const [x, y] of s) { if (prev) t += Math.hypot(x - prev[0], y - prev[1]) / 1.6; pts.push(x, y, .5, t); prev = [x, y]; }
    if (pts.length === 4) pts.push(pts[0] + .4, pts[1], .5, 8);
    E.replay({ pen: { color: f.color, nib: 'broad', size: f.size, wear: .2 }, pts, seed: seed++ });
  } E.endLayer(); }
};
