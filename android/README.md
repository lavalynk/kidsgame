# Kids Arcade for Android

This folder turns the arcade into a real Android app. Every game, picture, sound and font is
**inside the app**, so it opens and plays with no internet from the very first time (car rides,
planes). Only "play with friends" needs the internet, the same as on the website.

## Put the test version on your phone

The test app is called **Kids Arcade (test)**. It installs next to a Play Store copy later, so it
never replaces it.

1. On your phone, open the repository on GitHub in Chrome and sign in:
   `github.com/lavalynk/kidsgame` -> **Actions** -> **Android app** (left list).
2. Tap the newest run with a green check. Scroll down to **Artifacts** and tap
   **kids-arcade-test-apk**. A small .zip file downloads.
3. Open the **Files** app (or Chrome's Downloads), tap the .zip, then tap **Extract**.
   Inside is `kids-arcade-test-NN.apk`.
4. Tap the .apk. Android asks whether Files (or Chrome) may "install unknown apps": tap
   **Settings**, turn it on, go back, and tap **Install**.
   If Play Protect says the app is from an unknown developer, tap **More details** ->
   **Install anyway**. That's normal for a test build that didn't come from the Play Store.
5. Open **Kids Arcade (test)** from your apps.

To update it, repeat with a newer run: it installs over the old one and keeps the kids' progress.

**Getting a fresh build with tonight's newest games:** the app is built from the games as they are
on the day it's built. On GitHub: **Actions** -> **Android app** -> **Run workflow** -> leave
"test" picked -> **Run workflow**. About 5 minutes later the new APK is on that run's page.
(It also builds by itself whenever something in this `android/` folder changes.)

From a computer instead: download the same artifact, unzip it, and either copy the .apk to the
phone or plug the phone in and run `adb install -r kids-arcade-test-NN.apk`.

## What's different from the website

- **Full screen.** No browser bar and no Android bars. A swipe from the screen's edge shows them for
  a moment.
- **Upright and sideways** both work, following the phone's auto-rotate setting.
- **Back button.** In a game it does what the game's house button does (back to the arcade or the
  game's menu). On the arcade's main screen it closes the app to the background; progress is kept.
- **Leaving the app** (home button, a phone call) pauses the game and stops music and voices.
- **Sound** starts after the first tap, as on the website (Android's rule for every app's web pages).
- **Saves** (players, stickers, trophies, pictures) stay on the phone, and Android's own backup
  can bring them back on a new phone.
- **No service worker.** The website's offline helper (`sw.js`) is left out of the app on purpose:
  in the app every file is already on the phone, and a second saved copy could outlive an app update
  and show old games. The arcade's code already skips offline mode quietly when `sw.js` isn't there.
- The screen stays on while the arcade is open.

Why this way (Capacitor, files inside the app) and not a "web wrapper" that opens the website: a
wrapper needs the internet the first time, needs Chrome, and only hides the address bar if a
verification file sits at the root of the website's domain (`lavalynk.github.io/.well-known/...`),
which this repository can't publish. Bundling avoids all three.

## How it's put together (for whoever works on it next)

- `package.json`: Capacitor 8 (`@capacitor/core`, `@capacitor/android`, `@capacitor/cli`).
- `capacitor.config.json`: app id `com.lavalynk.kidsarcade`, name "Kids Arcade", web files in `www/`.
- `scripts/copy-web.mjs`: copies the arcade's web files from the repository into `www/`
  (leaves out notes, tests, tools, the server, this folder and `sw.js`). `www/` isn't committed.
- `android/`: the Android Studio project. The custom parts are
  `app/src/main/java/com/lavalynk/kidsarcade/MainActivity.java` (full screen, Back, pausing),
  `app/src/main/res/values/styles.xml` (dark purple, no white flash, opening screen),
  the launcher icons in `app/src/main/res/mipmap-*` (made from `icons/icon-maskable-512.png` and
  `icons/icon-512.png`) and `app/build.gradle` (version numbers, optional release signing).
- `.github/workflows/android.yml` (at the repository root): the GitHub build.

Build it yourself (needs Node 22+, JDK 21 and Android Studio or the Android SDK):

```
cd android
npm ci
npm run sync            # copies the games in and updates the Android project
cd android
./gradlew assembleDebug # test APK: app/build/outputs/apk/debug/app-debug.apk
```

`npm run open` opens the project in Android Studio.

## Publish on Google Play

Store words, the store icon, the banner, screenshot list and Data safety notes are in
[`docs/store/STORE-LISTING.md`](../docs/store/STORE-LISTING.md). This part is the Android side.

### 1. A Google Play developer account

- Sign up at play.google.com/console with your Google account. One-time fee of US$25, plus an
  identity check (ID and, for a personal account, a phone and address).
- A **personal** account made after November 2023 has to run a **closed test with at least 12
  testers for 14 days in a row** before the app can go public. An **organization** account (needs a
  D-U-N-S number for a business) skips that.
- Check Google's current rules when you sign up; these change.

### 2. Make your upload key (once, on your own computer, keep it forever)

Google signs the app for the store ("Play App Signing"); you sign each upload with your own
**upload key**. Make it with the `keytool` that comes with Java or Android Studio:

```
keytool -genkeypair -v -keystore kids-arcade-upload.jks -alias upload -keyalg RSA -keysize 2048 -validity 10000
```

It asks for a password and your name. **Never commit this file or its password to the repository**,
and keep a backup copy somewhere safe (if it's lost, Google can reset it, but it takes days).

### 3. Build the Play Store bundle (.aab)

Either way, every upload needs a bigger version number (`versionCode`).

**On GitHub (no Android Studio needed):** add four repository secrets yourself
(GitHub -> Settings -> Secrets and variables -> Actions -> New repository secret):

- `KIDS_ARCADE_KEYSTORE_BASE64`: the key file as text. On a Mac/Linux:
  `base64 -i kids-arcade-upload.jks | pbcopy` (Mac) or `base64 -w0 kids-arcade-upload.jks` (Linux);
  on Windows PowerShell: `[Convert]::ToBase64String([IO.File]::ReadAllBytes("kids-arcade-upload.jks"))`
- `KIDS_ARCADE_KEYSTORE_PASSWORD`: the password you picked
- `KIDS_ARCADE_KEY_ALIAS`: `upload`
- `KIDS_ARCADE_KEY_PASSWORD`: the same password (unless you gave the key its own)

Then **Actions** -> **Android app** -> **Run workflow** -> pick **release**. The signed bundle is
on the run's page under Artifacts (`kids-arcade-play-store-aab`). The run number becomes the
versionCode, so each new run is bigger.

**On your own computer:**

```
cd android && npm ci && npm run sync && cd android
export KIDS_ARCADE_KEYSTORE=/path/to/kids-arcade-upload.jks
export KIDS_ARCADE_KEYSTORE_PASSWORD='your password'
./gradlew bundleRelease -PversionCode=2 -PversionName=1.0.2
```

The bundle is `app/build/outputs/bundle/release/app-release.aab`.

### 4. Set up the app in Play Console

- **Create app**: name (up to 30 characters), default language, "Game", "Free".
  Free can't be changed to paid later.
- **Store listing**: short and full description, the 512 x 512 icon, the 1024 x 500 feature graphic,
  at least 2 phone screenshots, and 7-inch and 10-inch tablet screenshots (all in
  `docs/store/STORE-LISTING.md`). A contact email is required.
- **Privacy policy**: a public web address is required for every app, and especially for kids'
  apps, even when nothing is collected. Use the arcade's own privacy page:
  https://lavalynk.github.io/kidsgame/privacy.html (the Parent corner links to it, and the app
  carries a copy too).
- **App content** forms:
  - Ads: **No ads**.
  - App access: all of it works without signing in.
  - **Content rating** (the IARC questionnaire): cartoon "bonks", no blood, nothing scary, no
    purchases, no gambling. Expect Everyone / PEGI 3. Say there is no chat. "Play with friends"
    connects phones over the internet to play together; answer the "users interact" question
    honestly for that.
  - **Target audience and content**: pick the age groups (for example 5 and under, 6 to 8).
    Choosing any age under 13 puts the app under Google Play's **Families policy**:
    no ads or only Families-certified ad networks (there are none, good); no collecting or sending
    children's personal information; no location, no advertising ID, no device IDs; content suitable
    for kids; anything that leaves the app or contacts someone kept behind a grown-up check (the
    arcade's "Report a problem" email is in the Parent corner, which already has one). Your app must
    also follow COPPA (US) and similar laws.
  - **Data safety**: the app collects nothing about the child. Saves, stickers and settings stay on
    the phone (Android's own device backup may copy them to the family's Google account). In "play
    with friends" the phones swap only game moves, the animal picture and its color through the
    arcade's own game server, never the child's name (since the Dec 18 launch build). No ads, no
    analytics, no accounts.
  - Government apps, news, health, financial features: **No**.
- **Testing**: upload the .aab to **Internal testing** first (up to 100 testers by email, live in
  minutes), then **Closed testing** (the 12 testers for 14 days, for a new personal account), then
  **Production**. Read the **pre-launch report** Google makes on real devices after each upload.
- Kids' apps get a closer review; the first one can take several days.

### Things only you can do

Pay the fee, verify your identity, accept Google's agreements, make the upload key and keep it,
add the GitHub secrets, write the privacy policy address into the console, answer the content rating
and target audience questions, and press Publish.
