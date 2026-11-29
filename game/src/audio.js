// EMBER CLASH — synthesized sound.
// Every effect is built from WebAudio oscillators and filtered noise: no
// audio files, no network. The context is created lazily on the first user
// gesture (Enter / click) and the music loop is a tiny bass step sequencer.

const BASSLINE = [55, 0, 55, 65.41, 55, 0, 49, 58.27]; // A1 A1 C2 A1 A1 G1 A#1, 0 = rest
const STEP_FRAMES = 15; // 8th notes at ~120bpm

export class AudioSys {
  constructor() {
    this.ctx = null;
    this.master = null;
    this.muted = false;
    this.musicStep = 0;
    this.nextStepFrame = 0;
    this.noiseBuffer = null;
  }

  // Call from a user gesture. Safe to call repeatedly; safe in headless.
  ensure() {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') this.ctx.resume().catch(() => {});
      return;
    }
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      this.ctx = new AC();
      this.master = this.ctx.createGain();
      this.master.gain.value = this.muted ? 0 : 0.5;
      this.master.connect(this.ctx.destination);
      const len = this.ctx.sampleRate * 0.5;
      this.noiseBuffer = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
      const data = this.noiseBuffer.getChannelData(0);
      for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
    } catch (e) {
      this.ctx = null;
    }
  }

  setMuted(m) {
    this.muted = m;
    if (this.master) this.master.gain.value = m ? 0 : 0.5;
  }

  tone(freq, dur, type, gain, slideTo) {
    if (!this.ctx || this.muted) return;
    try {
      const t = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = type || 'sine';
      osc.frequency.setValueAtTime(freq, t);
      if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t + dur);
      g.gain.setValueAtTime(gain || 0.2, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + dur);
      osc.connect(g);
      g.connect(this.master);
      osc.start(t);
      osc.stop(t + dur + 0.02);
    } catch (e) { /* audio must never break the game */ }
  }

  noise(dur, filterFreq, gain, type) {
    if (!this.ctx || this.muted || !this.noiseBuffer) return;
    try {
      const t = this.ctx.currentTime;
      const src = this.ctx.createBufferSource();
      src.buffer = this.noiseBuffer;
      src.loop = true;
      const filter = this.ctx.createBiquadFilter();
      filter.type = type || 'bandpass';
      filter.frequency.value = filterFreq || 1200;
      filter.Q.value = 0.9;
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(gain || 0.25, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + dur);
      src.connect(filter);
      filter.connect(g);
      g.connect(this.master);
      src.start(t);
      src.stop(t + dur + 0.02);
    } catch (e) { /* audio must never break the game */ }
  }

  punch() { this.noise(0.12, 300, 0.5, 'lowpass'); this.tone(120, 0.14, 'sine', 0.5, 45); }
  whoosh() { this.noise(0.16, 1800, 0.16, 'bandpass'); }
  block() { this.tone(880, 0.08, 'square', 0.12); this.tone(1320, 0.1, 'square', 0.08); }
  jump() { this.tone(280, 0.12, 'sine', 0.1, 520); }
  shoot() { this.tone(640, 0.2, 'sawtooth', 0.14, 180); this.noise(0.18, 2400, 0.1); }
  bell() { this.tone(1174, 0.5, 'sine', 0.22); this.tone(1760, 0.4, 'sine', 0.12); }
  ko() {
    this.tone(392, 0.7, 'sawtooth', 0.2, 98);
    this.tone(196, 0.9, 'sawtooth', 0.16, 49);
    this.noise(0.5, 200, 0.4, 'lowpass');
  }

  // Bass-line step sequencer, driven from the game loop. Quiet on purpose.
  update(frame, phase) {
    if (!this.ctx || this.muted) return;
    if (phase !== 'fight' && phase !== 'menu') return;
    if (frame < this.nextStepFrame) return;
    this.nextStepFrame = frame + STEP_FRAMES;
    const freq = BASSLINE[this.musicStep % BASSLINE.length];
    this.musicStep++;
    if (freq > 0) this.tone(freq, 0.22, 'triangle', 0.09);
    // Soft hat tick on the off-beats.
    if (this.musicStep % 2 === 0) this.noise(0.03, 6000, 0.03, 'highpass');
  }
}
