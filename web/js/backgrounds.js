import { BACKGROUNDS, PLAY_BACKGROUNDS } from "./presets.js";

export function playBackgroundIds() {
  return PLAY_BACKGROUNDS.filter((id) => BACKGROUNDS[id]);
}

export function pickPlayBackground(settings, lastId, random = Math.random) {
  if (settings?.highContrast) return "contrast";
  const locked = settings?.background;
  if (locked && locked !== "random" && BACKGROUNDS[locked]) return locked;

  const pool = playBackgroundIds();
  if (!pool.length) return "leaves";
  const choices = lastId ? pool.filter((id) => id !== lastId) : pool;
  const list = choices.length ? choices : pool;
  const index = Math.min(list.length - 1, Math.floor(random() * list.length));
  return list[index];
}
