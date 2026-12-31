/**
 * Soft, generated sound effects. No samples, no third-party recordings.
 * Levels stay low so the game does not startle a bird.
 */

export class GameAudio {
  constructor() {
    this.ctx = null;
    this.master = null;
    this.ambientGain = null;
    this.enabled = true;
    this.ambientOn = true;
    this.volume = 0.55;
    this.ambientNodes = [];
    this.lastRustle = 0;
  }

  async unlock() {
    if (!this.ctx) {
      const Ctx = window.AudioContext || window.webkitAudioContext;
      this.ctx = new Ctx();
      this.master = this.ctx.createGain();
      this.master.gain.value = this.enabled ? this.volume : 0;
      this.master.connect(this.ctx.destination);
      this.ambientGain = this.ctx.createGain();
      this.ambientGain.gain.value = this.ambientOn ? 0.18 : 0;
      this.ambientGain.connect(this.master);
    }
    if (this.ctx.state === "suspended") {
      await this.ctx.resume();
    }
  }

  setEnabled(on) {
    this.enabled = on;
    if (this.master) this.master.gain.value = on ? this.volume : 0;
  }

  setVolume(v) {
    this.volume = v;
    if (this.master && this.enabled) this.master.gain.value = v;
  }

  setAmbient(on) {
    this.ambientOn = on;
    if (this.ambientGain) this.ambientGain.gain.value = on ? 0.18 : 0;
    if (on) this.startAmbient();
    else this.stopAmbient();
  }

  env(gain, now, attack, hold, release, peak) {
    gain.gain.cancelScheduledValues(now);
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(peak, now + attack);
    gain.gain.exponentialRampToValueAtTime(peak * 0.7, now + attack + hold);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + attack + hold + release);
  }

  noiseBuffer(seconds = 0.4) {
    const length = Math.floor(this.ctx.sampleRate * seconds);
    const buffer = this.ctx.createBuffer(1, length, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i++) data[i] = Math.random() * 2 - 1;
    return buffer;
  }

  playNoise({ duration, filterFreq, peak, type = "bandpass" }) {
    if (!this.ctx || !this.enabled) return;
    const now = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer(duration + 0.05);
    const filter = this.ctx.createBiquadFilter();
    filter.type = type;
    filter.frequency.value = filterFreq;
    filter.Q.value = 0.8;
    const gain = this.ctx.createGain();
    this.env(gain, now, 0.01, duration * 0.3, duration * 0.7, peak);
    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.master);
    src.start(now);
    src.stop(now + duration + 0.05);
  }

  playTone({ freq, duration, peak, type = "sine", slide = 0 }) {
    if (!this.ctx || !this.enabled) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (slide) osc.frequency.exponentialRampToValueAtTime(Math.max(40, freq + slide), now + duration);
    const gain = this.ctx.createGain();
    this.env(gain, now, 0.012, duration * 0.25, duration * 0.7, peak);
    osc.connect(gain);
    gain.connect(this.master);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  rustle() {
    const now = performance.now();
    if (now - this.lastRustle < 180) return;
    this.lastRustle = now;
    this.playNoise({ duration: 0.12, filterFreq: 900, peak: 0.045 });
  }

  chirp() {
    this.playTone({ freq: 2400, duration: 0.07, peak: 0.035, type: "triangle", slide: -400 });
  }

  buzz() {
    this.playTone({ freq: 180, duration: 0.09, peak: 0.03, type: "sawtooth", slide: 20 });
  }

  flutter() {
    this.playNoise({ duration: 0.1, filterFreq: 1400, peak: 0.03, type: "highpass" });
  }

  crunch() {
    this.playNoise({ duration: 0.09, filterFreq: 1800, peak: 0.09, type: "highpass" });
    this.playTone({ freq: 220, duration: 0.08, peak: 0.04, type: "square", slide: -80 });
  }

  squish() {
    this.playNoise({ duration: 0.11, filterFreq: 500, peak: 0.08, type: "lowpass" });
    this.playTone({ freq: 140, duration: 0.1, peak: 0.035, type: "sine", slide: -40 });
  }

  pop() {
    this.playTone({ freq: 520, duration: 0.07, peak: 0.05, type: "sine", slide: -180 });
  }

  chime() {
    this.playTone({ freq: 660, duration: 0.22, peak: 0.04, type: "sine" });
    setTimeout(() => this.playTone({ freq: 880, duration: 0.26, peak: 0.03, type: "sine" }), 70);
  }

  catchSound(kind) {
    if (kind === "squish") this.squish();
    else if (kind === "pop") this.pop();
    else this.crunch();
  }

  bugSound(kind) {
    if (kind === "chirp") this.chirp();
    else if (kind === "buzz") this.buzz();
    else if (kind === "flutter") this.flutter();
    else this.rustle();
  }

  startAmbient() {
    if (!this.ctx || this.ambientNodes.length) return;
    const now = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer(2.5);
    src.loop = true;
    const filter = this.ctx.createBiquadFilter();
    filter.type = "lowpass";
    filter.frequency.value = 480;
    const gain = this.ctx.createGain();
    gain.gain.value = 0.35;
    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.ambientGain);
    src.start(now);
    this.ambientNodes.push(src, filter, gain);

    const lfo = this.ctx.createOscillator();
    lfo.frequency.value = 0.07;
    const lfoGain = this.ctx.createGain();
    lfoGain.gain.value = 80;
    lfo.connect(lfoGain);
    lfoGain.connect(filter.frequency);
    lfo.start(now);
    this.ambientNodes.push(lfo, lfoGain);
  }

  stopAmbient() {
    for (const node of this.ambientNodes) {
      try {
        node.stop?.();
        node.disconnect?.();
      } catch {
        /* already stopped */
      }
    }
    this.ambientNodes = [];
  }
}
