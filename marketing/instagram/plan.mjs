// What Blanche posts in December 2026: twelve feed posts (three a week, photo and type in turn, so the grid reads as a
// checkerboard), the highlights with their covers and stories, and the bio. Texts are Dutch, in the studio's own voice
// on Instagram: short, a few emoji, the set names as they are ("True Red", "Peony").
import fs from 'node:fs';
import path from 'node:path';
import * as B from './boards.mjs';

const ROOT = path.resolve(new URL('../..', import.meta.url).pathname);
const content = JSON.parse(fs.readFileSync(path.join(ROOT, 'site/website/data/content.json'), 'utf8'));
const shade = (id) => content.polish.find((s) => s.id === id);
const SHADES = ['truered', 'cherry', 'mocha', 'peony', 'milk', 'silver'].map((id) => {
  const s = shade(id);
  return { name: s.name, hex: s.hex, chrome: s.finish === 'chrome' };
});
const AFTERCARE = content.aftercare.nails.map((a) => a.nl);
const GIFT_AMOUNTS = [25, 50, 75, 100];
const { MENU, eur } = B;
const price = (id) => [...MENU.nails, ...MENU.lashes, ...MENU.brows].find((r) => r.name === id)?.price;

/** Posting order: number 1 goes up first, so number 12 ends top left in the grid. */
export const POSTS = [
  {
    n: 1, date: '2026-12-01', slug: 'menu', kind: 'type', pin: true,
    slides: [B.menuCover(), B.menuNails(), B.menuLashesBrows()],
    caption: `Het menu van Blanche ✨ Nagels, wimpers en brows, met de prijs vooraf.

💅 BIAB vanaf ${eur(price('BIAB Nude'))}, manicure ${eur(price('Manicure'))}
🫧 Korean lash lift ${eur(price('Korean lash lift'))}, ook in Uden
🤎 Brow lamination ${eur(price('Brow lamination'))}

Swipe voor alles op een rij en boek via de link in bio.

#blanchebeauty #biabnijmegen #koreanlashlift #browlamination #nijmegen`,
    alt: ['Het menu van Blanche Beauty: nagels, wimpers en brows met hun prijzen.', 'Prijslijst nagels: BIAB, manicure, teennagels en nail art.', 'Prijslijst wimpers en brows.'],
    notes: ['Vastzetten bovenaan het profiel. Zet alleen deze vast, dan blijft het raster een dambord.'],
  },
  {
    n: 2, date: '2026-12-03', slug: 'milky', kind: 'photo',
    slides: [B.photoPost({ src: 'nails-milky', pos: '50% 45%', name: 'Milky', colour: '#F3E9E4' })],
    caption: `Milky BIAB 🤍 Clean, glanzend en sterk. Altijd goed, ook tijdens de feestdagen.

BIAB Nude · ${eur(price('BIAB Nude'))} · gaat 3 à 4 weken mee

Boek via de link in bio.

#biab #biabnagels #milkynails #biabnijmegen #blanchebeauty`,
    alt: ['Hand met melkwitte, glanzende BIAB-nagels.'],
    notes: ['Foto van de Blanche-pagina op pureclinics.nl.'],
  },
  {
    n: 3, date: '2026-12-05', slug: 'cadeaubon', kind: 'type',
    slides: [B.giftPost(GIFT_AMOUNTS)],
    caption: `Nog een cadeautje nodig? 🎁 Geef een moment bij Blanche cadeau, met een bon voor nagels, wimpers of brows. De ontvanger kiest zelf de behandeling en het moment.

Te koop in de studio. Vragen? Stuur ons een DM.

#cadeaubon #cadeautip #sinterklaas #kerstcadeau #blanchebeauty`,
    alt: ['Cadeaubon van Blanche Beauty, in bedragen van €25 tot €100.'],
    notes: ['Bedragen nakijken: Salonized heeft bonnen van €10 tot €150. Online kopen kan nog niet.'],
  },
  {
    n: 4, date: '2026-12-08', slug: 'lash-lift', kind: 'photo',
    slides: [B.photoPost({ src: 'lashes-lift', pos: '42% 50%', name: 'Lash lift', colour: '#16131A', craft: 'Lashes', accent: 'lilac' })],
    caption: `Korean lash lift 🫧 Je eigen wimpers, gelift en gekruld. Geen wimperkruller nodig tijdens de feestdagen, en het blijft 6 à 8 weken mooi.

Korean lash lift · ${eur(price('Korean lash lift'))}
Met verven · ${eur(price('Korean lash lift + verven'))}

In Nijmegen én in Uden 📍

#koreanlashlift #lashlift #lashliftnijmegen #lashliftuden #blanchebeauty`,
    alt: ['Close-up van een oog met gelifte, gekrulde wimpers na een Korean lash lift.'],
    notes: ['Foto uit de lash lift-post van 6 mei 2026.'],
  },
  {
    n: 5, date: '2026-12-10', slug: 'brows', kind: 'type',
    slides: [B.browsPost()],
    caption: `Brows die blijven liggen 🤎 Na een brow lamination zitten je wenkbrauwen 6 à 8 weken in model: voller en netjes, zonder browgel ’s ochtends.

Brow lamination · ${eur(price('Brow lamination'))}
Brow shaping · ${eur(price('Brow shaping'))}

Boek via de link in bio.

#browlamination #wenkbrauwen #browsnijmegen #blanchebeauty #nijmegen`,
    alt: ['Twee foto’s van een brow-behandeling: de vorm wordt afgetekend, en er gaat serum op de wenkbrauwen.'],
    notes: ['Foto’s uit twee brow-reels van juni 2024. Ze zijn klein, daarom als twee kaartjes.'],
  },
  {
    n: 6, date: '2026-12-12', slug: 'peony', kind: 'photo',
    slides: [B.photoPost({ src: 'nails-peony', pos: '46% 50%', name: 'Peony', colour: '#F3A3AE' })],
    caption: `Peony 🩷🌺 Zachtroze BIAB met een glanzende finish. Een kleur die altijd goed staat.

BIAB + gelkleur · ${eur(price('BIAB + gelkleur'))}

#biab #biabnagels #rozenagels #biabnijmegen #blanchebeauty`,
    alt: ['Hand met zachtroze BIAB-nagels in de kleur Peony.'],
    notes: ['Deze foto stond al op Instagram (Peony, 10 september 2026).'],
  },
  {
    n: 7, date: '2026-12-15', slug: 'kleuren', kind: 'type',
    slides: [B.coloursPost(SHADES)],
    caption: `Welke kleur wordt het voor de feestdagen? 💅 Rood, nude of toch chrome? Zet je favoriet in de comments 👇

BIAB + gelkleur · ${eur(price('BIAB + gelkleur'))}
Chrome erbij · ${eur(MENU.art.find((a) => a.id === 'chrome').price)}

#nagelkleur #kerstnagels #biab #biabnijmegen #blanchebeauty`,
    alt: [`Zes nagelkleuren voor de feestdagen: ${SHADES.map((s) => s.name).join(', ')}.`],
    notes: ['De kleurnamen komen uit de kleurstudio van de demo. Pas ze aan naar de kleuren die Blanche echt heeft.'],
  },
  {
    n: 8, date: '2026-12-17', slug: 'true-red', kind: 'photo',
    slides: [B.photoPost({ src: 'nails-red', pos: '50% 58%', name: 'True Red', colour: '#C8102E' })],
    caption: `True Red voor kerst 🍒 Dé kleur van december: dieprood en glanzend, en sterk tot in januari.

BIAB + gelkleur · ${eur(price('BIAB + gelkleur'))}

Boek je kerstnagels via de link in bio.

#truered #rodenagels #kerstnagels #biabnijmegen #blanchebeauty`,
    alt: ['Hand met dieprode, glanzende BIAB-nagels in de kleur True Red.'],
    notes: ['Deze foto stond al op Instagram (True Red, 27 november 2025).'],
  },
  {
    n: 9, date: '2026-12-19', slug: 'jouw-moment', kind: 'type',
    slides: [B.momentPost()],
    caption: `Stil of kletsen? 🤍 Bij Blanche bepaal jij de sfeer van je afspraak. Lekker bijpraten of even wegdromen: zeg het als je boekt, dan houden we er rekening mee.

#metime #selfcare #nagelstudionijmegen #nijmegen #blanchebeauty`,
    alt: ['Twee keuzes voor je afspraak: liever rustig of gezellig kletsen.'],
    notes: ['Alleen plaatsen als Blanche dit echt zo doet.'],
  },
  {
    n: 10, date: '2026-12-22', slug: 'nude', kind: 'photo',
    slides: [B.photoPost({ src: 'nails-nude', pos: '62% 50%', name: 'Nude', colour: '#EFE2D8' })],
    caption: `BIAB Nude ☁️ Sterk en glanzend: je eigen nagels, maar dan mooier.

BIAB Nude · ${eur(price('BIAB Nude'))}

#biabnude #naturalnails #biab #biabnijmegen #blanchebeauty`,
    alt: ['Hand met natuurlijke nude BIAB-nagels.'],
    notes: ['Foto uit de Laguna-post van 8 augustus 2025.'],
  },
  {
    n: 11, date: '2026-12-24', slug: 'biab-tips', kind: 'type',
    slides: [B.tipsCover(), B.tipsList(AFTERCARE, 'Refill na 3 à 4 weken')],
    caption: `3 tips voor je BIAB tijdens de feestdagen 💅

1. ${AFTERCARE[0]}
2. ${AFTERCARE[1]}
3. ${AFTERCARE[2]}

Plan je refill na 3 à 4 weken. Fijne kerstdagen! 🎄

#biab #biabtips #nagelverzorging #blanchebeauty #nijmegen`,
    alt: ['3 tips voor je BIAB.', `De drie tips: ${AFTERCARE.join(' ')}`],
    notes: [],
  },
  {
    n: 12, date: '2026-12-26', slug: 'sparkle', kind: 'photo',
    slides: [B.photoPost({ src: 'nails-sparkle', pos: '44% 50%', name: 'Sparkle set', colour: '#C9CCD6', chrome: true, dark: true })],
    caption: `Blanche’s Sparkle set ✨ Steentjes en glitter op een zachte nude basis, klaar voor oud en nieuw.

Sparkle set · +${eur(MENU.art.find((a) => a.id === 'sparkle').price)} op je BIAB

Boek nog vóór oud en nieuw via de link in bio 🥂

#sparklenails #oudennieuw #nailart #biabnijmegen #blanchebeauty`,
    alt: ['Hand met nude nagels met steentjes en glitter: Blanche’s Sparkle set.'],
    notes: ['Deze foto stond al op Instagram (Sparkle set, 23 mei 2026).'],
  },
];

/** Highlight covers in the order they should stand. Names in capitals, as Blanche writes them now. */
export const HIGHLIGHTS = [
  { title: 'PRIJZEN', word: 'prijzen', colour: 'var(--ink)', isNew: true },
  { title: 'BIAB', word: 'biab', colour: 'var(--cherry)' },
  { title: 'LASHES', word: 'lashes', colour: 'var(--lilac)' },
  { title: 'BROWS', word: 'brows', colour: 'var(--honey)' },
  { title: 'PEDICURE', word: 'pedicure', colour: '#F3A3AE' },
  { title: 'UDEN', word: 'uden', colour: '#C7B5F5' },
  { title: 'CADEAUBON', word: 'cadeau', colour: '#C8102E', isNew: true },
  { title: 'INFO', word: 'info', colour: '#9C6F5A', isNew: true },
  { title: 'TRENDS', word: 'trends', colour: '#C9CCD6', chrome: true },
  { title: 'CLIENTS', word: 'clients', colour: '#F2C9C8' },
  { title: 'PRODUCTS', word: 'products', colour: 'var(--mint)' },
  { title: 'VACATURE', word: 'vacature', colour: '#16131A' },
].map((h) => ({ ...h, slug: h.word, board: B.cover(h) }));

/** Stories for the new highlights, plus one for UDEN. */
export const STORIES = [
  { slug: 'prijzen-1', highlight: 'PRIJZEN', board: B.storyList({ title: 'Nagels', accent: 'cherry', bg: 'cherry-soft', rows: MENU.nails, extra: `<p class="small">Nail art erbij vanaf ${eur(Math.min(...MENU.art.map((a) => a.price)))}</p>` }) },
  { slug: 'prijzen-2', highlight: 'PRIJZEN', board: B.storyLashesBrows() },
  { slug: 'cadeaubon', highlight: 'CADEAUBON', board: B.storyGift(GIFT_AMOUNTS) },
  { slug: 'info-1', highlight: 'INFO', board: B.storyWhere() },
  { slug: 'info-2', highlight: 'INFO', board: B.storyBook() },
  { slug: 'uden', highlight: 'UDEN', board: B.storyUden() },
];

export const BIO = `BIAB · Korean lash lift · Brow lamination
📍 Sint Annastraat 1, Nijmegen · lash lifts ook in Uden
Boek je moment ↓`;
export const BIO_NAME = 'Blanche Beauty | Nijmegen';
export const BIO_LINK = 'www.blanchebeauty.nl';
