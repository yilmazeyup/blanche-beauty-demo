# Blanche — screenshots to take

Dutch app language, signed in with the App Review account (see README.md, "App Review"), so no real client shows. Real
photos only come from Blanche's own work, already in the app. No captions or frames are needed.

## Sizes

| Store | Size (portrait) | How many |
| --- | --- | --- |
| App Store, iPhone 6.9" (required) | 1320 × 2868 px | 3–10 |
| Google Play, phone | 1080 × 1920 px (long side at most twice the short side) | 2–8 |

No iPad screenshots: the app is iPhone-only (`supportsTablet: false`).

## The screens, in this order

1. **Home**, signed in, with an appointment booked: "Hey …", the ticket of the next appointment, the three crafts.
2. **Boeken**: the menu with prices (filter "Nagels").
3. **Afspraak**: BIAB with "Nail art toevoegen" open, a day, "Middag" and a time chosen.
4. **Bevestiging**: "It's a date" with the day and time tile (right after booking with the review account).
5. **Kleurstudio**: True Red on the hand, the colour families under it.
6. **Inspiratie**: a set of Blanche's (True Red or Blanche's Sparkle) to swipe.
7. **Profiel**: the planned appointment, the moodboard with two saved looks, "Mijn cadeaubonnen" if the review account
   has a paid gift card.
8. **Club** (only once Huidly's Club is live): the card with level and card number, the rewards. The review account
   has 0 points; do not add points to it only for the picture.

## How

- **Best: the store builds themselves.** iOS: the iPhone 16 Pro Max simulator (Xcode › Simulator; ⌘S saves a
  1320 × 2868 screenshot). Android: the emulator in ~/Library/Android/sdk (a Pixel with 1080 × 1920) or a phone.
- **Until a native build runs** (both need downloads first, see README.md): the web build shows the same screens. In
  Chrome, open https://myblanche.nl/app/?intro=0 , DevTools › device toolbar › "Edit…" › add a device of 440 × 956 at
  device pixel ratio 3 (for 1320 × 2868) or 360 × 640 at 3 (for 1080 × 1920), then "Capture screenshot". The web build
  has no phone status bar; Apple accepts screenshots without one.
