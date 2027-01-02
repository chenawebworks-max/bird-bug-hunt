# Bird Bug Hunt

A foraging game for pet birds. Creepy crawlies crawl, hop, and flutter across a photo-real ground. The bird pecks them for points. There is no lose state.

On launch, a short muted intro plays and can be skipped. Near the end, a Bird Bug Hunt title card fades in over the last frame, with the line “Peck the crawlies. No losing, just hunting.” Tap to start continues to the bird-name screen on first launch, or to the menu after that. Skip jumps past both the clip and the title. On first launch, the owner then enters the bird’s name and can optionally pick a bird type. That name is used on the menu and in saved profiles. Custom can turn the intro off.

- Latest Android release: https://github.com/chenawebworks-max/bird-bug-hunt/releases/latest
- Direct APK: https://github.com/chenawebworks-max/bird-bug-hunt/releases/download/v1.1.2/bird-bug-hunt-1.1.2.apk

No ads. No tracking. No review nags.

## Screenshots

| First launch | Home |
| --- | --- |
| ![Bird name prompt](docs/screenshots/setup.png) | ![Home menu](docs/screenshots/home.png) |

| Bird presets | Custom options |
| --- | --- |
| ![Bird presets](docs/screenshots/birds.png) | ![Custom options](docs/screenshots/custom.png) |

| Conure play | Chicken play |
| --- | --- |
| ![Green-cheeked conure gameplay](docs/screenshots/gameplay.png) | ![Chicken gameplay](docs/screenshots/chicken-gameplay.png) |

| Long-press pause |
| --- |
| ![Pause overlay](docs/screenshots/pause.png) |

## Features

- Realistic bug photos: mealworms, superworms, waxworms, grubs, caterpillars, earthworms, crickets, grasshoppers, beetles, Dubia roaches, spiders, moths, fruit flies, aphids, ants, termites
- Lifelike motion at 60fps: crawl, inch, wiggle, hop, dart, flutter
- Generous multi-touch hit areas for beaks and feet, extended above each bug, plus mouse play in a browser
- Score only. New bugs keep spawning
- Soft generated score sounds: a gentle two-note whistle, a soft pop, or a quiet crunch, varied slightly each catch
- Bird presets based on wild foraging and common feeder insects
- Custom bugs, count, speed, size, volume, timer, vibration, colorblind outlines, high-contrast ground
- Background picker at the top of Custom, with Random first and a thumbnail for each background
- Random play backgrounds by default, or lock a favorite: leafy foliage, forest floor, tree bark, meadow, garden soil, mossy log
- First-launch bird name prompt and saved profiles
- Short dismissible safety tip on first launch and the menu
- Optional session stats: taps, catches, length
- On-device scoreboard with Today and This week tabs, ranked by bird profile
- 3-second long press with a progress ring to pause. Ordinary pecks and clicks never open menus
- Android immersive fullscreen and keep-awake during play
- Automatic update check against GitHub Releases
- Browser / PWA build in `web/`

## Play in a browser

The web version is a static site. It needs no app server. Host the files from the `web-dist` branch at a subpath such as `https://chenawebworks.com/bird-bug-hunt/`. Asset paths, the service worker scope, and saved data all work from that folder. Profiles, stats, and the scoreboard stay in that browser’s localStorage.

The host should send `/bird-bug-hunt` to `/bird-bug-hunt/`. The page also adds the trailing slash if it is missing.

`web-dist` is updated from `main`. The root of that branch is the site: `index.html`, scripts, images, and `version.json` with the app version and commit.

Serve the source folder locally:

```bash
cd web
python3 -m http.server 8765
```

Then open `http://127.0.0.1:8765`.

Build and test the static site, including a `/bird-bug-hunt/` subpath:

```bash
node scripts/test_game.mjs
node scripts/build_web.mjs
node scripts/test_web_subpath.mjs
```

## Install on Android

1. Download the APK from [Releases](https://github.com/chenawebworks-max/bird-bug-hunt/releases/latest).
2. Open the file and allow installs from that source if Android asks.
3. Launch **Bird Bug Hunt**.
4. Enter the bird’s name, optionally pick a bird type, tap **Play**, and hand the phone or tablet to the bird.

On first update, Android may ask you to allow this app to install packages. That permission is only used for GitHub APK updates.

Installed copies of 1.0.0, 1.1.0, or 1.1.1 check GitHub Releases once on launch. They do not install a new APK by themselves. When a newer release is found, the app shows **Update available**. Tap **Install update**. If Android asks, allow Bird Bug Hunt to install apps, then tap **Install update** again and confirm the system Install screen. A saved bird name, including an existing profile from 1.0.0, is kept. A fresh install asks for the bird’s name.

### Screen pinning (extra lock)

A bird can still swipe the system bars or leave the app. Pin the app:

1. Open Bird Bug Hunt.
2. Open Android Recents / Overview.
3. Tap the app icon at the top of the Bird Bug Hunt card.
4. Tap **Pin** (wording varies: Pin, Pin app, or Screen pinning).
5. To unpin, follow the on-screen gesture, usually swipe up and hold, then enter the PIN if asked.

Turn on screen pinning in **Settings → Security → Screen pinning** (or **Settings → Security & privacy → More security settings → App pinning**).

## How to play

- Human: enter the bird’s name, read the short safety tip, choose a bird or custom options, then Play.
- Bird: peck the bugs. Misses do nothing. Catches add points.
- Human pause: hold one finger, or the mouse button, still for about 3 seconds until the gold ring fills.
- From pause: keep playing, change options, or end the session.

## Bird presets

These are foraging presets for a game, not a feeding plan. Insects should stay treats.

| Bird | Bugs | Why |
| --- | --- | --- |
| Green-cheeked conure | mealworm, waxworm, cricket, superworm, caterpillar | Pyrrhura conures forage larvae and small insects. Mealworms and waxworms are common favorites. |
| Sun conure | mealworm, cricket, waxworm, grasshopper, beetle | Sun conures often chase mealworms and hopping insects. |
| Budgie / parakeet | aphid, fruit fly, ant, mealworm, caterpillar | Mostly seed-eaters, but wild birds take tiny insects, especially when breeding. |
| Cockatiel | mealworm, waxworm, caterpillar, moth, beetle | Many cockatiels ignore large crickets but accept larvae. |
| Lovebird | mealworm, aphid, waxworm, ant, fruit fly | Small, busy foragers. Small prey fits their size. |
| African grey | cricket, mealworm, beetle, moth, grub | Greys enjoy stalking and cracking insect puzzles. |
| Amazon parrot | caterpillar, beetle, mealworm, grub, moth | Wild Amazons eat fruit and the insects on it. |
| Caique | waxworm, grub, cricket, spider, caterpillar, beetle | Caiques are strongly insect-oriented. Soft larvae are often preferred. |
| Quaker parrot | mealworm, ant, caterpillar, cricket, beetle | Monk parakeets take insects and larvae while foraging. |
| Cockatoo | grub, superworm, beetle, termite, mealworm | Cockatoos excavate wood for larvae. |
| Macaw | grub, superworm, beetle, caterpillar, cricket | Larger larvae and beetles read clearly on a tablet. |
| Canary or finch | aphid, fruit fly, ant, termite | Tiny insects, especially in breeding season. |
| Chicken | earthworm, beetle, cricket, spider, caterpillar, grub, grasshopper | Classic scratch-and-peck hunters. |
| Other bird | mealworm, cricket, waxworm, beetle, caterpillar | Mixed tray. Use Custom to match your bird. |

## Custom options

- Which bugs appear
- Bug count, speed, and size
- Background: Random (default) or a locked favorite such as leafy foliage, forest floor, tree bark, meadow, garden soil, or mossy log
- Sound on/off, volume, soft nature bed
- Vibration
- Session timer
- Colorblind outlines
- Saved profiles

Settings stay on the device.

## Scoreboard

Open **Scoreboard** from the menu or from Stats. **Today** and **This week** list each bird profile with bugs caught, best session, session count, and play time. Several birds are ranked by catches. Days reset at local midnight. Weeks start on Monday, using the device clock. History is kept for at least 8 weeks so this week can be compared with last week and shown as a small bar chart by day. A session is recorded only after at least one catch. There are no accounts and no server.

## Automatic upgrades

On launch, the Android app asks GitHub for the latest release of this repo. If that tag is newer than the installed `versionName`, it downloads the APK and opens the Android installer.

`versionCode` and `versionName` live in `android/app/build.gradle`.

GitHub Actions builds a signed APK when a tag like `v1.1.2` is pushed, then publishes a GitHub Release. Pull requests also run an unsigned assemble check so a broken Android build is caught before tagging.

### Signing secrets

Updates install over the old app only if every APK is signed with the **same** key. Add these repository secrets:

| Secret | Meaning |
| --- | --- |
| `ANDROID_KEYSTORE_BASE64` | Base64 of the release `.keystore` file |
| `ANDROID_KEYSTORE_PASSWORD` | Keystore password |
| `ANDROID_KEY_ALIAS` | Key alias |
| `ANDROID_KEY_PASSWORD` | Key password |

Create a key once and keep it private:

```bash
keytool -genkeypair -v -keystore release.keystore -alias birdbughunt -keyalg RSA -keysize 2048 -validity 10000
base64 -w0 release.keystore
```

Never commit the keystore. If the secrets are missing, the release workflow stops instead of publishing an unsigned or debug-signed APK.

## Build from source

Web / PWA:

```bash
cd web
python3 -m http.server 8765
```

Android APK (needs JDK 17+ and Android SDK 35):

```bash
cd android
./gradlew assembleRelease
```

The Gradle `copyWebAssets` task copies `web/` into the APK.

## Credits

See [CREDITS.md](CREDITS.md). Sounds are generated in the app. Artwork was made for this project.

## License

The source in this repository may be used and modified for personal, non-commercial bird enrichment. Do not add ads or tracking.
