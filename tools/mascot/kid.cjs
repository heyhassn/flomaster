// A child's felt-tip copy of the mascot: node tools/mascot/kid.cjs '{"SEED":21}'
const { chromium } = require('playwright'); const fs = require('node:fs'); const path = require('node:path');
(async () => { const d = __dirname, rd = f => fs.readFileSync(path.join(d, f), 'utf8');
const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const p = await b.newPage({ viewport: { width: 1706, height: 956 }, deviceScaleFactor: 2 });
const errs = []; p.on('pageerror', e => errs.push(e.message));
await p.goto('file://' + path.resolve(d, '../../dist/index.html')); await p.waitForTimeout(400);
await p.evaluate(() => { localStorage.clear(); document.querySelectorAll('.panel,.tray').forEach(e => e.style.display = 'none'); const E = window.flomaster.engine;
  window.FTS = { INKS: [], surf: { rclock: 0, replay(r, o) { E.replay({ pen: { color: o.color, nib: 'broad', size: o.size, wear: Math.max(0, 1 - (o.ink ?? 1)) }, pts: r.flatMap(q => [q[0], q[1], .5, q[2]]), seed: o.seed }); } } }; });
await p.evaluate(o => Object.assign(window, o), JSON.parse(process.argv[2] || '{}'));
for (const f of ['oldhand.js', 'pen.js']) await p.addScriptTag({ content: rd(f) });
await p.addScriptTag({ content: 'const SHAPES=' + rd('shapes.json') + ';\n' + rd('kid_body.js') });
await p.evaluate(() => { window.runKid(); window.flomaster.engine.show(); });
await p.waitForTimeout(300); await p.screenshot({ path: path.join(d, '../out/kid.png') });
console.log(errs.join('\n') || 'no errors'); await b.close(); })();
