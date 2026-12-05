// Flomaster ink engine (WebGL2). See shaders.ts for the buffer layout and the ink model.
import * as S from './shaders';
import { makePaper, PAPER_SIZE } from './paper';
import { NIBS, type NibName, type Nib } from './pens';

export interface Pen { color: string; nib: NibName; size: number; wear: number; erase?: boolean; pressure?: boolean;
  /** scripted drawings only: force a dark dot of this strength wherever the pen lands, lifts or turns (any width) */
  dots?: number; }
/** One recorded stroke: pts is a flat list x,y,pressure,timeMs (css px). A cleared page is recorded as {clear:true}. */
export interface StrokeRec { pen?: Pen; pts?: number[]; seed?: number; clear?: boolean; }

interface Sample { x: number; y: number; r: number; w: number; s: number; }
interface Box { x0: number; y0: number; x1: number; y1: number; }
interface UndoEntry { x: number; y: number; w: number; h: number; tex: WebGLTexture; bytes: number; }

const SEG_FLOATS = 10;
const hexToRgb = (h: string) => { const n = parseInt(h.slice(1), 16); return [(n >> 16 & 255) / 255, (n >> 8 & 255) / 255, (n & 255) / 255]; };
/** absorbance of one coat, from the colour that coat shows on white paper */
export const inkK = (hex: string) => hexToRgb(hex).map(c => -Math.log(Math.max(0.03, Math.min(0.995, c))));

export class Engine {
  readonly gl: WebGL2RenderingContext;
  readonly W: number; readonly H: number; readonly scale: number;
  strokes: StrokeRec[] = []; redoStrokes: StrokeRec[] = [];
  undoStack: UndoEntry[] = []; redoStack: UndoEntry[] = [];
  paperColor = [253 / 255, 253 / 255, 251 / 255];
  private prog: Record<string, WebGLProgram> = {};
  private uni: Record<string, Record<string, WebGLUniformLocation | null>> = {};
  private ink!: WebGLTexture; private stroke!: WebGLTexture; private prev!: WebGLTexture; private paper!: WebGLTexture;
  private fbInk!: WebGLFramebuffer; private fbStroke!: WebGLFramebuffer; private fbPrev!: WebGLFramebuffer; private fbTmp!: WebGLFramebuffer;
  private vao!: WebGLVertexArrayObject; private instBuf!: WebGLBuffer;
  private seg = new Float32Array(SEG_FLOATS * 4096); private nseg = 0; private batchLen = 0;
  private dirty: Box | null = null;
  private undoBytes = 0;
  private st: null | {
    pen: Pen; nib: Nib; seed: number; R: number; k: number[]; rec: number[];
    p0: [number, number] | null; p1: [number, number] | null; mid: [number, number] | null;
    last: Sample | null; s: number; v: number; press: number; rawT: number; rawX: number; rawY: number;
    lastMove: number; moved: boolean; box: Box; startT: number; firstMoveT: number; dwelling: boolean;
    ax: number; ay: number; hx: number; hy: number; hasDir: boolean; dotK: number; pend: null | { x: number; y: number; hx: number; hy: number; amt: number; dist: number; back: number };
  } = null;

  constructor(readonly canvas: HTMLCanvasElement | OffscreenCanvas, cssW: number, cssH: number, scale: number, readonly transparent = false) {
    this.scale = scale; this.W = Math.round(cssW * scale); this.H = Math.round(cssH * scale);
    canvas.width = this.W; canvas.height = this.H;
    const gl = canvas.getContext('webgl2', { antialias: false, alpha: transparent, premultipliedAlpha: true, preserveDrawingBuffer: true }) as WebGL2RenderingContext | null;
    if (!gl) throw new Error('WebGL2 is not available in this browser');
    if (!gl.getExtension('EXT_color_buffer_float') && !gl.getExtension('EXT_color_buffer_half_float')) throw new Error('This device cannot render to float textures');
    this.gl = gl;
    this.setup();
    this.markDirty({ x0: 0, y0: 0, x1: this.W, y1: this.H }); this.show();
  }

  // ---------------------------------------------------------------- setup
  private compile(name: string, vs: string, fs: string, uniforms: string[]) {
    const gl = this.gl, p = gl.createProgram()!;
    for (const [type, src] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]] as const) {
      const sh = gl.createShader(type)!; gl.shaderSource(sh, src); gl.compileShader(sh);
      if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) throw new Error(name + ': ' + gl.getShaderInfoLog(sh));
      gl.attachShader(p, sh);
    }
    gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(name + ': ' + gl.getProgramInfoLog(p));
    this.prog[name] = p; this.uni[name] = {};
    for (const u of uniforms) this.uni[name][u] = gl.getUniformLocation(p, u);
  }
  private tex16(w: number, h: number) {
    const gl = this.gl, t = gl.createTexture()!;
    gl.bindTexture(gl.TEXTURE_2D, t); gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA16F, w, h);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    return t;
  }
  private fbo(t: WebGLTexture | null) {
    const gl = this.gl, f = gl.createFramebuffer()!;
    if (t) { gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); }
    return f;
  }
  private setup() {
    const gl = this.gl;
    const ink = ['uK', 'uTau', 'uPoolK', 'uCover', 'uErase'];
    this.compile('seg', S.VS_SEG, S.FS_SEG, ['uRes', 'uPad', 'uPrev', 'uPaper', 'uPaperScale', 'uSeed', 'uGap', 'uDry', 'uEdgeFine', 'uAA', 'uRim', 'uRimW', 'uLaneFreq', 'uLaneAmp', 'uSpot', 'uCap', 'uPx', 'uGrain']);
    this.compile('pool', S.VS_POOL, S.FS_POOL, ['uRes', 'uC', 'uPaper', 'uPaperScale', 'uAmt', 'uPx']);
    this.compile('commit', S.VS_FULL, S.FS_COMMIT, ['uInk', 'uStroke', ...ink]);
    this.compile('copy', S.VS_FULL, S.FS_COPY, ['uTex', 'uOff']);
    this.compile('show', S.VS_FULL, S.FS_SHOW, ['uInk', 'uStroke', 'uPaper', 'uPaperScale', 'uLive', 'uH', 'uPaperCol', 'uAlphaOut', ...ink]);
    this.ink = this.tex16(this.W, this.H); this.stroke = this.tex16(this.W, this.H); this.prev = this.tex16(this.W, this.H);
    this.fbInk = this.fbo(this.ink); this.fbStroke = this.fbo(this.stroke); this.fbPrev = this.fbo(this.prev); this.fbTmp = this.fbo(null);
    this.paper = gl.createTexture()!; gl.bindTexture(gl.TEXTURE_2D, this.paper);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, PAPER_SIZE, PAPER_SIZE, 0, gl.RGBA, gl.UNSIGNED_BYTE, makePaper());
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.REPEAT); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.REPEAT);
    this.vao = gl.createVertexArray()!; gl.bindVertexArray(this.vao);
    const quad = gl.createBuffer()!; gl.bindBuffer(gl.ARRAY_BUFFER, quad);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    this.instBuf = gl.createBuffer()!; gl.bindBuffer(gl.ARRAY_BUFFER, this.instBuf);
    gl.bufferData(gl.ARRAY_BUFFER, this.seg.byteLength, gl.DYNAMIC_DRAW);
    const stride = SEG_FLOATS * 4;
    for (const [loc, size, off] of [[1, 4, 0], [2, 4, 16], [3, 2, 32]] as const) {
      gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, size, gl.FLOAT, false, stride, off); gl.vertexAttribDivisor(loc, 1);
    }
    gl.disable(gl.DEPTH_TEST); gl.disable(gl.DITHER);
  }
  private get paperScale() { return (2 / this.scale) / PAPER_SIZE; }
  private markDirty(b: Box) {
    const x0 = Math.max(0, Math.floor(b.x0)), y0 = Math.max(0, Math.floor(b.y0)), x1 = Math.min(this.W, Math.ceil(b.x1)), y1 = Math.min(this.H, Math.ceil(b.y1));
    if (x1 <= x0 || y1 <= y0) return;
    const d = this.dirty;
    if (!d) this.dirty = { x0, y0, x1, y1 }; else { d.x0 = Math.min(d.x0, x0); d.y0 = Math.min(d.y0, y0); d.x1 = Math.max(d.x1, x1); d.y1 = Math.max(d.y1, y1); }
    const sb = this.st?.box; if (sb) { sb.x0 = Math.min(sb.x0, x0); sb.y0 = Math.min(sb.y0, y0); sb.x1 = Math.max(sb.x1, x1); sb.y1 = Math.max(sb.y1, y1); }
  }
  private inkUniforms(name: string) {
    const gl = this.gl, u = this.uni[name], st = this.st;
    gl.uniform3fv(u.uK, st ? st.k : [0, 0, 0]); gl.uniform1f(u.uTau, 1.8);
    gl.uniform1f(u.uPoolK, 1); gl.uniform1f(u.uCover, 0.65); gl.uniform1f(u.uErase, st?.pen.erase ? 1 : 0);
  }

  // ---------------------------------------------------------------- one coat made of many strokes (scripted copies)
  // Between beginLayer() and endLayer() strokes of one ink are gathered in the stroke buffer and dried onto the
  // paper together, so where they touch they read as ONE coat, like a single marker pass.
  private layer: { box: Box; k: number[]; pen: Pen } | null = null;
  beginLayer() { this.layer = { box: { x0: 1e9, y0: 1e9, x1: -1e9, y1: -1e9 }, k: [0, 0, 0], pen: { color: '#000', nib: 'broad', size: 1, wear: 0 } }; }
  endLayer() {
    const L = this.layer; if (!L) return; this.layer = null;
    if (L.box.x1 <= L.box.x0) return;
    this.st = { box: L.box, k: L.k, pen: L.pen } as unknown as typeof this.st; this.commit(); this.st = null;
  }

  // ---------------------------------------------------------------- drawing a stroke
  get drawing() { return !!this.st; }
  begin(x: number, y: number, p: number, t: number, pen: Pen, seed = (Math.random() * 1e6) | 0) {
    if (this.st) this.end(t);
    const nib = NIBS[pen.nib] ?? NIBS.medium;
    this.st = {
      pen: { ...pen }, nib, seed, R: Math.max(0.6, pen.size * this.scale * 0.5), k: pen.erase ? [0, 0, 0] : inkK(pen.color), rec: [x, y, p, t],
      p0: [x * this.scale, y * this.scale], p1: null, mid: null, last: null, s: 0, v: 0, press: p || 0.5, rawT: t, rawX: x, rawY: y,
      lastMove: t, moved: false, box: { x0: 1e9, y0: 1e9, x1: -1e9, y1: -1e9 }, startT: t, firstMoveT: -1, dwelling: false, ax: x, ay: y, hx: 0, hy: 0, hasDir: false, dotK: Math.max(0, Math.min(1, (9 - pen.size) / 6)) * 0.6, pend: null,
    };
    const st = this.st;
    this.emit(st.p0![0], st.p0![1]); this.flushBatch();
  }
  private radius() {
    const st = this.st!, n = st.nib;
    let r = st.R * (1 - Math.min(1, st.v / 2.2) * n.speedW);
    if (st.pen.pressure) r *= 1 + (st.press - 0.5) * n.press * 1.4;
    if (st.pen.nib === 'brush') r *= Math.min(1, 0.45 + st.s / (st.R * 5));
    return Math.max(0.5, r);
  }
  /** slow = wetter (the nib has time to give up ink), fast = leaner */
  private wetness() { const st = this.st!, v = st.v; return 1 + st.nib.slow * (0.3 + 0.7 * st.dotK / 0.6) * Math.exp(-v / 0.1) - 0.12 * Math.min(1, v / 2.4); }
  private emit(x: number, y: number, rOver?: number, wOver?: number) {
    const st = this.st!, L = st.last, r = rOver ?? this.radius(), w = wOver ?? this.wetness();
    if (!L) { st.last = { x, y, r, w, s: 0 }; return; }   // nothing is inked until the pen moves or lifts (a tap leaves a round dot)
    const d = Math.hypot(x - L.x, y - L.y); if (d < 0.05) return;
    const cur: Sample = { x, y, r, w, s: st.s + d }; st.s += d;
    this.pushSeg(L, cur); st.last = cur; this.batchLen += d;
    if (this.batchLen > st.R * 1.2 || this.nseg >= 4000) this.flushBatch();
  }
  private pushSeg(a: Sample, b: Sample) {
    const o = this.nseg * SEG_FLOATS, f = this.seg, R = this.st!.R;
    f[o] = a.x; f[o + 1] = a.y; f[o + 2] = a.r; f[o + 3] = a.s / R; f[o + 4] = b.x; f[o + 5] = b.y; f[o + 6] = b.r; f[o + 7] = b.s / R; f[o + 8] = a.w; f[o + 9] = b.w;
    this.nseg++;
  }
  private lineTo(x: number, y: number) {
    const st = this.st!, L = st.last!, d = Math.hypot(x - L.x, y - L.y), step = Math.max(0.75, st.R * 0.3), n = Math.max(1, Math.ceil(d / step));
    const r1 = this.radius(), w1 = this.wetness(), r0 = L.r, w0 = L.w, x0 = L.x, y0 = L.y;
    for (let i = 1; i <= n; i++) { const f = i / n; this.emit(x0 + (x - x0) * f, y0 + (y - y0) * f, r0 + (r1 - r0) * f, w0 + (w1 - w0) * f); }
  }
  private curveTo(cx: number, cy: number, x: number, y: number) {
    const st = this.st!, L = st.last!, len = Math.hypot(cx - L.x, cy - L.y) + Math.hypot(x - cx, y - cy), step = Math.max(0.75, st.R * 0.3), n = Math.max(1, Math.ceil(len / step));
    const r1 = this.radius(), w1 = this.wetness(), r0 = L.r, w0 = L.w, x0 = L.x, y0 = L.y;
    for (let i = 1; i <= n; i++) { const t = i / n, u = 1 - t; this.emit(u * u * x0 + 2 * u * t * cx + t * t * x, u * u * y0 + 2 * u * t * cy + t * t * y, r0 + (r1 - r0) * t, w0 + (w1 - w0) * t); }
  }
  move(x: number, y: number, p: number, t: number) {
    const st = this.st; if (!st) return;
    const d = Math.hypot(x - st.rawX, y - st.rawY); if (d < 0.3) return;
    st.rec.push(x, y, p, t);
    const dt = Math.max(1, t - st.rawT);
    st.v = st.v * 0.6 + (d / dt) * 0.4; st.rawT = t; st.rawX = x; st.rawY = y; st.press = p || 0.5;
    if (st.dwelling) { this.dwell(t); st.dwelling = false; }
    if (!st.moved) { st.moved = true; st.firstMoveT = t; }
    st.lastMove = t;
    // a sharp turn: the nib pivots on the spot and leaves a dot (the corners of a drawn house, the ends of a zig-zag)
    { const ax = x - st.ax, ay = y - st.ay, al = Math.hypot(ax, ay);
      if (al >= Math.max(2.5, st.pen.size * 0.5)) { const ux = ax / al, uy = ay / al, pd = st.pend;
        const turned = st.hasDir && ux * st.hx + uy * st.hy < 0.6;
        if (pd) { // is the pen heading back the way it came? then this was a scribble turn-around, not a corner
          pd.back = Math.max(pd.back, Math.min(1, Math.max(0, (-0.5 - (ux * pd.hx + uy * pd.hy)) / 0.35))); pd.dist += al;
          if (pd.dist >= st.pen.size * 2.5 && !turned) this.cornerDot();
        } else if (turned && !st.pen.erase) st.pend = { x: st.ax, y: st.ay, hx: st.hx, hy: st.hy, amt: st.nib.corner * (1 - 0.35 * Math.min(1, st.v / 1.5)), dist: 0, back: 0 };
        st.hx = ux; st.hy = uy; st.hasDir = true; st.ax = x; st.ay = y; } }
    const P: [number, number] = [x * this.scale, y * this.scale];
    // smooth pen path: quadratic curves through the midpoints of the raw samples
    if (!st.p1) { st.p1 = P; return; }
    const m: [number, number] = [(st.p1[0] + P[0]) / 2, (st.p1[1] + P[1]) / 2];
    if (!st.mid) { const m0: [number, number] = [(st.p0![0] + st.p1[0]) / 2, (st.p0![1] + st.p1[1]) / 2]; this.lineTo(m0[0], m0[1]); }
    this.curveTo(st.p1[0], st.p1[1], m[0], m[1]);
    st.p0 = st.p1; st.p1 = P; st.mid = m;
  }
  /** the dot at a sharp turn. A real corner gets the full dot; doubling back (scribbling a fill) only a faint one */
  private cornerDot() {
    const st = this.st!, pd = st.pend; if (!pd) return; st.pend = null;
    const b = st.pen.dots ? 0 : pd.back * pd.back * (3 - 2 * pd.back), D = st.pen.dots;
    this.pool(pd.x * this.scale, pd.y * this.scale, Math.max(st.R * (D ? 1 : st.nib.dotR), st.R * 0.5 + 0.4 * this.scale) * (1 - 0.25 * b), D ? D : pd.amt * st.dotK * (1 - 0.9 * b));
  }
  /** call every frame while drawing: ink keeps flowing while the nib rests */
  tick(t: number) { const st = this.st; if (st && t - st.lastMove > 110) { st.dwelling = true; this.dwell(t); } }
  private dwell(t: number) {
    const st = this.st!, L = st.last; if (!L || st.pen.erase) return;
    const ms = t - st.lastMove;
    this.flushBatch();
    this.pool(L.x, L.y, L.r * (1 + 0.55 * (1 - Math.exp(-ms / 1000))), 0.2 + 0.6 * (1 - Math.exp(-ms / 650)));
  }
  private flushBatch() {
    const st = this.st; if (!st || !this.nseg) return;
    const gl = this.gl, n = this.nseg, f = this.seg, u = this.uni.seg, nib = st.nib;
    const b: Box = { x0: 1e9, y0: 1e9, x1: -1e9, y1: -1e9 }, pad = 2 * this.scale + 2;
    for (let i = 0; i < n; i++) { const o = i * SEG_FLOATS, r = Math.max(f[o + 2], f[o + 6]) * 1.25 + pad;
      b.x0 = Math.min(b.x0, f[o] - r, f[o + 4] - r); b.y0 = Math.min(b.y0, f[o + 1] - r, f[o + 5] - r); b.x1 = Math.max(b.x1, f[o] + r, f[o + 4] + r); b.y1 = Math.max(b.y1, f[o + 1] + r, f[o + 5] + r); }
    const x0 = Math.max(0, Math.floor(b.x0)), y0 = Math.max(0, Math.floor(b.y0)), x1 = Math.min(this.W, Math.ceil(b.x1)), y1 = Math.min(this.H, Math.ceil(b.y1));
    this.nseg = 0; this.batchLen = 0;
    if (x1 <= x0 || y1 <= y0) return;
    // let this batch read what the earlier batches of the stroke laid down
    gl.bindFramebuffer(gl.READ_FRAMEBUFFER, this.fbStroke); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, this.fbPrev);
    gl.disable(gl.SCISSOR_TEST); gl.blitFramebuffer(x0, y0, x1, y1, x0, y0, x1, y1, gl.COLOR_BUFFER_BIT, gl.NEAREST);
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.fbStroke); gl.viewport(0, 0, this.W, this.H);
    gl.useProgram(this.prog.seg); gl.bindVertexArray(this.vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.instBuf); gl.bufferSubData(gl.ARRAY_BUFFER, 0, f, 0, n * SEG_FLOATS);
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, this.prev); gl.uniform1i(u.uPrev, 0);
    gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, this.paper); gl.uniform1i(u.uPaper, 1);
    gl.uniform2f(u.uRes, this.W, this.H); gl.uniform1f(u.uPad, pad); gl.uniform1f(u.uPaperScale, this.paperScale);
    gl.uniform1f(u.uSeed, (st.seed % 9973) / 97.3); gl.uniform1f(u.uGap, this.layer ? 1e9 : 3.2); gl.uniform1f(u.uDry, st.pen.erase ? 0 : st.pen.wear);
    gl.uniform1f(u.uEdgeFine, nib.edge); gl.uniform1f(u.uAA, nib.aa);
    gl.uniform1f(u.uRim, st.pen.erase ? 0 : nib.rim); gl.uniform1f(u.uRimW, nib.rimW);
    gl.uniform1f(u.uLaneFreq, Math.max(1.4, (st.R / this.scale) * nib.lanes)); gl.uniform1f(u.uLaneAmp, st.pen.erase ? 0 : nib.laneAmp); gl.uniform1f(u.uSpot, st.pen.erase ? 0 : nib.slow); gl.uniform1f(u.uCap, st.pen.erase ? 1 : nib.cap); gl.uniform1f(u.uPx, this.scale); gl.uniform1f(u.uGrain, st.pen.erase ? 0 : nib.grain);
    gl.enable(gl.BLEND); gl.blendEquation(gl.MAX); gl.blendFunc(gl.ONE, gl.ONE);
    gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, n);
    gl.disable(gl.BLEND);
    this.markDirty({ x0, y0, x1, y1 });
  }
  private pool(x: number, y: number, R: number, amt: number) {
    const st = this.st!, gl = this.gl, u = this.uni.pool; if (amt <= 0) return;
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.fbStroke); gl.viewport(0, 0, this.W, this.H); gl.disable(gl.SCISSOR_TEST);
    gl.useProgram(this.prog.pool); gl.bindVertexArray(this.vao);
    gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, this.paper); gl.uniform1i(u.uPaper, 1);
    gl.uniform2f(u.uRes, this.W, this.H); gl.uniform3f(u.uC, x, y, R); gl.uniform1f(u.uPaperScale, this.paperScale);
    gl.uniform1f(u.uAmt, amt * (1 - 0.6 * st.pen.wear)); gl.uniform1f(u.uPx, this.scale);
    gl.enable(gl.BLEND); gl.blendEquation(gl.MAX); gl.blendFunc(gl.ONE, gl.ONE);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); gl.disable(gl.BLEND);
    const m = R * 1.3 + 4; this.markDirty({ x0: x - m, y0: y - m, x1: x + m, y1: y + m });
  }
  end(t: number): StrokeRec | null {
    const st = this.st; if (!st) return null;
    if (st.dwelling) this.dwell(t);
    if (st.p1) { // finish the smoothed path up to the last raw point, with a flick if the pen left fast
      const L = st.last!, tx = st.p1[0], ty = st.p1[1];
      if (!st.mid) this.lineTo(tx, ty);
      else {
        const fast = Math.min(1, st.v / 2.2) * st.nib.taper, dx = tx - L.x, dy = ty - L.y, d = Math.hypot(dx, dy);
        this.lineTo(tx, ty);
        if (fast > 0.08 && d > 0.01) {
          const E = st.last!, ext = Math.min(E.r * 3, st.v * 12 * this.scale) * fast, n = Math.max(2, Math.ceil(ext / Math.max(0.75, E.r * 0.3)));
          for (let i = 1; i <= n; i++) { const f = i / n; this.emit(E.x + dx / d * ext * f, E.y + dy / d * ext * f, Math.max(0.5, E.r * (1 - 0.8 * f)), E.w * (1 - 0.1 * f)); }
        }
      }
    }
    if (st.s === 0 && st.last) this.pushSeg(st.last, st.last);
    this.flushBatch();
    if (!this.layer) this.cornerDot();
    if (!st.pen.erase && !this.layer) { // the dot where the nib lands, and a smaller one where it lifts
      const dwell0 = Math.min(400, (st.firstMoveT < 0 ? t : st.firstMoveT) - st.startT);
      const a = st.rec;
      this.pool(a[0] * this.scale, a[1] * this.scale, st.R * ((st.pen.dots ? 1 : st.nib.dotR) + dwell0 / 1100), st.pen.dots ? st.pen.dots * 0.8 : st.nib.pool * st.dotK * (1 + dwell0 / 260));
      if (st.moved && st.last) this.pool(st.last.x, st.last.y, st.last.r * (st.pen.dots ? 1 : st.nib.dotR), st.pen.dots ? st.pen.dots * 0.8 : st.nib.pool * st.dotK * (0.5 + 0.5 * Math.exp(-st.v / 0.5)));
    }
    if (this.layer) { const b = this.layer.box, sb = st.box; b.x0 = Math.min(b.x0, sb.x0); b.y0 = Math.min(b.y0, sb.y0); b.x1 = Math.max(b.x1, sb.x1); b.y1 = Math.max(b.y1, sb.y1); this.layer.k = st.k; this.layer.pen = st.pen; this.st = null; return null; }
    this.commit();
    const rec: StrokeRec = { pen: st.pen, pts: st.rec.concat([st.rawX, st.rawY, st.press, t]), seed: st.seed };
    this.st = null; this.strokes.push(rec); this.redoStrokes = []; this.dropRedo();
    return rec;
  }
  private snapshot(x: number, y: number, w: number, h: number): UndoEntry {
    const gl = this.gl, tex = this.tex16(w, h);
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.fbInk); gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.copyTexSubImage2D(gl.TEXTURE_2D, 0, 0, 0, x, y, w, h);
    return { x, y, w, h, tex, bytes: w * h * 8 };
  }
  private pushUndo(e: UndoEntry) {
    this.undoStack.push(e); this.undoBytes += e.bytes;
    while (this.undoBytes > 192e6 && this.undoStack.length > 1) { const o = this.undoStack.shift()!; this.undoBytes -= o.bytes; this.gl.deleteTexture(o.tex); this.strokes.length > this.undoStack.length && 0; }
  }
  private dropRedo() { for (const e of this.redoStack) this.gl.deleteTexture(e.tex); this.redoStack = []; }
  private commit() {
    const st = this.st!, gl = this.gl, b = st.box;
    const x = Math.max(0, b.x0), y = Math.max(0, b.y0), w = Math.min(this.W, b.x1) - x, h = Math.min(this.H, b.y1) - y;
    if (w <= 0 || h <= 0) { this.pushUndo(this.snapshot(0, 0, 1, 1)); return; }
    this.pushUndo(this.snapshot(x, y, w, h));
    // paper + stroke -> scratch, then back into the paper
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.fbPrev); gl.viewport(0, 0, this.W, this.H);
    gl.enable(gl.SCISSOR_TEST); gl.scissor(x, y, w, h);
    gl.useProgram(this.prog.commit); gl.bindVertexArray(this.vao);
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, this.ink); gl.uniform1i(this.uni.commit.uInk, 0);
    gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, this.stroke); gl.uniform1i(this.uni.commit.uStroke, 1);
    this.inkUniforms('commit');
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    gl.disable(gl.SCISSOR_TEST);
    gl.bindFramebuffer(gl.READ_FRAMEBUFFER, this.fbPrev); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, this.fbInk);
    gl.blitFramebuffer(x, y, x + w, y + h, x, y, x + w, y + h, gl.COLOR_BUFFER_BIT, gl.NEAREST);
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.fbStroke); gl.enable(gl.SCISSOR_TEST); gl.scissor(x, y, w, h);
    gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); gl.disable(gl.SCISSOR_TEST);
    this.markDirty({ x0: x, y0: y, x1: x + w, y1: y + h });
  }

  // ---------------------------------------------------------------- history
  private swap(e: UndoEntry): UndoEntry {
    const gl = this.gl, cur = this.snapshot(e.x, e.y, e.w, e.h);
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.fbInk); gl.viewport(0, 0, this.W, this.H);
    gl.enable(gl.SCISSOR_TEST); gl.scissor(e.x, e.y, e.w, e.h);
    gl.useProgram(this.prog.copy); gl.bindVertexArray(this.vao);
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, e.tex); gl.uniform1i(this.uni.copy.uTex, 0); gl.uniform2i(this.uni.copy.uOff, e.x, e.y);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); gl.disable(gl.SCISSOR_TEST);
    gl.deleteTexture(e.tex);
    this.markDirty({ x0: e.x, y0: e.y, x1: e.x + e.w, y1: e.y + e.h });
    return cur;
  }
  get canUndo() { return this.undoStack.length > 0; }
  get canRedo() { return this.redoStack.length > 0; }
  undo() { if (this.st) return false; const e = this.undoStack.pop(); if (!e) return false; this.undoBytes -= e.bytes;
    this.redoStack.push(this.swap(e)); const s = this.strokes.pop(); if (s) this.redoStrokes.push(s); return true; }
  redo() { if (this.st) return false; const e = this.redoStack.pop(); if (!e) return false;
    const u = this.swap(e); this.undoStack.push(u); this.undoBytes += u.bytes; const s = this.redoStrokes.pop(); if (s) this.strokes.push(s); return true; }
  clear() {
    if (this.st) return; const gl = this.gl;
    this.pushUndo(this.snapshot(0, 0, this.W, this.H));
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.fbInk); gl.disable(gl.SCISSOR_TEST); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
    this.strokes.push({ clear: true }); this.redoStrokes = []; this.dropRedo();
    this.markDirty({ x0: 0, y0: 0, x1: this.W, y1: this.H });
  }

  // ---------------------------------------------------------------- display
  show() {
    const d = this.dirty; if (!d) return; this.dirty = null;
    const gl = this.gl, u = this.uni.show;
    gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, this.W, this.H);
    gl.enable(gl.SCISSOR_TEST); gl.scissor(d.x0, this.H - d.y1, d.x1 - d.x0, d.y1 - d.y0);
    gl.useProgram(this.prog.show); gl.bindVertexArray(this.vao);
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, this.ink); gl.uniform1i(u.uInk, 0);
    gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, this.stroke); gl.uniform1i(u.uStroke, 1);
    gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, this.paper); gl.uniform1i(u.uPaper, 2);
    gl.uniform1f(u.uPaperScale, this.paperScale); gl.uniform1f(u.uLive, this.st ? 1 : 0); gl.uniform1f(u.uH, this.H);
    gl.uniform3fv(u.uPaperCol, this.paperColor); gl.uniform1f(u.uAlphaOut, this.transparent ? 1 : 0);
    this.inkUniforms('show');
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); gl.disable(gl.SCISSOR_TEST);
  }
  /** flush pending segments so the next show() is current */
  flush() { this.flushBatch(); }

  // ---------------------------------------------------------------- replaying recorded strokes
  replay(rec: StrokeRec) {
    if (rec.clear) { this.clear(); return; }
    const a = rec.pts!, pen = rec.pen!; if (a.length < 4) return;
    this.begin(a[0], a[1], a[2], a[3], pen, rec.seed);
    for (let i = 4; i < a.length; i += 4) {
      const pt = a[i - 1], t = a[i + 3];
      if (t - pt > 110 && this.st) { this.st.lastMove = pt; this.st.dwelling = true; this.dwell(t); }
      this.move(a[i], a[i + 1], a[i + 2], t);
    }
    this.end(a[a.length - 1] + 8);
  }
}
