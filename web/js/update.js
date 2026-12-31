import { APP_VERSION, GITHUB_REPO } from "./presets.js";

function parseVersion(value) {
  return String(value || "")
    .replace(/^v/i, "")
    .split(".")
    .map((n) => parseInt(n, 10) || 0);
}

export function isNewer(remote, local) {
  const a = parseVersion(remote);
  const b = parseVersion(local);
  const len = Math.max(a.length, b.length);
  for (let i = 0; i < len; i++) {
    const x = a[i] || 0;
    const y = b[i] || 0;
    if (x > y) return true;
    if (x < y) return false;
  }
  return false;
}

export async function checkForUpdate() {
  const native = window.BirdHuntNative;
  if (native?.checkForUpdate) {
    try {
      return JSON.parse(native.checkForUpdate());
    } catch {
      /* fall through to fetch */
    }
  }

  const url = `https://api.github.com/repos/${GITHUB_REPO}/releases/latest`;
  const res = await fetch(url, { headers: { Accept: "application/vnd.github+json" } });
  if (res.status === 404) {
    return {
      ok: true,
      current: APP_VERSION,
      latest: APP_VERSION,
      newer: false,
      apkUrl: "",
      notes: "No GitHub release has been published yet.",
      unpublished: true,
      htmlUrl: `https://github.com/${GITHUB_REPO}/releases/latest`,
    };
  }
  if (!res.ok) {
    return { ok: false, error: `GitHub returned ${res.status}`, current: APP_VERSION };
  }
  const data = await res.json();
  const latest = String(data.tag_name || data.name || "").replace(/^v/i, "");
  const apk = (data.assets || []).find((a) => String(a.name || "").endsWith(".apk"));
  return {
    ok: true,
    current: APP_VERSION,
    latest,
    newer: isNewer(latest, APP_VERSION),
    apkUrl: apk?.browser_download_url || "",
    notes: data.body || "",
    htmlUrl: data.html_url || `https://github.com/${GITHUB_REPO}/releases/latest`,
  };
}

export function startNativeInstall(apkUrl) {
  if (window.BirdHuntNative?.downloadAndInstall && apkUrl) {
    window.BirdHuntNative.downloadAndInstall(apkUrl);
    return true;
  }
  if (apkUrl) {
    window.open(apkUrl, "_blank");
    return true;
  }
  return false;
}
