// Blanche's explainer film for /hulp/ (Dutch voice, Dutch and English subtitles). Made again on 3 Dec 2026 after the
// classic redesign (the first film, 28 Oct, still showed the pink-and-white look, Uden and the made-up team), and again
// the same evening after the meeting with Hawin: the brand is "Blanche", a booking is confirmed at once (a day, a part of
// the day, a free time), there is a waiting list, and nails have a length and a shape.
//
// One story, recorded against the local Huidly (?api=local, HUIDLY_DEV=1) so nothing reaches huidly.com:
// the website (signed out: the studio, prices, a treatment with its sets, booking, the waiting list, gift cards, the
// shade studio) → the app (Lotte, a sample client, signs in with a code and books a new set with Kinga) → the admin
// panel, het beheerscherm (her booking is in; the waiting list with a freed time, offered by mail) → the app again (her
// appointment) → the end.
//
// Per scene: `text` is what the subtitles show and the voice reads, `say` only where the voice needs another spelling,
// `en` the English subtitle (as many sentences as `text`), `chapter` where a chapter of the help page starts,
// `open` a page to load before the scene (a new take: takes are joined with a short cross-fade), `side` the words
// beside the phone (app scenes), `label` the card at the bottom left (website and panel), `steps` what the recorder
// does (see record.mjs), `phone: true` when the steps point inside the app's phone.
export const film = {
  id: 'blanche-uitleg',
  client: { email: 'lotte@example.com', name: 'Lotte de Vries' },
  team: { email: 'hawin.film@example.com' },
  scenes: [
    {
      chapter: 'welcome',
      open: '/_film/stage.html#intro',
      settle: 3500,
      text: 'Welkom bij Blanche: nagels, wimpers en brows in Nijmegen. In drie minuten zie je hoe een klant boekt, op de website en in de app, en wat jij daarvan ziet in het beheerscherm.',
      en: 'Welcome to Blanche: nails, lashes and brows in Nijmegen. In three minutes you will see how a client books, on the website and in the app, and what you see of it in the admin panel.',
      steps: [{ hideCursor: true }, { wait: 1200 }, { eval: 'window.stage.reveal()' }, { wait: 3000 }],
    },
    {
      chapter: 'website',
      open: '/website/?api=local',
      settle: 4500,
      label: { eyebrow: 'De website', title: 'Je eigen *studio*' },
      text: 'De website begint met een grote Blanche en je eigen studio, in filmpjes van je Instagram. Daaronder staat het aanbod: nagels, wimpers en brows.',
      en: 'The website opens with a big Blanche and your own studio, in clips from your Instagram. Below it is what you offer: nails, lashes and brows.',
      steps: [{ rest: [1500, 640], ms: 10 }, { wait: 1200 }, { point: { css: '.hero-name' }, after: 1800 }, { unring: true }, { wait: 2600 }, { scroll: { css: '#aanbod' }, block: 'start', ms: 1800 }, { wait: 1800 }],
    },
    {
      label: { eyebrow: 'De website', title: 'Prijzen, één *klik* verder' },
      text: 'De prijzen staan niet op de voorpagina. Wie ze wil zien, klikt op Bekijk prijzen: dan staat het hele menu er, met de tijd en de prijs.',
      en: 'Prices are not on the front page. Anyone who wants them clicks on See prices: then the whole menu is there, with the time and the price.',
      steps: [{ scrollBy: -2400, ms: 1500 }, { wait: 300 }, { shot: '3a' }, { click: 'Bekijk prijzen', ring: true, after: 2800 }, { shot: '3b' }, { scrollBy: 420, ms: 1600 }, { wait: 1000 }],
    },
    {
      label: { eyebrow: 'De website', title: 'Elke behandeling *apart*' },
      text: 'Elke behandeling heeft een eigen pagina: hoe het gaat, hoe lang het mooi blijft, en de sets van de studio zelf, elk met de kleur, de lengte en de vorm.',
      en: "Every treatment has its own page: how it works, how long it stays beautiful, and the studio's own sets, each with its colour, length and shape.",
      steps: [{ click: { css: 'a.menu-row-main', text: 'BIAB + gelkleur', starts: true }, ring: true, after: 2600 }, { scrollBy: 640, ms: 2000 }, { wait: 900 }, { scroll: { css: '.looks-band' }, block: 'center', ms: 2000 }, { wait: 600 }, { point: { css: '.looks-band .look-spec', nth: 0 }, after: 2000 }, { unring: true }],
    },
    {
      open: '/website/afspraak/?api=local&behandeling=biab-color',
      settle: 3500,
      label: { eyebrow: 'De website', title: 'Meteen *boeken*' },
      text: 'Boeken gaat in een paar klikken. Je klant kiest de behandeling, eventueel nail art, en de lengte en vorm van haar nagels. Dan een dag, een dagdeel en een vrije tijd.',
      en: 'Booking takes a few clicks. Your client chooses the treatment, any nail art, and the length and shape of her nails. Then a day, a part of the day and a free time.',
      steps: [
        { rest: [1500, 520], ms: 10 },
        { wait: 700 },
        { click: 'Chrome', ring: true, after: 1000 },
        { click: { css: '.nail-pick label', text: 'Middel' }, ring: true, after: 900 },
        { click: { css: '.nail-pick label', text: 'Amandel' }, ring: true, after: 1000 },
        { scroll: { css: '#b-when' }, block: 'start', ms: 1400 },
        { wait: 900 },
        { click: { css: 'label.day:not(.closed):not(.full)', nth: 1 }, ring: true, after: 1200 },
        { click: { css: '#b-slot label', text: 'Middag', exact: false }, ring: true, after: 1100 },
        { click: { css: '#b-slot .times label', nth: 4 }, ring: true, after: 1300 },
      ],
    },
    {
      label: { eyebrow: 'De website', title: 'Meteen *vast*' },
      text: 'Ze laat nog weten of ze liever rustig zit of gezellig wil kletsen, en met één klik staat de afspraak meteen vast. Gratis verzetten of annuleren kan tot 24 uur van tevoren.',
      say: 'Ze laat nog weten of ze liever rustig zit of gezellig wil kletsen, en met één klik staat de afspraak meteen vast. Gratis verzetten of annuleren kan tot vierentwintig uur van tevoren.',
      en: 'She also says whether she would rather sit quietly or have a chat, and with one click the appointment is confirmed at once. Moving or cancelling is free until 24 hours before.',
      steps: [{ click: { css: '#b-moment label', text: 'Gezellig kletsen', exact: false }, ring: true, after: 1400 }, { point: { text: 'Gratis verzetten', exact: false }, after: 2600 }, { unring: true }, { wait: 600 }],
    },
    {
      label: { eyebrow: 'De website', title: 'De *wachtlijst*' },
      text: 'Past geen enkele tijd, of is de dag vol? Dan zet ze zich op de wachtlijst: voor die ene dag, of voor vaste dagen, zoals elke dinsdag en donderdag in de avond. Komt er een plek vrij, dan krijgt ze een mail.',
      en: 'No time that fits, or is the day full? Then she joins the waiting list: for that one day, or for set days, like every Tuesday and Thursday evening. When a spot opens up, she gets an e-mail.',
      steps: [
        { click: { css: '[data-wait-toggle]' }, ring: true, after: 1300 },
        { click: { css: '.wait-box label', text: 'gekozen dagen', exact: false }, ring: true, after: 1200 },
        { click: { css: '.wait-days label', text: 'di' }, ring: true, after: 700 },
        { click: { css: '.wait-days label', text: 'do' }, ring: true, after: 700 },
        { click: { css: '.wait-box label', text: 'Ochtend' }, after: 500 },
        { click: { css: '.wait-box label', text: 'Middag' }, after: 900 },
        { point: { css: '[data-wait-join]' }, after: 1800 },
        { unring: true },
      ],
    },
    {
      open: '/website/cadeaubon/?api=local',
      settle: 3200,
      label: { eyebrow: 'De website', title: 'Cadeaubonnen' },
      text: 'Een cadeaubon bestelt ze met een vast bedrag of een eigen bedrag. Ze betaalt als ze hem ophaalt, en hij is twee jaar geldig.',
      en: 'She orders a gift card with a set amount or an amount of her own. She pays when she picks it up, and it is valid for two years.',
      steps: [{ rest: [1500, 520], ms: 10 }, { wait: 500 }, { click: '€ 75', ring: true, after: 1200 }, { click: 'Eigen bedrag', ring: true, after: 900 }, { type: '40', into: { css: 'input[type="number"], input[inputmode="numeric"]', nth: 0 }, after: 1200 }, { point: { text: 'Twee jaar geldig', exact: false }, after: 1800 }, { unring: true }],
    },
    {
      open: '/website/kleurstudio/?api=local',
      settle: 3500,
      label: { eyebrow: 'De website', title: 'De *kleurstudio*' },
      text: 'In de kleurstudio zie je elke kleur meteen op een hand. En met Live op je hand, via de camera, zelfs op je eigen hand.',
      en: 'In the shade studio you see every colour on a hand straight away. And with Live on your hand, through the camera, even on your own hand.',
      steps: [{ rest: [1500, 520], ms: 10 }, { wait: 600 }, { scrollBy: 260, ms: 1400 }, { click: { css: 'button.ks-swatch', text: 'Cherry Cola', exact: false }, ring: true, after: 1700 }, { click: { css: 'button.ks-swatch', text: 'Peony', exact: false }, ring: true, after: 1700 }, { point: { text: 'Probeer het live', exact: false }, after: 1800 }, { unring: true }],
    },
    {
      chapter: 'app',
      open: '/app/mijn?api=local',
      settle: 6500,
      phone: true,
      side: { eyebrow: 'De app', title: 'Inloggen met een *code*', text: 'Geen wachtwoord: een code van zes cijfers per e-mail.' },
      text: 'Dan de app, voor je vaste klanten. Inloggen gaat zonder wachtwoord: je klant vult haar e-mailadres in en krijgt een code van zes cijfers.',
      en: 'Then the app, for your regular clients. Signing in needs no password: your client enters her e-mail address and gets a six-digit code.',
      steps: [{ rest: [1300, 600], ms: 10 }, { wait: 900 }, { type: 'lotte@example.com', into: { css: 'input[type="email"], input[inputmode="email"], input' }, speed: 60, after: 600 }, { click: 'Stuur mij een code', ring: true, after: 150 }, { takeCode: true, after: 1400 }],
    },
    {
      phone: true,
      side: { eyebrow: 'De app', title: 'Hey *Lotte*', text: 'Haar volgende afspraak, meteen bovenaan.' },
      text: 'Daarna begroet de app haar bij naam, met haar volgende afspraak erbij.',
      en: 'Then the app greets her by name, with her next appointment.',
      steps: [{ typeCode: true, after: 2200 }, { click: 'Home', after: 2400 }],
    },
    {
      phone: true,
      side: { eyebrow: 'De app', title: 'Een ticket met *QR*', text: 'Om in te checken bij de balie.' },
      text: 'Een bevestigde afspraak is een ticket, met een QR-code om in te checken bij de balie.',
      en: 'A confirmed appointment is a ticket, with a QR code to check in at the desk.',
      steps: [{ click: { text: 'Je volgende afspraak', exact: false }, ring: true, after: 2600 }, { scrollBy: 360, ms: 1600, phone: true }, { wait: 1600 }],
    },
    {
      phone: true,
      side: { eyebrow: 'De app', title: 'Tijd voor een *verse set*', text: 'Na een paar weken stelt de app een nieuwe set voor.' },
      text: 'Terug op het beginscherm: is haar set een paar weken oud, dan stelt de app voor om een nieuwe te boeken.',
      en: 'Back on the home screen: when her set is a few weeks old, the app suggests booking a new one.',
      steps: [{ click: { text: 'Terug naar home', exact: false }, after: 1700 }, { point: { text: 'Tijd voor een', exact: false }, after: 1400 }, { click: { text: 'volgende set', exact: false }, ring: true, after: 2200 }],
    },
    {
      phone: true,
      side: { eyebrow: 'De app', title: 'Bij *wie*?', text: 'Hawin, Kinga, of geen voorkeur.' },
      text: 'Boeken gaat zoals op de website. Hier kiest ze ook bij wie: Hawin, Kinga, of geen voorkeur. Dan een dag, een dagdeel en een tijd. Eén tik op Boek nu, en de afspraak staat vast.',
      en: 'Booking works as on the website. Here she also chooses who: Hawin, Kinga, or no preference. Then a day, a part of the day and a time. One tap on Book now, and the appointment is confirmed.',
      steps: [
        { click: 'Kinga', ring: true, after: 1400 },
        { click: { text: 'Middag', exact: false }, ring: true, after: 1200 },
        { click: { text: '13:00' }, block: 'center', ring: true, after: 1200 },
        { click: 'Boek nu', ring: true, after: 2800 },
      ],
    },
    {
      chapter: 'studio',
      open: '/admin/?api=local',
      settle: 7000,
      label: { eyebrow: 'Het beheerscherm', title: 'Vandaag, uit *Huidly*' },
      text: 'Dan jouw kant: het beheerscherm. Hier zie je wat er vandaag geboekt is, rechtstreeks uit Huidly. En de studio staat er live in 3D: wie er nu in de stoel zit, en bij wie.',
      say: 'Dan jouw kant: het beheerscherm. Hier zie je wat er vandaag geboekt is, rechtstreeks uit Huidly. En de studio staat er live in drie-dee: wie er nu in de stoel zit, en bij wie.',
      en: 'Then your side: the admin panel. Here you see what has been booked today, straight from Huidly. And the studio is there live in 3D: who is in the chair right now, and with whom.',
      steps: [{ rest: [1500, 560], ms: 10 }, { wait: 1200 }, { point: { css: '.kpis, .cards, .stats', nth: 0 }, ring: true, after: 2400 }, { unring: true }, { scroll: { css: '#studio' }, block: 'start', ms: 1800 }, { wait: 3800 }],
    },
    {
      label: { eyebrow: 'Het beheerscherm', title: 'De *agenda*' },
      text: 'In de agenda zie je de dag per stylist, met wat er via de website en de app binnenkwam.',
      en: 'The diary shows the day per stylist, with what came in through the website and the app.',
      steps: [{ scroll: { css: '#agenda' }, block: 'start', ms: 1600 }, { wait: 1000 }, { point: { css: '#agenda .block', nth: 0 }, after: 2400 }, { unring: true }],
    },
    {
      label: { eyebrow: 'Het beheerscherm', title: 'Online *geboekt*' },
      text: 'Lottes afspraak staat al bij Online afspraken: geboekt, met de dag, de tijd en bij wie. Bevestigen hoeft niet meer.',
      en: "Lotte's appointment is already under Online appointments: booked, with the day, the time and with whom. There is nothing left to confirm.",
      steps: [
        { scroll: { css: '#requests' }, block: 'start', ms: 1600 },
        { wait: 500 },
        { click: { css: '#requests .req-seg button', text: 'Komend', exact: false }, ring: true, after: 1200 },
        { point: { css: '#requests .req-name', text: 'Lotte de Vries' }, after: 1300 },
        { point: { css: '#requests li.req', nth: 0 }, after: 1800 },
        { unring: true },
      ],
    },
    {
      label: { eyebrow: 'Het beheerscherm', title: 'De *wachtlijst*' },
      text: 'Op de wachtlijst zie je wie er wacht, en welke vrije tijden bij haar passen. Een tijd die net door een annulering vrijkwam, valt meteen op. Tik erop, en Huidly mailt haar een knop om te boeken.',
      en: 'On the waiting list you see who is waiting, and which free times suit her. A time that just came free through a cancellation stands out straight away. Tap it, and Huidly e-mails her a button to book.',
      steps: [
        { scroll: { css: '#waitlist' }, block: 'start', ms: 1600 },
        { wait: 600 },
        { point: { css: '#waitlist .wait-list .req-name', text: 'Marloes', exact: false }, after: 1300 },
        { click: { css: '#waitlist .wait-time.is-freed', nth: 0 }, ring: true, after: 1400 },
        { type: 'Er is net iets vrijgekomen, leuk als je komt!', into: { css: '#waitlist textarea', nth: 0 }, speed: 45, after: 700 },
        { click: { text: 'Laat het haar weten', exact: false, within: 'css:#waitlist' }, ring: true, after: 2400 },
      ],
    },
    {
      label: { eyebrow: 'Het beheerscherm', title: 'Tijd voor een *refill*' },
      text: 'Bij Tijd voor een refill zie je wie bijna toe is aan een nieuwe set, en nog niets gepland heeft.',
      en: 'Under Time for a refill you see who is almost due for a new set and has nothing planned yet.',
      steps: [{ scroll: { css: '#refills' }, block: 'start', ms: 1600 }, { wait: 800 }, { point: { css: '#refills li', nth: 0 }, after: 2400 }, { unring: true }],
    },
    {
      label: { eyebrow: 'Het beheerscherm', title: '*Cadeaubonnen*' },
      text: 'En een bestelde cadeaubon zet je op klaar zodra hij opgehaald kan worden. Ook dan krijgt de klant meteen een mail.',
      en: 'And you mark an ordered gift card as ready as soon as it can be picked up. The client gets an e-mail then too.',
      steps: [{ scroll: { css: '#shop' }, block: 'start', ms: 1600 }, { wait: 600 }, { select: { css: '#shop select', nth: 0 }, value: 'Klaar om op te halen', after: 1800 }],
    },
    {
      chapter: 'end',
      open: '/app/mijn?api=local',
      settle: 6500,
      phone: true,
      side: { eyebrow: 'De app', title: '*Geboekt*', text: 'Met de dag, de tijd en de stylist.' },
      text: 'In Lottes app staat de nieuwe afspraak nu bij Mijn, met de tijd en bij Kinga. Wil ze toch een ander moment, dan zet ze zich ook hier op de wachtlijst.',
      en: "In Lotte's app the new appointment is now under Mine, with the time and with Kinga. If she would rather have another moment, she can join the waiting list here too.",
      steps: [{ rest: [1300, 600], ms: 10 }, { wait: 800 }, { point: { text: 'Kinga', exact: false }, after: 2600 }, { unring: true }],
    },
    {
      open: '/_film/stage.html#outro',
      settle: 3000,
      text: 'Zo werkt Blanche: de website, de app en het beheerscherm, allemaal op Huidly. Eén menu, één agenda en dezelfde klanten. Veel plezier ermee!',
      en: 'That is how Blanche works: the website, the app and the admin panel, all on Huidly. One menu, one diary and the same clients. Enjoy!',
      steps: [{ hideCursor: true }, { wait: 800 }, { eval: 'window.stage.reveal()' }, { wait: 3000 }],
    },
  ],
};
