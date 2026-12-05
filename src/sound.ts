// The sound of a fibre tip on paper, synthesised live (Web Audio) and driven by the pen's motion.
//
// Layers, all fed by how fast the nib is moving:
//   hiss    paper friction: band-passed noise that gets louder and brighter with speed
//   grain   the nib catching the paper's tooth: the hiss is chopped by a rate that follows speed
//   squeak  the felt's stick-slip whine: a narrow resonance that appears at slow-to-medium speed,
//           stronger with a worn (dry) pen and a broad tip
//   body    a low rub from the hand and page
//   tap     the nib landing on, and lifting off, the paper
// A wide tip sounds lower and fuller; a fine tip thin and scratchy. The sound pans with the pen.

export interface SoundPen { size: number; wear: number; erase: boolean; }

export class PenSound {
  enabled = true;
  volume = 0.8;
  private ctx: AudioContext | null = null;
  private master!: GainNode; private pan!: StereoPannerNode;
  private hissBP!: BiquadFilterNode; private hissHS!: BiquadFilterNode; private hissGain!: GainNode;
  private grainGain!: GainNode; private grainLfoGain!: GainNode; private grainBP!: BiquadFilterNode;
  private sqBP!: BiquadFilterNode; private sqBP2!: BiquadFilterNode; private sqGain!: GainNode;
  private bodyGain!: GainNode;
  private noise!: AudioBuffer;
  private pen: SoundPen = { size: 8, wear: 0.15, erase: false };
  private v = 0; private lastMove = 0; private active = false; private sqDrift = 0;

  /** Must be called from a user gesture (pointer down) the first time. */
  private ensure(): AudioContext | null {
    if (this.ctx) { if (this.ctx.state === 'suspended') void this.ctx.resume(); return this.ctx; }
    const AC = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AC) return null;
    const ctx = this.ctx = new AC({ latencyHint: 'interactive' });
    // 3 s of noise, slightly pink so it is not harsh
    const n = ctx.sampleRate * 3, buf = this.noise = ctx.createBuffer(1, n, ctx.sampleRate), d = buf.getChannelData(0);
    let b0 = 0, b1 = 0, b2 = 0;
    for (let i = 0; i < n; i++) { const w = Math.random() * 2 - 1; b0 = 0.997 * b0 + 0.029 * w; b1 = 0.985 * b1 + 0.032 * w; b2 = 0.95 * b2 + 0.048 * w; d[i] = (b0 + b1 + b2 + w * 0.55) * 0.6; }
    const src = () => { const s = ctx.createBufferSource(); s.buffer = buf; s.loop = true; s.loopStart = Math.random(); s.start(0, Math.random() * 2); return s; };

    this.master = ctx.createGain(); this.master.gain.value = this.volume;
    this.pan = ctx.createStereoPanner();
    const comp = ctx.createDynamicsCompressor(); comp.threshold.value = -14; comp.ratio.value = 3; comp.attack.value = 0.004; comp.release.value = 0.12;
    const makeup = ctx.createGain(); makeup.gain.value = 3.2;   // the layers are mixed quietly; bring the pen up to a natural level
    this.pan.connect(makeup).connect(this.master).connect(comp).connect(ctx.destination);

    // hiss
    this.hissBP = ctx.createBiquadFilter(); this.hissBP.type = 'bandpass'; this.hissBP.Q.value = 0.7;
    this.hissHS = ctx.createBiquadFilter(); this.hissHS.type = 'highshelf'; this.hissHS.frequency.value = 6000;
    this.hissGain = ctx.createGain(); this.hissGain.gain.value = 0;
    src().connect(this.hissBP).connect(this.hissHS).connect(this.hissGain).connect(this.pan);

    // grain: a second, brighter band chopped by slow noise whose rate follows speed
    this.grainBP = ctx.createBiquadFilter(); this.grainBP.type = 'bandpass'; this.grainBP.Q.value = 1.6;
    this.grainGain = ctx.createGain(); this.grainGain.gain.value = 0;
    const chop = ctx.createGain(); chop.gain.value = 0;
    const lfoSrc = src(); const lfoLP = ctx.createBiquadFilter(); lfoLP.type = 'lowpass'; lfoLP.frequency.value = 45;
    this.grainLfoGain = ctx.createGain(); this.grainLfoGain.gain.value = 6;
    lfoSrc.connect(lfoLP).connect(this.grainLfoGain).connect(chop.gain);
    (this as unknown as { grainLP: BiquadFilterNode }).grainLP = lfoLP;
    src().connect(this.grainBP).connect(chop).connect(this.grainGain).connect(this.pan);

    // squeak: two close, narrow resonances excited by noise (a breathy whine, not a pure tone)
    this.sqBP = ctx.createBiquadFilter(); this.sqBP.type = 'bandpass'; this.sqBP.Q.value = 18;
    this.sqBP2 = ctx.createBiquadFilter(); this.sqBP2.type = 'bandpass'; this.sqBP2.Q.value = 14;
    this.sqGain = ctx.createGain(); this.sqGain.gain.value = 0;
    const sqSrc = src(); sqSrc.connect(this.sqBP).connect(this.sqGain); sqSrc.connect(this.sqBP2).connect(this.sqGain); this.sqGain.connect(this.pan);

    // body
    const bodyLP = ctx.createBiquadFilter(); bodyLP.type = 'lowpass'; bodyLP.frequency.value = 340; bodyLP.Q.value = 0.9;
    this.bodyGain = ctx.createGain(); this.bodyGain.gain.value = 0;
    src().connect(bodyLP).connect(this.bodyGain).connect(this.pan);
    return ctx;
  }

  setVolume(v: number) { this.volume = v; if (this.ctx) this.master.gain.setTargetAtTime(this.enabled ? v : 0, this.ctx.currentTime, 0.02); }
  setEnabled(on: boolean) { this.enabled = on; if (this.ctx) this.master.gain.setTargetAtTime(on ? this.volume : 0, this.ctx.currentTime, 0.02); }

  private tap(strength: number, lift = false) {
    const ctx = this.ctx!, t = ctx.currentTime, big = Math.min(1, this.pen.size / 30);
    // the felt meeting the paper: a short dull thud plus a tick of friction
    const o = ctx.createOscillator(), og = ctx.createGain(); o.type = 'sine';
    o.frequency.setValueAtTime(lift ? 210 : 170 - 50 * big, t); o.frequency.exponentialRampToValueAtTime(70, t + 0.05);
    og.gain.setValueAtTime(0, t); og.gain.linearRampToValueAtTime((lift ? 0.05 : 0.16 + 0.1 * big) * strength, t + 0.003); og.gain.exponentialRampToValueAtTime(0.0005, t + 0.07);
    o.connect(og).connect(this.pan); o.start(t); o.stop(t + 0.09);
    const s = ctx.createBufferSource(); s.buffer = this.noise; const f = ctx.createBiquadFilter(), g = ctx.createGain();
    f.type = 'bandpass'; f.frequency.value = lift ? 2600 : 1400 - 500 * big; f.Q.value = 0.8;
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime((lift ? 0.05 : 0.2) * strength, t + 0.002); g.gain.exponentialRampToValueAtTime(0.0005, t + (lift ? 0.03 : 0.045));
    s.connect(f).connect(g).connect(this.pan); s.start(t, Math.random() * 2, 0.08);
  }

  down(xNorm: number, pen: SoundPen) {
    if (!this.enabled) return; const ctx = this.ensure(); if (!ctx) return;
    this.pen = pen; this.active = true; this.v = 0; this.lastMove = performance.now(); this.sqDrift = Math.random() * 2 - 1;
    this.pan.pan.setTargetAtTime((xNorm * 2 - 1) * 0.55, ctx.currentTime, 0.02);
    this.tap(pen.erase ? 0.5 : 1);
    this.apply(0);
  }

  /** speed in css px per ms */
  move(xNorm: number, speed: number) {
    if (!this.active || !this.ctx) return;
    this.v = this.v * 0.55 + speed * 0.45; this.lastMove = performance.now();
    this.pan.pan.setTargetAtTime((xNorm * 2 - 1) * 0.55, this.ctx.currentTime, 0.05);
    this.apply(this.v);
  }

  /** call every frame while drawing: the sound dies away when the pen stops */
  tick() { if (!this.active || !this.ctx) return; if (performance.now() - this.lastMove > 45) { this.v *= 0.6; this.apply(this.v); } }

  up() {
    if (!this.active || !this.ctx) return; this.active = false;
    const t = this.ctx.currentTime;
    for (const g of [this.hissGain, this.grainGain, this.sqGain, this.bodyGain]) g.gain.setTargetAtTime(0, t, 0.018);
    if (this.enabled) this.tap(0.6, true);
  }

  private apply(v: number) {
    const ctx = this.ctx!, t = ctx.currentTime, pen = this.pen;
    const big = Math.min(1, Math.max(0, (pen.size - 2) / 40));           // 0 fine .. 1 very broad
    const sp = Math.min(1, v / 1.6), amp = Math.pow(sp, 0.65);            // loudness follows speed, quick to rise
    const tau = 0.022;
    if (pen.erase) { // an eraser: duller, rubbery, no squeak
      this.hissBP.frequency.setTargetAtTime(700 + 900 * sp, t, tau); this.hissHS.gain.setTargetAtTime(-12, t, tau);
      this.hissGain.gain.setTargetAtTime(0.5 * amp, t, tau); this.grainGain.gain.setTargetAtTime(0.1 * amp, t, tau);
      this.grainBP.frequency.setTargetAtTime(1500, t, tau); this.sqGain.gain.setTargetAtTime(0, t, tau); this.bodyGain.gain.setTargetAtTime(0.5 * amp, t, tau);
      return;
    }
    // hiss: centre drops with tip width, rises with speed; a dry pen is brighter
    const fc = (5200 - 2900 * big) * (0.62 + 0.55 * sp) * (1 + 0.25 * pen.wear);
    this.hissBP.frequency.setTargetAtTime(fc, t, tau);
    this.hissHS.gain.setTargetAtTime(-7 + 9 * pen.wear + 3 * sp - 5 * big, t, tau);
    this.hissGain.gain.setTargetAtTime((0.26 + 0.34 * big) * amp, t, tau);
    // grain
    this.grainBP.frequency.setTargetAtTime(fc * 1.7, t, tau);
    (this as unknown as { grainLP: BiquadFilterNode }).grainLP.frequency.setTargetAtTime(18 + 150 * sp, t, 0.05);
    this.grainGain.gain.setTargetAtTime((0.1 + 0.3 * pen.wear) * amp, t, tau);
    // squeak: strongest at slow-to-medium speed, fades when the pen flies
    const bell = Math.exp(-Math.pow((v - 0.42) / 0.3, 2));
    this.sqDrift += (Math.random() - 0.5) * 0.12; this.sqDrift *= 0.97;
    const fs = (1500 - 650 * big) * (1 + 0.9 * sp) * (1 + 0.05 * this.sqDrift);
    this.sqBP.frequency.setTargetAtTime(fs, t, 0.035); this.sqBP2.frequency.setTargetAtTime(fs * 1.52, t, 0.035);
    this.sqGain.gain.setTargetAtTime((0.22 + 0.9 * pen.wear + 0.35 * big) * bell * Math.min(1, v / 0.12) * 0.55, t, 0.03);
    // body
    this.bodyGain.gain.setTargetAtTime((0.12 + 0.3 * big) * amp, t, tau);
  }
}
