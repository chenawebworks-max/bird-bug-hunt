import assert from "node:assert/strict";
import fs from "node:fs";
import http from "node:http";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const dist = path.join(root, "dist");
const prefix = "/bird-bug-hunt";

function walk(dir, files = []) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) walk(full, files);
    else files.push(full);
  }
  return files;
}

assert.ok(fs.existsSync(path.join(dist, "index.html")), "run scripts/build_web.mjs first");
assert.ok(fs.existsSync(path.join(dist, "version.json")), "version.json missing from static build");

const version = JSON.parse(fs.readFileSync(path.join(dist, "version.json"), "utf8"));
assert.equal(typeof version.version, "string");
assert.ok(version.version.length > 0);
assert.equal(typeof version.commit, "string");
assert.ok(version.commit.length > 0);

const html = fs.readFileSync(path.join(dist, "index.html"), "utf8");
assert.match(html, /og:image" content="og\.jpg"/);
assert.doesNotMatch(html, /(?:href|src|content)="\//);

const textFiles = walk(dist).filter((file) => /\.(html|css|js|webmanifest|json)$/.test(file));
for (const file of textFiles) {
  const text = fs.readFileSync(file, "utf8");
  const rel = path.relative(dist, file);
  assert.doesNotMatch(
    text,
    /(?:href|src)\s*[:=]\s*["']\/(?!\/)/,
    `${rel} should not use root-absolute asset paths`,
  );
}

const mime = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".webmanifest": "application/manifest+json",
  ".jpg": "image/jpeg",
  ".png": "image/png",
};

const server = http.createServer((req, res) => {
  const url = new URL(req.url || "/", "http://127.0.0.1");
  if (url.pathname === prefix) {
    res.writeHead(302, { Location: `${prefix}/${url.search}` });
    res.end();
    return;
  }
  if (!url.pathname.startsWith(`${prefix}/`)) {
    res.writeHead(404);
    res.end("not found");
    return;
  }
  let rel = decodeURIComponent(url.pathname.slice(prefix.length + 1));
  if (!rel || rel.endsWith("/")) rel += "index.html";
  const file = path.normalize(path.join(dist, rel));
  if (!file.startsWith(dist) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) {
    res.writeHead(404);
    res.end("not found");
    return;
  }
  res.writeHead(200, { "Content-Type": mime[path.extname(file)] || "application/octet-stream" });
  fs.createReadStream(file).pipe(res);
});

await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
const { port } = server.address();
const base = `http://127.0.0.1:${port}`;

async function get(urlPath) {
  const res = await fetch(`${base}${urlPath}`, { redirect: "manual" });
  const buf = Buffer.from(await res.arrayBuffer());
  return { res, buf, text: buf.toString("utf8") };
}

try {
  const slashless = await get(prefix);
  assert.equal(slashless.res.status, 302);
  assert.equal(slashless.res.headers.get("location"), `${prefix}/`);

  const page = await get(`${prefix}/`);
  assert.equal(page.res.status, 200);
  assert.match(page.text, /Bird Bug Hunt/);
  assert.match(page.text, /href="css\/styles\.css"/);
  assert.match(page.text, /src="js\/main\.js"/);

  const needed = [
    `${prefix}/css/styles.css`,
    `${prefix}/js/main.js`,
    `${prefix}/js/hit.js`,
    `${prefix}/js/scoreboard.js`,
    `${prefix}/js/backgrounds.js`,
    `${prefix}/js/audio.js`,
    `${prefix}/sw.js`,
    `${prefix}/manifest.webmanifest`,
    `${prefix}/version.json`,
    `${prefix}/og.jpg`,
    `${prefix}/assets/icons/icon-192.png`,
    `${prefix}/assets/bugs/bug-mealworm.png`,
    `${prefix}/assets/backgrounds/leaves.jpg`,
    `${prefix}/assets/backgrounds/forest.jpg`,
    `${prefix}/assets/backgrounds/moss.jpg`,
    `${prefix}/assets/intro/intro-landscape.mp4`,
    `${prefix}/assets/intro/intro-portrait.mp4`,
    `${prefix}/assets/intro/poster-landscape.jpg`,
    `${prefix}/assets/intro/poster-portrait.jpg`,
    `${prefix}/js/intro.js`,
  ];
  for (const urlPath of needed) {
    const got = await get(urlPath);
    assert.equal(got.res.status, 200, `${urlPath} should load under the subpath`);
    assert.ok(got.buf.length > 0, `${urlPath} should not be empty`);
  }

  const rootAsset = await get("/assets/bugs/bug-mealworm.png");
  assert.equal(rootAsset.res.status, 404, "assets must not be required at the domain root");

  const servedVersion = JSON.parse((await get(`${prefix}/version.json`)).text);
  assert.equal(servedVersion.version, version.version);
  assert.equal(servedVersion.commit, version.commit);

  const sw = (await get(`${prefix}/sw.js`)).text;
  assert.match(sw, /\.\/index\.html/);
  assert.doesNotMatch(sw, /["']\/js\//);

  console.log(`Subpath build works at ${prefix}/`);
} finally {
  server.close();
}
