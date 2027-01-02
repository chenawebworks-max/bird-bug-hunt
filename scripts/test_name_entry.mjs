import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { chromium, devices } from "playwright";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const web = path.join(root, "web");
const port = 8791;
const base = `http://127.0.0.1:${port}/`;

function waitForServer(url, tries = 40) {
  return new Promise((resolve, reject) => {
    const attempt = (left) => {
      fetch(url)
        .then((res) => {
          if (res.ok) resolve();
          else if (left <= 0) reject(new Error(`server not ready: ${res.status}`));
          else setTimeout(() => attempt(left - 1), 100);
        })
        .catch(() => {
          if (left <= 0) reject(new Error("server not ready"));
          else setTimeout(() => attempt(left - 1), 100);
        });
    };
    attempt(tries);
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
}

const server = spawn("python3", ["-m", "http.server", String(port), "--bind", "127.0.0.1"], {
  cwd: web,
  stdio: "ignore",
});

try {
  await waitForServer(base);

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
    await page.route("**/assets/intro/*.mp4", (route) => route.abort());
    await page.reload({ waitUntil: "domcontentloaded" });
    await page.waitForSelector("#screen-setup.active", { timeout: 6000 });
    assert.equal(await page.locator("#intro.active").count(), 0, "failed intro should not leave a blank screen");
    await tap(page, "#setup-name");
    await page.keyboard.type("Pico");
    assert.equal(await page.locator("#setup-name").inputValue(), "Pico");
  });

  console.log("Name entry touch tests passed.");
} finally {
  server.kill("SIGTERM");
}

if (!fs.existsSync(path.join(web, "index.html"))) {
  throw new Error("web/index.html missing");
}
