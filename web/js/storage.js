import { DEFAULT_SETTINGS } from "./presets.js";

const SETTINGS_KEY = "bird-bug-hunt-settings";
const PROFILES_KEY = "bird-bug-hunt-profiles";
const STATS_KEY = "bird-bug-hunt-stats";
const SAFETY_KEY = "bird-bug-hunt-safety-dismissed";
const LAST_BG_KEY = "bird-bug-hunt-last-background";

function read(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch {
    return fallback;
  }
}

function write(key, value) {
  localStorage.setItem(key, JSON.stringify(value));
}

export function loadSettings() {
  return { ...DEFAULT_SETTINGS, ...read(SETTINGS_KEY, {}) };
}

export function hasNamedProfile() {
  const saved = read(SETTINGS_KEY, null);
  if (!saved || typeof saved !== "object") return false;
  return Boolean(String(saved.profileName || "").trim());
}

export function saveSettings(settings) {
  write(SETTINGS_KEY, settings);
}

export function loadProfiles() {
  return read(PROFILES_KEY, []);
}

export function saveProfiles(profiles) {
  write(PROFILES_KEY, profiles);
}

export function upsertProfile(name, settings) {
  const profiles = loadProfiles().filter((p) => p.name !== name);
  profiles.unshift({
    name,
    savedAt: Date.now(),
    settings: { ...settings, profileName: name },
  });
  saveProfiles(profiles.slice(0, 12));
  return profiles;
}

export function deleteProfile(name) {
  const profiles = loadProfiles().filter((p) => p.name !== name);
  saveProfiles(profiles);
  return profiles;
}

export function loadStats() {
  return read(STATS_KEY, {
    sessions: [],
    lifetimeTaps: 0,
    lifetimeCatches: 0,
  });
}

export function isSafetyDismissed() {
  return read(SAFETY_KEY, false) === true;
}

export function setSafetyDismissed(dismissed) {
  write(SAFETY_KEY, Boolean(dismissed));
}

export function loadLastBackground() {
  const value = read(LAST_BG_KEY, "");
  return typeof value === "string" ? value : "";
}

export function saveLastBackground(id) {
  write(LAST_BG_KEY, String(id || ""));
}

export function recordSession(session) {
  if (!session || !(session.catches >= 1)) return loadStats();
  const stats = loadStats();
  stats.sessions.unshift(session);
  stats.sessions = stats.sessions.slice(0, 30);
  stats.lifetimeTaps += session.taps;
  stats.lifetimeCatches += session.catches;
  write(STATS_KEY, stats);
  return stats;
}
