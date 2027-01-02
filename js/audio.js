/**
 * Soft, generated sound effects. No samples, no third-party recordings.
 * Score sounds stay short, mid-pitched, and quiet so they do not startle a bird.
 */

export const SCORE_SOUND = {
  variants: ["whistle", "pop", "crunch"],
  maxFreq: 980,
  minAttack: 0.026,
  maxPeak: 0.034,
  maxDuration: 0.22,
};

export class GameAudio {
  constructor() {
    this.ctx = null;
    this.master = null;
    this.ambientGain = null;
    this.enabled = true;
    this.ambientOn = true;
    this.volume = 0.5;
    this.ambientNodes = [];
    this.lastRustle = 0;
    this.lastScoreVariant = "";
    this.lastScoreSpec = null;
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

  playNoise({ duration, filterFreq, peak, type = "bandpass", attack = 0.02 }) {
    if (!this.ctx || !this.enabled) return;
    const now = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer(duration + 0.05);
    const filter = this.ctx.createBiquadFilter();
    filter.type = type;
    filter.frequency.value = filterFreq;
    filter.Q.value = 0.7;
    const gain = this.ctx.createGain();
    this.env(gain, now, attack, duration * 0.28, duration * 0.7, peak);
    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.master);
    src.start(now);
    src.stop(now + duration + 0.05);
  }

  playTone({ freq, duration, peak, type = "sine", slide = 0, attack = 0.028, delay = 0 }) {
    if (!this.ctx || !this.enabled) return;
    const now = this.ctx.currentTime + delay;
    const osc = this.ctx.createOscillator();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (slide) osc.frequency.exponentialRampToValueAtTime(Math.max(40, freq + slide), now + duration);
    const gain = this.ctx.createGain();
    this.env(gain, now, attack, duration * 0.22, duration * 0.72, peak);
    osc.connect(gain);
    gain.connect(this.master);
    osc.start(now);
    osc.stop(now + duration + 0.03);
  }

  rustle() {
    const now = performance.now();
    if (now - this.lastRustle < 180) return;
    this.lastRustle = now;
    this.playNoise({ duration: 0.12, filterFreq: 900, peak: 0.04, attack: 0.016 });
  }

  chirp() {
    this.playTone({ freq: 980, duration: 0.07, peak: 0.022, type: "sine", slide: -80, attack: 0.018 });
  }

  buzz() {
    this.playTone({ freq: 180, duration: 0.09, peak: 0.024, type: "sine", slide: 12, attack: 0.02 });
  }

  flutter() {
    this.playNoise({ duration: 0.1, filterFreq: 900, peak: 0.022, type: "bandpass", attack: 0.018 });
  }

  nextScoreVariant() {
    const variants = SCORE_SOUND.variants;
    let variant = variants[Math.floor(Math.random() * variants.length)];
    if (variant === this.lastScoreVariant) {
      variant = variants[(variants.indexOf(variant) + 1 + Math.floor(Math.random() * 2)) % variants.length];
    }
    this.lastScoreVariant = variant;
    return variant;
  }

  scoreSpec(variant = this.nextScoreVariant(), pitch = 0.94 + Math.random() * 0.12) {
    if (variant === "whistle") {
      return {
        variant,
        pitch,
        notes: [
          { freq: 520 * pitch, duration: 0.08, peak: 0.028, delay: 0 },
          { freq: 660 * pitch, duration: 0.1, peak: 0.024, delay: 0.07 },
        ],
      };
    }
    if (variant === "pop") {
      return {
        variant,
        pitch,
        notes: [{ freq: 340 * pitch, duration: 0.09, peak: 0.03, delay: 0, slide: -36 }],
      };
    }
    return {
      variant: "crunch",
      pitch,
      noise: { duration: 0.08, filterFreq: 760 * pitch, peak: 0.03 },
      notes: [{ freq: 230 * pitch, duration: 0.07, peak: 0.016, delay: 0 }],
    };
  }

  softWhistle(spec) {
    for (const note of spec.notes) {
      this.playTone({
        freq: note.freq,
        duration: note.duration,
        peak: note.peak,
        type: "sine",
        attack: 0.03,
        delay: note.delay,
      });
    }
  }

  softPop(spec) {
    const note = spec.notes[0];
    this.playTone({
      freq: note.freq,
      duration: note.duration,
      peak: note.peak,
      type: "sine",
      slide: note.slide || 0,
      attack: 0.028,
    });
  }

  softCrunch(spec) {
    this.playNoise({
      duration: spec.noise.duration,
      filterFreq: spec.noise.filterFreq,
      peak: spec.noise.peak,
      type: "bandpass",
      attack: 0.026,
    });
    const note = spec.notes[0];
    this.playTone({
      freq: note.freq,
      duration: note.duration,
      peak: note.peak,
      type: "sine",
      attack: 0.026,
    });
  }

  scoreSound() {
    const spec = this.scoreSpec();
    this.lastScoreSpec = spec;
    if (spec.variant === "whistle") this.softWhistle(spec);
    else if (spec.variant === "pop") this.softPop(spec);
    else this.softCrunch(spec);
    return spec;
  }

  catchSound() {
    return this.scoreSound();
  }

  chime() {
    this.playTone({ freq: 494, duration: 0.16, peak: 0.024, type: "sine", attack: 0.034 });
    this.playTone({ freq: 622, duration: 0.18, peak: 0.02, type: "sine", attack: 0.034, delay: 0.09 });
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
