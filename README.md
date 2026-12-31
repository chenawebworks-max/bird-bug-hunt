# Bird Bug Hunt

A foraging game for pet birds. Creepy crawlies crawl, hop, and flutter across a photo-real ground. The bird pecks them for points. There is no lose state.

Built for Justin Powell in Fairbanks, Alaska, and his green-cheeked conure **Milly**. Default profile: Milly, green-cheeked conure preset.

- Latest release: https://github.com/chenawebworks-max/bird-bug-hunt/releases/latest
- Direct APK (after v1.0.0 is published): https://github.com/chenawebworks-max/bird-bug-hunt/releases/download/v1.0.0/bird-bug-hunt-1.0.0.apk

No ads. No tracking. No review nags.

## Screenshots

| Home | Bird presets |
| --- | --- |
| ![Home menu](docs/screenshots/home.png) | ![Bird presets](docs/screenshots/birds.png) |

| Conure play | Chicken play |
| --- | --- |
| ![Green-cheeked conure gameplay](docs/screenshots/gameplay.png) | ![Chicken gameplay](docs/screenshots/chicken-gameplay.png) |

| Custom options | Long-press pause |
| --- | --- |
| ![Custom options](docs/screenshots/custom.png) | ![Pause overlay](docs/screenshots/pause.png) |

## Features

- Realistic bug photos: mealworms, superworms, waxworms, grubs, caterpillars, earthworms, crickets, grasshoppers, beetles, Dubia roaches, spiders, moths, fruit flies, aphids, ants, termites
- Lifelike motion at 60fps: crawl, inch, wiggle, hop, dart, flutter
- Generous multi-touch hit areas for beaks and feet
- Score only. New bugs keep spawning
- Soft generated sounds: rustle, chirp, buzz, crunch, squish, pop, reward chime, optional nature bed
- Bird presets based on wild foraging and common feeder insects
- Custom bugs, count, speed, size, background, volume, timer, vibration, colorblind outlines, high-contrast ground
- Saved profiles such as Milly
- Optional session stats: taps, catches, length
- 3-second long press with a progress ring to pause. Ordinary pecks never open menus
- Android immersive fullscreen and keep-awake during play
- Automatic update check against GitHub Releases
- Bonus web / PWA build in `web/`

## Install on Android

1. Download the APK from [Releases](https://github.com/chenawebworks-max/bird-bug-hunt/releases/latest).
2. Open the file and allow installs from that source if Android asks.
3. Launch **Bird Bug Hunt**.
4. Pick the bird, tap **Play**, and hand the phone or tablet to the bird.

On first update, Android may ask you to allow this app to install packages. That permission is only used for GitHub APK updates.

### Screen pinning (extra lock)

A bird can still swipe the system bars or leave the app. Pin the app:

1. Open Bird Bug Hunt.
2. Open Android Recents / Overview.
3. Tap the app icon at the top of the Bird Bug Hunt card.
4. Tap **Pin** (wording varies: Pin, Pin app, or Screen pinning).
5. To unpin, follow the on-screen gesture, usually swipe up and hold, then enter the PIN if asked.

Turn on screen pinning in **Settings → Security → Screen pinning** (or **Settings → Security & privacy → More security settings → App pinning**).

## How to play

- Human: choose a bird or custom options, then Play.
- Bird: peck the bugs. Misses do nothing. Catches add points.
- Human pause: hold one finger still for about 3 seconds until the gold ring fills.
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
- Background: leaves, grass, dirt, bark, sand, dark forest floor, high-contrast gravel
- Sound on/off, volume, soft nature bed
- Vibration
- Session timer
- Colorblind outlines
- Saved profiles

Settings stay on the device.

## Automatic upgrades

On launch, the app asks GitHub for the latest release of this repo. If that tag is newer than the installed `versionName`, it downloads the APK and opens the Android installer.

`versionCode` and `versionName` live in `android/app/build.gradle`.

GitHub Actions builds a signed APK when a tag like `v1.0.1` is pushed, then publishes a GitHub Release. Pull requests also run an unsigned assemble check so a broken Android build is caught before tagging.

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
