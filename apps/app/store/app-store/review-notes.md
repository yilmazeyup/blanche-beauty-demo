# App Review Information › Notes (App Store Connect), since version 1.2.1

The text between the lines, as it stands in App Store Connect (max 4000 characters; 3713). Item 8 is what is new in
the version; change it for the next one. The demo account sees online payment at any time, also while the studio has it
switched off, and never gets to Stripe (Huidly, `offerOf` in `api/src/functions/club.js`).

---
Blanche: booking app of a nail, lash and brow studio in Nijmegen (NL), for its clients.

2. Purpose and audience: Blanche is the official app of Blanche, a nail, lash and brow studio in Nijmegen, the Netherlands, for the studio's clients. They see the menu with prices, book an appointment with a stylist at a free time (confirmed at once), see and cancel their appointments (free of charge up to 24 hours before), try the studio's gel colours, save looks they like, collect Club points, and buy gift cards, Club passes and a subscription to a regular treatment. It replaces booking by phone or WhatsApp.

3. Setup and access: nothing to set up. Browsing works without an account. To book or buy, sign in on the "Profiel" tab with an e-mail address; the app then sends a 6-digit code by e-mail (no password). For the review, use the demo account in the Sign-In Information fields: the e-mail address as user name and its fixed 6-digit code as password (no e-mail is sent for this account). What it books or buys is marked as review data: it blocks no real client's time and costs nothing. Account deletion: "Profiel" or "Instellingen" > "Account verwijderen".

4. External services: Huidly, the studio's own booking and client system (our backend, on Amazon Web Services in Frankfurt, EU); Stripe, for the studio's online payments, on Stripe's own hosted page in the system's browser sheet, so the app never sees or stores payment details; Amazon SES for the sign-in codes and confirmations by e-mail; the studio's own website myblanche.nl, whose privacy statement, terms and camera page show inside the app. No third-party sign-in, no analytics or advertising SDK, no AI service.

5. Regions: the app works the same in every region. Its content is the studio's own (menu, prices in euros, times in Amsterdam time); the interface opens in Dutch and can be switched to English, German, French, Italian or Arabic under "Instellingen" (Home or Profiel > the person or gear icon).

6. Regulation and third-party material: not a regulated industry (cosmetic nail, lash and brow services; no medical or financial services). Photos and videos are the studio's own work, shown with its clients' consent. Gel colour names and swatch pictures are those of its polish supplier (HEYLOVE by NAILSMADE), whose products it uses.

7. In-App Purchase: none. The app sells no digital content or features. All that is sold is for treatments given in person in the studio (gift cards, Club passes, a subscription to a treatment), so it is paid outside In-App Purchase (guideline 3.1.3(e)). Single appointments are paid in the studio.

8. Paying online, since 1.2.0; new in 1.2.1 is only that the subscriptions stand on top of the "Boeken" tab. Please sign in with the demo account first. For this account Stripe's page is skipped and a purchase counts as paid at once, so you can see everything behind it.
- Subscription: "Boeken" tab > tap a card under "Abonnementen" > tick the box > "Nu betalen". Then "Profiel" shows it, with "Opzeggen" (stop at any time; it runs on until its shortest term is over) and "Overeenkomst herroepen" (withdraw within 14 days).
- Club pass: "Club" tab > "Passen" > "Nu online betalen" > "Nu betalen".
- Gift card: "Shop" tab > "Bestel een cadeaubon" > "Nu online betalen" > "Nu betalen" (no real gift code is made for this account).
The studio has online payment switched on, so every client sees what you see.

9. Camera, since 1.1.0 (Home > Kleurstudio > "Live op je hand"): shows the client's own hand with a gel colour, nail shape and nail art. The image is worked out on the phone, never uploaded, and not stored by the app. Without a camera, "Probeer het met een foto" shows the same on a photo.
---
