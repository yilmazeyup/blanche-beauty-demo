import type { L10n } from './locales';
import type { BlanchePhoto } from './photos';
import type { StudioLocationId } from './studio';

// Blanche's menu as Hawin wrote it in "Blanche info" (Drive, 6 Dec 2026): BIAB nude and three levels of nail art on
// the hands, BIAB nude or French on the feet, the Korean lash lift (with or without tint) and lash tinting, brow
// lamination (with or without tint) and brow shaping. Names, prices and booking lengths are hers; Huidly's catalogue
// (api/src/catalog/blanche.json) has the same ids. Nail art is no longer an extra on top: each level is its own
// treatment, with its own price and length.

export type CategoryId = 'nails' | 'lashes' | 'brows';

export type ServiceId =
  | 'biab-nude'
  | 'biab-art-1'
  | 'biab-art-2'
  | 'biab-art-3'
  | 'toes-nude'
  | 'toes-french'
  | 'lash-lift'
  | 'lash-lift-tint'
  | 'lash-tint'
  | 'brow-lamination'
  | 'brow-lamination-tint'
  | 'brow-shape'
  | 'manicure'
  | 'biab-removal'
  | LegacyServiceId;

/**
 * Treatments of the menu before 8 Dec 2026, still named by older bookings, links and notes: serviceById gives the
 * treatment that took their place (REPLACED). They are not on the menu any more.
 */
export type LegacyServiceId = 'biab-color' | 'brow-lash-combo';

export const REPLACED: Record<LegacyServiceId, ServiceId> = {
  'biab-color': 'biab-art-2',
  'brow-lash-combo': 'brow-lamination',
};

/**
 * What booking asks for a treatment, and nothing else (the user, 8 Dec 2026: "removing'de tırnağın uzunluğu kısalığı
 * şekli önemli değil"): the nail's shape and length, a colour, a look, photos of her nails. The same as Huidly's
 * catalogue (treatments[].options).
 */
export type BookingOption = 'shape' | 'length' | 'colour' | 'look' | 'photos';

/** Extras of the old menu (nail art on top of a BIAB, taking off an old set): only older notes still name them. */
export type AddOnId = 'polka' | 'chrome' | 'stripes' | 'french' | 'flowers' | 'mixed' | 'sparkle' | 'removal';

/** The nail art designs in Hawin's levels: level 1 on two nails per hand, level 2 one design on all, level 3 all different. */
export type ArtId = 'swirls' | 'dots' | 'stripes' | 'french' | 'gel-polish' | 'chrome' | 'blooming-gel' | 'babyboom' | 'mixed';
export type ArtLevel = 1 | 2 | 3;

export type Service = {
  id: ServiceId;
  category: CategoryId;
  name: L10n;
  /** One line on the menu. */
  short: L10n;
  minutes: number;
  /** A longer visit can take up to `minutes`; this is the shortest (level 3 nail art: 95 to 100 minutes). */
  minutesFrom?: number;
  /** In euros. */
  price: number;
  /** "From €85": the price goes up to this with the design (level 3 nail art: €85 to €95). */
  priceTo?: number;
  photo: BlanchePhoto;
  popular?: boolean;
  /** New on the menu, like the Korean lash lift. */
  fresh?: boolean;
  /** A set that grows out: which service tops it up, and after how many days. */
  refill?: { service: ServiceId; days: number };
  /** How long the result lasts. */
  lasts: L10n;
  /** BIAB on the hands (nude and its nail art levels) or on the feet: booked as one choice with options. */
  group?: 'biab-hands' | 'biab-feet';
  /** Nail art level of a BIAB on the hands: 0 is nude. */
  level?: 0 | ArtLevel;
  /** What booking asks for it; none when left out. */
  options?: BookingOption[];
  /** Old menu only. */
  addOns?: AddOnId[];
  /** Where it can be booked; Nijmegen when left out. */
  at?: StudioLocationId[];
  /** Hidden from the menu, e.g. a deal that combines two treatments. */
  menu?: boolean;
};

export type AddOn = { id: AddOnId; name: L10n; price: number; minutes: number; from?: boolean };

export type NailArt = { id: ArtId; level: ArtLevel; name: L10n };

export type Category = { id: CategoryId; name: L10n; tagline: L10n; photo: BlanchePhoto };

const t = (nl: string, en: string, ar: string, fr: string, de: string, it: string): L10n => ({ nl, en, ar, fr, de, it });
const same = (text: string): L10n => ({ nl: text, en: text, ar: text, fr: text, de: text, it: text });

export const CATEGORIES: Category[] = [
  {
    id: 'nails',
    name: t('Nagels', 'Nails', 'الأظافر', 'Ongles', 'Nägel', 'Unghie'),
    tagline: t(
      'BIAB & nail art, handen en voeten',
      'BIAB & nail art, hands and feet',
      'BIAB ورسم الأظافر لليدين والقدمين',
      'BIAB & nail art, mains et pieds',
      'BIAB & Nail Art, Hände und Füße',
      'BIAB & nail art, mani e piedi',
    ),
    photo: 'nails-red',
  },
  {
    id: 'lashes',
    name: t('Wimpers', 'Lashes', 'الرموش', 'Cils', 'Wimpern', 'Ciglia'),
    tagline: t(
      'Korean lash lift & verven',
      'Korean lash lift & tint',
      'رفع الرموش الكوري والصبغ',
      'Rehaussement coréen & teinture',
      'Korean Lash Lift & Färben',
      'Laminazione coreana & tinta',
    ),
    photo: 'lashes-lift',
  },
  {
    id: 'brows',
    name: t('Brows', 'Brows', 'الحواجب', 'Sourcils', 'Augenbrauen', 'Sopracciglia'),
    tagline: t(
      'Lamination, verven & shaping',
      'Lamination, tint & shaping',
      'التثبيت والصبغ والتشكيل',
      'Lamination, teinture & restructuration',
      'Lamination, Färben & Formen',
      'Laminazione, tinta & modellatura',
    ),
    photo: 'brows-lami',
  },
];

export const ADD_ONS: AddOn[] = [
  { id: 'polka', name: same('Polka dots'), price: 5, minutes: 10 },
  { id: 'chrome', name: same('Chrome'), price: 5, minutes: 10 },
  {
    id: 'stripes',
    name: t('Stripes & swirls', 'Stripes & swirls', 'خطوط ودوامات', 'Rayures & swirls', 'Stripes & Swirls', 'Righe & swirl'),
    price: 7,
    minutes: 10,
  },
  { id: 'french', name: same('French tip'), price: 10, minutes: 10 },
  { id: 'flowers', name: t('Bloemetjes', 'Flowers', 'زهور', 'Fleurs', 'Blümchen', 'Fiori'), price: 10, minutes: 15 },
  { id: 'mixed', name: same('Mixed art'), price: 10, minutes: 25, from: true },
  { id: 'sparkle', name: same('Blanche’s Sparkle set'), price: 15, minutes: 20 },
  {
    id: 'removal',
    name: t('Oude BIAB eraf', 'Remove old BIAB', 'إزالة BIAB القديم', 'Retrait de l’ancien BIAB', 'Altes BIAB entfernen', 'Rimozione vecchio BIAB'),
    price: 10,
    minutes: 15,
  },
];

/** The words of booking's own choices (the app; the website keeps the same in js/i18n.js). */
export const BOOKING_TEXT = {
  hands: t('BIAB · handen', 'BIAB · hands', 'BIAB · اليدين', 'BIAB · mains', 'BIAB · Hände', 'BIAB · mani'),
  feet: t('Nude of French?', 'Nude or French?', 'نود أم فرنسي؟', 'Nude ou french ?', 'Nude oder French?', 'Nude o french?'),
  artAdd: t('Nail art toevoegen', 'Add nail art', 'إضافة رسم أظافر', 'Ajouter du nail art', 'Nail Art hinzufügen', 'Aggiungi nail art'),
  /** {n}: 1, 2 or 3. */
  level: t('Level {n}', 'Level {n}', 'المستوى {n}', 'Niveau {n}', 'Level {n}', 'Livello {n}'),
  artWhich: t('Welk design?', 'Which design?', 'أي تصميم؟', 'Quel design ?', 'Welches Design?', 'Quale design?'),
  artMixed: t(
    'Je ontwerp bespreek je met je stylist; een foto van wat je mooi vindt helpt.',
    'You plan your design with your stylist; a photo of what you like helps.',
    'تخططين لتصميمك مع خبيرتك، وصورة لما يعجبك تساعد.',
    'Tu prépares ton design avec ta styliste ; une photo de ce que tu aimes aide.',
    'Dein Design besprichst du mit deiner Stylistin; ein Foto von dem, was dir gefällt, hilft.',
    'Il design lo decidi con la tua stylist; una foto di ciò che ti piace aiuta.',
  ),
  nudeShade: t(
    'BIAB nude is in een nude kleur; een andere kleur is nail art level 2 (gelkleur).',
    'BIAB nude comes in a nude shade; any other colour is nail art level 2 (gel polish).',
    'BIAB نود بلون نود؛ أي لون آخر هو رسم المستوى 2 (طلاء جل).',
    'Le BIAB nude se fait dans une teinte nude ; une autre couleur, c’est le nail art niveau 2 (vernis gel).',
    'BIAB Nude gibt es in einem Nude-Ton; jede andere Farbe ist Nail Art Level 2 (Gel-Lack).',
    'Il BIAB nude è in una tonalità nude; un altro colore è nail art livello 2 (semipermanente).',
  ),
  photos: t('Foto van je nail art-inspiratie', 'Photo of your nail art inspiration', 'صورة لإلهامك في فن الأظافر', 'Photo de ton inspiration nail art', 'Foto deiner Nail-Art-Inspiration', 'Foto della tua ispirazione nail art'),
  photosSub: t(
    'Zo kunnen we ons voorbereiden: je nagels zoals ze nu zijn, of een design dat je mooi vindt. Maximaal 3.',
    'So we can prepare: your nails as they are now, or a design you like. Up to 3.',
    'لنستعد لموعدك: أظافرك كما هي الآن، أو تصميم يعجبك. حتى 3 صور.',
    'Pour que l’on puisse se préparer : tes ongles tels qu’ils sont, ou un design que tu aimes. 3 au maximum.',
    'Damit wir uns vorbereiten können: deine Nägel, wie sie jetzt sind, oder ein Design, das dir gefällt. Bis zu 3.',
    'Così possiamo prepararci: le tue unghie come sono ora, o un design che ti piace. Fino a 3.',
  ),
  photosAdd: t('Foto’s kiezen', 'Choose photos', 'اختيار الصور', 'Choisir des photos', 'Fotos auswählen', 'Scegli le foto'),
  photosPrivacy: t(
    'Alleen de studio ziet ze, en 30 dagen na je afspraak worden ze verwijderd.',
    'Only the studio sees them, and they are deleted 30 days after your appointment.',
    'لا يراها إلا الاستوديو، وتُحذف بعد 30 يومًا من موعدك.',
    'Seul le studio les voit, et elles sont supprimées 30 jours après ton rendez-vous.',
    'Nur das Studio sieht sie, und 30 Tage nach deinem Termin werden sie gelöscht.',
    'Le vede solo lo studio e vengono cancellate 30 giorni dopo il tuo appuntamento.',
  ),
  photoUnreadable: t(
    'Deze foto kunnen we niet lezen. Kies een JPG of PNG.',
    'We can’t read this photo. Choose a JPG or PNG.',
    'لا يمكننا قراءة هذه الصورة. اختاري JPG أو PNG.',
    'Impossible de lire cette photo. Choisis un JPG ou un PNG.',
    'Dieses Foto können wir nicht lesen. Wähl ein JPG oder PNG.',
    'Non riusciamo a leggere questa foto. Scegli un JPG o PNG.',
  ),
  remove: t('Verwijderen', 'Remove', 'إزالة', 'Retirer', 'Entfernen', 'Rimuovi'),
};

/** Hawin's nail art levels ("Blanche info", 6 Dec 2026), with Huidly's catalogue ids for the designs (catalog.nailArt). */
export const NAIL_ART: NailArt[] = [
  { id: 'swirls', level: 1, name: same('Swirls') },
  { id: 'dots', level: 1, name: t('Dots', 'Dots', 'نقاط', 'Pois', 'Punkte', 'Pois') },
  { id: 'stripes', level: 1, name: t('Stripes', 'Stripes', 'خطوط', 'Rayures', 'Streifen', 'Righe') },
  { id: 'french', level: 2, name: same('French') },
  { id: 'gel-polish', level: 2, name: t('Gelkleur', 'Gel polish', 'طلاء جل', 'Vernis gel', 'Gel-Lack', 'Semipermanente') },
  { id: 'chrome', level: 2, name: same('Chrome') },
  { id: 'blooming-gel', level: 2, name: same('Blooming gel') },
  { id: 'babyboom', level: 2, name: same('Babyboom') },
  { id: 'mixed', level: 3, name: t('Elke nagel anders', 'Every nail different', 'كل ظفر مختلف', 'Chaque ongle différent', 'Jeder Nagel anders', 'Ogni unghia diversa') },
];

/** What a level covers, in Hawin's words: level 1 two nails per hand, level 2 and 3 all fingers. */
export const ART_SCOPE: Record<ArtLevel, L10n> = {
  1: t('2 nagels per hand', '2 nails per hand', 'ظفران في كل يد', '2 ongles par main', '2 Nägel pro Hand', '2 unghie per mano'),
  2: t('Alle nagels, één design', 'All nails, one design', 'كل الأظافر بتصميم واحد', 'Tous les ongles, un design', 'Alle Nägel, ein Design', 'Tutte le unghie, un design'),
  3: t('Alle nagels, elke nagel anders', 'All nails, every nail different', 'كل الأظافر، لكل ظفر تصميم', 'Tous les ongles, chacun différent', 'Alle Nägel, jeder anders', 'Tutte le unghie, ognuna diversa'),
};

const W3 = t('3 à 4 weken', '3 to 4 weeks', 'من 3 إلى 4 أسابيع', '3 à 4 semaines', '3 bis 4 Wochen', 'da 3 a 4 settimane');
const W6 = t('4 à 6 weken', '4 to 6 weeks', 'من 4 إلى 6 أسابيع', '4 à 6 semaines', '4 bis 6 Wochen', 'da 4 a 6 settimane');
const W8 = t('6 à 8 weken', '6 to 8 weeks', 'من 6 إلى 8 أسابيع', '6 à 8 semaines', '6 bis 8 Wochen', 'da 6 a 8 settimane');

const level = (n: ArtLevel) =>
  t(`BIAB nail art · level ${n}`, `BIAB nail art · level ${n}`, `BIAB مع رسم أظافر · المستوى ${n}`, `BIAB nail art · niveau ${n}`, `BIAB Nail Art · Level ${n}`, `BIAB nail art · livello ${n}`);

export const SERVICES: Service[] = [
  {
    id: 'biab-nude',
    category: 'nails',
    name: same('BIAB nude'),
    short: t(
      'Russische manicure en een sterke BIAB-laag in een zachte nude: verzorgd, natuurlijk en weken mooi.',
      'A Russian manicure and a strong BIAB layer in a soft nude: groomed, natural and pretty for weeks.',
      'مانيكير روسي وطبقة BIAB قوية بلون نود ناعم: أنيقة وطبيعية وجميلة لأسابيع.',
      'Une manucure russe et une couche de BIAB solide dans un nude doux : soigné, naturel et beau pendant des semaines.',
      'Russische Maniküre und eine starke BIAB-Schicht in zartem Nude: gepflegt, natürlich und wochenlang schön.',
      'Manicure russa e uno strato di BIAB resistente in un nude delicato: curate, naturali e belle per settimane.',
    ),
    minutes: 70,
    price: 70,
    photo: 'nails-nude',
    popular: true,
    refill: { service: 'biab-nude', days: 21 },
    lasts: W3,
    options: ['colour'],
    group: 'biab-hands',
    level: 0,
  },
  {
    id: 'biab-art-1',
    category: 'nails',
    name: level(1),
    short: t(
      'BIAB nude met nail art op twee nagels per hand: swirls, dots of stripes.',
      'BIAB nude with nail art on two nails per hand: swirls, dots or stripes.',
      'BIAB نود مع رسم على ظفرين في كل يد: دوامات أو نقاط أو خطوط.',
      'BIAB nude avec du nail art sur deux ongles par main : swirls, pois ou rayures.',
      'BIAB Nude mit Nail Art auf zwei Nägeln pro Hand: Swirls, Punkte oder Streifen.',
      'BIAB nude con nail art su due unghie per mano: swirl, pois o righe.',
    ),
    minutes: 80,
    price: 75,
    photo: 'nails-pink',
    refill: { service: 'biab-art-1', days: 21 },
    lasts: W3,
    options: ['colour', 'look', 'photos'],
    group: 'biab-hands',
    level: 1,
  },
  {
    id: 'biab-art-2',
    category: 'nails',
    name: level(2),
    short: t(
      'BIAB met één design op al je nagels: French, gelkleur, chrome, blooming gel of babyboom.',
      'BIAB with one design on all your nails: French, gel polish, chrome, blooming gel or babyboom.',
      'BIAB بتصميم واحد على كل أظافرك: فرنسي أو طلاء جل أو كروم أو blooming gel أو babyboom.',
      'BIAB avec un même design sur tous tes ongles : french, vernis gel, chrome, blooming gel ou babyboom.',
      'BIAB mit einem Design auf allen Nägeln: French, Gel-Lack, Chrome, Blooming Gel oder Babyboom.',
      'BIAB con un solo design su tutte le unghie: french, semipermanente, chrome, blooming gel o babyboom.',
    ),
    minutes: 85,
    price: 80,
    photo: 'nails-red',
    popular: true,
    refill: { service: 'biab-art-2', days: 21 },
    lasts: W3,
    options: ['colour', 'look', 'photos'],
    group: 'biab-hands',
    level: 2,
  },
  {
    id: 'biab-art-3',
    category: 'nails',
    name: level(3),
    short: t(
      'Nail art op al je nagels, elke nagel een ander design. Vanaf €85, tot €95 afhankelijk van je ontwerp.',
      'Nail art on all your nails, every nail a different design. From €85, up to €95 depending on your design.',
      'رسم على كل أظافرك، لكل ظفر تصميم مختلف. من 85 يورو حتى 95 يورو حسب التصميم.',
      'Du nail art sur tous tes ongles, un design différent par ongle. À partir de 85 €, jusqu’à 95 € selon ton design.',
      'Nail Art auf allen Nägeln, jeder Nagel ein anderes Design. Ab 85 €, bis 95 € je nach Design.',
      'Nail art su tutte le unghie, ogni unghia un design diverso. Da 85 €, fino a 95 € in base al design.',
    ),
    minutes: 100,
    minutesFrom: 95,
    price: 85,
    priceTo: 95,
    photo: 'nails-cherrymint',
    refill: { service: 'biab-art-3', days: 21 },
    lasts: W3,
    options: ['colour', 'look', 'photos'],
    group: 'biab-hands',
    level: 3,
  },
  {
    // Not on Hawin's menu of 6 Dec 2026; back on her word of 15 Dec: a plain manicure, at the same price and time as before.
    id: 'manicure',
    category: 'nails',
    name: t('Manicure', 'Manicure', 'مانيكير', 'Manucure', 'Maniküre', 'Manicure'),
    short: t(
      'Nagelriemen netjes verwijderd en je nagels gevijld of geknipt. Puur verzorgd, zonder kleur.',
      'Cuticles neatly removed and your nails filed or clipped. Simply groomed, no colour.',
      'إزالة الجلد المحيط بعناية وبرد الأظافر أو قصها. عناية خالصة دون لون.',
      'Cuticules retirées avec soin et ongles limés ou coupés. Soigné, sans couleur.',
      'Nagelhaut sauber entfernt und Nägel gefeilt oder geschnitten. Einfach gepflegt, ohne Farbe.',
      'Cuticole rimosse con cura e unghie limate o tagliate. Curate, senza colore.',
    ),
    minutes: 30,
    price: 25,
    photo: 'nails-manicure',
    lasts: t('1 à 2 weken', '1 to 2 weeks', 'من أسبوع إلى أسبوعين', '1 à 2 semaines', '1 bis 2 Wochen', 'da 1 a 2 settimane'),
    options: [],
  },
  {
    // Not on Hawin's menu of 6 Dec 2026, kept on the user's word (8 Dec): taking off a set is a treatment of its own.
    id: 'biab-removal',
    category: 'nails',
    name: t('BIAB verwijderen', 'BIAB removal', 'إزالة BIAB', 'Retrait du BIAB', 'BIAB entfernen', 'Rimozione BIAB'),
    short: t(
      'Je BIAB netjes eraf, zonder je eigen nagel te beschadigen.',
      'Your BIAB taken off neatly, without harming your own nail.',
      'إزالة BIAB بعناية دون إيذاء ظفرك الطبيعي.',
      'Ton BIAB retiré proprement, sans abîmer ton ongle.',
      'Dein BIAB sauber entfernt, ohne den eigenen Nagel zu schädigen.',
      'Il tuo BIAB rimosso con cura, senza rovinare l’unghia.',
    ),
    minutes: 15,
    price: 10,
    photo: 'nails-work',
    lasts: same('—'),
    options: [],
  },
  {
    id: 'toes-nude',
    category: 'nails',
    name: t('BIAB teennagels · nude', 'BIAB toenails · nude', 'BIAB لأظافر القدمين · نود', 'BIAB orteils · nude', 'BIAB Fußnägel · Nude', 'BIAB piedi · nude'),
    short: t(
      'BIAB op je teennagels voor mooie, sterke nagels in sandalenweer. Puur cosmetisch: geen eeltverwijdering of medische voetzorg.',
      'BIAB on your toenails for pretty, strong nails in sandal season. Cosmetic only, no callus or nail care.',
      'BIAB لأظافر القدمين لأظافر جميلة وقوية في موسم الصنادل. تجميلي فقط دون علاج الجلد القاسي.',
      'Du BIAB sur tes orteils pour des ongles beaux et solides en saison de sandales. Esthétique uniquement, sans soin des callosités.',
      'BIAB auf den Fußnägeln für schöne, starke Nägel in der Sandalenzeit. Rein kosmetisch, ohne Hornhaut- oder Nagelpflege.',
      'BIAB sulle unghie dei piedi per unghie belle e forti nella stagione dei sandali. Solo estetico, senza cura dei calli.',
    ),
    minutes: 70,
    price: 70,
    photo: 'nails-toes',
    lasts: W6,
    group: 'biab-feet',
    options: [],
  },
  {
    id: 'toes-french',
    category: 'nails',
    name: t(
      'BIAB teennagels + French',
      'BIAB toenails + French',
      'BIAB لأظافر القدمين + فرنسي',
      'BIAB orteils + french',
      'BIAB Fußnägel + French',
      'BIAB piedi + french',
    ),
    short: t(
      'Je teennagels in BIAB met een strakke French tip. Puur cosmetisch: geen eeltverwijdering of medische voetzorg.',
      'Your toenails in BIAB with a crisp French tip. Cosmetic only, no callus or nail care.',
      'أظافر القدمين بـ BIAB مع أطراف فرنسية أنيقة. تجميلي فقط.',
      'Tes orteils en BIAB avec une french impeccable. Esthétique uniquement.',
      'Deine Fußnägel in BIAB mit klarem French Tip. Rein kosmetisch.',
      'Le unghie dei piedi in BIAB con una french precisa. Solo estetico.',
    ),
    minutes: 80,
    price: 80,
    photo: 'nails-toes',
    lasts: W6,
    group: 'biab-feet',
    options: [],
  },
  {
    id: 'lash-lift',
    category: 'lashes',
    name: same('Korean lash lift'),
    short: t(
      'Nieuw bij Blanche: je eigen wimpers zacht gelift vanaf de wortel, voor een open, wakkere blik zonder mascara.',
      'New at Blanche: your own lashes gently lifted from the root, for an open, wide-awake look without mascara.',
      'جديد في Blanche: رفع لطيف لرموشك الطبيعية من الجذور لنظرة مفتوحة ومشرقة دون ماسكارا.',
      'Nouveau chez Blanche : tes cils rehaussés en douceur dès la racine, pour un regard ouvert sans mascara.',
      'Neu bei Blanche: deine eigenen Wimpern sanft ab dem Ansatz geliftet, für einen offenen, wachen Blick ohne Mascara.',
      'Novità da Blanche: le tue ciglia sollevate con delicatezza dalla radice, per uno sguardo aperto senza mascara.',
    ),
    minutes: 50,
    price: 70,
    photo: 'lashes-lift',
    popular: true,
    fresh: true,
    lasts: W8,
  },
  {
    id: 'lash-lift-tint',
    category: 'lashes',
    name: t(
      'Korean lash lift + verven',
      'Korean lash lift + tint',
      'رفع الرموش الكوري + صبغ',
      'Rehaussement coréen + teinture',
      'Korean Lash Lift + Färben',
      'Laminazione coreana + tinta',
    ),
    short: t(
      'De Korean lash lift, met je wimpers meteen geverfd: donkerder tot in de puntjes, dus nog meer effect.',
      'The Korean lash lift with a tint: darker right to the tips, so even more effect.',
      'رفع الرموش الكوري مع الصبغ: أغمق حتى الأطراف لتأثير أكبر.',
      'Le rehaussement coréen avec teinture : plus foncés jusqu’aux pointes, encore plus d’effet.',
      'Der Korean Lash Lift mit Färben: dunkler bis in die Spitzen, noch mehr Wirkung.',
      'La laminazione coreana con tinta: più scure fino alle punte, ancora più effetto.',
    ),
    minutes: 60,
    price: 75,
    photo: 'lashes-up',
    lasts: W8,
  },
  {
    id: 'lash-tint',
    category: 'lashes',
    name: t('Wimpers verven', 'Lash tint', 'صبغ الرموش', 'Teinture des cils', 'Wimpern färben', 'Tinta ciglia'),
    short: t(
      'Donkerdere wimpers tot aan de puntjes, in een kwartier.',
      'Darker lashes right to the tips, in fifteen minutes.',
      'رموش أغمق حتى الأطراف في ربع ساعة.',
      'Des cils plus foncés jusqu’aux pointes, en un quart d’heure.',
      'Dunklere Wimpern bis in die Spitzen, in einer Viertelstunde.',
      'Ciglia più scure fino alle punte, in un quarto d’ora.',
    ),
    minutes: 15,
    price: 17.5,
    photo: 'lashes-up',
    lasts: W6,
  },
  {
    id: 'brow-lamination',
    category: 'brows',
    name: same('Brow lamination'),
    short: t(
      'Je wenkbrauwhaartjes in model gezet en gefixeerd, voor vollere, opgetilde brows die de hele dag blijven zitten.',
      'Your brow hairs styled and set, for fuller, lifted brows that stay in place all day.',
      'تصفيف شعر الحواجب وتثبيته لحواجب أكثف ومرفوعة تبقى طوال اليوم.',
      'Tes poils de sourcils disciplinés et fixés, pour des sourcils plus fournis et rehaussés toute la journée.',
      'Deine Brauenhärchen in Form gebracht und fixiert, für vollere, geliftete Brauen, die den ganzen Tag halten.',
      'I peli delle sopracciglia modellati e fissati, per sopracciglia più piene e sollevate tutto il giorno.',
    ),
    minutes: 50,
    price: 60,
    photo: 'brows-lami',
    popular: true,
    lasts: W8,
  },
  {
    id: 'brow-lamination-tint',
    category: 'brows',
    name: t(
      'Brow lamination + verven',
      'Brow lamination + tint',
      'Brow lamination + صبغ',
      'Brow lamination + teinture',
      'Brow Lamination + Färben',
      'Brow lamination + tinta',
    ),
    short: t(
      'Brow lamination met je brows meteen geverfd: vol, in model en ook zonder make-up goed zichtbaar.',
      'Brow lamination with a tint: full, styled brows that show even without make-up.',
      'Brow lamination مع الصبغ: حواجب كثيفة ومصففة تظهر حتى دون مكياج.',
      'La brow lamination avec teinture : des sourcils pleins et disciplinés, visibles même sans maquillage.',
      'Brow Lamination mit Färben: volle, geformte Brauen, die auch ohne Make-up sichtbar sind.',
      'Brow lamination con tinta: sopracciglia piene e ordinate, visibili anche senza trucco.',
    ),
    minutes: 60,
    price: 65,
    photo: 'brows-serum',
    lasts: W8,
  },
  {
    id: 'brow-shape',
    category: 'brows',
    name: same('Brow shaping'),
    short: t(
      'Epileren en bijknippen in de vorm die bij jouw gezicht past.',
      'Tweezing and trimming into the shape that suits your face.',
      'نتف وقص بالشكل الذي يناسب وجهك.',
      'Pince et taille pour la forme qui va à ton visage.',
      'Zupfen und Trimmen in die Form, die zu deinem Gesicht passt.',
      'Pinzetta e taglio nella forma giusta per il tuo viso.',
    ),
    minutes: 20,
    price: 20,
    photo: 'brows-map',
    lasts: W3,
  },
];

export function serviceById(id: ServiceId | string): Service {
  const now = id in REPLACED ? REPLACED[id as LegacyServiceId] : id;
  return SERVICES.find((s) => s.id === now) ?? SERVICES[0];
}

export const isServiceId = (id: string): id is ServiceId => SERVICES.some((s) => s.id === id);

/** The BIAB treatments booked as one choice: nude and the nail art levels on the hands, or nude and French on the feet. */
/** Whether booking asks this for a treatment. */
export const asks = (s: Service, option: BookingOption): boolean => s.options?.includes(option) ?? false;

export const servicesInGroup = (group: NonNullable<Service['group']>): Service[] => SERVICES.filter((s) => s.group === group);

/** A BIAB on the hands with this nail art level (0: nude). */
export const levelService = (n: 0 | ArtLevel): Service => SERVICES.find((s) => s.group === 'biab-hands' && s.level === n) ?? SERVICES[0];

/** The designs of a nail art level. */
export const artOf = (n: ArtLevel): NailArt[] => NAIL_ART.filter((a) => a.level === n);

export const artById = (id: string): NailArt | undefined => NAIL_ART.find((a) => a.id === id);

/** "70 min", or "95–100 min" when a visit's length depends on the design. */
export const minutesText = (s: Service): string => (s.minutesFrom ? `${s.minutesFrom}–${s.minutes}` : `${s.minutes}`);

export function servicesIn(category: CategoryId): Service[] {
  return SERVICES.filter((s) => s.category === category && s.menu !== false);
}

export function addOnById(id: AddOnId): AddOn {
  return ADD_ONS.find((a) => a.id === id) ?? ADD_ONS[0];
}

export function categoryById(id: CategoryId): Category {
  return CATEGORIES.find((c) => c.id === id) ?? CATEGORIES[0];
}

/** Where a service can be booked. */
export const placesFor = (service: Service): StudioLocationId[] => service.at ?? ['nijmegen'];

/** The lowest price on the menu for a craft, for "vanaf" stickers. */
export const fromPrice = (category: CategoryId) =>
  Math.min(
    ...servicesIn(category)
      .filter((s) => s.price >= 15)
      .map((s) => s.price),
  );
