// Checks the pen sound is produced while drawing and stops after: node tools/sound.cjs
const { chromium } = require('playwright'); const path = require('node:path');
(async () => { const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required'] });
const p = await b.newPage({ viewport: { width: 1280, height: 800 } }); const errs = []; p.on('pageerror', e => errs.push(e.message));
await p.goto('file://' + path.resolve(__dirname, '../dist/index.html')); await p.waitForTimeout(400);
const tapIn = async () => p.evaluate(() => { const s = window.flomaster.sound; if (!s.ctx || window.__an) return !!window.__an; const an = s.ctx.createAnalyser(); an.fftSize = 2048; s.master.connect(an); window.__an = an; return true; });
const read = () => p.evaluate(() => { const an = window.__an; if (!an) return null; const t = new Float32Array(an.fftSize); an.getFloatTimeDomainData(t); let e = 0; for (const v of t) e += v * v; const f = new Float32Array(an.frequencyBinCount); an.getFloatFrequencyData(f); let num = 0, den = 0; const hz = an.context.sampleRate / an.fftSize; for (let i = 1; i < f.length; i++) { const pw = Math.pow(10, f[i] / 10); num += pw * i * hz; den += pw; } return { rms: +Math.sqrt(e / t.length).toFixed(4), centroidHz: Math.round(num / (den || 1)) }; });
async function stroke(speedSteps, nibKey) { if (nibKey) await p.keyboard.press(nibKey); await p.mouse.move(300, 400); await p.mouse.down(); await tapIn(); const out = [];
  for (let i = 0; i < 30; i++) { await p.mouse.move(300 + (i % 2 ? 500 : 0) * 1, 400 + i * 4, { steps: speedSteps }); if (i % 6 === 5) out.push(await read()); }
  await p.mouse.up(); await p.waitForTimeout(350); const after = await read(); return { during: out, after }; }
const fineFast = await stroke(4, '1'); const broadSlow = await stroke(22, '3');
await p.keyboard.press('m'); const muted = await stroke(4, '1');
const avg = a => +(a.reduce((s, v) => s + v.rms, 0) / a.length).toFixed(4), cen = a => Math.round(a.reduce((s, v) => s + v.centroidHz, 0) / a.length);
console.log(JSON.stringify({ fineFast: { rms: avg(fineFast.during), centroidHz: cen(fineFast.during), afterLift: fineFast.after.rms }, broadSlow: { rms: avg(broadSlow.during), centroidHz: cen(broadSlow.during), afterLift: broadSlow.after.rms }, mutedRms: avg(muted.during) }));
console.log(errs.join('\n') || 'no errors'); await b.close(); })();
