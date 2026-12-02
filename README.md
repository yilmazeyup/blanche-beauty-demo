# Blanche Beauty — demo

The website, member app and admin panel of **Blanche Beauty**, the nails, lashes and brows studio of Hawin and Kinga in
Nijmegen (only Nijmegen since 2 December 2026). They run on the studio's real data in Huidly, the program the studio works in: the menu and
prices, accounts, booking requests and gift cards. The studio answers the requests in its own admin panel, which shows
nothing but Huidly's data. The app keeps a few demo parts: Blanche Club, deals, passes and aftercare products, and no
real payments.

- Live demo: https://blanche.savastana.com/ (a start page with the website, the app and the admin panel side by side,
  in Dutch, English, Arabic, French, German and Italian)
- Website: https://blanche.savastana.com/website/
- Member app: https://blanche.savastana.com/app/
- Admin panel: https://blanche.savastana.com/admin/ (`?at=2026-10-28T14:20` sets the demo clock)
- Help page with a Dutch explainer video (subtitles in Dutch and English) and common questions in six languages:
  https://blanche.savastana.com/hulp/

## What's in it

**Website** (`site/website/`, plain HTML, CSS and ES modules, no build step): the menu with prices from Huidly, a page
per treatment with its steps, nail art, aftercare and questions, the shade studio on a real hand, looks to save and book,
gift cards, and Mijn Blanche. Booking is a request for a day and a part of the day that the studio confirms with an
exact time; nail art, the chosen colour, the look and "your moment" (quiet or a chat) go along in the request's note.
Sign-in is a code by e-mail. Everything goes to Huidly's customer API, `https://huidly.com/api/klant/blanche`
(contract: `docs/customer-api.md` in the huidly repository); `?api=local` points it at a Huidly running on this computer.
A sign-in on the site uses the same browser keys (`blanche-token`, `blanche-me`) the app will use on the same address.

**Live op je hand** (`site/website/kleurstudio/live/`, engine in `site/website/js/live-nails.js`) shows the visitor's own
hand in the camera, with the chosen colour, shape and nail art on the nails.
- **Hand tracking.** MediaPipe's hand landmarker finds 21 points per hand on the device. It lives in `vendor/mediapipe`
  (Apache-2.0, about 23 MB, served from this site; sources and checksums in its README).
- **Each nail's own outline.** NailNet, our own small nail model (about 100 k weights), looks at a crop around each
  nail and draws its outline; the colour is painted inside it. It runs with TensorFlow.js on the device (`vendor/nails`,
  `vendor/tfjs`). It was trained on openly licensed photos, credited in `vendor/nails/CREDITS.md`; the pipeline, the
  measurements and how it keeps learning are in `ml/nails/README.md`.
- **Drawing.** The finish (gloss, milky, chrome, shimmer) and the design (French tip, chrome, Blanche's Sparkle set,
  polka dots, stripes, flowers, mixed) go on top of the colour. Where NailNet is not loaded yet or finds no nail, the
  nail is drawn along the finger's last bone: the cuticle sits about halfway along it, and the width follows the
  spacing of the knuckles.
- **Back of the hand or palm.** The page tells them apart from MediaPipe's left/right call and the turn of wrist, index
  and pinky. From the palm side, only curled fingers show a nail.
- **Nothing leaves the device.** The page answers MediaPipe's usage log to Google itself, and its Content-Security-Policy
  blocks it as well.
- **Without a camera** it runs on a photo (`img/nails-hand.webp`).
- **For tuning,** `?punten=1` draws the 21 points and each finger's last bone.
- **To the booking.** The choice goes on as `?kleur`, `?vorm` and `?extra`; the request's note then says "Vorm: …".
- **From the app.** The app's shade studio links here, and `?terug=app` leads back.
- **To compare,** `?model=0` draws every nail from the finger's points only.

**Member app:** Blanche's menu and prices, booking with Hawin, Kinga or no preference and a time in Nijmegen, a
pass with a QR code, a refill suggestion with the same stylist, a shade studio that paints the polish on a real hand,
swipeable inspiration and stories, Blanche Club points and rewards, deals and passes, aftercare products, gift cards
and contact.

**Admin panel:** the studio's own day from Huidly: Hawin in the 3D studio and the agenda with the appointments she
confirmed, the live feed of requests and gift card orders, the open requests, refills, what was booked this week through
the website and the app, and the gift card orders. "Speel de dag af" replays the day.

The look is classic and calm, as Hawin asked on 2 December 2026: crème and sand, espresso text, one dark bordeaux for
booking only, Noto Serif Display for titles and Instrument Sans for the rest, square corners and hairlines, with the
Pinyon Script logo. The rules and their sources are in the side-session research notes (blanche-research-2026-12).

## Real and demo

The treatments, prices, addresses and Nijmegen opening hours are Blanche's own (blanchebeauty.nl, checked on 28 November
2026; Thursday until 21:00 as blanchebeauty.nl lists it since 1 December), and so are the photos of their work; the other photos are stock photos. Requests and
gift card orders from the website and the app are real: they reach the studio through Huidly, and the studio confirms or
cancels them in the admin panel's "Aanvragen" (Huidly mails the client). Demo values, in the app only: Blanche Club,
deals, passes and the aftercare products. Kinga's treatments and days are assumed (nails, every open day) until the
studio confirms them.

**App** (`apps/app`, `src/api.ts`): the menu from Huidly over the app's own data, sign-in with an e-mail code, booking
requests (day, part of the day, extras, colour, look, deal and "your moment" in the note), the QR ticket once the studio
confirms, Mijn with requests and gift card orders, and gift cards (`/cadeaukaart`). On the web the sign-in is kept under
the website's keys; on a phone it stays in memory until `expo-secure-store` is added.

**Admin panel** (`apps/admin`, `src/huidly/`) is the studio's own page on Huidly's data alone (since 30 November
2026): no demo team, clients, shop or Instagram. For the presentation it opens without signing in. It reads Huidly's
`GET paneel`, which gives every client only her first name and a key that stays the same for her.
- **3D studio and agenda:** Hawin and Kinga, each with the requests confirmed for her.
- **Requests:** the open requests, with their note split into extras, colour, look and moment.
- **Live feed, refills, the week's bookings via site and app, and the gift card orders** come from the same data
  (`src/huidly/real.ts`). The panel says "booked", not turnover: walk-ins and phone bookings are not in Huidly.
- **Answering:** confirming a request (an exact time) or moving a gift card order asks the team to sign in with an
  e-mail code right there (team token, 14 days). That also shows the clients' contact details. An e-mail login for the
  whole panel comes later.

`?api=local` points the website, app and panel at a Huidly on this computer.

## Structure

```
apps/app/          the member app (Expo SDK 58, Expo Router), also exported for the web
apps/admin/        the admin panel (Vite, React, Three.js)
packages/shared/   languages (nl, en, ar, fr, de, it), formatting, and the studio's data and texts
site/              the demo site's start page, the studio's website (site/website/), the help page (site/hulp/) and the
                   Instagram proposal (site/instagram/)
marketing/         Instagram for Blanche: marketing/instagram/build.mjs renders it into site/instagram/
scripts/           builds and serves the demo site the way GitHub Pages publishes it
```

## Run

```bash
npm install
npm run web
```

The app opens on http://localhost:8091; `npm run app` starts Expo for Expo Go or the iOS simulator.

The admin panel has its own install, outside the npm workspaces: npm 10 crashes while resolving Vite 8's optional peer
dependencies inside the workspace, so `apps/admin/.npmrc` turns automatic peer installs off and `@blanche/shared` is
linked with `file:`.

```bash
npm --prefix apps/admin install
npm run admin
```

It opens on http://localhost:5182. `npm run typecheck` checks both.

## The demo site

`npm run site` builds what GitHub Pages publishes into `_site/`: the start page from `site/index.html` at `/`, the app
at `/app/`, the admin panel at `/admin/`, and a copy of the app as `404.html`, so a link straight to a screen opens the
app on that screen. Everything else in `site/` is copied over as is: the website in `site/website/` and the help page in
`site/hulp/`. `npm run site:serve` then serves the result on http://localhost:8099/, the way GitHub Pages serves
blanche.savastana.com (`SITE_BASE=/folder` serves it under a folder). For work on the website alone, link it in so edits
show at once: `rm -rf _site/website && ln -s ../site/website _site/website`.

Every push to `main` builds the site and publishes it (`.github/workflows/pages.yml`).

## Instagram

https://blanche.savastana.com/instagram/ is a proposal for the studio's Instagram from 4 December 2026 to 3 January
2027, in the website's classic look, after Hawin's references (Blanche UK and MECCA) and the research. It has:
- thirteen feed posts on Tuesday, Thursday and Friday across three pillars (inspiration, trends, informative), light
  and dark in turn so the grid reads as a checkerboard, with three calm pins;
- eight highlight covers in one style and 22 stories;
- the bio, a calendar, Reel shot lists, and Dutch captions and alt texts for every post.

Notes on the page say what the studio still has to confirm, such as the gift card amounts and photos that were posted
before.

`node --experimental-websocket marketing/instagram/build.mjs` renders the images with Chrome. They are made from
Blanche's own photos (the Blanche Beauty part of the photo credits) in the website's fonts and colours. Prices come from
`site/website/data/catalog.json`. The script writes `site/instagram/`: the page, `teksten.txt` and a zip of everything.

Pass a file prefix (`08`, `hoogtepunt`, `verhaal`) to render only those images. The script checks each layout and warns
about text near an edge, under Instagram's bars in a story, or running into the footer. The images are committed,
because the Pages build does not run Chrome.

## Languages

Dutch is the source language. The app's texts live in `packages/shared/src/i18n/`, the panel's in
`apps/admin/src/i18n/`; every language file must provide the same keys as its `nl.ts`. In the app, switch language
under Instellingen; on the web, `?lang=ar` opens the demo in that language and `?intro=0` skips the opening animation.

## Photos

Sources are listed in `apps/app/assets/photos/CREDITS.md`.
