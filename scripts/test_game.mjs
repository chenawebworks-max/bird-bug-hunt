import assert from "node:assert/strict";
import { pathToFileURL } from "node:url";
import path from "node:path";

const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), "..");
const load = (rel) => import(pathToFileURL(path.join(root, rel)).href);

const { hitShape, pointInHitArea, pickHitBug, HIT_SPRITE_SCALE, MIN_HIT_DIAMETER } = await load("web/js/hit.js");
const { isNewer } = await load("web/js/update.js");
const { pickPlayBackground, playBackgroundIds } = await load("web/js/backgrounds.js");
const { SCORE_SOUND } = await load("web/js/audio.js");
const {
  localDayKey,
  weekStartMonday,
  weekKey,
  applySession,
  summarizeDay,
  summarizeWeek,
  lastWeekComparison,
  pruneHistory,
  HISTORY_WEEKS,
} = await load("web/js/scoreboard.js");

function bug(id, x, y, size = 100) {
  return { id, x, y, alive: true, def: { size } };
}

// --- hit testing ---
{
  const settings = { size: 1 };
  const target = bug("mealworm", 200, 200, 100);
  const shape = hitShape(target, settings);
  assert.equal(shape.diameter, Math.max(MIN_HIT_DIAMETER, 100 * HIT_SPRITE_SCALE));
  assert.ok(shape.diameter >= 175 && shape.diameter <= 200);
  assert.ok(shape.ryUp > shape.ryDown, "hit area should reach farther above the bug");

  assert.equal(pointInHitArea(200, 200, target, settings), true);
  assert.equal(pointInHitArea(200, 200 - shape.ryUp + 1, target, settings), true, "peck just above the sprite should score");
  assert.equal(pointInHitArea(200, 200 - shape.ryUp - 4, target, settings), false, "far above should miss");
  assert.equal(pointInHitArea(200, 200 + shape.ryDown + 4, target, settings), false, "far below should miss");

  const tiny = bug("aphid", 50, 50, 20);
  const tinyShape = hitShape(tiny, { size: 0.7 });
  assert.ok(tinyShape.diameter >= MIN_HIT_DIAMETER);

  const left = bug("a", 100, 100, 100);
  const right = bug("b", 150, 100, 100);
  const winner = pickHitBug([left, right], 140, 100, settings);
  assert.equal(winner.id, "b", "overlapping hits award the nearest bug");
}

// --- backgrounds ---
{
  const ids = playBackgroundIds();
  assert.deepEqual(ids, ["leaves", "forest", "bark", "meadow", "dirt", "moss"]);
  assert.equal(pickPlayBackground({ background: "moss" }, "leaves"), "moss");
  assert.equal(pickPlayBackground({ background: "random", highContrast: true }, "leaves"), "contrast");

  const first = pickPlayBackground({ background: "random" }, "", () => 0);
  assert.equal(first, "leaves");
  const next = pickPlayBackground({ background: "random" }, "leaves", () => 0);
  assert.notEqual(next, "leaves", "random should not repeat the previous background");
  assert.ok(ids.includes(next));
}

// --- score sounds ---
{
  assert.ok(SCORE_SOUND.variants.length >= 3);
  assert.ok(SCORE_SOUND.maxFreq <= 1000);
  assert.ok(SCORE_SOUND.minAttack >= 0.02);
  assert.ok(SCORE_SOUND.maxPeak <= 0.04);
}

// --- scoreboard day and week rollover ---
{
  const sundayNight = new Date(2027, 0, 3, 23, 59, 0);
  const mondayMorning = new Date(2027, 0, 4, 0, 0, 0);
  assert.equal(localDayKey(sundayNight), "2027-01-03");
  assert.equal(localDayKey(mondayMorning), "2027-01-04");
  assert.equal(weekKey(sundayNight), "2026-12-28", "Sunday belongs to the week that started Monday");
  assert.equal(weekKey(mondayMorning), "2027-01-04", "Monday starts a new week");
  assert.equal(localDayKey(weekStartMonday(new Date(2027, 0, 6, 15, 0, 0))), "2027-01-04");

  let board = { days: {} };
  board = applySession(
    board,
    { profileName: "Pip", birdId: "gcc", catches: 4, seconds: 40, endedAt: sundayNight.getTime() },
    sundayNight,
  );
  board = applySession(
    board,
    { profileName: "Nori", birdId: "budgie", catches: 7, seconds: 55, endedAt: sundayNight.getTime() },
    sundayNight,
  );
  board = applySession(
    board,
    { profileName: "Pip", birdId: "gcc", catches: 0, seconds: 12, endedAt: sundayNight.getTime() },
    sundayNight,
  );
  assert.equal(summarizeDay(board, sundayNight).birds.length, 2);
  assert.equal(summarizeDay(board, sundayNight).birds[0].name, "Nori");
  assert.equal(summarizeDay(board, mondayMorning).birds.length, 0, "today resets after local midnight");

  const sundayWeek = summarizeWeek(board, sundayNight);
  assert.equal(sundayWeek.totalCatches, 11);
  const mondayWeek = summarizeWeek(board, mondayMorning);
  assert.equal(mondayWeek.totalCatches, 0, "weekly totals reset on Monday");

  board = applySession(
    board,
    { profileName: "Pip", birdId: "gcc", catches: 3, seconds: 20, endedAt: mondayMorning.getTime() },
    mondayMorning,
  );
  const pipDay = summarizeDay(board, mondayMorning).birds[0];
  assert.equal(pipDay.catches, 3);
  assert.equal(pipDay.bestSession, 3);
  assert.equal(pipDay.sessions, 1);
  assert.equal(pipDay.playSeconds, 20);

  const compare = lastWeekComparison(board, mondayMorning);
  assert.equal(compare.lastWeek, 11);
  assert.equal(compare.thisWeek, 3);

  const old = new Date(2026, 9, 5, 12, 0, 0);
  board = applySession(
    board,
    { profileName: "Pip", birdId: "gcc", catches: 9, seconds: 30, endedAt: old.getTime() },
    mondayMorning,
  );
  const pruned = pruneHistory(board, mondayMorning, HISTORY_WEEKS);
  assert.equal(pruned.days[localDayKey(old)], undefined, "history older than 8 weeks is dropped");
  assert.ok(HISTORY_WEEKS >= 8);
}

assert.equal(isNewer("1.1.2", "1.1.0"), true, "1.1.0 should see 1.1.2 as newer");
assert.equal(isNewer("1.1.2", "1.1.1"), true, "1.1.1 should see 1.1.2 as newer");
assert.equal(isNewer("1.1.1", "1.1.2"), false);
assert.equal(isNewer("1.1.2", "1.1.2"), false);

console.log("All game logic tests passed.");
