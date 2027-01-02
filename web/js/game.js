import { BACKGROUNDS } from "./presets.js";
import { pickPlayBackground } from "./backgrounds.js";
import { loadLastBackground, saveLastBackground } from "./storage.js";
import { BugField } from "./bugs.js";

const LONG_PRESS_MS = 3000;
const LONG_PRESS_SLOP = 28;

export class Game {
  constructor({ canvas, audio, onPauseRequest, onSessionEnd }) {
    this.canvas = canvas;
    this.ctx = canvas.getContext("2d", { alpha: false });
    this.audio = audio;
    this.onPauseRequest = onPauseRequest;
    this.onSessionEnd = onSessionEnd;
    this.field = new BugField();
    this.settings = null;
    this.running = false;
    this.paused = false;
    this.score = 0;
    this.taps = 0;
    this.catches = 0;
    this.startedAt = 0;
    this.lastTs = 0;
    this.bg = null;
    this.backgroundId = "leaves";
    this.pointers = new Map();
    this.hold = null;
    this.raf = 0;
    this.sessionTimer = 0;
    this.dpr = 1;
    this.width = 0;
    this.height = 0;

    this.loop = this.loop.bind(this);
    this.onPointerDown = this.onPointerDown.bind(this);
    this.onPointerMove = this.onPointerMove.bind(this);
    this.onPointerUp = this.onPointerUp.bind(this);
    this.onContextMenu = this.onContextMenu.bind(this);
    this.resize = this.resize.bind(this);
  }

  async prepare() {
    await this.field.loadSprites();
  }

  async start(settings) {
    this.settings = { ...settings };
    this.score = 0;
    this.taps = 0;
    this.catches = 0;
    this.startedAt = Date.now();
    this.paused = false;
    this.running = true;
    this.sessionTimer = (settings.sessionMinutes || 0) * 60;
    await this.loadBackground();
    this.resize();
    this.field.reset(this.settings, this.width, this.height);
    this.bind();
    this.audio.setEnabled(settings.soundOn);
    this.audio.setVolume(settings.volume);
    this.audio.setAmbient(settings.soundOn && settings.ambientOn);
    window.BirdHuntNative?.setKeepScreenOn?.(true);
    window.BirdHuntNative?.setImmersive?.(true);
    this.lastTs = performance.now();
    cancelAnimationFrame(this.raf);
    this.raf = requestAnimationFrame(this.loop);
  }

  stop() {
    this.running = false;
    cancelAnimationFrame(this.raf);
    this.unbind();
    this.audio.stopAmbient();
    window.BirdHuntNative?.setKeepScreenOn?.(false);
    window.BirdHuntNative?.setImmersive?.(false);
    const elapsed = Math.round((Date.now() - this.startedAt) / 1000);
    return {
      taps: this.taps,
      catches: this.catches,
      score: this.score,
      seconds: elapsed,
      birdId: this.settings?.birdId,
      profileName: this.settings?.profileName || "",
      backgroundId: this.backgroundId,
      endedAt: Date.now(),
    };
  }

  pause() {
    this.paused = true;
  }

  resume() {
    this.paused = false;
    this.lastTs = performance.now();
  }

  async loadBackground() {
    const key = pickPlayBackground(this.settings, loadLastBackground());
    this.backgroundId = key;
    if (key !== "contrast") saveLastBackground(key);
    const def = BACKGROUNDS[key] || BACKGROUNDS.leaves;
    this.bg = await new Promise((resolve) => {
      const img = new Image();
      img.onload = () => resolve(img);
      img.onerror = () => resolve(null);
      img.src = def.file;
    });
  }

  resize() {
    this.dpr = Math.min(window.devicePixelRatio || 1, 2.5);
    this.width = window.innerWidth;
    this.height = window.innerHeight;
    this.canvas.width = Math.floor(this.width * this.dpr);
    this.canvas.height = Math.floor(this.height * this.dpr);
    this.canvas.style.width = `${this.width}px`;
    this.canvas.style.height = `${this.height}px`;
    this.ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
  }

  bind() {
    window.addEventListener("resize", this.resize);
    this.canvas.addEventListener("pointerdown", this.onPointerDown);
    this.canvas.addEventListener("pointermove", this.onPointerMove);
    this.canvas.addEventListener("pointerup", this.onPointerUp);
    this.canvas.addEventListener("pointercancel", this.onPointerUp);
    this.canvas.addEventListener("contextmenu", this.onContextMenu);
  }

  unbind() {
    window.removeEventListener("resize", this.resize);
    this.canvas.removeEventListener("pointerdown", this.onPointerDown);
    this.canvas.removeEventListener("pointermove", this.onPointerMove);
    this.canvas.removeEventListener("pointerup", this.onPointerUp);
    this.canvas.removeEventListener("pointercancel", this.onPointerUp);
    this.canvas.removeEventListener("contextmenu", this.onContextMenu);
  }

  onPointerDown(ev) {
    if (!this.running || this.paused) return;
    ev.preventDefault();
    this.canvas.setPointerCapture?.(ev.pointerId);
    const x = ev.clientX;
    const y = ev.clientY;
    this.pointers.set(ev.pointerId, { x, y, t: performance.now() });

    if (this.pointers.size === 1) {
      this.hold = { id: ev.pointerId, x, y, start: performance.now() };
    } else {
      this.hold = null;
    }

    this.taps += 1;
    const bug = this.field.hitTest(x, y, this.settings);
    if (bug) {
      const points = this.field.catchBug(bug);
      this.score += points;
      this.catches += 1;
      this.audio.catchSound(bug.def.catchSound);
      if (this.catches % 8 === 0) this.audio.chime();
      if (this.settings.vibration) {
        if (window.BirdHuntNative?.vibrate) window.BirdHuntNative.vibrate(18);
        else navigator.vibrate?.(18);
      }
    }
  }

  onPointerMove(ev) {
    if (!this.hold || ev.pointerId !== this.hold.id) return;
    const dx = ev.clientX - this.hold.x;
    const dy = ev.clientY - this.hold.y;
    if (Math.hypot(dx, dy) > LONG_PRESS_SLOP) this.hold = null;
  }

  onPointerUp(ev) {
    this.pointers.delete(ev.pointerId);
    if (this.hold && ev.pointerId === this.hold.id) this.hold = null;
  }

  onContextMenu(ev) {
    ev.preventDefault();
  }

  loop(ts) {
    if (!this.running) return;
    const dt = Math.min(0.033, (ts - this.lastTs) / 1000 || 0.016);
    this.lastTs = ts;

    if (!this.paused) {
      if (this.sessionTimer > 0) {
        this.sessionTimer -= dt;
        if (this.sessionTimer <= 0) {
          this.audio.chime();
          this.onSessionEnd?.();
        }
      }
      this.field.update(dt, this.settings, this.width, this.height, (kind) => {
        if (this.settings.soundOn) this.audio.bugSound(kind);
      });
    }

    if (this.hold && !this.paused) {
      const held = performance.now() - this.hold.start;
      if (held >= LONG_PRESS_MS) {
        this.hold = null;
        this.onPauseRequest?.();
      }
    }

    this.draw();
    this.raf = requestAnimationFrame(this.loop);
  }

  draw() {
    const ctx = this.ctx;
    ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    if (this.bg) {
      const scale = Math.max(this.width / this.bg.width, this.height / this.bg.height);
      const w = this.bg.width * scale;
      const h = this.bg.height * scale;
      ctx.drawImage(this.bg, (this.width - w) / 2, (this.height - h) / 2, w, h);
    } else {
      ctx.fillStyle = "#2c3a22";
      ctx.fillRect(0, 0, this.width, this.height);
    }

    if (this.settings.highContrast) {
      ctx.fillStyle = "rgba(255,255,255,0.08)";
      ctx.fillRect(0, 0, this.width, this.height);
    } else {
      ctx.fillStyle = "rgba(8, 12, 6, 0.2)";
      ctx.fillRect(0, 0, this.width, this.height);
    }

    this.field.draw(ctx, this.settings);
    this.drawHud();
    this.drawHoldRing();
  }

  drawHud() {
    const ctx = this.ctx;
    ctx.save();
    ctx.font = "700 42px Georgia, serif";
    ctx.textAlign = "left";
    ctx.lineWidth = 6;
    ctx.strokeStyle = "rgba(12,8,4,0.55)";
    ctx.fillStyle = "#fff6d8";
    const label = String(this.score);
    ctx.strokeText(label, 22, 58);
    ctx.fillText(label, 22, 58);
    ctx.restore();
  }

  drawHoldRing() {
    if (!this.hold) return;
    const held = performance.now() - this.hold.start;
    const t = Math.min(1, held / LONG_PRESS_MS);
    const ctx = this.ctx;
    ctx.save();
    ctx.translate(this.hold.x, this.hold.y);
    ctx.lineWidth = 8;
    ctx.strokeStyle = "rgba(255,255,255,0.25)";
    ctx.beginPath();
    ctx.arc(0, 0, 42, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = "#f3d27a";
    ctx.beginPath();
    ctx.arc(0, 0, 42, -Math.PI / 2, -Math.PI / 2 + t * Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }
}
