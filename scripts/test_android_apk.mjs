import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const apk = process.argv[2] || path.join(root, "android/app/build/outputs/apk/release/app-release.apk");
assert.ok(fs.existsSync(apk), `APK missing: ${apk}`);

function unzipText(entry) {
  return execFileSync("unzip", ["-p", apk, entry], { encoding: "utf8" });
}

const listing = execFileSync("unzip", ["-l", apk], { encoding: "utf8" });
assert.match(listing, /assets\/www\/index\.html/);
assert.match(listing, /assets\/www\/js\/main\.js/);
assert.match(listing, /assets\/www\/js\/storage\.js/);
assert.match(listing, /assets\/www\/assets\/intro\/intro-landscape\.mp4/);
assert.match(listing, /assets\/www\/assets\/intro\/intro-portrait\.mp4/);
assert.match(listing, /assets\/www\/js\/intro\.js/);

const html = unzipText("assets/www/index.html");
assert.match(html, /id="setup-name"/);
assert.match(html, /What is your bird/);
assert.match(html, /id="btn-setup-continue"/);
assert.match(html, /id="btn-intro-start"/);
assert.match(html, /id="bg-picker"/);
assert.match(html, /Tap to start/);
assert.match(html, /Peck the crawlies\. No losing, just hunting\./);

const css = unzipText("assets/www/css/styles.css");
assert.doesNotMatch(css, /html,\s*body\s*\{[^}]*touch-action:\s*none/s);

const storage = unzipText("assets/www/js/storage.js");
assert.match(storage, /bird-bug-hunt-settings/);
assert.match(storage, /hasNamedProfile/);

const sdkRoot = process.env.ANDROID_HOME || process.env.ANDROID_SDK_ROOT || "";
const aaptCandidates = [
  process.env.AAPT,
  sdkRoot && path.join(sdkRoot, "build-tools", "35.0.0", "aapt"),
  "/home/ubuntu/android-sdk/build-tools/35.0.0/aapt",
  "/usr/local/lib/android/sdk/build-tools/35.0.0/aapt",
  "aapt",
].filter(Boolean);

let badging = "";
for (const aapt of aaptCandidates) {
  try {
    badging = execFileSync(aapt, ["dump", "badging", apk], { encoding: "utf8" });
    break;
  } catch {
    /* try next */
  }
}
assert.ok(badging, "aapt dump badging failed");
assert.match(badging, /versionCode='4'/);
assert.match(badging, /versionName='1.1.2'/);

let manifest = "";
for (const aapt of aaptCandidates) {
  try {
    manifest = execFileSync(aapt, ["dump", "xmltree", apk, "AndroidManifest.xml"], { encoding: "utf8" });
    break;
  } catch {
    /* try next */
  }
}
assert.match(manifest, /windowSoftInputMode/);
assert.match(manifest, /0x12/, "windowSoftInputMode should be adjustResize|stateHidden");

console.log(`APK bundles the title screen and 1.1.2 input config: ${apk}`);
