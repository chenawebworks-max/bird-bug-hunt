import assert from "node:assert/strict";
import fs from "node:fs";
import http from "node:http";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { chromium, devices } from "playwright";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const web = path.join(root, "web");
const port = 8791;
const base = `http://127.0.0.1:${port}/`;

const MIME = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json",
  ".webmanifest": "application/manifest+json",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".mp4": "video/mp4",
  ".svg": "image/svg+xml",
};

function startServer() {
  const server = http.createServer((req, res) => {
    const url = new URL(req.url || "/", `http://127.0.0.1:${port}`);
    const rel = decodeURIComponent(url.pathname === "/" ? "/index.html" : url.pathname);
    const file = path.normalize(path.join(web, rel));
    if (!file.startsWith(web) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) {
      res.writeHead(404);
      res.end("not found");
      return;
    }
    const data = fs.readFileSync(file);
    const type = MIME[path.extname(file)] || "application/octet-stream";
    const range = req.headers.range;
    if (range) {
      const match = /bytes=(\d+)-(\d*)/.exec(range);
      const start = match ? Number(match[1]) : 0;
      const end = match && match[2] ? Number(match[2]) : data.length - 1;
      res.writeHead(206, {
        "Content-Type": type,
        "Content-Range": `bytes ${start}-${end}/${data.length}`,
        "Accept-Ranges": "bytes",
        "Content-Length": end - start + 1,
      });
      res.end(data.subarray(start, end + 1));
      return;
    }
    res.writeHead(200, {
      "Content-Type": type,
      "Accept-Ranges": "bytes",
      "Content-Length": data.length,
    });
    res.end(data);
  });
  return new Promise((resolve) => {
    server.listen(port, "127.0.0.1", () => resolve(server));
  });
}

function chromeExecutable() {
  const candidates = [
    process.env.CHROME_PATH,
    "/usr/bin/google-chrome",
    "/usr/bin/google-chrome-stable",
    "/usr/local/bin/google-chrome",
    "/usr/local/bin/google-chrome-stable",
  ];
  return candidates.find((candidate) => candidate && fs.existsSync(candidate));
}

async function withPage(run, storage) {
  const executablePath = chromeExecutable();
  const browser = await chromium.launch({
    headless: true,
    ...(executablePath ? { executablePath } : { channel: "chrome" }),
    args: ["--autoplay-policy=no-user-gesture-required"],
  });
  const context = await browser.newContext({
    ...devices["Pixel 7"],
    viewport: { width: 360, height: 640 },
  });
  if (storage) {
    await context.addInitScript((entries) => {
      for (const [key, value] of Object.entries(entries)) {
        localStorage.setItem(key, value);
      }
    }, storage);
  }
  const page = await context.newPage();
  try {
    await page.goto(base, { waitUntil: "networkidle" });
    await run(page);
  } finally {
    await browser.close();
  }
}

async function tap(page, selector) {
  const box = await page.locator(selector).boundingBox();
  assert.ok(box, `${selector} should be on screen`);
  await page.touchscreen.tap(box.x + box.width / 2, box.y + box.height / 2);
}

async function skipIntro(page) {
  const intro = page.locator("#intro.active");
  await intro.waitFor({ timeout: 4000 });
  const src = await page.locator("#intro-video").getAttribute("src");
  assert.match(src || "", /intro-(portrait|landscape)\.mp4/);
  await tap(page, "#btn-intro-skip");
  await page.waitForFunction(() => document.getElementById("intro").hidden);
  assert.equal(await page.locator("#intro-title").isVisible(), false, "Skip should jump past the title card");
}

async function revealTitle(page) {
  await page.locator("#intro.active").waitFor({ timeout: 4000 });
  await page.waitForFunction(() => {
    const video = document.getElementById("intro-video");
    return video && Number.isFinite(video.duration) && video.duration > 0 && video.readyState >= 1;
  });
  for (let attempt = 0; attempt < 3; attempt++) {
    await page.locator("#intro-video").evaluate((video) => {
      video.currentTime = Math.max(0, video.duration - 1.4);
    });
    try {
      await page.waitForSelector("#intro-title:not([hidden])", { timeout: 2500 });
      await page.waitForFunction(() => document.getElementById("intro").classList.contains("title-ready"));
      return;
    } catch (err) {
      if (attempt === 2) throw err;
    }
  }
}

const server = await startServer();

try {

  await withPage(async (page) => {
    await skipIntro(page);
    assert.equal(await page.locator("#screen-setup.active").count(), 1, "fresh install shows the name screen");
    assert.equal(await page.locator("#game-canvas").evaluate((el) => getComputedStyle(el).display), "none");
    assert.equal(await page.locator("#app").evaluate((el) => el.scrollTop), 0, "name screen should start at the top");

    await tap(page, "#setup-name");
    assert.equal(await page.evaluate(() => document.activeElement?.id), "setup-name");
    await page.keyboard.type("Pip");
    assert.equal(await page.locator("#setup-name").inputValue(), "Pip");

    await page.setViewportSize({ width: 360, height: 320 });
    await page.waitForTimeout(350);
    const visible = await page.evaluate(() => {
      const input = document.getElementById("setup-name").getBoundingClientRect();
      return input.bottom > 0 && input.top < innerHeight;
    });
    assert.equal(visible, true, "name field stays visible after the keyboard shrinks the viewport");

    await page.setViewportSize({ width: 360, height: 640 });
    await tap(page, "#btn-setup-continue");
    await page.waitForSelector("#screen-home.active");
    assert.equal(await page.locator("#home-profile").textContent(), "Pip");

    await page.reload({ waitUntil: "networkidle" });
    await skipIntro(page);
    await page.waitForSelector("#screen-home.active");
    assert.equal(await page.locator("#home-profile").textContent(), "Pip");
  });

  await withPage(async (page) => {
    await skipIntro(page);
    await tap(page, "#setup-name");
    await page.keyboard.type("Nori");
    await page.locator("#setup-name").press("Enter");
    await page.waitForSelector("#screen-home.active");
    assert.equal(await page.locator("#home-profile").textContent(), "Nori");
  });

  await withPage(
    async (page) => {
      await skipIntro(page);
      await page.waitForSelector("#screen-home.active");
      assert.equal(await page.locator("#screen-setup.active").count(), 0, "upgrade keeps the saved bird name");
      assert.equal(await page.locator("#home-profile").textContent(), "Milly");
      await page.reload({ waitUntil: "networkidle" });
      await skipIntro(page);
      await page.waitForSelector("#screen-home.active");
      assert.equal(await page.locator("#home-profile").textContent(), "Milly");
    },
    {
      "bird-bug-hunt-settings": JSON.stringify({
        birdId: "gcc",
        profileName: "Milly",
        bugs: ["mealworm"],
        count: 7,
        speed: 1,
        size: 1.05,
      }),
    },
  );

  await withPage(
    async (page) => {
      await skipIntro(page);
      assert.equal(await page.locator("#screen-setup.active").count(), 1, "1.0.0 install with no saved name asks for a name");
      await tap(page, "#setup-name");
      await page.keyboard.type("Pip");
      await tap(page, "#btn-setup-continue");
      await page.waitForSelector("#screen-home.active");
      assert.equal(await page.locator("#home-profile").textContent(), "Pip");
    },
    {
      "bird-bug-hunt-stats": JSON.stringify({
        sessions: [],
        lifetimeTaps: 4,
        lifetimeCatches: 2,
      }),
    },
  );

  await withPage(async (page) => {
    await page.locator("#intro.active").waitFor({ timeout: 4000 });
    assert.match(await page.locator("#intro-video").getAttribute("src"), /intro-portrait\.mp4/);
    await page.waitForTimeout(1200);
    const beforeRotate = await page.locator("#intro-video").evaluate((video) => video.currentTime);
    assert.ok(beforeRotate > 0.6, "intro should be playing before rotation");
    await page.setViewportSize({ width: 740, height: 360 });
    await page.waitForTimeout(700);
    assert.match(await page.locator("#intro-video").getAttribute("src"), /intro-landscape\.mp4/);
    const afterRotate = await page.locator("#intro-video").evaluate((video) => video.currentTime);
    assert.ok(afterRotate > 0.5, `rotation should keep playback position, got ${afterRotate}`);
    await tap(page, "#btn-intro-skip");
    await page.waitForFunction(() => document.getElementById("intro").hidden);
    await page.waitForSelector("#screen-setup.active");
    await tap(page, "#setup-name");
    await page.keyboard.type("Kiri");
    await tap(page, "#btn-setup-continue");
    await page.waitForSelector("#screen-home.active");
    assert.equal(await page.locator("#home-profile").textContent(), "Kiri");
  });

  await withPage(async (page) => {
    await revealTitle(page);
    assert.equal(await page.locator("#intro-title h1").textContent(), "Bird Bug Hunt");
    assert.equal(
      await page.locator("#intro-title p").textContent(),
      "Peck the crawlies. No losing, just hunting.",
    );
    const portraitButton = await page.locator("#btn-intro-start").boundingBox();
    assert.ok(portraitButton && portraitButton.height >= 56, "Tap to start should be a large target in portrait");
    await tap(page, "#btn-intro-start");
    await page.waitForFunction(() => document.getElementById("intro").hidden);
    await page.waitForSelector("#screen-setup.active");
    await tap(page, "#setup-name");
    await page.keyboard.type("Lumen");
    await tap(page, "#btn-setup-continue");
    await page.waitForSelector("#screen-home.active");
    assert.equal(await page.locator("#home-profile").textContent(), "Lumen");
  });

  await withPage(async (page) => {
    await page.setViewportSize({ width: 740, height: 360 });
    await page.waitForFunction(() => (document.getElementById("intro-video").getAttribute("src") || "").includes("intro-landscape.mp4"));
    await revealTitle(page);
    assert.match(await page.locator("#intro-video").getAttribute("src"), /intro-landscape\.mp4/);
    const landscapeButton = await page.locator("#btn-intro-start").boundingBox();
    assert.ok(landscapeButton && landscapeButton.width > 180, "Tap to start should stay wide in landscape");
    const titleBox = await page.locator("#intro-title h1").boundingBox();
    assert.ok(titleBox && titleBox.y >= 0 && titleBox.y + titleBox.height < 360, "title should fit in landscape");
    await tap(page, "#btn-intro-skip");
    await page.waitForFunction(() => document.getElementById("intro").hidden);
    await page.waitForSelector("#screen-setup.active");
  });

  await withPage(
    async (page) => {
      await revealTitle(page);
      await tap(page, "#btn-intro-start");
      await page.waitForFunction(() => document.getElementById("intro").hidden);
      await page.waitForSelector("#screen-home.active");
      assert.equal(await page.locator("#home-profile").textContent(), "Milly");
    },
    {
      "bird-bug-hunt-settings": JSON.stringify({
        birdId: "gcc",
        profileName: "Milly",
        bugs: ["mealworm"],
        count: 7,
        speed: 1,
        size: 1.05,
      }),
    },
  );

  await withPage(async (page) => {
    await page.route("**/assets/intro/*.mp4", (route) => route.abort());
    await page.reload({ waitUntil: "domcontentloaded" });
    await page.waitForSelector("#intro-title:not([hidden])", { timeout: 6000 });
    assert.equal(await page.locator("#screen-setup.active").count(), 1, "name screen stays ready behind a failed clip");
    await tap(page, "#btn-intro-start");
    await page.waitForFunction(() => document.getElementById("intro").hidden);
    await tap(page, "#setup-name");
    await page.keyboard.type("Pico");
    assert.equal(await page.locator("#setup-name").inputValue(), "Pico");
  });

  await withPage(
    async (page) => {
      await skipIntro(page);
      await page.waitForSelector("#screen-home.active");
      await tap(page, "#btn-custom");
      await page.waitForSelector("#screen-custom.active");
      const labels = await page.locator("#bg-picker .bg-choice span:last-child").allTextContents();
      assert.equal(labels[0], "Random", "Random should be the first background choice");
      assert.ok(labels.includes("Mossy log"));
      assert.equal(await page.locator("#bg-picker .bg-choice.selected").getAttribute("data-background"), "random");
      const pickerTop = await page.locator("#bg-picker").evaluate((el) => el.getBoundingClientRect().top);
      const profileTop = await page.locator("#opt-profile").evaluate((el) => el.getBoundingClientRect().top);
      assert.ok(pickerTop < profileTop, "background picker should sit above the other settings");
      await page.locator('#bg-picker [data-background="moss"]').scrollIntoViewIfNeeded();
      await tap(page, '#bg-picker [data-background="moss"]');
      assert.equal(await page.locator("#bg-picker .bg-choice.selected").getAttribute("data-background"), "moss");
      const saved = await page.evaluate(() => JSON.parse(localStorage.getItem("bird-bug-hunt-settings")).background);
      assert.equal(saved, "moss");
    },
    {
      "bird-bug-hunt-settings": JSON.stringify({
        birdId: "gcc",
        profileName: "Milly",
        background: "random",
        bugs: ["mealworm"],
        count: 7,
        speed: 1,
        size: 1.05,
      }),
    },
  );

  console.log("Name entry touch tests passed.");
} finally {
  server.close();
}

if (!fs.existsSync(path.join(web, "index.html"))) {
  throw new Error("web/index.html missing");
}
