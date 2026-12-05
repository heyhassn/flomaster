// Scripted "child's drawing" scenes: node tools/kid/run.cjs <scene.js> <out.png> ['{"SEED":5}']
const { chromium } = require('playwright'); const fs = require('node:fs'); const path = require('node:path');
(async () => { const d = __dirname, rd = f => fs.readFileSync(path.join(d, f), 'utf8'); const [scene, out, opts] = process.argv.slice(2);
const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const o0 = JSON.parse(opts || '{}');
const p = await b.newPage({ viewport: { width: o0.W || 1706, height: o0.H || 956 }, deviceScaleFactor: o0.DPR || 2 });
const errs = []; p.on('pageerror', e => errs.push(e.message));
await p.goto('file://' + path.resolve(d, '../../dist/index.html')); await p.waitForTimeout(400);
await p.evaluate(o => Object.assign(window, o), o0);
await p.evaluate(() => { localStorage.clear(); document.querySelectorAll('.panel,.tray').forEach(e => e.style.display = 'none'); const E = window.flomaster.engine;
  window.FTS = { INKS: [], surf: { rclock: 0, replay(r, o) { E.replay({ pen: { color: o.color, nib: o.size < 7 ? 'medium' : 'broad', size: o.size, wear: Math.max(0, 1 - (o.ink ?? 1)), dots: window.DOTS || undefined }, pts: r.flatMap(q => [q[0], q[1], .5, q[2]]), seed: o.seed }); } } }; });
await p.evaluate(o => Object.assign(window, o), JSON.parse(opts || '{}'));
for (const f of ['oldhand.js', 'pen.js']) await p.addScriptTag({ content: rd(f) });
await p.addScriptTag({ content: rd(scene) });
await p.evaluate(() => { window.runScene(); window.flomaster.engine.show(); });
await p.waitForTimeout(300); await p.screenshot({ path: path.resolve(out) });
console.log(errs.join('\n') || 'no errors'); await b.close(); })().catch(e => { console.log(String(e).split('\n').slice(0, 4).join('\n')); process.exit(1); });
