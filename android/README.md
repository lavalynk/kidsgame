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
- **Spoken instructions** (how-to cards, Bubble School questions, Hold to hear) use the phone's own
  text-to-speech voice, because Android's web view has no voice of its own. Mute stops it at once.
- **Sound** starts after the first tap, as on the website (Android's rule for every app's web pages).
- **Saves** (players, stickers, trophies, pictures) stay on the phone, and Android's own backup
  can bring them back on a new phone.
- **Backup files** from the Parent corner ("Save a backup") go into the phone's Downloads folder on
  Android 10 and newer, with a short "Saved in Downloads" note. On Android 7 to 9 the share / save sheet
  opens instead, so a grown-up picks where it goes (Drive, Files, email). "Bring back a backup" opens
  Android's file picker, where Downloads is listed.
- **No service worker.** The website's offline helper (`sw.js`) is left out of the app on purpose:
  in the app every file is already on the phone, and a second saved copy could outlive an app update
  and show old games. The arcade's code already skips offline mode quietly when `sw.js` isn't there.
- The screen stays on while the arcade is open.
- On phones with a camera notch, the page stays just below the notch on older Android web views
  (the strip is the arcade's dark purple); newer ones draw under it and the arcade's own safe-area
  spacing keeps buttons clear.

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
  `ArcadeTtsPlugin.java` (the phone's own voice for spoken instructions, used by `arcade/voice.js`),
  `ArcadeFilesPlugin.java` (saving files such as the Parent corner backup: `window.ArcadeNativeFiles`
  and download links),
  `app/src/main/res/values/styles.xml` (dark purple, no white flash, opening screen),
  the launcher icons in `app/src/main/res/mipmap-*` (made from `icons/icon-maskable-512.png` and
  `icons/icon-512.png`) and `app/build.gradle` (version numbers, optional release signing).
- `.github/workflows/android.yml` (at the repository root): the GitHub build.

### Build it yourself (the same APK the GitHub build makes)

You need: **Node 22** (the GitHub build uses 22), **JDK 21**, and the **Android SDK with
platform 36** (Android Studio installs it; set `ANDROID_HOME` or let Android Studio write
`android/android/local.properties`). Everything else is pinned: `npm ci` installs the exact
Capacitor versions in `package-lock.json`, and Gradle downloads its own pinned version.

```
git checkout <the commit you want>       # e.g. main, or a commit id from GitHub
cd android
npm ci                                    # exact versions from package-lock.json
npm run sync                              # copies the games into the app, updates the project
cd android
./gradlew --no-daemon assembleDebug       # test APK: app/build/outputs/apk/debug/app-debug.apk
```

**Version numbers come from the arcade itself**, so one commit always gives the same numbers:
`sw.js` has `const VERSION = '202612182050'` (a date and time, updated with every arcade change).
The app turns it into versionName `2026.12.18.2050` and versionCode = the minutes from
2020-01-01 to that time (`3663170` for that example). Each arcade update makes a bigger number,
which is what Google Play needs. To see what a build got:
`$ANDROID_HOME/cmdline-tools/latest/bin/apkanalyzer manifest version-name app/build/outputs/apk/debug/app-debug.apk`
(and `version-code`), or on the phone: Settings -> Apps -> Kids Arcade (test), at the bottom.
`-PversionCode=...` and `-PversionName=...` still override them, if ever needed.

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

Every upload needs a bigger versionCode than the last one. It comes from the arcade's version
(see "Build it yourself"), so build each release from a commit whose arcade version is newer
than the last upload, and it's bigger by itself.

**On GitHub (no Android Studio needed):** add four repository secrets yourself
(GitHub -> Settings -> Secrets and variables -> Actions -> New repository secret):

- `KIDS_ARCADE_KEYSTORE_BASE64`: the key file as text. On a Mac/Linux:
  `base64 -i kids-arcade-upload.jks | pbcopy` (Mac) or `base64 -w0 kids-arcade-upload.jks` (Linux);
  on Windows PowerShell: `[Convert]::ToBase64String([IO.File]::ReadAllBytes("kids-arcade-upload.jks"))`
- `KIDS_ARCADE_KEYSTORE_PASSWORD`: the password you picked
- `KIDS_ARCADE_KEY_ALIAS`: `upload`
- `KIDS_ARCADE_KEY_PASSWORD`: the same password (unless you gave the key its own)

Then **Actions** -> **Android app** -> **Run workflow** -> pick **release**. The signed bundle is
on the run's page under Artifacts (`kids-arcade-play-store-aab`).

**On your own computer:**

```
cd android && npm ci && npm run sync && cd android
export KIDS_ARCADE_KEYSTORE=/path/to/kids-arcade-upload.jks
export KIDS_ARCADE_KEYSTORE_PASSWORD='your password'
./gradlew --no-daemon bundleRelease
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

### 5. Your release, step by step (all of this is yours to do)

1. Sign up for the Play Console and pass the identity check (section 1).
2. On your own computer, make the upload key with the `keytool` line in section 2. Put the
   `.jks` file and its password in your password manager and a backup; never in the repository.
3. Add the four GitHub secrets (section 3), or set the three `KIDS_ARCADE_*` variables locally.
4. Build the bundle: **Actions** -> **Android app** -> **Run workflow** -> **release**, then
   download `kids-arcade-play-store-aab` from the run's page and unzip it to get the `.aab`.
5. In Play Console: **Create app**, then fill in **Store listing**, **Privacy policy** and every
   **App content** form (section 4).
6. **Testing -> Internal testing -> Create new release**. Accept **Play App Signing** when asked
   (Google keeps the real signing key; yours is only for uploads). Upload the `.aab`, write a
   line of release notes, **Next**, **Save**, then **Start rollout to Internal testing**.
7. Add your own Gmail as a tester, open the opt-in link on your phone and install from Play.
   Read the **pre-launch report** a few hours later.
8. Then **Closed testing** with 12 testers for 14 days (new personal accounts), and
   **Production** -> **Create new release** -> pick the same bundle -> **Send for review**.
9. Next update: bump the arcade (its version changes), build a new release bundle, and
   **Create new release** on the track you're on.

### Things only you can do

Pay the fee, verify your identity, accept Google's agreements, make the upload key and keep it,
add the GitHub secrets, write the privacy policy address into the console, answer the content rating
and target audience questions, and press Publish.
