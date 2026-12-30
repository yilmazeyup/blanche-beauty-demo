# Blanche in the App Store and on Google Play

The member app (`apps/app`, Expo SDK 58) as it goes to the stores under Anka Enterprises' developer accounts. The web
build at https://myblanche.nl/app/ is the same app.

Version 1.0.0 is live since 25 Dec 2026: in the App Store (https://apps.apple.com/nl/app/blanche/id6851147423), approved
that evening, and on Google Play (https://play.google.com/store/apps/details?id=nl.myblanche.app), seen live the same
evening and offered in the Netherlands only. The website links to both: `STORES` in `site/website/js/core.js`.

Version 1.1.0 (build 2) is live since 26 Dec 2026 on Google Play and since 27 Dec in the App Store. Whoever opens the app
stays in it: "Live op je hand" (her own hand with the colour, the shape and the nail art) is a screen of the app, the
privacy statement and the terms open on a sheet, and a picture she takes is kept among her photos.

Version 1.2.0 (build 3) brings paying online: a subscription, a Club pass or a gift card is paid at once on Stripe's
page, which opens over the app, and the studio gets the money in its own Stripe account. What a client can pay online
comes from Huidly (`offer` of the Club): while the studio has it switched off, the app offers what 1.1.0 did (pay in the
studio). Sent to both stores for review on 29 Dec 2026 and released by hand on 30 Dec (App Store 15:44, Google Play about
15:45 Turkish time), right after the studio had switched online payment and subscriptions on. Managed publishing stays on
in Play Console: a next version waits there too, under "Publishing overview", until "Publish changes". Also new: the
keyboard no longer covers what she types, one tap is enough with the keyboard open, and a payment is picked up again when
the phone closed the app meanwhile.

**For the next version**: the studio chose a shortest term of six payments (30 Dec 2026: half a year for BIAB nude, a year
for what comes every two months). 1.2.0 says it on the page where she takes a subscription; the cards and the question
when she stops say it since that day too, in the web app at once and on the phones with the next version. The store text
does not mention it yet: under "Abonnement" in `description-nl.txt`, make the second line end in "Daarna schrijven we het
vanzelf af." and the last one "Opzeggen doe je zelf, met één tik in je profiel. Hoe lang je er minstens aan vastzit, staat
erbij voordat je betaalt."; in `app-store/review-notes.md`, item 8, "stop at any time; it runs on until its shortest term
is over".

## Set in the app

| | |
| --- | --- |
| Name | Blanche |
| iOS bundle id / Android package | `nl.myblanche.app` |
| Version | 1.2.0 — iOS `buildNumber` 3, Android `versionCode` 3 (raise both in `app.json` for every upload) |
| Expo slug / URL scheme | `blanche` / `myblanche://` |
| Icon | `assets/icon.png` (the script B on #FFFDF8, no transparency) |
| Android adaptive icon | `assets/adaptive-icon.png` (the B inside the safe zone) on #FFFDF8, also as the monochrome icon |
| Splash | `assets/splash-icon.png` (the Blanche wordmark) on #FFFDF8, 220 wide; on Android 180, because Android cuts the opening picture to a circle of 192 dp (until 1.1.0 both ends of the wordmark were cut off) |
| Encryption | `ios.config.usesNonExemptEncryption: false` (HTTPS only): no export compliance questions per upload |
| Android permissions | INTERNET, ACCESS_NETWORK_STATE, VIBRATE (haptics), CAMERA ("Live op je hand", asked for when she opens it; a phone without a camera can still install the app: `plugins/withOptionalCamera.js`). Keeping a picture among the phone's photos needs none (`modules/save-picture`, Android 10 and later; older phones get the share sheet). Removed: storage, microphone, overlay, biometrics |
| iOS permissions | camera ("Live op je hand") and adding to the photo library (only when she picks "Save Image" in the share sheet). The questions are in six languages: `locales/*.json` |
| The website in the app | "Live op je hand", the privacy statement and the terms are pages of myblanche.nl shown inside the app (`src/components/SiteView.tsx`, `site/website/js/in-app.js`): a change to them on the website is in the app at once, without a new version |
| Sign-in on the phone | kept in expo-secure-store (Keychain / Keystore), with the language, the moodboard and, for an hour, which payment is under way (`src/pay.ts`) |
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

App Store Connect › App Review Information: `app-store/review-notes.md`. Play Console › App content › App access, the
instruction next to the review login (max 500 characters; since 1.2.0):

> Blanche signs in with an e-mail address and a code, no password. Open the Profiel tab, enter the e-mail address above
> and tap 'Stuur mij een code'. No e-mail is sent for this account: type the 6-digit code from the password field and tap
> 'Inloggen'. You can book, cancel and buy a subscription (Boeken), a pass (Club) or a gift card (Shop). For this account
> Stripe's payment page is skipped: it counts as paid at once and costs nothing. English: Profiel > icon at the top >
> English.

## App Privacy (App Store) and Data safety (Google Play)

Collected, linked to the client's account, used only for the app's functions (booking, her account, gift cards, Club),
not for tracking or ads, not sold or shared with third parties (Huidly runs on Amazon Web Services in Frankfurt and
mails through Amazon SES, as processors):

- Contact info: name, e-mail address, phone number (optional)
- Identifiers: user id (her account at Huidly)
- Purchases: gift cards, passes and subscriptions she bought. Paid in the studio or on Stripe's own page: her bank or card
  details go to Stripe only and never pass through the app or Huidly, so they are not declared as collected (Apple's App
  Privacy Details and Google's Data safety help both say so for an outside payment service)
- User content: notes she writes with a booking; the looks she saves (moodboard) once she is signed in
- Other: appointments and waiting-list wishes, Club points

Not collected by the phone app: location, photos (the web build can send booking photos; the phone app has no photo
picker), the camera image of "Live op je hand" (worked out on the phone, never sent or stored by the app), health data, contacts, browsing history, diagnostics or crash data (no analytics SDK). Data is encrypted in
transit (HTTPS). Clients can delete their account in the app and on the web (above).

## Text and pictures

- `listing-nl.md` and `description-nl.txt`: every Dutch store text with its limit and length
- `screenshots.md`: which screens, which sizes, how
- `graphics/play-icon-512.png` (Play icon, with alpha) and `graphics/feature-graphic-1024x500.png` (Play feature graphic, 24-bit without alpha as Play asks)
