# Blanche in the App Store (iOS)

Set up on 23 Dec 2026 under Anka Enterprises' Apple developer account (team `XJ4335QPQP`, Apple ID of the account
holder eyup.yilmaz@manaliza.com), the same account as Manaliza Pro.

| | |
| --- | --- |
| App Store Connect app | "Blanche", id `6851147423`, SKU `blanche-ios`, primary language Dutch |
| Bundle id | `nl.myblanche.app` (registered through the API, id `ZXF75R4LR2`) |
| Signing | distribution certificate "Apple Distribution: ANKA ENTERPRISES LLC" (`SL6Y882634`, until 23 Dec 2027) in `~/Library/Keychains/manaliza-imza.keychain-db`; App Store profile "Blanche App Store" (`2S3N6XZ2A4`, until 23 Dec 2027) in `~/Library/Developer/Xcode/UserData/Provisioning Profiles/` |
| API key | the team's App Store Connect key in the login Keychain (`-a manaliza-pro`: `manaliza-asc-api-key` as base64 .p8, `manaliza-asc-api-key-id`, `manaliza-asc-issuer-id`). Never printed |

## A new version

1. Raise `expo.version` and `expo.ios.buildNumber` in `apps/app/app.json`.
2. `apps/app/store/app-store/build-ipa.sh --upload` (prebuild → pods → archive → `build/ipa/Blanche.ipa` → validate and upload
   with `altool`). About 7 minutes; Apple then processes the build for 15–40 minutes (TestFlight › Build Uploads).
3. In App Store Connect: a new version, its "What's new" text, the build, then "Add for Review".

The team has no registered devices, so Xcode's automatic signing cannot make a development profile: the build signs
by hand with `sign-appstore.xcconfig` (only the app target gets the profile) and `ExportOptions.plist`.

## Tools

- `asc.py`: App Store Connect API calls (`python3 asc.py GET /v1/apps?filter[bundleId]=nl.myblanche.app`), used for
  the bundle id, the profile, the texts, the age rating, the review contact and the screenshots.
- Screenshots: `../screenshots/app-store/` (1320 × 2868, iPhone 6.9"), taken from the live web build of the app
  (https://myblanche.nl/app/) in headless Chrome at 440 × 956 CSS pixels × 3.

## Filled in on 23 Dec 2026

- Texts from `../listing-nl.md` and `../description-nl.txt` (name, subtitle, promotional text, keywords, description,
  support and marketing URL https://myblanche.nl/, privacy policy https://myblanche.nl/privacy/, © 2026 Blanche).
- Category Lifestyle; age rating 4+ (every question "none"/"no"); content rights: uses third-party content (the
  HEYLOVE swatch photos, credited).
- App Privacy (published): name, e-mail, phone, user id, purchases, other user content, other data; all for app
  functionality, linked to the user, no tracking (as in `../README.md`).
- Price free; available in 174 countries and regions (China mainland left out: it asks for an ICP filing and a
  security assessment).
- App Review contact: the developer (Eyüp Yılmaz, the account's e-mail and phone); notes in English; sign-in required.
  The sign-in itself (the review account's e-mail and code) is typed in by the owner, never by an assistant.

## Submitted

23 Dec 2026, 15:28 Turkish time: version 1.0.0 (build 1) went to App Review (review submission
`1f746bd1-0d3a-4207-b1fd-0ebefbfbd85b`), released automatically once approved. Before that the owner declared Anka
Enterprises a trader under the EU Digital Services Act (Business › Agreements; contact +1 617 982 3424 and
eyup.yilmaz@manaliza.com, shown on the EU product page) and pasted the review account's sign-in into App Review
Information.

## Rejected and resubmitted

24 Dec 2026, 04:10 Turkish time: rejected under Guideline 2.1 (Information Needed). Apple wanted a screen recording on
a real iPhone and answers on purpose, access, external services, regions, regulated material and In-App Purchase.
Answered at 09:18 in App Store Connect with a recording of the TestFlight build (review-recording-2026-12-24.mp4) and
the answers (review-reply-2026-12-24.md, with the correction sent at 09:21); the same answers are in App Review
Information › Notes. Resubmitted at 09:21: WAITING_FOR_REVIEW.

After a rejection, the submission page's "Resubmit to App Review" button was greyed out. The API does it: mark the
rejected item resolved, then submit the same review submission again.

```
python3 asc.py GET /v1/reviewSubmissions/<submission id>/items
python3 asc.py PATCH /v1/reviewSubmissionItems/<item id> '{"data":{"type":"reviewSubmissionItems","id":"<item id>","attributes":{"resolved":true}}}'
python3 asc.py PATCH /v1/reviewSubmissions/<submission id> '{"data":{"type":"reviewSubmissions","id":"<submission id>","attributes":{"submitted":true}}}'
```

## Approved

25 Dec 2026, about 21:50 Turkish time: version 1.0.0 (build 1) approved and live at once in 174 countries and regions:
https://apps.apple.com/nl/app/blanche/id6851147423. The website links to it since 26 Dec 2026.

## Version 1.1.0

26 Dec 2026, 12:41 Turkish time: version 1.1.0 (build 2) went to App Review (review submission
`d274451d-9472-446a-a7e8-2c3baeccd8fc`), released automatically once approved. New in it: "Live op je hand" as a screen
of the app, with the camera (`NSCameraUsageDescription`) and "save to your photos" (`NSPhotoLibraryAddUsageDescription`),
both explained in the app's six languages. The review notes say what the camera is for and that the image stays on the
phone. Apple processed the build in three minutes this time. TestFlight group "Anka intern" gets every build by itself.

Approved on 27 Dec 2026, 21:05 Turkish time, and live at once.

## Version 1.2.0

29 Dec 2026, 12:06 Turkish time: version 1.2.0 (build 3) went to App Review (review submission
`6d28ec8a-6bd5-435a-a273-93d1964c1025`). New in it: paying online on Stripe's page for a subscription, a Club pass or a
gift card. It was released by hand (`releaseType` `MANUAL`): approved, it waited as "Pending Developer Release" until the
studio had switched online payment and subscriptions on, because the store texts say so. Released on 30 Dec 2026, 15:44
Turkish time, with:

```
python3 -I asc.py POST /v1/appStoreVersionReleaseRequests '{"data":{"type":"appStoreVersionReleaseRequests","relationships":{"appStoreVersion":{"data":{"type":"appStoreVersions","id":"b6945477-8e7a-4083-b2b4-c757b629e78a"}}}}}'
```

The version, its texts and the submission were made through the API (`appStoreVersions`, `appStoreVersionLocalizations`,
`appStoreReviewDetails`, `reviewSubmissions`); the screenshots and the review account's sign-in came along from 1.1.0.

## Version 1.2.1

31 Dec 2026, 12:19 Turkish time: version 1.2.1 (build 4) went to App Review (review submission
`1efe423b-776c-4958-b781-346a13193e37`), released automatically once approved (`releaseType` `AFTER_APPROVAL`). New in
it: the subscriptions stand on top of "Boeken". The description says that she stops a subscription herself and reads the
shortest term before she pays; item 8 of the review notes says where the subscriptions are now. The screenshots came along
from 1.2.0: `2-boeken.png` still shows the page without the row of subscriptions.

From April 2027 Apple takes only builds made with Xcode 27 or later (upload warning 90725; 1.2.1 is made with the iOS
26.2 SDK).
