/** Fully synthesised audio. The AudioContext is created on the first user click. */
class SynthAudio {
  private ctx: AudioContext | null = null;
  private master!: GainNode;
  private music!: GainNode;
  private bassFilter!: BiquadFilterNode;
  private noiseBuf!: AudioBuffer;
  private humGain!: GainNode;
  private humOsc!: OscillatorNode;
  private scrapeGain!: GainNode;
  private timer = 0;
  private nextNote = 0;
  private step = 0;
  private speed = 0;
  private intensity = 0;
  private enabled = true;

  init() {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') void this.ctx.resume();
      return;
    }
    if (typeof window === 'undefined' || !window.AudioContext) return;
    const ctx = new AudioContext();
    this.ctx = ctx;
    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -16;
    comp.ratio.value = 5;
    this.master = ctx.createGain();
    this.master.gain.value = this.enabled ? 0.75 : 0;
    this.master.connect(comp).connect(ctx.destination);

    this.noiseBuf = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
    const d = this.noiseBuf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;

    this.music = ctx.createGain();
    this.music.gain.value = 0.32;
    this.music.connect(this.master);
    this.bassFilter = ctx.createBiquadFilter();
    this.bassFilter.type = 'lowpass';
    this.bassFilter.Q.value = 9;
    this.bassFilter.frequency.value = 180;
    this.bassFilter.connect(this.music);

    // Continuous layers: wall-run hum and slide scrape, normally silent.
    this.humGain = ctx.createGain();
    this.humGain.gain.value = 0;
    this.humOsc = ctx.createOscillator();
    this.humOsc.type = 'sawtooth';
    this.humOsc.frequency.value = 110;
    const humF = ctx.createBiquadFilter();
    humF.type = 'bandpass';
    humF.frequency.value = 420;
    humF.Q.value = 3;
    this.humOsc.connect(humF).connect(this.humGain).connect(this.master);
    this.humOsc.start();

    const scrape = ctx.createBufferSource();
    scrape.buffer = this.noiseBuf;
    scrape.loop = true;
    const scF = ctx.createBiquadFilter();
    scF.type = 'bandpass';
    scF.frequency.value = 2600;
    scF.Q.value = 1.4;
    this.scrapeGain = ctx.createGain();
    this.scrapeGain.gain.value = 0;
    scrape.connect(scF).connect(this.scrapeGain).connect(this.master);
    scrape.start();

    this.nextNote = ctx.currentTime + 0.1;
    this.timer = window.setInterval(() => this.schedule(), 40);
  }

  dispose() {
    window.clearInterval(this.timer);
    void this.ctx?.close();
    this.ctx = null;
  }

  setEnabled(on: boolean) {
    this.enabled = on;
    if (this.ctx) this.master.gain.setTargetAtTime(on ? 0.75 : 0, this.ctx.currentTime, 0.03);
  }

  /** speed01: 0..1 of top speed. Drives filter cutoff and pulse rate of the bassline. */
  update(speed01: number, wallrun: boolean, slide: boolean, playing: boolean) {
    if (!this.ctx) return;
    this.speed += (speed01 - this.speed) * 0.08;
    this.intensity += ((playing ? 1 : 0.25) - this.intensity) * 0.05;
    const t = this.ctx.currentTime;
    this.bassFilter.frequency.setTargetAtTime(160 + this.speed * this.speed * 2100, t, 0.08);
    this.humGain.gain.setTargetAtTime(wallrun ? 0.13 : 0, t, 0.05);
    this.humOsc.frequency.setTargetAtTime(110 + this.speed * 90, t, 0.1);
    this.scrapeGain.gain.setTargetAtTime(slide ? 0.16 : 0, t, 0.04);
  }

  private schedule() {
    const ctx = this.ctx;
    if (!ctx) return;
    if (this.nextNote < ctx.currentTime - 0.5) this.nextNote = ctx.currentTime + 0.05;
    while (this.nextNote < ctx.currentTime + 0.12) {
      const bpm = 92 + this.speed * 46;
      const s16 = 60 / bpm / 4;
      this.playStep(this.step, this.nextNote, s16);
      this.nextNote += s16;
      this.step = (this.step + 1) % 64;
    }
  }

  private playStep(step: number, t: number, len: number) {
    const roots = [41.2, 41.2, 32.7, 36.71]; // E1 E1 C1 D1
    const root = roots[Math.floor(step / 16)];
    const pattern = [1, 1, 2, 1, 1, 2, 1, 1.5, 1, 1, 2, 1, 1.5, 1, 2, 1.782];
    const f = root * pattern[step % 16];
    const k = this.intensity;
    this.tone('sawtooth', f, f, t, len * 0.92, 0.5 * (step % 4 === 0 ? 1 : 0.72), this.bassFilter);
    this.tone('square', f * 2.005, f * 2.005, t, len * 0.6, 0.13, this.bassFilter);
    if (k < 0.5) return;
    if (step % 8 === 0) this.tone('sine', 130, 42, t, 0.16, 0.95 * k, this.music);
    if (step % 16 === 8) this.noise(t, 0.13, 1800, 1800, 0.45 * k, 'bandpass', this.music);
    if (step % 2 === 1 && this.speed > 0.35) this.noise(t, 0.03, 8000, 8000, 0.16 * k, 'highpass', this.music);
    if (this.speed > 0.6 && step % 4 === 2) {
      const arp = [4, 6, 8, 9.514][Math.floor(step / 4) % 4];
      this.tone('triangle', root * arp * 2, root * arp * 2, t, len * 1.6, 0.14, this.music);
    }
  }

  private tone(type: OscillatorType, f0: number, f1: number, t: number, dur: number, vol: number, out?: AudioNode) {
    const ctx = this.ctx;
    if (!ctx) return;
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = type;
    o.frequency.setValueAtTime(f0, t);
    if (f1 !== f0) o.frequency.exponentialRampToValueAtTime(Math.max(1, f1), t + dur);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(vol, t + 0.005);
    g.gain.exponentialRampToValueAtTime(0.0008, t + dur);
    o.connect(g).connect(out ?? this.master);
    o.start(t);
    o.stop(t + dur + 0.02);
  }

  private noise(t: number, dur: number, f0: number, f1: number, vol: number, type: BiquadFilterType = 'bandpass', out?: AudioNode) {
    const ctx = this.ctx;
    if (!ctx) return;
    const s = ctx.createBufferSource();
    s.buffer = this.noiseBuf;
    const f = ctx.createBiquadFilter();
    f.type = type;
    f.Q.value = 1.1;
    f.frequency.setValueAtTime(f0, t);
    f.frequency.exponentialRampToValueAtTime(f1, t + dur);
    const g = ctx.createGain();
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.0008, t + dur);
    s.connect(f).connect(g).connect(out ?? this.master);
    s.start(t, Math.random() * 0.5, dur + 0.02);
  }

  private get now() { return this.ctx?.currentTime ?? 0; }

  jump(pitch: number) { this.tone('sine', 210 * pitch, 470 * pitch, this.now, 0.16, 0.22); this.noise(this.now, 0.09, 900, 2400, 0.1); }
  land(k: number) { this.tone('sine', 120, 45, this.now, 0.14, 0.25 + 0.35 * k); this.noise(this.now, 0.08, 700, 200, 0.12 + 0.2 * k, 'lowpass'); }
  dash() { this.noise(this.now, 0.34, 500, 5200, 0.5); this.tone('sawtooth', 90, 340, this.now, 0.22, 0.14); }
  grapple() { this.tone('square', 900, 240, this.now, 0.2, 0.1); this.noise(this.now, 0.3, 3200, 700, 0.3); }
  pad() { this.tone('sawtooth', 130, 980, this.now, 0.35, 0.2); this.tone('sine', 260, 1960, this.now, 0.35, 0.16); }
  empty() { this.tone('square', 140, 110, this.now, 0.09, 0.08); }
  /** Jab, hook and uppercut whooshes drop in pitch and grow in weight. */
  swing(stage: number) { this.noise(this.now, 0.1 + stage * 0.03, 1900 - stage * 400, 600, 0.2 + stage * 0.05); }
  hit(stage: number) {
    const t = this.now;
    const base = [190, 150, 105][stage] ?? 150;
    this.tone('sine', base, 38, t, 0.15 + stage * 0.06, 0.8);
    this.noise(t, 0.07 + stage * 0.03, 2600 - stage * 500, 500, 0.5);
    if (stage === 2) this.tone('sawtooth', 70, 260, t, 0.16, 0.22);
  }
  parry() {
    const t = this.now;
    this.tone('sine', 1318, 1318, t, 0.5, 0.3);
    this.tone('sine', 1975, 1975, t + 0.03, 0.55, 0.22);
    this.tone('triangle', 2637, 2637, t + 0.06, 0.4, 0.12);
  }
  shatter() {
    const t = this.now;
    this.noise(t, 0.4, 5200, 260, 0.5);
    this.tone('sawtooth', 240, 30, t, 0.3, 0.26);
    for (let i = 0; i < 5; i++) this.tone('square', 900 + Math.random() * 2400, 500, t + i * 0.028, 0.07, 0.05);
  }
  shoot(vol = 1) { this.tone('sawtooth', 1300, 240, this.now, 0.15, 0.1 * vol); }
  laser() { this.tone('sawtooth', 720, 80, this.now, 0.3, 0.3); this.noise(this.now, 0.22, 3000, 400, 0.35); }
  tick(final: boolean) { this.tone('square', final ? 1046 : 523, final ? 1046 : 523, this.now, final ? 0.45 : 0.12, 0.14); }
  ui() { this.tone('triangle', 660, 990, this.now, 0.07, 0.12); }
  gameOver() {
    const t = this.now;
    this.tone('sawtooth', 330, 28, t, 1.5, 0.42);
    this.tone('sine', 110, 24, t, 1.7, 0.5);
    this.noise(t, 1.1, 3000, 90, 0.35, 'lowpass');
  }
}

export const audio = new SynthAudio();
