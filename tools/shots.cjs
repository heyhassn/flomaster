// node tools/shots.cjs [scene] [w h]  -> tools/out/<scene>.png (built app, scripted strokes, real browser)
const { chromium } = require('playwright'); const fs = require('node:fs'); const path = require('node:path');
const dir = __dirname, root = path.resolve(dir, '..');
(async () => {
const [scene = 'sheet', w = '1200', h = '760'] = process.argv.slice(2);
const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const p = await b.newPage({ viewport: { width: +w, height: +h }, deviceScaleFactor: 2 });
const errs = []; p.on('pageerror', e => errs.push(e.message)); p.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
await p.goto('file://' + path.join(root, 'dist/index.html')); await p.waitForTimeout(400);
await p.evaluate(() => { localStorage.clear(); });
await p.addScriptTag({ content: fs.readFileSync(path.join(dir, 'hand.js'), 'utf8') });
await p.addScriptTag({ content: fs.readFileSync(path.join(dir, 'scenes.js'), 'utf8') });
const t0 = Date.now();
await p.evaluate(s => { document.querySelectorAll('.panel,.tray').forEach(e => e.style.display = 'none'); window.SCENES[s](); window.flomaster.engine.show(); }, scene);
console.log('draw ms', Date.now() - t0);
await p.waitForTimeout(200);
fs.mkdirSync(path.join(dir, 'out'), { recursive: true });
await p.screenshot({ path: path.join(dir, 'out', scene + '.png') });
console.log(errs.join('\n') || 'no errors'); await b.close();
})();
