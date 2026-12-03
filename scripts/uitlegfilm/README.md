# The explainer film on /hulp/

`site/hulp/blanche-uitleg.mp4` (with `.nl.vtt`, `.en.vtt`, `chapters.json` and `poster.jpg`) is made here. Made
again on 3 December 2026 for the classic look: the first film (28 October) still showed the pink-and-white design, Uden
and a made-up team, and its pipeline was lost with a scratchpad.

The film tells one story, recorded live from the local demo. Made a third time on the evening of 3 December, after the
meeting with Hawin: the brand is "Blanche", a booking is confirmed at once, there is a waiting list, and nails have a
length and a shape.

1. the website, signed out: the studio film under a big "Blanche", prices one click away, a treatment page with the
   studio's own sets (colour, length, shape), booking (nail art, length and shape, a day, a part of the day, a free
   time, confirmed at once; the 24-hour rule), the waiting list (chosen weekdays and parts of the day), the gift card
   (two years), the shade studio;
2. the app: Lotte, a sample client, signs in with an e-mail code, sees her ticket with the QR code, and books a new
   BIAB with Kinga at a free time, confirmed at once;
3. the admin panel (het beheerscherm): her booking is in under Online afspraken; on the waiting list a time that came
   free by a cancellation is offered to a waiting client by mail;
4. the app again: her new appointment under Mijn; then the closing title.

## Files

| File | What |
| --- | --- |
| `film.mjs` | The scenes: the words (`text`, `say` where the voice needs another spelling, `en` for the English subtitles), the page to open, the words beside the phone or the card at the bottom left, and the recorder's steps. |
| `record.mjs` | Records all scenes in one headless Chrome (1920 × 1080, Amsterdam time) → `work/raw/blanche-uitleg.mp4` + timeline. `--probe` only takes a screenshot per scene. |
| `cdp.mjs`, `page-helpers.js` | Chrome over the DevTools protocol; the soft cursor, the ring, the titles; finding things by their words, also inside the app's phone. |
| `stage.html` | The opening and closing title with the studio's own clips (copied to `_site/_film/` while recording). |
| `voice.mjs` | The Dutch voice from ElevenLabs (Ruth, `eleven_v4`, with character times) → `audio/`. **Costs credits**; without `--yes` it only counts. |
| `audio/` | The voice that was paid for, kept so the film can be cut again for free. |
| `test-voice.mjs` | A free stand-in voice (the Mac's Claire) to check the timing first. |
| `assemble.mjs` | Fits every scene to the voice and writes the film, the subtitles, the chapters and the poster → `work/out/`. Free. |
| `look.mjs` | Quick screenshots of any page, signed in or not, to write and check scenes. |
| `team-member.mjs` | Adds (or `remove`s) the local team member "Hawin" the panel scenes sign in as. |

`work/` holds the recordings and the output (git-ignored); `FILM_WORK=<dir>` puts it elsewhere.

## Making it again

```sh
# 1. the demo, built and served, and a local Huidly with the test data and the sample client
npm run site && npm run site:serve                       # :8099
#    in ~/Projects/huidly/api: func start on :7071 (local.settings.json: dev tables, HUIDLY_DEV=1), then
node scripts/blanche-test-data.mjs refresh
node scripts/blanche-test-data.mjs member lotte@example.com "Lotte de Vries"   # once
#    back here: a team member named Hawin for the panel's top bar (dev tables only; `remove` afterwards)
node team-member.mjs

# 2. check the steps, then record (about 9 minutes)
node record.mjs --probe        # screenshots in work/probe/
node record.mjs

# 3. the voice (only after the owner's OK on the cost), then the film
node voice.mjs                 # counts: 3,075 characters; voiced on 3 Dec for 1,023 credits
node voice.mjs --yes
node assemble.mjs              # or first: node test-voice.mjs work/test && node assemble.mjs --audio work/test
cp work/out/blanche-uitleg.* work/out/chapters.json work/out/poster.jpg ../../site/hulp/
```

The recording really books in the app and offers a freed time in the panel, on the local Huidly only; run `refresh`
(it also puts two clients on the waiting list and frees one time) before every recording so the story starts the same
way. After a day of local tests the sample client may hit Huidly's sign-in limit (six codes an hour): wait an hour or
clear the local `rates` rows. Changing a scene's words means voicing again (the
voice is one piece); changing only the steps or the look means recording and assembling again, for free.
