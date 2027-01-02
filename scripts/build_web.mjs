import fs from "node:fs";
import path from "node:path";
import { execSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const src = path.join(root, "web");
const out = path.join(root, "dist");

function readVersion() {
  const presets = fs.readFileSync(path.join(src, "js", "presets.js"), "utf8");
  const match = presets.match(/export const APP_VERSION = "([^"]+)"/);
  if (!match) throw new Error("APP_VERSION missing from web/js/presets.js");
  return match[1];
}

function readCommit() {
  if (process.env.GITHUB_SHA) return process.env.GITHUB_SHA;
  try {
    return execSync("git rev-parse HEAD", { cwd: root, encoding: "utf8" }).trim();
  } catch {
    return "unknown";
  }
}

fs.rmSync(out, { recursive: true, force: true });
fs.cpSync(src, out, { recursive: true });

const version = {
  version: readVersion(),
  commit: readCommit(),
};
fs.writeFileSync(path.join(out, "version.json"), `${JSON.stringify(version, null, 2)}\n`);
console.log(`Built static web app ${version.version} (${version.commit})`);
