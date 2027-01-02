/** On-device daily and weekly scoreboard. Local time, Monday weeks, no server. */

export const HISTORY_WEEKS = 8;
export const SCOREBOARD_KEY = "bird-bug-hunt-scoreboard";

function pad(n) {
  return String(n).padStart(2, "0");
}

export function localDayKey(date = new Date()) {
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

export function startOfLocalDay(date = new Date()) {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate());
}

export function weekStartMonday(date = new Date()) {
  const day = startOfLocalDay(date);
  const weekday = day.getDay();
  const back = weekday === 0 ? 6 : weekday - 1;
  day.setDate(day.getDate() - back);
  return day;
}

export function weekKey(date = new Date()) {
  return localDayKey(weekStartMonday(date));
}

export function addLocalDays(date, days) {
  const next = startOfLocalDay(date);
  next.setDate(next.getDate() + days);
  return next;
}

export function emptyBoard() {
  return { days: {} };
}

export function emptyBirdStats() {
  return { catches: 0, bestSession: 0, sessions: 0, playSeconds: 0, birdId: "" };
}

function birdName(session) {
  return String(session?.profileName || "").trim() || "Bird";
}

export function pruneHistory(board, now = new Date(), weeks = HISTORY_WEEKS) {
  const cutoff = addLocalDays(weekStartMonday(now), -7 * weeks);
  const cutoffKey = localDayKey(cutoff);
  const days = {};
  for (const [key, value] of Object.entries(board.days || {})) {
    if (key >= cutoffKey) days[key] = value;
  }
  return { days };
}

export function applySession(board, session, now = new Date()) {
  if (!session || !(session.catches >= 1)) return pruneHistory(board, now);
  const when = session.endedAt ? new Date(session.endedAt) : now;
  const day = localDayKey(when);
  const name = birdName(session);
  const next = pruneHistory(
    {
      days: { ...(board.days || {}) },
    },
    now,
  );
  const dayEntry = { birds: { ...(next.days[day]?.birds || {}) } };
  const prev = { ...emptyBirdStats(), ...(dayEntry.birds[name] || {}) };
  dayEntry.birds[name] = {
    catches: prev.catches + session.catches,
    bestSession: Math.max(prev.bestSession, session.catches),
    sessions: prev.sessions + 1,
    playSeconds: prev.playSeconds + Math.max(0, Number(session.seconds) || 0),
    birdId: session.birdId || prev.birdId || "",
  };
  next.days[day] = dayEntry;
  return next;
}

function addBird(target, name, stats) {
  const prev = target[name] || emptyBirdStats();
  target[name] = {
    catches: prev.catches + (stats.catches || 0),
    bestSession: Math.max(prev.bestSession, stats.bestSession || 0),
    sessions: prev.sessions + (stats.sessions || 0),
    playSeconds: prev.playSeconds + (stats.playSeconds || 0),
    birdId: stats.birdId || prev.birdId || "",
  };
}

export function rankBirds(birds) {
  return Object.entries(birds || {})
    .map(([name, stats]) => ({ name, ...emptyBirdStats(), ...stats }))
    .sort((a, b) => b.catches - a.catches || b.bestSession - a.bestSession || a.name.localeCompare(b.name));
}

export function summarizeDay(board, date = new Date()) {
  const key = localDayKey(date);
  const birds = {};
  for (const [name, stats] of Object.entries(board.days?.[key]?.birds || {})) {
    addBird(birds, name, stats);
  }
  return { key, birds: rankBirds(birds) };
}

export function summarizeWeek(board, date = new Date()) {
  const start = weekStartMonday(date);
  const birds = {};
  const byDay = [];
  for (let i = 0; i < 7; i++) {
    const dayDate = addLocalDays(start, i);
    const key = localDayKey(dayDate);
    let catches = 0;
    for (const [name, stats] of Object.entries(board.days?.[key]?.birds || {})) {
      addBird(birds, name, stats);
      catches += stats.catches || 0;
    }
    byDay.push({ key, catches, label: ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"][i] });
  }
  return {
    key: localDayKey(start),
    birds: rankBirds(birds),
    byDay,
    totalCatches: byDay.reduce((sum, day) => sum + day.catches, 0),
  };
}

export function lastWeekComparison(board, date = new Date()) {
  const thisWeek = summarizeWeek(board, date);
  const lastWeek = summarizeWeek(board, addLocalDays(weekStartMonday(date), -7));
  return {
    thisWeek: thisWeek.totalCatches,
    lastWeek: lastWeek.totalCatches,
    delta: thisWeek.totalCatches - lastWeek.totalCatches,
  };
}

function readBoard() {
  try {
    const raw = localStorage.getItem(SCOREBOARD_KEY);
    const parsed = raw ? JSON.parse(raw) : emptyBoard();
    return parsed && typeof parsed === "object" ? { days: parsed.days || {} } : emptyBoard();
  } catch {
    return emptyBoard();
  }
}

function writeBoard(board) {
  localStorage.setItem(SCOREBOARD_KEY, JSON.stringify(board));
}

export function loadScoreboard(now = new Date()) {
  return pruneHistory(readBoard(), now);
}

export function recordScoreboardSession(session, now = new Date()) {
  const next = applySession(readBoard(), session, now);
  writeBoard(next);
  return next;
}
