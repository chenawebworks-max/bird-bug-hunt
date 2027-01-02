/** Peck hit areas. Visuals stay the same; only scoring geometry changes. */

export const HIT_SPRITE_SCALE = 1.9;
export const MIN_HIT_DIAMETER = 64;
export const UPWARD_EXTEND = 0.42;

export function spriteSize(bug, settings) {
  return bug.def.size * settings.size;
}

export function hitShape(bug, settings) {
  const sprite = spriteSize(bug, settings);
  const diameter = Math.max(MIN_HIT_DIAMETER, sprite * HIT_SPRITE_SCALE);
  const rx = diameter / 2;
  return {
    sprite,
    diameter,
    rx,
    ryUp: rx * (1 + UPWARD_EXTEND),
    ryDown: rx,
  };
}

export function pointInHitArea(x, y, bug, settings) {
  const { rx, ryUp, ryDown } = hitShape(bug, settings);
  const dx = x - bug.x;
  const dy = y - bug.y;
  const ry = dy < 0 ? ryUp : ryDown;
  if (rx <= 0 || ry <= 0) return false;
  return (dx * dx) / (rx * rx) + (dy * dy) / (ry * ry) <= 1;
}

export function pickHitBug(bugs, x, y, settings) {
  let best = null;
  let bestDist = Infinity;
  for (const bug of bugs) {
    if (!bug.alive) continue;
    if (!pointInHitArea(x, y, bug, settings)) continue;
    const dist = Math.hypot(x - bug.x, y - bug.y);
    if (dist < bestDist) {
      best = bug;
      bestDist = dist;
    }
  }
  return best;
}
