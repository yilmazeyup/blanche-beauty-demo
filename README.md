# Blanche Beauty — demo

The website, member app and admin panel of **Blanche Beauty**, the nails, lashes and brows studio of Hawin and Kinga in
Nijmegen (only Nijmegen since 2 December 2026). They run on the studio's real data in Huidly, the program the studio works in: the menu and
prices, accounts, booking requests and gift cards. The studio answers the requests in its own admin panel, which shows
nothing but Huidly's data. The app keeps a few demo parts, such as the aftercare products. Paying online is built in but
off until the studio connects its own payment account (see "Online payment and subscriptions").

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

## Online payment and subscriptions

Since 26 December 2026 the website, the app and the panel can take online payments and subscriptions, through Huidly.
Nothing changes for clients until the studio switches it on. Appointments are always paid in the studio.

| The studio has | Clients can |
| --- | --- |
| nothing switched on | order passes and gift cards and pay in the studio; ask about a subscription on WhatsApp |
| subscriptions on, no payment account | sign up for a subscription on the site or in the app, and pay each period in the studio |
| subscriptions on, Stripe linked and switched on | pay the first period online; the next ones are collected by themselves (SEPA direct debit, or her card) |
| Stripe linked and switched on | also pay passes and gift cards online |

- **The account is the studio's own** at Stripe, so the money goes straight to its bank. An admin presses one button in
  the panel under Betalingen, tells Stripe on Stripe's own pages who she is and where the money goes, and comes back to
  the panel (`?stripe=terug`; `?stripe=opnieuw` when the link was used up, then the panel goes on with a new one). Once
  Stripe has approved the account she switches online payment on; nothing changes for clients before that.
- **Conditions and prices** of the subscriptions are in the panel's Club: how often, how long an unused treatment stays
  good, a minimum term, and the switch.
- **Huidly's own clock starts every collection.** Stopping, withdrawing or deleting the account means nothing is
  collected after it. Huidly never sends money back by itself: the panel shows what has to go back, with a link to it in
  Stripe.
- **Coming back from paying:** always to `/betaald/` on the website (`site/website/js/pages/paid.js`), which asks Huidly how
  the payment went and, for someone who paid in the app, opens the app again (`myblanche://betaald`). The app's side is
  in `apps/app/src/pay.ts` and `src/app/(studio)/betaald.tsx`.
- **Trying it on this computer:** Huidly's `api/scripts/stripe-stand-in.mjs` acts as Stripe. Point the website, the app in
  the browser and the panel at that Huidly with `?api=local:7072`; a development build on a phone or simulator takes
  `EXPO_PUBLIC_LOCAL_HUIDLY=7072 EXPO_PUBLIC_LOCAL_SITE=http://localhost:8188/website npm run web`.

The contract is in `docs/customer-api.md` in the huidly repository.

## Structure

```
apps/app/          the member app (Expo SDK 58, Expo Router), also exported for the web
apps/admin/        the admin panel (Vite, React, Three.js)
packages/shared/   languages (nl, en, ar, fr, de, it), formatting, and the studio's data and texts
site/              the demo site's start page, the studio's website (site/website/), the help page (site/hulp/) and the
                   Instagram proposal (site/instagram/)
marketing/         Instagram for Blanche: marketing/instagram/build.mjs renders it into site/instagram/
scripts/           builds and serves the demo site the way GitHub Pages publishes it, and myblanche.nl (build-cf.mjs)
domain/            myblanche.nl: the Cloudflare Pages files (domain/pages/) and the Worker from before (for a rollback)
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

Every push to `main` builds the site and publishes it (`.github/workflows/pages.yml`); the same push publishes
myblanche.nl (`.github/workflows/myblanche.yml`, below).

## myblanche.nl

Blanche's own domain runs on Cloudflare Pages since 22 December 2026: the project `myblanche` (myblanche.pages.dev) in
the Cloudflare account that holds the zone myblanche.nl. Until then the Worker in `domain/worker.js` showed the demo's
GitHub Pages copy there and rewrote it on every request; it stays in the repo for a rollback.

`npm run build:cf` (`scripts/build-cf.mjs`) builds `_cf/site/`: the website at the root of the domain, and `/app/` and
`/admin/` in their own folders. The demo's help page and Instagram proposal (`/hulp/`, `/instagram/`) are only on the
demo's own address. The pages get at build time what the Worker did to them: the demo's address becomes myblanche.nl, the
demo's noindex comes out, and each page names its own address (canonical, og:url). It adds robots.txt, sitemap.xml
(every page and every service), the 404 page, the text of every page (below) and, from `domain/pages/`:
- `_headers`: pages, code, styles, data and NailNet (`vendor/nails/`) are checked again on every visit (`no-cache`);
  pictures, films, fonts and MediaPipe are kept a day by browsers while Cloudflare's own cache asks Pages again each
  time; the app's and the panel's build files (a hash in their name) a year;
- `_redirects`: old links to `/website/…` go to the same page at the root, and a folder without its slash to the folder
  (both 301, query and all);
- `_worker.js` with `_routes.json`: a small Function for only two things that files cannot do: a link to a treatment
  from before 2027, as the app still shares them (`/behandeling/?id=…`), goes on to the page of its service, and a link
  to a screen of the app (`/app/kleurstudio`) opens the app with status 200. Everything else is a plain file, so the free
  plan's 100,000 Worker requests a day are not spent on it.

Cloudflare Pages takes files up to 25 MiB and 20,000 files; the build stops above that (the help film was re-encoded
to 22 MiB for it).

### Found in search engines (since 1 January 2027)

The website draws itself in the browser, so its pages used to arrive empty: a reader without JavaScript (most SEO
checkers, Bing, link previews, AI assistants) found no word on them, and Google knew only one. Since then:

- **The text is in the page.** `scripts/prerender.mjs` runs the website's own code once per page while building, in Dutch
  and on the menu in `site/website/data/catalog.json`, and writes the result into the HTML with the facts for search
  engines (`site/website/js/facts.js`, schema.org: the studio, its services and prices, the questions of a page). In the
  browser the same code finds its text in place and changes only what differs (`put` in `site/website/js/core.js`). A
  page must therefore draw with `put`, and ask the browser for nothing before that which the script does not know.
- **Every service has its own page**, under the words people search for: `/behandelingen/biab-nagels/`, `nail-art`,
  `korean-lash-lift` and so on. `site/website/js/services.js` says which there are and which treatments of the menu stand
  on each; the texts, in six languages, are in `site/website/js/pages/service-texts.js`; `scripts/service-pages.mjs` makes
  the folders, with the title and description for the search results. A treatment the studio adds in Huidly shows on
  `/behandeling/?id=…` until it is added there; the build names the ones without a page.
- Titles stay under 60 characters and descriptions under about 155, each with the service and Nijmegen in it.
- https://myblanche.nl/ is registered in Google Search Console, with the line `google-site-verification` in
  `site/website/index.html` as the proof (it has to stay) and sitemap.xml as the list of pages.

When the studio changes its prices, the pages follow in the browser at once; update `data/catalog.json` with the next
change to the site, so the HTML, the titles and the descriptions say the same.

### Deploying

Every push to `main` publishes myblanche.nl (`.github/workflows/myblanche.yml`, from 22 December 2026): it typechecks,
runs `npm run build:cf` and then `npm run publish:cf`, which is `wrangler pages deploy _cf/site --project-name myblanche
--branch main`. It runs next to the demo's workflow and neither waits for the other; a newer push takes over from a
deploy still running. Pages switches to a deploy only once it is complete, so a failed or stopped one changes nothing.

It signs in with two repository secrets: `CLOUDFLARE_ACCOUNT_ID`, and `CLOUDFLARE_API_TOKEN`, the API token
"myblanche GitHub deploy" (Cloudflare dashboard → My Profile → API Tokens) that can do only one thing: edit Cloudflare
Pages in that account. Should it ever leak, roll it there and put the new value in the secret
(GitHub → Settings → Secrets and variables → Actions).

By hand (Node 22, with wrangler logged in to that Cloudflare account):

```bash
npm run deploy:cf
```

It publishes the working tree as it is, other sessions' uncommitted changes included, until the next push replaces it.
`npm run build:cf -- --reuse` lays out an earlier build again without building the app.

### What else belongs to it (Cloudflare dashboard, zone myblanche.nl)

- **Custom domains** of the Pages project: myblanche.nl and www.myblanche.nl (CNAMEs to myblanche.pages.dev, which
  Pages set itself).
- **Redirect Rules**: "www.myblanche.nl to myblanche.nl", 301 with path and query, except `/.well-known/acme-challenge/`
  (certificate checks for www).
- **Caching → Browser Cache TTL: Respect Existing Headers**. With Cloudflare's default (4 hours) it turns `no-cache` on
  `.js` and `.css` into four hours, the very thing that kept a phone on old code on 22 December.
- http goes to https by Pages itself; "Always Use HTTPS" stays off.

### Rolling back

The Worker is still deployed, only without its routes. To put it back in front of Pages (seconds, no DNS change):

```bash
cd domain && npx wrangler deploy
```

It adds its routes `myblanche.nl/*` and `www.myblanche.nl/*` again (`domain/wrangler.toml`) and shows the demo copy
from blanche.savastana.com as before. To return to Pages, delete those two routes under Workers Routes in the zone's
dashboard. Before 22 December the domain's A and AAAA records pointed at Mijndomein (213.249.67.10,
2a01:448:2001::10); neither setup needs them.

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
