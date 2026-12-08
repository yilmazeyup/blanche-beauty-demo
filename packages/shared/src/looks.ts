import type { L10n } from './locales';
import type { ServiceId } from './catalog';
import type { BlanchePhoto } from './photos';
import type { NailLength, NailShape } from './nails';
import type { StylistId } from './team';

const t = (nl: string, en: string, ar: string, fr: string, de: string, it: string): L10n => ({ nl, en, ar, fr, de, it });
const same = (text: string): L10n => ({ nl: text, en: text, ar: text, fr: text, de: text, it: text });

/**
 * A finished set from the studio, as in the inspo deck, the trending row and the website's looks: book it and the
 * stylist knows the look. Every one is the studio's own work. True Red, Peony, Laguna and the Sparkle set are its named
 * sets from Instagram, made by Hawin; the others are from Hawin's own photos (3, 6 and 8 Dec 2026) and got their names
 * here, so they name no stylist. The website keeps the same list in site/website/data/content.json (looks); the panel
 * finds a look in a request by its name. Every photo she shared is also on the website's portfolio page (werk/).
 *
 * A look's level follows the art in its photo (Hawin's menu, 6 Dec 2026): a plain colour or nude without art is BIAB
 * nude; art on two nails per hand is nail art level 1; one design on every finger (French, chrome, gel polish, blooming
 * gel, babyboom) is level 2; a different design on every nail is level 3. Its service is that level's treatment, and
 * `art` names the designs within the level. The booking's pickers take their example photos from the looks, so every
 * level, shape and length has at least one look (8 Dec 2026).
 */
export type LookLevel = 'nude' | 1 | 2 | 3;
export const LEVEL_SERVICE: Record<LookLevel, ServiceId> = { nude: 'biab-nude', 1: 'biab-art-1', 2: 'biab-art-2', 3: 'biab-art-3' };

export type Look = {
  id: string;
  name: string;
  photo: BlanchePhoto;
  /** Its nail art level, judged from the photo; `service` is that level's treatment (LEVEL_SERVICE). */
  level: LookLevel;
  service: ServiceId;
  /** The designs in the photo, as the level names them: swirls, dots, stripes (1); french, gel-polish, chrome,
   * blooming-gel, babyboom (2); mixed (3). Empty for a plain set, or a design the level does not name. */
  art: string[];
  /** Gel colour from the colour wall (POLISH). */
  shade: string;
  /** How long and in what shape the nails are in the photo (estimated from it; the studio can change them). Her shapes
   * are square, round, oval and almond (Nail shapes, 6 Dec 2026). */
  length: NailLength;
  shape: NailShape;
  /** Who made it, where that is known. */
  by?: StylistId;
  /** One of the studio's own sets. */
  own?: boolean;
};

export const LOOKS: Look[] = [
  { id: 'look-red', name: 'True Red', photo: 'nails-red', level: 2, service: 'biab-art-2', art: ['gel-polish'], shade: 'truered', length: 'short', shape: 'oval', by: 'hawin', own: true },
  { id: 'look-cherry-french', name: 'Cherry French', photo: 'nails-art', level: 2, service: 'biab-art-2', art: ['french'], shade: 'bliss', length: 'long', shape: 'almond', own: true },
  { id: 'look-sparkle', name: 'Blanche’s Sparkle', photo: 'nails-sparkle', level: 2, service: 'biab-art-2', art: [], shade: 'bliss', length: 'medium', shape: 'almond', by: 'hawin', own: true },
  { id: 'look-chrome-drops', name: 'Chrome Drops', photo: 'nails-chrome', level: 2, service: 'biab-art-2', art: ['chrome'], shade: 'bride', length: 'long', shape: 'almond', own: true },
  { id: 'look-peony', name: 'Peony', photo: 'nails-peony', level: 2, service: 'biab-art-2', art: ['gel-polish'], shade: 'peony', length: 'short', shape: 'square', by: 'hawin', own: true },
  { id: 'look-cat-club', name: 'Cat Club', photo: 'nails-cat', level: 3, service: 'biab-art-3', art: ['mixed'], shade: 'gelato', length: 'short', shape: 'oval', own: true },
  { id: 'look-classic-french', name: 'Classic French', photo: 'nails-french', level: 2, service: 'biab-art-2', art: ['french'], shade: 'bride', length: 'short', shape: 'round', own: true },
  { id: 'look-blue-aura', name: 'Blue Aura', photo: 'nails-blue', level: 2, service: 'biab-art-2', art: ['blooming-gel'], shade: 'dorblu', length: 'short', shape: 'oval', own: true },
  { id: 'look-laguna', name: 'Laguna', photo: 'nails-nude', level: 'nude', service: 'biab-nude', art: [], shade: 'bride', length: 'medium', shape: 'square', by: 'hawin', own: true },
  { id: 'look-domino-dots', name: 'Domino Dots', photo: 'nails-domino', level: 3, service: 'biab-art-3', art: ['mixed'], shade: 'bliss', length: 'medium', shape: 'square', own: true },
  { id: 'look-molten-chrome', name: 'Molten Chrome', photo: 'nails-molten', level: 3, service: 'biab-art-3', art: ['mixed'], shade: 'bride', length: 'medium', shape: 'oval', own: true },
  { id: 'look-strawberry-dots', name: 'Strawberry Dots', photo: 'nails-strawberry', level: 2, service: 'biab-art-2', art: [], shade: 'bloomy', length: 'short', shape: 'round', own: true },
  { id: 'look-pastel-waves', name: 'Pastel Waves', photo: 'nails-pastel', level: 2, service: 'biab-art-2', art: [], shade: 'bliss', length: 'medium', shape: 'square', own: true },
  { id: 'look-lilac-haze', name: 'Lilac Haze', photo: 'nails-mauve', level: 2, service: 'biab-art-2', art: ['chrome'], shade: 'lace', length: 'long', shape: 'almond', own: true },
  // Hawin's second Drive folder ("Website", 6 Dec 2026): five more of her sets, named here; the studio can rename them.
  { id: 'look-petrol-swirl', name: 'Petrol Swirl', photo: 'nails-petrol', level: 3, service: 'biab-art-3', art: ['mixed'], shade: 'leaf', length: 'medium', shape: 'oval', own: true },
  { id: 'look-colour-pop-french', name: 'Colour Pop French', photo: 'nails-colorpop', level: 3, service: 'biab-art-3', art: ['mixed'], shade: 'bliss', length: 'long', shape: 'almond', own: true },
  // Its first photo (7 Dec) was the Sparkle set from another side; since 8 Dec her pink French with marble and gold dots.
  { id: 'look-golden-drops', name: 'Golden Drops', photo: 'nails-golden', level: 3, service: 'biab-art-3', art: ['mixed'], shade: 'lipgloss', length: 'short', shape: 'round', own: true },
  { id: 'look-cherry-mint', name: 'Cherry Mint', photo: 'nails-cherrymint', level: 3, service: 'biab-art-3', art: ['mixed'], shade: 'flannel', length: 'long', shape: 'almond', own: true },
  { id: 'look-red-polka', name: 'Red Polka', photo: 'nails-redpolka', level: 3, service: 'biab-art-3', art: ['mixed'], shade: 'glam', length: 'medium', shape: 'almond', own: true },
  // Her first Drive folder (3 Dec 2026) and the "Website" folder, sets not shown before 8 Dec; named here, the studio can
  // rename them. Little Heart and Fine Line are the level 1 examples: art on one or two nails per hand.
  { id: 'look-little-heart', name: 'Little Heart', photo: 'nails-pink', level: 1, service: 'biab-art-1', art: [], shade: 'clouds', length: 'medium', shape: 'almond', own: true },
  { id: 'look-fine-line', name: 'Fine Line', photo: 'nails-fineline', level: 1, service: 'biab-art-1', art: ['dots'], shade: 'nude', length: 'short', shape: 'square', own: true },
  { id: 'look-red-ribbon', name: 'Red Ribbon', photo: 'nails-ribbon', level: 2, service: 'biab-art-2', art: [], shade: 'truered', length: 'long', shape: 'almond', own: true },
  { id: 'look-butter-french', name: 'Butter French', photo: 'nails-butter', level: 2, service: 'biab-art-2', art: ['french'], shade: 'gelato', length: 'short', shape: 'square', own: true },
  { id: 'look-ballet-pink', name: 'Ballet Pink', photo: 'nails-ballet', level: 'nude', service: 'biab-nude', art: [], shade: 'bride', length: 'long', shape: 'square', own: true },
  { id: 'look-cafe-latte', name: 'Café Latte', photo: 'nails-latte', level: 'nude', service: 'biab-nude', art: [], shade: 'nude', length: 'short', shape: 'square', own: true },
  { id: 'look-pink-lemonade', name: 'Pink Lemonade', photo: 'nails-lemonade', level: 3, service: 'biab-art-3', art: ['mixed'], shade: 'flirt', length: 'long', shape: 'almond', own: true },
  { id: 'look-lucky-stars', name: 'Lucky Stars', photo: 'nails-stars', level: 3, service: 'biab-art-3', art: ['mixed'], shade: 'fire', length: 'short', shape: 'round', own: true },
  { id: 'look-graffiti-pastel', name: 'Graffiti Pastel', photo: 'nails-graffiti', level: 3, service: 'biab-art-3', art: ['mixed'], shade: 'lace', length: 'short', shape: 'oval', own: true },
  { id: 'look-flower-market', name: 'Flower Market', photo: 'nails-flowers', level: 3, service: 'biab-art-3', art: ['mixed'], shade: 'peach', length: 'short', shape: 'round', own: true },
  { id: 'look-cherry-stars', name: 'Cherry Stars', photo: 'nails-cherrystars', level: 3, service: 'biab-art-3', art: ['mixed'], shade: 'wine', length: 'short', shape: 'round', own: true },
  { id: 'look-tiny-charms', name: 'Tiny Charms', photo: 'nails-charms', level: 3, service: 'biab-art-3', art: ['mixed'], shade: 'bride', length: 'short', shape: 'round', own: true },
];

export const lookById = (id: string) => LOOKS.find((l) => l.id === id);

/** Stories on Home, like the studio's Instagram: what is new, a set of the week, a tip, the club. */
export type Story = {
  id: string;
  label: L10n;
  frames: { photo: BlanchePhoto; title: L10n; body: L10n }[];
  cta: { kind: 'service'; id: ServiceId } | { kind: 'look'; id: string } | { kind: 'club' };
};

export const STORIES: Story[] = [
  {
    id: 's-new',
    label: t('Nieuw', 'New', 'جديد', 'Nouveau', 'Neu', 'Novità'),
    frames: [
      {
        photo: 'lashes-lift',
        title: t(
          'Nieuw: Korean lash lift',
          'New: Korean lash lift',
          'جديد: رفع الرموش الكوري',
          'Nouveau : rehaussement coréen',
          'Neu: Korean Lash Lift',
          'Novità: laminazione coreana',
        ),
        body: t(
          'Zacht gelift vanaf de wortel, voor een natuurlijke krul die zes tot acht weken meegaat.',
          'Lifted gently from the root, for a natural curl that lasts six to eight weeks.',
          'رفع لطيف من الجذور لانحناءة طبيعية تدوم من ستة إلى ثمانية أسابيع.',
          'Rehaussés en douceur dès la racine, pour une courbe naturelle qui tient six à huit semaines.',
          'Sanft ab dem Ansatz geliftet, für einen natürlichen Schwung, der sechs bis acht Wochen hält.',
          'Sollevate con delicatezza dalla radice, per una curva naturale che dura sei-otto settimane.',
        ),
      },
    ],
    cta: { kind: 'service', id: 'lash-lift' },
  },
  {
    id: 's-red',
    label: same('True Red'),
    frames: [
      {
        photo: 'nails-red',
        title: same('True Red 🍒'),
        body: t(
          'Het rood van het seizoen, op een sterke BIAB-basis. Door Hawin.',
          'The red of the season, on a strong BIAB base. By Hawin.',
          'أحمر الموسم على قاعدة BIAB قوية. من Hawin.',
          'Le rouge de la saison, sur une base BIAB solide. Par Hawin.',
          'Das Rot der Saison auf starker BIAB-Basis. Von Hawin.',
          'Il rosso di stagione, su una base BIAB resistente. Di Hawin.',
        ),
      },
      {
        photo: 'nails-color',
        title: t('Wekenlang glans', 'Shine for weeks', 'لمعان لأسابيع', 'De l’éclat pour des semaines', 'Glanz für Wochen', 'Brillantezza per settimane'),
        body: t(
          'Drie tot vier weken mooi, daarna plan je je volgende set in de app.',
          'Pretty for three to four weeks, then plan your next set in the app.',
          'جميلة من ثلاثة إلى أربعة أسابيع، ثم خططي لمجموعتك التالية في التطبيق.',
          'Belle trois à quatre semaines, puis tu planifies la suivante dans l’appli.',
          'Drei bis vier Wochen schön, dann planst du das nächste Set in der App.',
          'Belle per tre-quattro settimane, poi prenoti il prossimo set nell’app.',
        ),
      },
    ],
    cta: { kind: 'look', id: 'look-red' },
  },
  {
    id: 's-sparkle',
    label: same('Sparkle ✨'),
    frames: [
      {
        photo: 'nails-sparkle',
        title: same('Blanche’s Sparkle set'),
        body: t(
          'Onze signature nail art: zachte nude met een vleugje glitter. € 15 extra op je BIAB.',
          'Our signature nail art: a soft nude with a touch of sparkle. € 15 on top of your BIAB.',
          'رسم الأظافر المميز لدينا: نود ناعم مع لمسة بريق. 15 يورو إضافية على BIAB.',
          'Notre nail art signature : un nude doux avec une touche de paillettes. 15 € en plus de ton BIAB.',
          'Unsere Signature-Nail-Art: zartes Nude mit einem Hauch Glitzer. 15 € zusätzlich zum BIAB.',
          'La nostra nail art firma: nude delicato con un tocco di glitter. 15 € in più sul BIAB.',
        ),
      },
    ],
    cta: { kind: 'look', id: 'look-sparkle' },
  },
  {
    id: 's-brow',
    label: t('Brows', 'Brows', 'الحواجب', 'Sourcils', 'Brauen', 'Sopracciglia'),
    frames: [
      {
        photo: 'brows-map',
        title: t(
          'Eerst mappen, dan lamineren',
          'Map first, then laminate',
          'القياس أولًا ثم التثبيت',
          'D’abord le mapping, puis la lamination',
          'Erst mappen, dann laminieren',
          'Prima il mapping, poi la laminazione',
        ),
        body: t(
          'We meten je brows af op je gezicht, zodat de vorm echt bij jou past.',
          'We map your brows to your face, so the shape really suits you.',
          'نقيس الحواجب على ملامح وجهك ليناسبك الشكل حقًا.',
          'On dessine tes sourcils selon ton visage, pour une forme qui te ressemble.',
          'Wir vermessen deine Brauen am Gesicht, damit die Form wirklich passt.',
          'Mappiamo le sopracciglia sul tuo viso, perché la forma ti stia davvero bene.',
        ),
      },
      {
        photo: 'brows-lami',
        title: t(
          'Fluffy brows, zero effort',
          'Fluffy brows, zero effort',
          'حواجب منفوشة دون جهد',
          'Des sourcils fluffy sans effort',
          'Fluffy Brows, null Aufwand',
          'Sopracciglia fluffy, zero fatica',
        ),
        body: t(
          'Zes tot acht weken in model. Borstelen, klaar.',
          'In shape for six to eight weeks. Brush and go.',
          'مرتبة من ستة إلى ثمانية أسابيع. سرّحي وانطلقي.',
          'En forme six à huit semaines. Un coup de brosse et c’est parti.',
          'Sechs bis acht Wochen in Form. Bürsten, fertig.',
          'In forma per sei-otto settimane. Pettina e vai.',
        ),
      },
    ],
    cta: { kind: 'service', id: 'brow-lamination' },
  },
  {
    id: 's-club',
    label: t('Club', 'Club', 'النادي', 'Club', 'Club', 'Club'),
    frames: [
      {
        photo: 'polish-wall',
        title: t(
          'Spaar voor gratis nail art',
          'Save up for free nail art',
          'اجمعي النقاط لرسم أظافر مجاني',
          'Cumule pour du nail art offert',
          'Sammle für gratis Nail Art',
          'Accumula per una nail art gratis',
        ),
        body: t(
          'Elke euro is een punt. Tag @blanche.nl in je post en krijg er 50 bij.',
          'Every euro is a point. Tag @blanche.nl in your post and get 50 more.',
          'كل يورو نقطة. أشيري إلى ‎@blanche.nl في منشورك واحصلي على 50 نقطة إضافية.',
          'Chaque euro vaut un point. Tague @blanche.nl dans ton post pour 50 de plus.',
          'Jeder Euro ist ein Punkt. Markier @blanche.nl in deinem Post und bekomm 50 dazu.',
          'Ogni euro è un punto. Tagga @blanche.nl nel tuo post e ne ricevi altri 50.',
        ),
      },
    ],
    cta: { kind: 'club' },
  },
];
