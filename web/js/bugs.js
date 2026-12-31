import { BUGS } from "./presets.js";

const TAU = Math.PI * 2;

function rand(min, max) {
  return min + Math.random() * (max - min);
}

function clamp(v, a, b) {
  return Math.max(a, Math.min(b, v));
}

function lerpAngle(a, b, t) {
  let d = ((b - a + Math.PI) % TAU) - Math.PI;
  if (d < -Math.PI) d += TAU;
  return a + d * t;
}

export class BugField {
  constructor() {
    this.bugs = [];
    this.sprites = new Map();
    this.particles = [];
    this.floaters = [];
  }

  async loadSprites() {
    const jobs = Object.values(BUGS).map(
      (def) =>
        new Promise((resolve) => {
          const img = new Image();
          img.onload = () => {
            this.sprites.set(def.id, img);
            resolve();
          };
          img.onerror = () => resolve();
          img.src = def.sprite;
        }),
    );
    await Promise.all(jobs);
  }

  reset(settings, width, height) {
    this.bugs = [];
    this.particles = [];
    this.floaters = [];
    for (let i = 0; i < settings.count; i++) {
      this.spawn(settings, width, height, true);
    }
  }

  spawn(settings, width, height, anywhere = false) {
    const pool = settings.bugs.filter((id) => BUGS[id]);
    if (!pool.length) return;
    const id = pool[Math.floor(Math.random() * pool.length)];
    const def = BUGS[id];
    const margin = 40;
    const x = anywhere ? rand(margin, width - margin) : Math.random() < 0.5 ? -20 : width + 20;
    const y = anywhere ? rand(margin, height - margin) : rand(margin, height - margin);
    const heading = rand(0, TAU);
    this.bugs.push({
      id,
      def,
      x,
      y,
      vx: Math.cos(heading),
      vy: Math.sin(heading),
      heading,
      desired: heading,
      speedJitter: rand(0.82, 1.18),
      phase: rand(0, TAU),
      pause: rand(0.2, 1.4),
      think: rand(0.4, 1.6),
      hop: 0,
      alive: true,
      dying: 0,
      scale: 1,
      wobble: rand(0.8, 1.3),
    });
  }

  update(dt, settings, width, height, onAmbient) {
    const speedMul = settings.speed;
    for (const bug of this.bugs) {
      if (!bug.alive) {
        bug.dying += dt;
        bug.scale = Math.max(0, 1 - bug.dying * 3.2);
        continue;
      }

      bug.phase += dt * (bug.def.motion === "fly" || bug.def.motion === "flutter" ? 14 : 8) * bug.wobble;
      bug.think -= dt;
      bug.pause -= dt;

      if (bug.think <= 0) {
        bug.think = rand(0.5, 1.8);
        if (Math.random() < 0.38) {
          bug.pause = rand(0.25, 1.1);
        } else {
          bug.desired += rand(-1.3, 1.3);
        }
        if (Math.random() < 0.18) onAmbient?.(bug.def.sound);
      }

      const margin = 36;
      if (bug.x < margin) bug.desired = 0;
      if (bug.x > width - margin) bug.desired = Math.PI;
      if (bug.y < margin) bug.desired = Math.PI / 2;
      if (bug.y > height - margin) bug.desired = -Math.PI / 2;

      bug.heading = lerpAngle(bug.heading, bug.desired, 1 - Math.pow(0.001, dt));

      let speed = bug.def.speed * speedMul * bug.speedJitter;
      if (bug.pause > 0) speed *= 0.08;

      if (bug.def.motion === "hop" || bug.def.motion === "dart") {
        bug.hop -= dt;
        if (bug.hop <= 0 && bug.pause <= 0) {
          bug.hop = bug.def.motion === "dart" ? rand(0.18, 0.4) : rand(0.28, 0.55);
          speed *= 2.4;
        } else if (bug.hop > 0) {
          speed *= 1.8;
        } else {
          speed *= 0.25;
        }
      }

      if (bug.def.motion === "inch") {
        const wave = (Math.sin(bug.phase) + 1) * 0.5;
        speed *= 0.25 + wave * 1.1;
      }
      if (bug.def.motion === "worm") {
        speed *= 0.55 + 0.45 * Math.sin(bug.phase * 0.7);
      }
      if (bug.def.motion === "fly" || bug.def.motion === "flutter") {
        bug.desired += Math.sin(bug.phase * 0.35) * 0.8 * dt;
        speed *= 0.85 + 0.25 * Math.sin(bug.phase);
      }

      bug.vx = Math.cos(bug.heading);
      bug.vy = Math.sin(bug.heading);
      bug.x = clamp(bug.x + bug.vx * speed * dt, -30, width + 30);
      bug.y = clamp(bug.y + bug.vy * speed * dt, -30, height + 30);
    }

    this.bugs = this.bugs.filter((b) => b.alive || b.dying < 0.35);
    while (this.bugs.filter((b) => b.alive).length < settings.count) {
      this.spawn(settings, width, height, false);
    }

    for (const p of this.particles) {
      p.life -= dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vy += 40 * dt;
    }
    this.particles = this.particles.filter((p) => p.life > 0);

    for (const f of this.floaters) {
      f.life -= dt;
      f.y -= 28 * dt;
    }
    this.floaters = this.floaters.filter((f) => f.life > 0);
  }

  hitTest(x, y, settings) {
    let best = null;
    let bestDist = Infinity;
    for (const bug of this.bugs) {
      if (!bug.alive) continue;
      const radius = (bug.def.size * settings.size * settings.hitScale) / 2;
      const dx = x - bug.x;
      const dy = y - bug.y;
      const d = Math.hypot(dx, dy);
      if (d <= radius && d < bestDist) {
        best = bug;
        bestDist = d;
      }
    }
    return best;
  }

  catchBug(bug) {
    if (!bug.alive) return 0;
    bug.alive = false;
    bug.dying = 0;
    const colors = ["#c4a574", "#6b8f3a", "#8a5a32", "#d9c27a", "#3d2a1c"];
    for (let i = 0; i < 14; i++) {
      const a = rand(0, TAU);
      const s = rand(30, 140);
      this.particles.push({
        x: bug.x,
        y: bug.y,
        vx: Math.cos(a) * s,
        vy: Math.sin(a) * s,
        life: rand(0.25, 0.5),
        max: 0.5,
        size: rand(2, 5),
        color: colors[i % colors.length],
      });
    }
    this.floaters.push({
      x: bug.x,
      y: bug.y - 10,
      text: `+${bug.def.points}`,
      life: 0.8,
    });
    return bug.def.points;
  }

  draw(ctx, settings) {
    for (const bug of this.bugs) {
      this.drawBug(ctx, bug, settings);
    }
    for (const p of this.particles) {
      ctx.globalAlpha = Math.max(0, p.life / p.max);
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size, 0, TAU);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
    ctx.font = "700 28px Georgia, serif";
    ctx.textAlign = "center";
    for (const f of this.floaters) {
      ctx.globalAlpha = Math.max(0, f.life / 0.8);
      ctx.fillStyle = "#fff8dc";
      ctx.strokeStyle = "rgba(20,12,4,0.55)";
      ctx.lineWidth = 4;
      ctx.strokeText(f.text, f.x, f.y);
      ctx.fillText(f.text, f.x, f.y);
    }
    ctx.globalAlpha = 1;
  }

  drawBug(ctx, bug, settings) {
    const img = this.sprites.get(bug.id);
    const size = bug.def.size * settings.size;
    const motion = bug.def.motion;
    let sx = 1;
    let sy = 1;
    let extraRot = 0;
    let bob = 0;

    if (motion === "crawl" || motion === "scurry") {
      sx = 1 + Math.sin(bug.phase) * 0.04;
      sy = 1 - Math.sin(bug.phase) * 0.03;
      bob = Math.sin(bug.phase * 2) * 1.2;
    } else if (motion === "wiggle" || motion === "worm") {
      extraRot = Math.sin(bug.phase) * 0.18;
      sx = 1 + Math.sin(bug.phase * 1.4) * 0.08;
    } else if (motion === "inch") {
      sy = 1 + Math.sin(bug.phase) * 0.12;
      sx = 1 - Math.sin(bug.phase) * 0.08;
    } else if (motion === "hop" || motion === "dart") {
      bob = bug.hop > 0 ? -6 : 0;
      sy = bug.hop > 0 ? 1.06 : 0.96;
    } else if (motion === "flutter" || motion === "fly") {
      sx = 1 + Math.sin(bug.phase) * 0.12;
      bob = Math.sin(bug.phase * 0.7) * 5;
    }

    ctx.save();
    ctx.translate(bug.x, bug.y + bob);
    ctx.rotate(bug.heading + Math.PI / 2 + extraRot);
    ctx.scale(bug.scale * sx, bug.scale * sy);
    ctx.globalAlpha = bug.alive ? 1 : Math.max(0, 1 - bug.dying * 3);

    ctx.fillStyle = "rgba(0,0,0,0.28)";
    ctx.beginPath();
    ctx.ellipse(3, 6, size * 0.32, size * 0.18, 0, 0, TAU);
    ctx.fill();

    if (settings.highContrast || settings.colorblind) {
      ctx.strokeStyle = settings.colorblind ? "#ffe566" : "#ffffff";
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.ellipse(0, 0, size * 0.42, size * 0.42, 0, 0, TAU);
      ctx.stroke();
    }

    if (img) {
      const aspect = img.width / img.height;
      // Scale by the longer side, then keep thin larvae wide enough to see.
      let dw = size;
      let dh = size;
      if (aspect > 1) dh = size / aspect;
      else dw = size * aspect;
      const minSide = size * 0.42;
      if (dw < minSide) {
        const grow = minSide / dw;
        dw *= grow;
        dh *= grow;
      }
      if (dh < minSide) {
        const grow = minSide / dh;
        dw *= grow;
        dh *= grow;
      }
      ctx.drawImage(img, -dw / 2, -dh / 2, dw, dh);
    } else {
      ctx.fillStyle = "#6b4226";
      ctx.beginPath();
      ctx.ellipse(0, 0, size * 0.28, size * 0.4, 0, 0, TAU);
      ctx.fill();
    }
    ctx.restore();
  }
}
