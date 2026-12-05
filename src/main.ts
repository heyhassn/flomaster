import './style.css';
import { Engine, type Pen, type StrokeRec } from './engine';
import { INKS, NIBS, type NibName } from './pens';
import { PenSound } from './sound';

const $ = <T extends HTMLElement>(s: string) => document.querySelector(s) as T;
const KEY = 'flomaster:v1';

interface State { ink: number; nib: NibName; size: Record<NibName, number>; wear: number; erase: boolean; sound: boolean; }
const state: State = { ink: 15, nib: 'medium', size: { fine: NIBS.fine.size, medium: NIBS.medium.size, broad: NIBS.broad.size, brush: NIBS.brush.size }, wear: 15, erase: false, sound: true };
try { Object.assign(state, JSON.parse(localStorage.getItem(KEY + ':ui') || '{}')); } catch { /* first run */ }
const saveUi = () => { try { localStorage.setItem(KEY + ':ui', JSON.stringify(state)); } catch { /* private mode */ } };

const canvas = $<HTMLCanvasElement>('#paper');
const cssW = Math.max(screen.width, innerWidth), cssH = Math.max(screen.height, innerHeight);
// render at twice the css resolution at least, so edges stay crisp; cap the page at ~14 megapixels
const scale = Math.min(Math.max(2, devicePixelRatio || 1), Math.sqrt(14e6 / (cssW * cssH)));
canvas.style.width = cssW + 'px'; canvas.style.height = cssH + 'px';

const sound = new PenSound();
let engine: Engine;
try { engine = new Engine(canvas, cssW, cssH, scale); }
catch (e) { const f = $('#fail'); f.hidden = false; f.textContent = 'Flomaster needs WebGL2 to draw. ' + (e as Error).message; throw e; }

const penNow = (): Pen => ({ color: INKS[state.ink].hex, nib: state.nib, size: state.erase ? state.size[state.nib] * 2.2 : state.size[state.nib], wear: state.wear / 100, erase: state.erase });

// ---------------------------------------------------------------- drawing saved between visits (as strokes, not pixels)
let saveTimer = 0;
function persist() {
  clearTimeout(saveTimer);
  saveTimer = window.setTimeout(() => {
    try {
      const data = JSON.stringify(engine.strokes.map(s => s.clear ? s : { ...s, pts: s.pts!.map(v => Math.round(v * 10) / 10) }));
      if (data.length < 4e6) localStorage.setItem(KEY + ':page', data); else localStorage.removeItem(KEY + ':page');
    } catch { /* storage full or blocked */ }
  }, 400);
}
try {
  const saved: StrokeRec[] = JSON.parse(localStorage.getItem(KEY + ':page') || '[]');
  const lastClear = saved.map(s => !!s.clear).lastIndexOf(true);
  for (const s of saved.slice(lastClear + 1)) engine.replay(s);
  engine.show();
} catch { /* nothing saved */ }

// ---------------------------------------------------------------- pointer
let active: number | null = null, raf = 0, sx = 0, sy = 0, st = 0;
const ring = $('#ring');
function ringAt(e: PointerEvent) {
  if (e.pointerType === 'touch') { ring.hidden = true; return; }
  const d = Math.max(4, penNow().size);
  ring.hidden = false; ring.classList.toggle('erase', state.erase);
  ring.style.width = ring.style.height = d + 'px'; ring.style.left = e.clientX + 'px'; ring.style.top = e.clientY + 'px';
}
function loop() { engine.flush(); engine.show(); if (active !== null) { engine.tick(performance.now()); sound.tick(); raf = requestAnimationFrame(loop); } }
canvas.addEventListener('pointerdown', e => {
  if (active !== null || (e.pointerType === 'mouse' && e.button !== 0)) return;
  e.preventDefault();
  try { canvas.setPointerCapture(e.pointerId); } catch { /* synthetic events */ }
  active = e.pointerId;
  const pen = penNow();
  engine.begin(e.clientX, e.clientY, e.pressure || 0.5, e.timeStamp, { ...pen, pressure: e.pointerType === 'pen' });
  sx = e.clientX; sy = e.clientY; st = e.timeStamp;
  sound.setEnabled(state.sound); sound.down(e.clientX / innerWidth, { size: pen.size, wear: pen.wear, erase: !!pen.erase });
  cancelAnimationFrame(raf); raf = requestAnimationFrame(loop);
});
canvas.addEventListener('pointermove', e => {
  ringAt(e); if (e.pointerId !== active) return;
  const list = e.getCoalescedEvents?.() ?? [];
  for (const c of list.length ? list : [e]) engine.move(c.clientX, c.clientY, c.pressure || 0.5, c.timeStamp);
  const dt = e.timeStamp - st; if (dt > 0) { sound.move(e.clientX / innerWidth, Math.hypot(e.clientX - sx, e.clientY - sy) / dt); sx = e.clientX; sy = e.clientY; st = e.timeStamp; }
});
const up = (e: PointerEvent) => { if (e.pointerId !== active) return; sound.up(); engine.end(e.timeStamp); active = null; engine.show(); sync(); persist(); };
canvas.addEventListener('pointerup', up); canvas.addEventListener('pointercancel', up);
canvas.addEventListener('pointerleave', () => { if (active === null) ring.hidden = true; });
canvas.addEventListener('contextmenu', e => e.preventDefault());

// ---------------------------------------------------------------- the box of pens
const tray = $('#tray');
INKS.forEach((k, i) => {
  const b = document.createElement('button');
  const n = parseInt(k.hex.slice(1), 16), lum = ((n >> 16 & 255) * 0.3 + (n >> 8 & 255) * 0.59 + (n & 255) * 0.11) / 255;
  b.className = 'pen' + (lum > 0.8 ? ' light' : ''); b.setAttribute('role', 'radio'); b.dataset.i = String(i);
  b.style.setProperty('--c', k.hex); b.title = k.name; b.setAttribute('aria-label', k.name);
  b.innerHTML = '<i class="barrel"></i><i class="band"></i><i class="cap"></i>';
  tray.appendChild(b);
});
tray.addEventListener('click', e => { const b = (e.target as HTMLElement).closest('.pen') as HTMLElement | null; if (!b) return; state.ink = +b.dataset.i!; state.erase = false; sync(); });

// ---------------------------------------------------------------- controls
const nibs = $('#nibs');
(Object.keys(NIBS) as NibName[]).forEach(n => { const b = document.createElement('button'); b.setAttribute('role', 'radio'); b.dataset.nib = n; b.textContent = NIBS[n].label; nibs.appendChild(b); });
const sizeI = $<HTMLInputElement>('#size'), wearI = $<HTMLInputElement>('#wear');
function sync() {
  document.querySelectorAll<HTMLElement>('.pen').forEach(b => b.setAttribute('aria-checked', String(!state.erase && +b.dataset.i! === state.ink)));
  document.querySelectorAll<HTMLElement>('#nibs button').forEach(b => b.setAttribute('aria-checked', String(b.dataset.nib === state.nib)));
  const nib = NIBS[state.nib];
  const sz = Math.max(nib.min, Math.min(nib.max, state.size[state.nib])); state.size[state.nib] = sz;
  sizeI.value = String(Math.round(1000 * Math.log(sz / nib.min) / Math.log(nib.max / nib.min)));   // logarithmic: fine control at the thin end
  $('#sizeO').textContent = (sz * 0.26).toFixed(sz < 8 ? 1 : 0) + 'mm';
  $('#sound').setAttribute('aria-pressed', String(state.sound));
  wearI.value = String(state.wear); $('#wearO').textContent = state.wear < 25 ? 'New' : state.wear < 55 ? 'Used' : state.wear < 80 ? 'Worn' : 'Dry';
  $('#eraser').setAttribute('aria-pressed', String(state.erase));
  $<HTMLButtonElement>('#undo').disabled = !engine.canUndo; $<HTMLButtonElement>('#redo').disabled = !engine.canRedo;
  saveUi();
}
nibs.addEventListener('click', e => { const b = (e.target as HTMLElement).closest('button'); if (!b) return; state.nib = b.dataset.nib as NibName; state.erase = false; sync(); });
sizeI.addEventListener('input', () => { const n = NIBS[state.nib]; state.size[state.nib] = Math.round(n.min * Math.pow(n.max / n.min, +sizeI.value / 1000) * 10) / 10; sync(); });
$('#sound').addEventListener('click', () => { state.sound = !state.sound; sound.setEnabled(state.sound); sync(); });
wearI.addEventListener('input', () => { state.wear = +wearI.value; sync(); });
$('#eraser').addEventListener('click', () => { state.erase = !state.erase; sync(); });
const undo = () => { if (active === null && engine.undo()) { engine.show(); sync(); persist(); } };
const redo = () => { if (active === null && engine.redo()) { engine.show(); sync(); persist(); } };
$('#undo').addEventListener('click', undo); $('#redo').addEventListener('click', redo);
$('#clear').addEventListener('click', () => { if (active !== null) return; engine.clear(); engine.show(); sync(); persist(); });

/** Save the page as a PNG. Because the drawing is stored as strokes, it can be re-inked at a higher resolution. */
function savePNG(factor = 1) {
  let src: HTMLCanvasElement = canvas;
  if (factor > 1) {
    const big = document.createElement('canvas');
    try {
      const e2 = new Engine(big, cssW, cssH, Math.min(scale * factor, Math.sqrt(40e6 / (cssW * cssH))));
      const lastClear = engine.strokes.map(s => !!s.clear).lastIndexOf(true);
      for (const s of engine.strokes.slice(lastClear + 1)) e2.replay(s);
      e2.show(); src = big;
    } catch { src = canvas; }
  } else { engine.show(); }
  src.toBlob(b => {
    if (!b) return; const a = document.createElement('a'); a.href = URL.createObjectURL(b);
    a.download = 'flomaster-' + new Date().toISOString().slice(0, 19).replace(/[:T]/g, '-') + '.png';
    document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 4000);
  });
}
$('#save').addEventListener('click', e => savePNG((e as MouseEvent).shiftKey ? 2 : 1));
addEventListener('keydown', e => {
  const mod = e.metaKey || e.ctrlKey, k = e.key.toLowerCase();
  if (mod && k === 'z') { e.preventDefault(); e.shiftKey ? redo() : undo(); return; }
  if (mod && k === 'y') { e.preventDefault(); redo(); return; }
  if (mod && k === 's') { e.preventDefault(); savePNG(e.shiftKey ? 2 : 1); return; }
  if (mod) return;
  if (k === 'e') { state.erase = !state.erase; sync(); }
  else if (k === 'm') { state.sound = !state.sound; sound.setEnabled(state.sound); sync(); }
  else if (k === ']' || k === '[') { const n = NIBS[state.nib]; state.size[state.nib] = Math.max(n.min, Math.min(n.max, Math.round(state.size[state.nib] * (k === ']' ? 1.15 : 1 / 1.15) * 10) / 10)); sync(); }
  else if (k >= '1' && k <= '4') { state.nib = (Object.keys(NIBS) as NibName[])[+k - 1]; state.erase = false; sync(); }
});
sync();

// for tests and scripted drawing
declare global { interface Window { flomaster: unknown } }
window.flomaster = { engine, state, INKS, NIBS, Engine, sync, sound };

// installable + offline when served from a site (skipped when the single file is opened from disk)
if ('serviceWorker' in navigator && location.protocol.startsWith('http')) addEventListener('load', () => { navigator.serviceWorker.register('/sw.js').catch(() => { /* offline support is optional */ }); });
