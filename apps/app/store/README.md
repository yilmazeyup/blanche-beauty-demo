# Blanche in the App Store and on Google Play

The member app (`apps/app`, Expo SDK 58) as it goes to the stores under Anka Enterprises' developer accounts. The web
build at https://myblanche.nl/app/ is the same app.

Version 1.0.0 is live since 25 Dec 2026: in the App Store (https://apps.apple.com/nl/app/blanche/id6851147423), approved
that evening, and on Google Play (https://play.google.com/store/apps/details?id=nl.myblanche.app), seen live the same
evening and offered in the Netherlands only. The website links to both: `STORES` in `site/website/js/core.js`.

Version 1.1.0 (build 2) went to both stores for review on 26 Dec 2026, and goes live by itself once approved. Whoever
opens the app stays in it: "Live op je hand" (her own hand with the colour, the shape and the nail art) is a screen of
the app, the privacy statement and the terms open on a sheet, and a picture she takes is kept among her photos.

## Set in the app

| | |
| --- | --- |
| Name | Blanche |
| iOS bundle id / Android package | `nl.myblanche.app` |
| Version | 1.1.0 — iOS `buildNumber` 2, Android `versionCode` 2 (raise both in `app.json` for every upload) |
| Expo slug / URL scheme | `blanche` / `myblanche://` |
| Icon | `assets/icon.png` (the script B on #FFFDF8, no transparency) |
| Android adaptive icon | `assets/adaptive-icon.png` (the B inside the safe zone) on #FFFDF8, also as the monochrome icon |
| Splash | `assets/splash-icon.png` (the Blanche wordmark) on #FFFDF8 |
| Encryption | `ios.config.usesNonExemptEncryption: false` (HTTPS only): no export compliance questions per upload |
| Android permissions | INTERNET, ACCESS_NETWORK_STATE, VIBRATE (haptics), CAMERA ("Live op je hand", asked for when she opens it; a phone without a camera can still install the app: `plugins/withOptionalCamera.js`). Keeping a picture among the phone's photos needs none (`modules/save-picture`, Android 10 and later; older phones get the share sheet). Removed: storage, microphone, overlay, biometrics |
| iOS permissions | camera ("Live op je hand") and adding to the photo library (only when she picks "Save Image" in the share sheet). The questions are in six languages: `locales/*.json` |
| The website in the app | "Live op je hand", the privacy statement and the terms are pages of myblanche.nl shown inside the app (`src/components/SiteView.tsx`, `site/website/js/in-app.js`): a change to them on the website is in the app at once, without a new version |
| Sign-in on the phone | kept in expo-secure-store (Keychain / Keystore), with the language and the moodboard |
| Privacy statement | https://myblanche.nl/privacy/ (linked in Instellingen and under every sign-in) |
| Account deletion | in the app: Profiel or Instellingen › "Account verwijderen"; on the web: https://myblanche.nl/account/ (sign in, then "Account verwijderen") |

`plugins/withReleaseSigning.js` signs the Android release build with the upload key in `play/signing/` (git-ignored).
`ios/` and `android/` are generated (`npx expo prebuild`) and git-ignored: change native things in `app.json` or a
plugin, never in those folders.

## How a new version is made

1. Raise `version`, `ios.buildNumber` and `android.versionCode` in `app.json` (and `version` in `package.json`).
   Expo's own modules must have the version in `node_modules/expo/bundledNativeModules.json`: a newer 58.x builds, but
   the iPhone app then closes at launch (26 Dec 2026).
2. **iOS**: `app-store/build-ipa.sh --upload` signs, builds and uploads it under Anka Enterprises' Apple account.
   Everything about the App Store record is in `app-store/README.md`.
3. **Android**: `play/build-aab.sh` makes `android/app/build/outputs/bundle/release/app-release.aab`, signed with the
   upload key in `play/signing/` (made by `play/make-upload-key.sh`, random password, never printed; both files are
   git-ignored: keep a copy in the owner's password manager). It uses the JDK 17 Gradle provisioned
   (`~/.gradle/jdks/eclipse_adoptium-17-aarch64-os_x.2/jdk-17.0.15+6`), the Android SDK in `~/Library/Android/sdk` and
   Node 22 from `~/.nvm`. Upload it in Play Console › Production. Look at it in Arabic on an Android 15 phone too:
   without `plugins/withTextAsMeasured.js` the last word of a button drops out of sight there.
4. Test before the upload: the iPhone simulator gives web views a test camera, so "Live op je hand", the picture and
   the share sheet work there too (the first picture takes about 40 seconds, only there).

**App Review login**: a review account with a fixed code (`HUIDLY_CUSTOMER_REVIEW_LOGIN` on Huidly's live Lambda; the
address and the code are kept by the owner, never in this repository). It stands in App Store Connect › App Review and
Play Console › App access. What that account books never blocks a time in the studio's agenda, sends no mail and stays
out of every team list.

## Review notes

App Store Connect › App Review Information: `app-store/review-notes.md`. Play Console › App access:

> Blanche is the booking app of a nail, lash and brow studio in Nijmegen (NL). Sign in on the "Profiel" tab with the
> e-mail address below; the app asks for a 6-digit code: use the code below (no e-mail is sent for this account).
> Bookings and orders of this account are marked as review data: they do not block real clients' times. Payments
> happen in the studio; the app sells nothing and has no in-app purchases (gift cards and passes are ordered in the
> app and paid in the studio).
> E-mail: (the review login's address) · Code: (the review login's code)

## App Privacy (App Store) and Data safety (Google Play)

Collected, linked to the client's account, used only for the app's functions (booking, her account, gift cards, Club),
not for tracking or ads, not sold or shared with third parties (Huidly runs on Amazon Web Services in Frankfurt and
mails through Amazon SES, as processors):

- Contact info: name, e-mail address, phone number (optional)
- Identifiers: user id (her account at Huidly)
- Purchases: gift card and pass orders (paid in the studio, no payment data in the app)
- User content: notes she writes with a booking; the looks she saves (moodboard) once she is signed in
- Other: appointments and waiting-list wishes, Club points

Not collected by the phone app: location, photos (the web build can send booking photos; the phone app has no photo
picker), the camera image of "Live op je hand" (worked out on the phone, never sent or stored by the app), health data, contacts, browsing history, diagnostics or crash data (no analytics SDK). Data is encrypted in
transit (HTTPS). Clients can delete their account in the app and on the web (above).

## Text and pictures

- `listing-nl.md` and `description-nl.txt`: every Dutch store text with its limit and length
- `screenshots.md`: which screens, which sizes, how
- `graphics/play-icon-512.png` (Play icon, with alpha) and `graphics/feature-graphic-1024x500.png` (Play feature graphic, 24-bit without alpha as Play asks)
