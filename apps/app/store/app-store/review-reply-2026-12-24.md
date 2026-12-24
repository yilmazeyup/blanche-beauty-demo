# Reply to App Review, 24 Dec 2026

Apple rejected 1.0.0 (1) on 24 Dec 2026 at 04:10 Turkish time under Guideline 2.1 (Information Needed). It asked for a
screen recording on a real iPhone (launch, the typical flow, sign-up, sign-in and account deletion) and for answers on
purpose, access, external services, regions, regulated material and In-App Purchase, in a reply and in App Review
Information › Notes.

Sent in App Store Connect at 09:18 with the recording: two iPhone clips of the TestFlight build joined into one,
2 min 23 s, silent. It is not kept in this repo because it shows the developer's own e-mail address. Points 2–7 are also
in App Review Information › Notes. Point 1 described the recording wrongly, so the correction below followed at 09:21.
Then the version was marked resolved and resubmitted through the API (README › Rejected and resubmitted):
WAITING_FOR_REVIEW.

## The reply, as sent

Hello App Review team,

Thank you for reviewing Blanche. Here is the information you asked for (also added to the Notes field).

1. Screen recording: attached. It was recorded on an iPhone with the latest iOS, with the TestFlight build of this version. It starts with launching the app and shows browsing the menu, signing in with the demo account, booking an appointment, the appointment under "Profiel" and cancelling it, and then creating a new account with a new e-mail address and deleting it ("Account verwijderen").

2. Purpose and audience: Blanche is the official app of Blanche, a nail, lash and brow studio in Nijmegen, the Netherlands, for the studio's clients. They see the studio's menu with prices, book an appointment with a stylist at a free time (confirmed at once), see and cancel their appointments (free of charge up to 24 hours before), try the studio's gel colours, save looks they like, collect Club points, and order gift cards and Club passes that are paid in the studio. It replaces booking by phone or WhatsApp and gives clients one place for their appointments.

3. Setup and access: nothing to set up. Browsing works without an account. To book or to see appointments, sign in on the "Profiel" tab with an e-mail address; the app then sends a 6-digit code by e-mail (no password). For the review, use the demo account in the Sign-In Information fields: the e-mail address as user name and its fixed 6-digit code as password (no e-mail is sent for this account). Bookings made with it are marked as review data and never block real clients' times. Account deletion: "Profiel" or "Instellingen" > "Account verwijderen".

4. External services: Huidly, the studio's own booking and client system (our backend, hosted on Amazon Web Services in Frankfurt, EU), for the menu, free times, bookings, accounts, gift cards and the Club; Amazon SES to e-mail the sign-in codes and booking confirmations. There is no third-party sign-in, no payment processor (nothing is paid in the app), no analytics or advertising SDK and no AI service.

5. Regions: the app works the same in every region. Its content is the studio's own (menu, prices in euros, times in Amsterdam time); the interface follows the phone's language (Dutch, English, German, French, Italian or Arabic).

6. Regulation and third-party material: not a regulated industry (cosmetic nail, lash and brow services; no medical or financial services). The studio's photos and videos are its own work, shown with its clients' consent. The gel colour names and swatch pictures are those of the studio's polish supplier (HEYLOVE by NAILSMADE), whose products the studio uses.

7. In-App Purchase: none. The app sells no digital content or features. Gift cards and Club passes are for services given in the studio and are paid there.

Kind regards,
Eyüp Yılmaz, Anka Enterprises LLC (the studio's app developer)

## The correction, as sent

Hello again,

A correction to point 1 of my message above, about the attached recording: it was made with a real client account, not with the demo account. In order, it shows: launching the app; signing in with an e-mail address and the 6-digit code that is e-mailed (sign-up and sign-in are the same step in this app: the first time, it creates the account); the profile, the menu and the Club; booking an appointment (treatment, stylist, day and time) and its confirmation; the appointment under "Profiel" with its "Annuleren" (cancel) button; signing out; signing in again; the same appointment, now cancelled ("Geannuleerd"); and deleting the account ("Account verwijderen" > "Ja, verwijderen"), after which the app confirms that the account has been deleted.

The demo account in the Sign-In Information fields works the same way, without an e-mail being sent.

Kind regards,
Eyüp Yılmaz
