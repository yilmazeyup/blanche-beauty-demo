// What Blanche posts from 4 December 2026 to 3 January 2027, after Hawin's news of 2 December (Nijmegen only, Hawin
// and Kinga, gift cards of your own amount, "Stil of kletsen?" for real) and the research in the side-session notes
// (blanche-research-2026-12: instagram.md and trends-nl.md).
//
// - Three feed posts a week: Tuesday an informative carousel, Thursday a trend (or inspiration), Friday the studio's
//   own work. Pillars Inspiratie 40 %, Trends 30 %, Informatief 30 %.
// - Three pinned posts in crème form a calm header row; the other posts alternate light and dark in posting order, so
//   the grid under the pins stays a checkerboard after every new post.
// - Captions in Dutch with "je": the subject and the place in the first line, one emoji per line at most, at most
//   five hashtags, prices and aftercare from the website's data (the same as Huidly), no claims we cannot check.
import * as B from './boards.mjs';

const { money, plus, treatment, addOn, AFTERCARE, GIFT, HOURS } = B;
const biabNude = treatment('biab-nude');
const biabColour = treatment('biab-color');
const lift = treatment('lash-lift');
const liftTint = treatment('lash-lift-tint');
const lamination = treatment('brow-lamination');
const shaping = treatment('brow-shape');
const chrome = addOn('chrome');
const sparkle = addOn('sparkle');
const saturday = HOURS.find((h) => h.day === 'Zaterdag');
const [satOpen, satClose] = saturday.text.split('–');
const FINISH = { gloss: 'glanzend', milky: 'melkachtig', chrome: 'chrome' };
const gelColours = (ids) => B.shades(ids).map((s) => ({ ...s, finish: FINISH[s.finish] ?? s.finish }));

/** The website's "De kleuren van deze winter" (kleurstudio); the names still wait for Hawin's own. */
const WINTER = gelColours(['cherry', 'espresso', 'mocha', 'latte', 'milk', 'truered']);
/** The season's tones from the trend research, as colour families rather than product names. */
const TONES = [
  { name: 'Bordeaux', hex: '#4A252B', finish: 'diep wijnrood' },
  { name: 'Kers', hex: '#8E0F25', finish: 'kersenrood' },
  { name: 'Chocolade', hex: '#3B2420', finish: 'chocoladebruin' },
  { name: 'Mokka', hex: '#9C6F5A', finish: 'warm bruin' },
  { name: 'Melkwit', hex: '#F3E9E4', finish: 'net-niet wit' },
];
const giftAmounts = `${GIFT.amounts.slice(0, -1).map(money).join(', ')} of ${money(GIFT.amounts.at(-1))}`;

export const PERIOD = { from: '2026-12-04', to: '2027-01-03' };
export const PILLARS = [
  { name: 'Inspiratie', share: 40, text: 'Zin in een afspraak: het werk van de studio en de sfeer bij Blanche.' },
  { name: 'Trends', share: 30, text: 'Laten zien wat nu speelt, met een reden om nu te boeken.' },
  { name: 'Informatief', share: 30, text: 'Twijfels wegnemen: prijzen, nazorg en hoe Blanche werkt. Posts om te bewaren en door te sturen.' },
];
export const RHYTHM = [
  { day: 'Dinsdag', time: '12:30', feed: 'Informatief: een carrousel om te bewaren', stories: 'Nog plek deze week' },
  { day: 'Woensdag', time: '', feed: 'Geen post', stories: 'Achter de schermen, een poll of een vraag' },
  { day: 'Donderdag', time: '19:00', feed: 'Trends, of Inspiratie', stories: 'De post delen' },
  { day: 'Vrijdag', time: '09:00', feed: 'Inspiratie: werk uit de studio (de studio is dicht, dus inplannen)', stories: 'De post delen' },
  { day: 'Zaterdag', time: '', feed: 'Geen post', stories: 'Vandaag in de studio (met toestemming), een bedankje' },
  { day: 'Zondag en maandag', time: '', feed: 'Rust', stories: 'Hoogstens een hoogtepunt aanvullen' },
];

/** Posting order: number 1 goes up first. `pin` is the place in the header row (1 is left). */
export const POSTS = [
  {
    n: 1, date: '2026-12-04', time: '09:00', slug: 'cadeaubon', title: 'De cadeaubon', pillar: 'Inspiratie', tone: 'licht', pin: 3,
    slides: [B.giftCover(), B.giftHow()],
    caption: `Cadeaubon van Blanche, voor pakjesavond of onder de kerstboom 🎁
Geef een moment cadeau, voor nagels, wimpers of brows. De ontvanger kiest zelf de behandeling.

${giftAmounts}, of een eigen bedrag van ${money(GIFT.min)} tot ${money(GIFT.max)}. Haal hem op in de studio of laat hem thuis bezorgen.

Bestel via de link in bio of stuur ons een DM.
📍 ${B.STREET}, Nijmegen

#cadeaubon #sinterklaascadeau #kerstcadeau #nijmegen #blanchebeauty`,
    alt: [
      `Cadeaubon van Blanche Beauty: ${giftAmounts.replace(' of ', ', ')} of een eigen bedrag.`,
      'Zo werkt de cadeaubon: kies een bedrag, voor elke behandeling, ophalen of laten bezorgen.',
    ],
    notes: [
      'Kan de cadeaubon al via de link in bio besteld worden? Zo niet, haal dan "Bestel via de link in bio of" uit de tekst.',
      'Na de feestdagen kan een post "Ontmoet Hawin en Kinga" deze vaste plek overnemen, ook in een lichte toon.',
    ],
  },
  {
    n: 2, date: '2026-12-08', time: '12:30', slug: 'menu', title: 'Het menu', pillar: 'Informatief', tone: 'licht', pin: 1,
    slides: [B.menuCover(), B.menuNails(), B.menuArt(), B.menuLashesBrows()],
    caption: `Het menu: BIAB, Korean lash lift en brow lamination in Nijmegen 🤍
Alles op een rij, met de prijs vooraf. ${biabNude.name} ${money(biabNude.price)}, Korean lash lift ${money(lift.price)}, brow lamination ${money(lamination.price)}. Swipe voor de rest, ook de nail art.

Bewaar deze post, dan heb je hem bij de hand als je wilt boeken. Boek via de link in bio.
📍 ${B.STREET}, Nijmegen

#nagelstudionijmegen #biabnijmegen #lashliftnijmegen #browlaminationnijmegen #nijmegen`,
    alt: [
      `Het menu van Blanche Beauty: nagels vanaf ${money(B.FROM.nails)}, wimpers vanaf ${money(B.FROM.lashes)}, brows vanaf ${money(B.FROM.brows)}.`,
      `Prijzen nagels: ${biabNude.name} ${money(biabNude.price)}, ${biabColour.name} ${money(biabColour.price)}, manicure ${money(treatment('manicure').price)} en meer.`,
      `Nail art bovenop je BIAB: van polka dots ${plus(addOn('polka').price)} tot Blanche’s Sparkle set ${plus(sparkle.price)}.`,
      `Prijzen wimpers en brows: Korean lash lift ${money(lift.price)}, brow lamination ${money(lamination.price)} en meer.`,
    ],
    notes: ['Prijzen en tijden komen uit het menu van de website (Huidly). Verandert er iets, dan maken we de beelden opnieuw.'],
  },
  {
    n: 3, date: '2026-12-10', time: '19:00', slug: 'trend-bordeaux', title: 'Trend van de maand: bordeaux', pillar: 'Trends', tone: 'donker',
    slides: [B.trendCover(), B.trendTones(TONES), B.trendWear(), B.trendBook()],
    caption: `Trend van de maand: bordeaux 🍷
Diep, warm en glanzend. Deze winter zie je veel donkere, warme tinten: bordeaux, kers, chocolade en mokka, met melkwit als lichte tegenhanger. Wij dragen hem kort en verzorgd.

Boek als ${biabColour.name} (${money(biabColour.price)}) en vraag naar onze bordeaux. Chrome erbij kan voor ${money(chrome.price)} extra.

Welke tint kies jij? Zet hem in de comments.
📍 Nijmegen

#bordeauxnagels #wintertrend #biabnijmegen #nagelstudionijmegen #nijmegen`,
    alt: [
      'Trend van de maand: bordeaux. Diep, warm en glanzend.',
      'Vijf tinten van deze winter: bordeaux, kers, chocolade, mokka en melkwit.',
      'Zo dragen we bordeaux: kort, glanzend en verzorgd.',
      `Boek bordeaux als ${biabColour.name}, ${money(biabColour.price)}; chrome erbij ${plus(chrome.price)}.`,
    ],
    notes: [
      'Welke gelkleur is jullie bordeaux, en hoe heet hij? Heb je een foto van een bordeaux set van jou of Kinga? Dan zetten we die op de laatste slide.',
      'De eerste van een vaste reeks: elke maand in week 1 een "Trend van de maand".',
    ],
  },
  {
    n: 4, date: '2026-12-11', time: '09:00', slug: 'laguna', title: 'Kort, glanzend, verzorgd', pillar: 'Trends', tone: 'licht',
    slides: [B.photoLight({ src: 'nails-nude', pos: '58% 52%', left: 'Trend · Kort & glanzend', right: 'Laguna', title: 'Kort, glanzend, *verzorgd.*', info: `${biabNude.name} · ${money(biabNude.price)}` })],
    caption: `Kort, glanzend en verzorgd: ${biabNude.name} in Nijmegen 🤍
Korte nagels met een hoogglans finish, in een zachte melkwitte tint. Dit is Laguna.

Laguna · ${biabNude.name} · ${money(biabNude.price)} · ${biabNude.minutes} minuten
Gaat ${biabNude.lasts} mee.

Boek via de link in bio.
📍 Nijmegen

#biabnijmegen #biab #milkynails #nagelstudionijmegen #nijmegen`,
    alt: ['Hand met korte, glanzende melkwitte BIAB-nagels: de set Laguna.'],
    notes: [
      'Deze foto stond al op Instagram (Laguna, 8 augustus 2025). Een nieuwe foto uit je Google Drive kan hem vervangen.',
      'Wie maakte deze set? Zet er gerust "door Hawin" of "door Kinga" bij.',
    ],
  },
  {
    n: 5, date: '2026-12-15', time: '12:30', slug: 'zo-werken-wij', title: 'Zo werken wij', pillar: 'Informatief', tone: 'licht', pin: 2,
    slides: [
      B.howCover(),
      B.howList({ n: 2, right: 'Hygiëne', title: '*Hygiëne.*', lines: [
        'Schone, gedesinfecteerde instrumenten bij elke klant.',
        'Per klant een nieuwe of gedesinfecteerde vijl.',
        'Gel zonder TPO, volgens de EU-regels sinds 1 september 2025.',
        'De gel blijft van je huid en hardt helemaal uit onder de lamp.',
      ] }),
      B.howList({ n: 3, right: 'Zorg', title: '*Zorg.*', last: true, lines: [
        'Een Russische manicure: nagelriemen netjes weg, zodat de BIAB strak aansluit.',
        'Je BIAB gaat er in de studio af, zonder je eigen nagel te beschadigen.',
        'Een patchtest voor je eerste lash lift of brow lamination.',
        'Gevoelige ogen of huid? Zeg het gerust, dan houden we er rekening mee.',
      ] }),
    ],
    caption: `Zo werken wij: hygiëne en zorg bij Blanche in Nijmegen 🤍
Verzorgd tot in de puntjes, ook waar je het niet ziet. Swipe voor hoe Hawin en Kinga bij elke afspraak werken.

Vragen over een product of een allergie? Stel ze gerust in de studio of via DM.
📍 ${B.STREET}, Nijmegen

#nagelstudionijmegen #biabnijmegen #koreanlashlift #nijmegen #blanchebeauty`,
    alt: [
      'Zo werken wij: verzorgd tot in de puntjes, bij elke afspraak.',
      'Hygiëne: schone instrumenten, een eigen vijl, gel zonder TPO, goed uitgehard.',
      'Zorg: Russische manicure, verwijderen in de studio, een patchtest, aandacht voor gevoelige ogen.',
    ],
    notes: [
      'Kijk elke regel na voordat je dit plaatst: alleen wat jullie echt zo doen mag erin. Vooral gel zonder TPO, de vijl per klant en de patchtest.',
      'Regel 1 en 2 van "Zorg" komen van de website; de rest komt uit ons onderzoek naar wat klanten in Nederland willen weten.',
    ],
  },
  {
    n: 6, date: '2026-12-17', time: '19:00', slug: 'true-red', title: 'Rood voor de feestdagen', pillar: 'Inspiratie', tone: 'donker',
    slides: [B.photoDarkSide({ src: 'nails-red', pos: '42% 58%', left: 'Kerst', right: biabColour.name, title: 'Rood voor de *feestdagen.*', set: 'True Red', service: biabColour.name, price: money(biabColour.price), minutes: `${biabColour.minutes} min` })],
    caption: `Kerstnagels in Nijmegen: True Red 🎄
Klassiek rood, glanzend en kort gevijld. Precies goed voor elk kerstdiner.

True Red · ${biabColour.name} · ${money(biabColour.price)} · ${biabColour.minutes} minuten

Boek je kerstnagels via de link in bio.
📍 Nijmegen

#kerstnagels #rodenagels #biabnijmegen #nagelstudionijmegen #nijmegen`,
    alt: ['Hand met glanzende rode BIAB-nagels in de kleur True Red.'],
    notes: ['Deze foto stond al op Instagram (True Red, 27 november 2025).'],
  },
  {
    n: 7, date: '2026-12-18', time: '09:00', slug: 'korean-lash-lift', title: 'Korean lash lift', pillar: 'Trends', tone: 'licht',
    slides: [B.photoLight({ src: 'lashes-lift', pos: '40% 50%', left: 'Trend · Korean lash lift', right: `${lift.lasts} mooi`, title: 'Je eigen wimpers, *gelift.*', info: `Lash lift · ${money(lift.price)}` })],
    caption: `Korean lash lift in Nijmegen ✨
Je eigen wimpers, zacht gelift vanaf de wortel. Zonder extensions, en ${lift.lasts} mooi.

Korean lash lift · ${money(lift.price)} · ${lift.minutes} minuten
Met verven · ${money(liftTint.price)} · ${liftTint.minutes} minuten

Boek via de link in bio, op tijd voor de feestdagen.
📍 Nijmegen

#koreanlashlift #lashliftnijmegen #wimperliftnijmegen #nijmegen #blanchebeauty`,
    alt: ['Close-up van een oog met gelifte, gekrulde wimpers na een Korean lash lift.'],
    notes: ['Deze foto stond al op Instagram (Korean lash lift, 6 mei 2026).'],
  },
  {
    n: 8, date: '2026-12-22', time: '12:30', slug: 'biab-nazorg', title: 'BIAB-nazorg', pillar: 'Informatief', tone: 'donker',
    slides: [
      B.careCover({ tone: 'espresso', left: 'Nazorg · BIAB', title: 'Zo blijft je BIAB *mooi.*', line: 'Drie gewoontes voor de feestdagen.' }),
      B.careList({ tone: 'espresso', left: 'Nazorg · 2/2', right: 'BIAB', lines: AFTERCARE.nails, next: `Een refill na ${biabNude.lasts}.`, ctaText: 'Boek je refill via de link in bio' }),
    ],
    caption: `BIAB-nazorg: zo blijft je set mooi tijdens de feestdagen 💅
Drie gewoontes, van kerstdiner tot afwas:

${AFTERCARE.nails.map((line, i) => `${i + 1}. ${line}`).join('\n')}

Plan je refill na ${biabNude.lasts}. Bewaar deze post voor later.
📍 Nijmegen

#biab #biabnagels #biabnijmegen #nagelverzorging #nijmegen`,
    alt: [
      'Zo blijft je BIAB mooi: drie gewoontes voor de feestdagen.',
      `Nagelolie elke avond, handschoenen bij de afwas, BIAB laten verwijderen. Refill na ${biabNude.lasts}.`,
    ],
    notes: ['De drie tips staan zo op de website.'],
  },
  {
    n: 9, date: '2026-12-24', time: '09:00', slug: 'zachte-brows', title: 'Zachte brows', pillar: 'Trends', tone: 'licht',
    slides: [B.softBrows()],
    caption: `Zachte, natuurlijke brows in Nijmegen 🤍
Met brow lamination worden je wenkbrauwhaartjes in model gezet en gefixeerd. Met brow shaping krijg je de vorm die bij jouw gezicht past.

Brow lamination · ${money(lamination.price)} · ${lamination.minutes} minuten · ${lamination.lasts} mooi
Brow shaping · ${money(shaping.price)} · ${shaping.minutes} minuten

Boek via de link in bio. Fijne kerst alvast!
📍 Nijmegen

#browlamination #browlaminationnijmegen #brows #nijmegen #blanchebeauty`,
    alt: [`Zachte brows: brow lamination ${money(lamination.price)} en brow shaping ${money(shaping.price)}, met twee foto’s uit de studio.`],
    notes: [
      'Op de linkerfoto is een klant herkenbaar (brow-reel van juni 2024). Plaats hem alleen als zij daar toestemming voor gaf; anders zoeken we een andere foto.',
      'Kerstavond: daarom om 09:00 in plaats van 19:00.',
    ],
  },
  {
    n: 10, date: '2026-12-25', time: '09:00', slug: 'sparkle', title: 'Klaar voor oud en nieuw', pillar: 'Inspiratie', tone: 'donker',
    slides: [B.photoDarkTop({ src: 'nails-sparkle', pos: '58% 42%', left: 'Oud en nieuw', right: 'Nail art', title: 'Klaar voor oud en *nieuw.*', info: `Sparkle set · ${plus(sparkle.price)}` })],
    caption: `Fijne kerst van Blanche ✨
En dan: oud en nieuw. Blanche’s Sparkle set geeft je nagels steentjes op een zachte basis, voor de laatste avond van het jaar.

${sparkle.name} · ${plus(sparkle.price)} op je BIAB · ${sparkle.minutes} minuten extra

Boek via de link in bio.
📍 Nijmegen

#oudennieuw #sparklenails #nailartnijmegen #biabnijmegen #nijmegen`,
    alt: ['Hand met nude nagels met steentjes: Blanche’s Sparkle set voor oud en nieuw.'],
    notes: [
      'Deze foto stond al op Instagram (Sparkle set, 23 mei 2026).',
      'Stuur ons je openingstijden tussen kerst en oud en nieuw, dan zetten we ze in een story.',
    ],
  },
  {
    n: 11, date: '2026-12-29', time: '12:30', slug: 'lash-lift-nazorg', title: 'Na je lash lift', pillar: 'Informatief', tone: 'licht',
    slides: [
      B.careCover({ tone: 'sand', left: 'Nazorg · Korean lash lift', title: 'Na je *lash lift.*', size: 150, line: 'Twee tips voor na je afspraak.' }),
      B.careList({ tone: 'sand', left: 'Nazorg · 2/2', right: 'Korean lash lift', lines: AFTERCARE.lashes.slice(0, 2), next: `Je volgende lash lift na ${lift.lasts}.`, ctaText: 'Boek via de link in bio' }),
    ],
    caption: `Na je Korean lash lift: zo verzorg je hem 🤍
Twee tips na je afspraak:

${AFTERCARE.lashes.slice(0, 2).map((line, i) => `${i + 1}. ${line}`).join('\n')}

Plan je volgende lash lift na ${lift.lasts}. Bewaar deze post voor later.
📍 Nijmegen

#koreanlashlift #lashlift #lashliftnijmegen #nijmegen #blanchebeauty`,
    alt: [
      'Na je lash lift: twee tips voor na je afspraak.',
      `Eerste 24 uur geen water, stoom of sauna; elke ochtend borstelen. Volgende lift na ${lift.lasts}.`,
    ],
    notes: [`De website heeft een derde tip ("${AFTERCARE.lashes[2].replace(/\.$/, '')}"). Die laten we hier weg: zo’n belofte kunnen we niet voor iedereen nakijken.`],
  },
  {
    n: 12, date: '2026-12-31', time: '09:00', slug: 'stil-of-kletsen', title: 'Stil of kletsen?', pillar: 'Inspiratie', tone: 'donker',
    slides: [B.quietOrChat()],
    caption: `Stil of kletsen? Bij Blanche kies jij 🤍
Wil je bijpraten of liever even wegdromen? Geef het aan als je boekt, dan houdt je stylist er rekening mee. Ook in het nieuwe jaar is dit uur van jou.

Boek via de link in bio. À bientôt!
📍 Nijmegen

#nagelstudionijmegen #biabnijmegen #metime #nijmegen #blanchebeauty`,
    alt: ['Stil of kletsen? Kies bij je afspraak: liever rustig of gezellig kletsen.'],
    notes: ['Oudejaarsdag: daarom om 09:00 in plaats van 19:00.'],
  },
  {
    n: 13, date: '2027-01-01', time: '12:30', slug: 'winterkleuren', title: 'De kleuren van deze winter', pillar: 'Inspiratie', tone: 'licht',
    slides: [B.winterColours(WINTER)],
    caption: `Gelukkig nieuwjaar 🥂 Welke kleur wordt je eerste van 2027?
Zes gelkleuren voor deze winter, van ${WINTER.find((s) => s.finish === 'melkachtig')?.name ?? WINTER.at(-2).name} tot ${WINTER[0].name}. Zet je favoriet in de comments.

${biabColour.name} · ${money(biabColour.price)} · ${biabColour.minutes} minuten

Boek via de link in bio.
📍 Nijmegen

#gelkleur #wintertrend #biabnijmegen #nagelstudionijmegen #nijmegen`,
    alt: [`Zes gelkleuren van deze winter: ${WINTER.map((s) => s.name).join(', ')}.`],
    notes: [
      'De kleurnamen komen nu uit de kleurstudio van de website. Stuur ons jouw echte namen (met de foto’s van je leverancier), dan passen we ze aan.',
      'Nieuwjaarsdag: daarom om 12:30.',
    ],
  },
];

/** Highlight covers in the order they should stand. Names in capitals, as Blanche writes them. */
export const HIGHLIGHTS = [
  { title: 'PRIJZEN', word: 'Prijzen', slug: 'prijzen', why: 'Het menu met prijzen, zoals MECCA een prijzen-hoogtepunt heeft.' },
  { title: 'CADEAUBON', word: 'Cadeaubon', slug: 'cadeaubon', why: 'Sinterklaas en kerst; beide voorbeelden verkopen cadeaubonnen.' },
  { title: 'INFO', word: 'Info', slug: 'info', why: 'Adres, openingstijden, zo boek je en zo werken wij.' },
  { title: 'BIAB', word: 'BIAB', slug: 'biab', why: 'Per behandeling, zoals Blanche UK: de nagel waar de meeste klanten voor komen.' },
  { title: 'LASH LIFT', word: 'Lash lift', slug: 'lash-lift', why: 'Klanten vragen de Korean lash lift bij naam (trendonderzoek).' },
  { title: 'BROWS', word: 'Brows', slug: 'brows', why: 'Zachte, natuurlijke brows: lamination en shaping.' },
  { title: 'TRENDS', word: 'Trends', slug: 'trends', why: 'Elke maand de Trend van de maand en de kleuren van het seizoen.' },
  { title: 'REVIEWS', word: 'Reviews', slug: 'reviews', why: 'Nederlanders lezen eerst reviews; MECCA heeft er een eigen hoogtepunt voor.' },
].map((h) => ({ ...h, board: B.cover(h.word) }));

/** Stories: the highlights' content first, then the dated ones and the weekly templates. */
export const STORIES = [
  { slug: 'prijzen-1', highlight: 'PRIJZEN', title: 'Nagels', board: B.storyNails() },
  { slug: 'prijzen-2', highlight: 'PRIJZEN', title: 'Nail art', board: B.storyArt() },
  { slug: 'prijzen-3', highlight: 'PRIJZEN', title: 'Wimpers & Brows', board: B.storyLashesBrows() },
  { slug: 'cadeaubon-1', highlight: 'CADEAUBON', title: 'Cadeaubon', board: B.storyGift() },
  {
    slug: 'cadeaubon-pakjesavond', highlight: 'CADEAUBON', title: 'Pakjesavond', until: '2026-12-05',
    board: B.storyGiftDated({ tone: 'bordeaux', left: 'Sinterklaas', right: 'Zaterdag 5 december', title: 'Op tijd voor *pakjesavond.*', line: `Bestel een cadeaubon en haal hem zaterdag 5 december op in de studio, tussen ${satOpen} en ${satClose}.` }),
  },
  {
    slug: 'cadeaubon-kerst', highlight: 'CADEAUBON', title: 'Op tijd voor kerst', until: '2026-12-24',
    board: B.storyGiftDated({ tone: 'espresso', left: 'Kerst', right: 'Cadeaubon', title: 'Op tijd voor *kerst.*', line: 'Voor nagels, wimpers of brows. Haal hem op in de studio of laat hem thuis bezorgen.' }),
  },
  { slug: 'info-1', highlight: 'INFO', title: 'Waar & wanneer', board: B.storyWhere() },
  { slug: 'info-2', highlight: 'INFO', title: 'Zo boek je', board: B.storyBook() },
  {
    slug: 'info-3', highlight: 'INFO', title: 'Zo werken wij',
    board: B.storyHow([
      'Gedesinfecteerde instrumenten bij elke klant.',
      'Per klant een nieuwe of gedesinfecteerde vijl.',
      'Gel zonder TPO, goed uitgehard onder de lamp.',
      'Een patchtest voor je eerste lash lift of brow lamination.',
    ]),
  },
  {
    slug: 'biab-1', highlight: 'BIAB', title: 'Wat is BIAB?',
    board: B.storyPhoto({ tone: 'creme', left: 'BIAB', right: 'Wat is het?', title: 'Wat is *BIAB?*', src: 'nails-peony', pos: '55% 60%', photoTop: 560, photoHeight: 500, line: B.DESCRIPTION('biab-color'), lineTop: 1110, note: `${biabNude.name} ${money(biabNude.price)} · met gelkleur ${money(biabColour.price)} · ${biabNude.lasts}`, noteTop: 1330 }),
  },
  {
    slug: 'biab-2', highlight: 'BIAB', title: 'Nazorg',
    board: B.storyCare({ tone: 'espresso', left: 'BIAB', title: 'Zo blijft hij *mooi.*', lines: AFTERCARE.nails, next: `Een refill na ${biabNude.lasts}.` }),
  },
  {
    slug: 'lash-lift-1', highlight: 'LASH LIFT', title: 'Korean lash lift',
    board: B.storyPhoto({ tone: 'creme', left: 'Lash lift', right: 'Korean lash lift', title: 'Korean *lash lift.*', src: 'lashes-lift', pos: '40% 48%', photoTop: 690, photoHeight: 440, line: `Je eigen wimpers, zacht gelift vanaf de wortel. ${lift.lasts[0].toUpperCase()}${lift.lasts.slice(1)} mooi.`, lineTop: 1170, note: `Lash lift ${money(lift.price)} · met verven ${money(liftTint.price)}`, noteTop: 1330 }),
  },
  {
    slug: 'lash-lift-2', highlight: 'LASH LIFT', title: 'Nazorg',
    board: B.storyCare({ tone: 'sand', left: 'Lash lift', title: 'Na je *lash lift.*', size: 150, lines: AFTERCARE.lashes.slice(0, 2), next: `Je volgende lash lift na ${lift.lasts}.` }),
  },
  { slug: 'brows-1', highlight: 'BROWS', title: 'Zachte brows', board: B.storyBrows() },
  {
    slug: 'brows-2', highlight: 'BROWS', title: 'Nazorg',
    board: B.storyCare({ tone: 'creme', left: 'Brows', title: 'Na je brow *lamination.*', size: 116, lines: AFTERCARE.brows.slice(0, 2), next: `Je volgende lamination na ${lamination.lasts}.` }),
  },
  { slug: 'trends-1', highlight: 'TRENDS', title: 'Trend van de maand', board: B.storyTrend() },
  { slug: 'trends-2', highlight: 'TRENDS', title: 'De kleuren van deze winter', board: B.storyColours(WINTER) },
  { slug: 'reviews', highlight: 'REVIEWS', title: `${B.REVIEWS.count} reviews`, board: B.storyReviews() },
  { slug: 'week-nog-plek', title: 'Nog plek deze week', when: 'Elke dinsdag', board: B.storyOpenSlots(), how: 'Typ de tijden achter de dagen met de tekst van Instagram en zet er een linksticker naar je boekingspagina op.' },
  { slug: 'week-poll', title: 'Poll: stil of kletsen?', when: 'Woensdag 16 december', board: B.storyPoll(), how: 'Zet de poll-sticker van Instagram in de lege ruimte: "Liever rustig" en "Gezellig kletsen".' },
  { slug: 'week-vraag', title: 'Vraag het ons', when: 'Woensdag 9 en 23 december', board: B.storyQuestion(), how: 'Zet de vragensticker in de lege ruimte. De vragen worden in januari een post "Dit vroeg je ons".' },
  { slug: 'oud-en-nieuw', title: 'Oud en nieuw', when: '26 tot en met 30 december', board: B.storyNewYear() },
];

/** Stories per day. Every feed post is shared in a story on its own day as well. At most five frames a day. */
export const STORY_DAYS = [
  { date: '2026-12-04', stories: ['cadeaubon-pakjesavond'] },
  { date: '2026-12-05', stories: ['cadeaubon-pakjesavond'], own: 'Vandaag in de studio: een set van vandaag, met toestemming van je klant.' },
  { date: '2026-12-06', stories: ['prijzen-1', 'prijzen-2', 'prijzen-3'] },
  { date: '2026-12-08', stories: ['week-nog-plek'] },
  { date: '2026-12-09', stories: ['week-vraag', 'info-1', 'info-2'] },
  { date: '2026-12-10', stories: ['trends-1', 'trends-2'] },
  { date: '2026-12-12', stories: [], own: 'Vandaag in de studio.' },
  { date: '2026-12-13', stories: ['cadeaubon-1', 'biab-1', 'biab-2'] },
  { date: '2026-12-15', stories: ['week-nog-plek', 'info-3'] },
  { date: '2026-12-16', stories: ['week-poll'] },
  { date: '2026-12-18', stories: ['cadeaubon-kerst', 'lash-lift-1', 'lash-lift-2'] },
  { date: '2026-12-19', stories: ['cadeaubon-kerst'], own: 'Vandaag in de studio.' },
  { date: '2026-12-20', stories: ['reviews'] },
  { date: '2026-12-22', stories: ['week-nog-plek', 'cadeaubon-kerst'] },
  { date: '2026-12-23', stories: ['week-vraag'] },
  { date: '2026-12-24', stories: ['brows-1', 'brows-2'] },
  { date: '2026-12-26', stories: ['oud-en-nieuw'] },
  { date: '2026-12-29', stories: ['week-nog-plek', 'oud-en-nieuw'] },
  { date: '2026-12-30', stories: ['oud-en-nieuw'] },
];

/** Reels for Hawin to film herself; one can take a Thursday's place, with a cover in that day's tone. */
export const REELS = [
  {
    title: 'Van kaal naar klaar', pillar: 'Inspiratie', length: '12 tot 20 seconden',
    shots: ['De klare set in daglicht, in de eerste seconde', 'Vijlen', 'BIAB opbrengen', 'Onder de lamp', 'Nagelolie', 'Nog één keer de klare set in daglicht'],
    caption: `Van kaal naar klaar in één afspraak ✨ ${biabNude.name}, ${money(biabNude.price)}. Boek via de link in bio.`,
  },
  {
    title: 'De onthulling: Korean lash lift', pillar: 'Trends', length: '10 tot 15 seconden',
    shots: ['Ogen dicht, de shields nog op', 'De shields eraf', 'Ogen open: de krul in daglicht', 'Nog één keer van opzij'],
    caption: `Het moment dat de shields eraf gaan ✨ Korean lash lift, ${money(lift.price)}. Boek via de link in bio.`,
  },
  {
    title: 'Ontmoet Hawin en Kinga', pillar: 'Inspiratie', length: '30 tot 45 seconden',
    shots: ['"Hoi, ik ben Hawin" en "Ik ben Kinga"', 'Waarom Blanche, in jullie eigen woorden', 'Jullie favoriete behandeling', 'Wat je bij jullie kunt verwachten'],
    caption: 'Achter elke afspraak bij Blanche zitten twee paar handen: die van Hawin en Kinga. Zeg gerust hoi in de comments 🤍',
  },
];

export const HOWTO = [
  'Plaats de posts op volgorde, op de dag en het tijdstip die erbij staan. Kies bij het uploaden het formaat 3:4 en kijk bij "Voorbeeld aanpassen" of het hele beeld in het raster staat.',
  'Kopieer de tekst met de knop en zet de alt-tekst erbij (bij Geavanceerde instellingen).',
  'Zet post 1, 2 en 5 vast zodra ze online staan; vanaf 15 december staan er dan drie vast. Haal die dag het menu los en zet het opnieuw vast: dan staat het menu vooraan. Blijf daarna bij drie (of geen): met één of twee vaste posts breekt het dambord eronder.',
  'Maak de hoogtepunten met de covers hieronder (Hoogtepunt bewerken › Cover bewerken) en zet de verhalen erin op de dagen uit de kalender.',
  'Reageer het eerste uur op comments en DM’s.',
  'Kijk na zes weken in Insights wanneer je volgers online zijn, en schuif de tijden daarnaar.',
];

/** What Hawin still has to confirm, on top of the notes per post. */
export const CONFIRM = [
  'De namen van jullie gelkleuren (post 3 en 13, de trendverhalen). Ze komen nu uit de kleurstudio van de website.',
  'Jouw foto’s uit Google Drive: daarmee vervangen we de foto’s van post 4, 6, 7, 9 en 10, en maken we alles opnieuw.',
  'Foto’s die al op Instagram stonden: post 4 (Laguna), 6 (True Red), 7 (lash lift), 9 (brows) en 10 (Sparkle set).',
  'Elke regel van "Zo werken wij" (post 5 en het INFO-verhaal): vooral gel zonder TPO, de vijl per klant en de patchtest.',
  'Openingstijden rond de feestdagen: 24, 25, 26 en 31 december en 1 januari.',
  'De cadeaubon: kan hij via de link in bio besteld worden, tot wanneer bezorg je vóór kerst, en kan hij op zaterdag 5 december worden opgehaald?',
  'De link in bio blijft www.blanchebeauty.nl tot de nieuwe website daar staat.',
  'Drie posts vastzetten (menu, cadeaubon, zo werken wij) of geen. Eén of twee breekt het dambord.',
  'De oude hoogtepunten: UDEN gaat weg; zet PEDICURE in BIAB; CLIENTS wordt REVIEWS; PRODUCTS en VACATURE kunnen weg als ze niet meer kloppen.',
  'Wie welke set maakte (voor "door Hawin" of "door Kinga"), en welke behandelingen Kinga doet.',
  'Klantfoto’s alleen met toestemming: de brow-foto in post 9 en het BROWS-verhaal laat een klant zien.',
  `De reviews: ${B.REVIEWS.score.toFixed(1).replace('.', ',')} uit ${B.REVIEWS.count} op ${B.REVIEWS.source} (stand 2 december 2026). Andere reviews in je verhalen alleen met toestemming.`,
];

export const BIO_NAME = 'Blanche Beauty | Nijmegen';
export const BIO = `Nagels · Wimpers · Brows · Hawin & Kinga
BIAB · Korean lash lift · Brow lamination
📍 ${B.STREET}, Nijmegen (in Pure Clinics)
Boek je moment ↓`;
export const BIO_LINK = 'www.blanchebeauty.nl';
