import { BIRDS, BUGS, BACKGROUNDS, birdById, settingsFromBird, APP_VERSION } from "./presets.js";
import {
  loadSettings,
  saveSettings,
  hasNamedProfile,
  loadProfiles,
  upsertProfile,
  deleteProfile,
  loadStats,
  recordSession,
} from "./storage.js";
import { GameAudio } from "./audio.js";
import { Game } from "./game.js";
import { checkForUpdate, startNativeInstall } from "./update.js";

const audio = new GameAudio();
const canvas = document.getElementById("game-canvas");
let settings = loadSettings();
let pendingUpdate = null;
let setupBirdId = settings.birdId || "gcc";

const game = new Game({
  canvas,
  audio,
  onPauseRequest: () => showPause(),
  onSessionEnd: () => endSession(),
});

function $(id) {
  return document.getElementById(id);
}

function escapeHtml(value) {
  return String(value)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function showScreen(name) {
  document.querySelectorAll(".screen").forEach((el) => el.classList.remove("active"));
  $(`screen-${name}`).classList.add("active");
}

function persist() {
  saveSettings(settings);
  renderHome();
}

function renderHome() {
  const bird = birdById(settings.birdId);
  $("home-profile").textContent = settings.profileName || bird.name;
  $("home-bird-note").textContent = `${bird.name}. ${bird.note}`;
}

function renderSetupBirds() {
  const grid = $("setup-birds");
  grid.innerHTML = "";
  for (const bird of BIRDS) {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = bird.id === setupBirdId ? "selected" : "";
    btn.textContent = bird.name;
    btn.addEventListener("click", () => {
      setupBirdId = bird.id;
      renderSetupBirds();
    });
    grid.appendChild(btn);
  }
}

function finishSetup(event) {
  event.preventDefault();
  const name = $("setup-name").value.trim();
  if (!name) {
    $("setup-error").hidden = false;
    $("setup-name").focus();
    return;
  }
  $("setup-error").hidden = true;
  settings = settingsFromBird(setupBirdId, settings);
  settings.profileName = name;
  persist();
  showScreen("home");
}

function renderBirds() {
  const grid = $("bird-grid");
  grid.innerHTML = "";
  for (const bird of BIRDS) {
    const btn = document.createElement("button");
    btn.className = `bird-card${bird.id === settings.birdId ? " selected" : ""}`;
    btn.innerHTML = `<strong>${escapeHtml(bird.name)}</strong><small>${escapeHtml(bird.note)}</small>`;
    btn.addEventListener("click", () => {
      settings = settingsFromBird(bird.id, settings);
      persist();
      renderBirds();
    });
    grid.appendChild(btn);
  }
}

function renderCustom() {
  $("opt-profile").value = settings.profileName || "";
  $("opt-count").value = settings.count;
  $("opt-speed").value = settings.speed;
  $("opt-size").value = settings.size;
  $("opt-vol").value = settings.volume;
  $("opt-timer").value = String(settings.sessionMinutes || 0);
  $("opt-sound").checked = settings.soundOn;
  $("opt-ambient").checked = settings.ambientOn;
  $("opt-vibrate").checked = settings.vibration;
  $("opt-colorblind").checked = settings.colorblind;
  $("opt-contrast").checked = settings.highContrast;
  $("opt-count-val").textContent = settings.count;
  $("opt-speed-val").textContent = Number(settings.speed).toFixed(2);
  $("opt-size-val").textContent = Number(settings.size).toFixed(2);
  $("opt-vol-val").textContent = Math.round(settings.volume * 100) + "%";

  const bg = $("opt-bg");
  bg.innerHTML = Object.values(BACKGROUNDS)
    .map((b) => `<option value="${escapeHtml(b.id)}">${escapeHtml(b.name)}</option>`)
    .join("");
  bg.value = settings.background;

  const checks = $("bug-checks");
  checks.innerHTML = "";
  for (const bug of Object.values(BUGS)) {
    const label = document.createElement("label");
    label.className = "check";
    const input = document.createElement("input");
    input.type = "checkbox";
    input.checked = settings.bugs.includes(bug.id);
    input.addEventListener("change", () => {
      if (input.checked) settings.bugs = [...new Set([...settings.bugs, bug.id])];
      else settings.bugs = settings.bugs.filter((id) => id !== bug.id);
      if (!settings.bugs.length) {
        settings.bugs = [bug.id];
        input.checked = true;
      }
    });
    label.append(input, document.createTextNode(bug.name));
    checks.appendChild(label);
  }
}

function readCustomForm() {
  settings.profileName = $("opt-profile").value.trim() || settings.profileName;
  settings.count = Number($("opt-count").value);
  settings.speed = Number($("opt-speed").value);
  settings.size = Number($("opt-size").value);
  settings.volume = Number($("opt-vol").value);
  settings.sessionMinutes = Number($("opt-timer").value);
  settings.background = $("opt-bg").value;
  settings.soundOn = $("opt-sound").checked;
  settings.ambientOn = $("opt-ambient").checked;
  settings.vibration = $("opt-vibrate").checked;
  settings.colorblind = $("opt-colorblind").checked;
  settings.highContrast = $("opt-contrast").checked;
}

function renderProfiles() {
  const list = $("profile-list");
  const profiles = loadProfiles();
  if (!profiles.length) {
    list.innerHTML = `<div class="panel"><p>No saved profiles yet. Save one from Custom using your bird’s name.</p></div>`;
    return;
  }
  list.innerHTML = "";
  for (const profile of profiles) {
    const card = document.createElement("div");
    card.className = "panel";
    card.innerHTML = `<h3>${escapeHtml(profile.name)}</h3><p class="note">${escapeHtml(birdById(profile.settings.birdId).name)}</p>`;
    const row = document.createElement("div");
    row.className = "row";
    const load = document.createElement("button");
    load.textContent = "Load";
    load.addEventListener("click", () => {
      settings = { ...settings, ...profile.settings };
      persist();
      showScreen("home");
    });
    const del = document.createElement("button");
    del.className = "ghost";
    del.textContent = "Delete";
    del.addEventListener("click", () => {
      deleteProfile(profile.name);
      renderProfiles();
    });
    row.append(load, del);
    card.appendChild(row);
    list.appendChild(card);
  }
}

function renderStats() {
  const stats = loadStats();
  const body = $("stats-body");
  const last = stats.sessions[0];
  body.innerHTML = `
    <div class="stat-card">
      <h3>Lifetime</h3>
      <p>${stats.lifetimeCatches} bugs caught · ${stats.lifetimeTaps} taps</p>
    </div>
    <div class="stat-card" style="margin-top:12px">
      <h3>Last session</h3>
      <p>${
        last
          ? `${last.catches} caught, ${last.taps} taps, ${last.score} points, ${last.seconds}s`
          : "No sessions yet."
      }</p>
    </div>
    <div class="panel" style="margin-top:12px">
      <h3>Recent sessions</h3>
      ${
        stats.sessions
          .slice(0, 8)
          .map(
            (s) =>
              `<p>${escapeHtml(new Date(s.endedAt).toLocaleString())} · ${escapeHtml(birdById(s.birdId).name)} · ${s.catches} caught · ${s.seconds}s</p>`,
          )
          .join("") || "<p>Play a round to see stats here.</p>"
      }
    </div>
  `;
}

async function startPlay() {
  if (!String(settings.profileName || "").trim()) {
    showScreen("setup");
    return;
  }
  await audio.unlock();
  document.body.classList.add("playing");
  $("pause-overlay").classList.remove("active");
  await game.start(settings);
}

function showPause() {
  game.pause();
  $("pause-overlay").classList.add("active");
}

function hidePause() {
  $("pause-overlay").classList.remove("active");
  game.resume();
}

function endSession() {
  const session = game.stop();
  recordSession(session);
  document.body.classList.remove("playing");
  $("pause-overlay").classList.remove("active");
  renderStats();
  showScreen("stats");
}

async function runUpdateCheck() {
  try {
    const result = await checkForUpdate();
    const banner = $("update-banner");
    if (!result.ok) {
      banner.classList.remove("show");
      return result;
    }
    if (window.BirdHuntNative && result.newer) {
      pendingUpdate = result;
      banner.classList.add("show");
      banner.innerHTML = `Version ${escapeHtml(result.latest)} is ready. Current version is ${escapeHtml(result.current)}.`;
      $("update-copy").textContent = `Bird Bug Hunt ${result.latest} is available. This device has ${result.current}.`;
      $("update-overlay").classList.add("active");
    } else if (result.unpublished) {
      banner.classList.add("show");
      banner.textContent = `Version ${APP_VERSION}. No GitHub release is published yet.`;
    } else {
      banner.classList.add("show");
      banner.textContent = window.BirdHuntNative
        ? `Up to date (${APP_VERSION}).`
        : `Web version ${APP_VERSION}.`;
    }
    return result;
  } catch (err) {
    return { ok: false, error: String(err) };
  }
}

function bindUi() {
  $("setup-form").addEventListener("submit", finishSetup);
  $("btn-play").addEventListener("click", startPlay);
  $("btn-birds").addEventListener("click", () => {
    renderBirds();
    showScreen("birds");
  });
  $("btn-custom").addEventListener("click", () => {
    renderCustom();
    showScreen("custom");
  });
  $("btn-profiles").addEventListener("click", () => {
    renderProfiles();
    showScreen("profiles");
  });
  $("btn-stats").addEventListener("click", () => {
    renderStats();
    showScreen("stats");
  });
  document.querySelectorAll("[data-back]").forEach((btn) => {
    btn.addEventListener("click", () => showScreen(btn.dataset.back));
  });

  ["opt-count", "opt-speed", "opt-size", "opt-vol"].forEach((id) => {
    $(id).addEventListener("input", () => {
      readCustomForm();
      $("opt-count-val").textContent = settings.count;
      $("opt-speed-val").textContent = Number(settings.speed).toFixed(2);
      $("opt-size-val").textContent = Number(settings.size).toFixed(2);
      $("opt-vol-val").textContent = Math.round(settings.volume * 100) + "%";
    });
  });

  $("btn-save-custom").addEventListener("click", async () => {
    readCustomForm();
    persist();
    await startPlay();
  });
  $("btn-save-profile").addEventListener("click", () => {
    readCustomForm();
    persist();
    const name = String(settings.profileName || "").trim();
    if (!name) {
      showScreen("setup");
      return;
    }
    upsertProfile(name, settings);
    renderProfiles();
    showScreen("profiles");
  });

  $("btn-resume").addEventListener("click", hidePause);
  $("btn-pause-custom").addEventListener("click", () => {
    const session = game.stop();
    recordSession(session);
    document.body.classList.remove("playing");
    $("pause-overlay").classList.remove("active");
    renderCustom();
    showScreen("custom");
  });
  $("btn-end").addEventListener("click", endSession);

  $("btn-install-update").addEventListener("click", () => {
    if (pendingUpdate) startNativeInstall(pendingUpdate.apkUrl);
  });
  $("btn-skip-update").addEventListener("click", () => {
    $("update-overlay").classList.remove("active");
  });
}

async function boot() {
  bindUi();
  renderSetupBirds();
  if (hasNamedProfile()) {
    settings = loadSettings();
    renderHome();
    showScreen("home");
  } else {
    showScreen("setup");
    $("setup-name").focus();
  }
  await game.prepare();
  if ("serviceWorker" in navigator && !window.BirdHuntNative) {
    navigator.serviceWorker.register("sw.js").catch(() => {});
  }
  window.birdHuntDebug = { runUpdateCheck, getSettings: () => settings };
  runUpdateCheck();
}

boot();
