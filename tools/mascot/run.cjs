// Redraw the mascot illustration with the Flomaster engine: node tools/mascot/run.cjs
const { chromium } = require('playwright'); const fs = require('node:fs'); const path = require('node:path');
(async () => { const d = __dirname, rd = f => fs.readFileSync(path.join(d, f), 'utf8');
const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const p = await b.newPage({ viewport: { width: 1706, height: 956 }, deviceScaleFactor: 2 });
const errs = []; p.on('pageerror', e => errs.push(e.message));
await p.goto('file://' + path.resolve(d, '../../dist/index.html')); await p.waitForTimeout(400);
await p.evaluate(() => { localStorage.clear(); document.querySelectorAll('.panel,.tray').forEach(e => e.style.display = 'none');
  // adapter: the hand model was written for the old engine's API
  const E = window.flomaster.engine;
  window.FTS = { INKS: [], surf: { rclock: 0, replay(r, o) { E.replay({ pen: { color: o.color, nib: window.NIB || 'broad', size: o.size, wear: Math.max(0, 1 - (o.ink ?? 1)) * (window.WEARK ?? 1) }, pts: r.flatMap(q => [q[0], q[1], .5, q[2]]), seed: o.seed }); } } }; });
const opts = JSON.parse(process.argv[2] || '{}');
await p.evaluate(o => Object.assign(window, o), opts);
for (const f of ['oldhand.js', 'pen.js']) await p.addScriptTag({ content: rd(f) });
await p.addScriptTag({ content: 'const SHAPES=' + rd('shapes.json') + ';\n' + rd('mascot3_body.js') });
const t0 = Date.now(); await p.evaluate(() => { window.runMascot3(); window.flomaster.engine.show(); }); console.log('ms', Date.now() - t0);
await p.waitForTimeout(300); await p.screenshot({ path: path.join(d, '../out/mascot.png') });
console.log(errs.join('\n') || 'no errors'); await b.close(); })();
