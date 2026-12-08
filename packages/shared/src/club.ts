import type { L10n } from './locales';
import type { CategoryId, ServiceId } from './catalog';
import type { BlanchePhoto } from './photos';

// Blanche Club: points, levels, rewards, deals and passes. The studio has no loyalty scheme or packages today, so all of
// this is a demo proposal with demo values; rewards and deals are built from its real menu.

const t = (nl: string, en: string, ar: string, fr: string, de: string, it: string): L10n => ({ nl, en, ar, fr, de, it });
const same = (text: string): L10n => ({ nl: text, en: text, ar: text, fr: text, de: text, it: text });

export const MEMBER = {
  firstName: 'Lisa',
  lastName: 'de Vries',
  /** Club points at the start of the demo. */
  points: 380,
  memberSince: new Date(2024, 2, 9),
  /** Her code for friends: they get € 10 off, she gets 100 points. */
  code: 'LISA-BLANCHE',
};

export type TierId = 'blanc' | 'rose' | 'cerise';
export type Tier = { id: TierId; name: string; from: number; perks: L10n[] };

/** Levels are named after the studio's colours: white, rosé and cherry. Points earned in the last twelve months count. */
export const TIERS: Tier[] = [
  {
    id: 'blanc',
    name: 'Blanc',
    from: 0,
    perks: [t('1 punt per euro', '1 point per euro', 'نقطة لكل يورو', '1 point par euro', '1 Punkt pro Euro', '1 punto per euro')],
  },
  {
    id: 'rose',
    name: 'Rosé',
    from: 300,
    perks: [
      t(
        'Verjaardagscadeau in de studio',
        'A birthday treat at the studio',
        'هدية عيد ميلاد في الاستوديو',
        'Une surprise d’anniversaire au studio',
        'Geburtstagsgeschenk im Studio',
        'Un regalo di compleanno in studio',
      ),
      t(
        'Als eerste nieuwe sets boeken',
        'First to book new sets',
        'أول من يحجز المجموعات الجديدة',
        'La première à réserver les nouveaux sets',
        'Neue Sets als Erste buchen',
        'Prima a prenotare i nuovi set',
      ),
    ],
  },
  {
    id: 'cerise',
    name: 'Cerise',
    from: 900,
    perks: [
      t(
        'Gratis nail art bij elke vijfde BIAB',
        'Free nail art with every fifth BIAB',
        'رسم أظافر مجاني مع كل BIAB خامس',
        'Nail art offert à chaque cinquième BIAB',
        'Gratis Nail Art bei jedem fünften BIAB',
        'Nail art gratis ogni quinto BIAB',
      ),
      t(
        'Voorrang op de wachtlijst',
        'Priority on the waiting list',
        'أولوية في قائمة الانتظار',
        'Priorité sur la liste d’attente',
        'Vorrang auf der Warteliste',
        'Priorità in lista d’attesa',
      ),
    ],
  },
];

export function tierFor(points: number): { tier: Tier; next: Tier | null } {
  const reached = TIERS.filter((tier) => points >= tier.from);
  const tier = reached[reached.length - 1];
  return { tier, next: TIERS.find((x) => x.from > points) ?? null };
}

export type Reward = { id: string; name: L10n; points: number; category: CategoryId | 'all' };

/** Rewards are the studio's own extras: nail art from the menu, a lash tint, money off, a lash lift. */
export const REWARDS: Reward[] = [
  {
    id: 'r-chrome',
    name: t(
      'Gratis chrome of polka dots',
      'Free chrome or polka dots',
      'كروم أو نقاط مجانًا',
      'Chrome ou pois offerts',
      'Gratis Chrome oder Polka Dots',
      'Chrome o pois gratis',
    ),
    points: 100,
    category: 'nails',
  },
  {
    id: 'r-sparkle',
    name: t(
      'Gratis Blanche’s Sparkle set',
      'Free Blanche’s Sparkle set',
      'مجموعة Blanche’s Sparkle مجانًا',
      'Blanche’s Sparkle set offert',
      'Gratis Blanche’s Sparkle Set',
      'Blanche’s Sparkle set gratis',
    ),
    points: 200,
    category: 'nails',
  },
  {
    id: 'r-tint',
    name: t('Gratis wimpers verven', 'Free lash tint', 'صبغ رموش مجاني', 'Teinture des cils offerte', 'Gratis Wimpern färben', 'Tinta ciglia gratis'),
    points: 250,
    category: 'lashes',
  },
  {
    id: 'r-ten',
    name: t(
      '€ 10 korting op je volgende afspraak',
      '€10 off your next appointment',
      'خصم 10 يورو على موعدك القادم',
      '10 € de remise sur ton prochain rendez-vous',
      '10 € Rabatt auf deinen nächsten Termin',
      '10 € di sconto sul prossimo appuntamento',
    ),
    points: 300,
    category: 'all',
  },
  {
    id: 'r-lift',
    name: t(
      'Gratis Korean lash lift',
      'Free Korean lash lift',
      'رفع رموش كوري مجاني',
      'Rehaussement coréen offert',
      'Gratis Korean Lash Lift',
      'Laminazione coreana gratis',
    ),
    points: 650,
    category: 'lashes',
  },
];

export const rewardById = (id: string) => REWARDS.find((r) => r.id === id);

/** Ways to earn points besides paying for a treatment. */
export type EarnWay = { id: 'visit' | 'review' | 'friend' | 'post' | 'birthday'; points: number | null };
export const EARN: EarnWay[] = [
  { id: 'visit', points: null },
  { id: 'post', points: 50 },
  { id: 'review', points: 25 },
  { id: 'friend', points: 100 },
  { id: 'birthday', points: 75 },
];

export type Deal = {
  id: string;
  title: L10n;
  body: L10n;
  price: number;
  was: number;
  service: ServiceId;
  photo: BlanchePhoto;
  /** Which colour the card gets. */
  shade: 'cherry' | 'lilac' | 'honey';
  /** Small print: when it applies. */
  when: L10n;
};

export const DEALS: Deal[] = [
  {
    id: 'friend',
    title: t('Bring a friend', 'Bring a friend', 'أحضري صديقة', 'Viens avec une amie', 'Bring a friend', 'Porta un’amica'),
    body: t(
      'Samen BIAB laten zetten? Jullie krijgen allebei € 5 korting.',
      'Getting BIAB together? You both get € 5 off.',
      'BIAB معًا؟ تحصلان كلتاكما على خصم 5 يورو.',
      'Un BIAB à deux ? Vous avez chacune 5 € de remise.',
      'Zusammen BIAB machen? Ihr bekommt beide 5 € Rabatt.',
      'BIAB insieme? Avete entrambe 5 € di sconto.',
    ),
    price: 65,
    was: 70,
    service: 'biab-nude',
    photo: 'nails-peony',
    shade: 'cherry',
    when: t('Per persoon', 'Per person', 'للشخص الواحد', 'Par personne', 'Pro Person', 'A persona'),
  },
  {
    id: 'sparkle',
    title: t('Sparkle season', 'Sparkle season', 'موسم البريق', 'Saison sparkle', 'Sparkle Season', 'Sparkle season'),
    body: t(
      'BIAB nail art level 2 (chrome, French of gelkleur) voor de prijs van BIAB nude.',
      'BIAB nail art level 2 (chrome, French or gel polish) for the price of BIAB nude.',
      'BIAB nail art المستوى 2 (كروم أو فرنسي أو طلاء جل) بسعر BIAB نود.',
      'BIAB nail art niveau 2 (chrome, french ou vernis gel) au prix du BIAB nude.',
      'BIAB Nail Art Level 2 (Chrome, French oder Gel-Lack) zum Preis von BIAB Nude.',
      'BIAB nail art livello 2 (chrome, french o semipermanente) al prezzo del BIAB nude.',
    ),
    price: 70,
    was: 80,
    service: 'biab-art-2',
    photo: 'nails-sparkle',
    shade: 'honey',
    when: t('Tot 31 december', 'Until 31 December', 'حتى 31 ديسمبر', 'Jusqu’au 31 décembre', 'Bis 31. Dezember', 'Fino al 31 dicembre'),
  },
];

export type Pack = { id: string; name: L10n; body: L10n; visits: number; price: number; was: number; service: ServiceId; shade: 'cherry' | 'lilac' | 'honey' };

/** Prepaid series: pay once, book each visit in the app. */
export const PACKS: Pack[] = [
  {
    id: 'biab-4',
    name: t('BIAB year pass', 'BIAB year pass', 'باقة BIAB السنوية', 'Pass BIAB', 'BIAB-Pass', 'Pass BIAB'),
    body: t(
      '4× BIAB Nude, € 15 voordeel. Elke keer zelf je moment kiezen.',
      '4× BIAB Nude, € 15 off. Pick each moment yourself.',
      '4 جلسات BIAB نود بتوفير 15 يورو، واختاري موعدك بنفسك.',
      '4× BIAB Nude, 15 € d’économie. Tu choisis chaque moment.',
      '4× BIAB Nude, 15 € gespart. Jeden Termin selbst wählen.',
      '4× BIAB Nude, 15 € di risparmio. Scegli tu ogni momento.',
    ),
    visits: 4,
    price: 265,
    was: 280,
    service: 'biab-nude',
    shade: 'cherry',
  },
  {
    id: 'lift-2',
    name: t('Lash lift duo', 'Lash lift duo', 'ثنائي رفع الرموش', 'Duo rehaussement', 'Lash-Lift-Duo', 'Duo laminazione'),
    body: t(
      '2× Korean lash lift: nu en over acht weken.',
      '2× Korean lash lift: now and in eight weeks.',
      'جلستا رفع رموش كوري: الآن وبعد ثمانية أسابيع.',
      '2× rehaussement coréen : maintenant et dans huit semaines.',
      '2× Korean Lash Lift: jetzt und in acht Wochen.',
      '2× laminazione coreana: ora e tra otto settimane.',
    ),
    visits: 2,
    price: 130,
    was: 140,
    service: 'lash-lift',
    shade: 'lilac',
  },
  {
    id: 'brow-3',
    name: t('Brow pass', 'Brow pass', 'باقة الحواجب', 'Pass sourcils', 'Brauen-Pass', 'Pass sopracciglia'),
    body: t(
      '3× brow lamination, verspreid over het jaar.',
      '3× brow lamination, spread over the year.',
      '3 جلسات تثبيت حواجب على مدار السنة.',
      '3× brow lamination réparties sur l’année.',
      '3× Brow Lamination, übers Jahr verteilt.',
      '3× laminazione sopracciglia durante l’anno.',
    ),
    visits: 3,
    price: 165,
    was: 180,
    service: 'brow-lamination',
    shade: 'honey',
  },
];

/**
 * Blanche's own subscriptions (Hawin's "Blanche info", 6 Dec 2026): a treatment at a lower price for subscribers, alone
 * or as a combination. `was` is the price without the subscription, `minutes` the visit. Signing up happens in the
 * studio, so the app and the website (site/website/js/plans.js) let a client ask about one on WhatsApp.
 */
export type Plan = { id: string; name: L10n; body: L10n; kind: 'single' | 'combi'; minutes: number; price: number; was: number; service: ServiceId };

export const PLANS: Plan[] = [
  {
    id: 'biab-nude',
    name: same('BIAB nude'),
    body: t(
      'Je BIAB nude met abonnementskorting. Met nail art level 3 erbij krijg je 20% korting op de nail art.',
      'Your BIAB nude at the subscription price. Add level 3 nail art and the nail art is 20% off.',
      'BIAB نود بسعر الاشتراك. ومع رسم المستوى 3 تحصلين على خصم 20% على الرسم.',
      'Ton BIAB nude au prix abonnement. Avec un nail art niveau 3, le nail art est à −20 %.',
      'Dein BIAB Nude zum Abo-Preis. Mit Nail Art Level 3 gibt es 20 % Rabatt auf die Nail Art.',
      'Il tuo BIAB nude a prezzo abbonamento. Con nail art livello 3, il nail art è scontato del 20%.',
    ),
    kind: 'single',
    minutes: 70,
    price: 62,
    was: 70,
    service: 'biab-nude',
  },
  {
    id: 'lash-lift',
    name: same('Korean lash lift'),
    body: t(
      'Je Korean lash lift met abonnementskorting.',
      'Your Korean lash lift at the subscription price.',
      'Korean lash lift بسعر الاشتراك.',
      'Ton rehaussement coréen au prix abonnement.',
      'Dein Korean Lash Lift zum Abo-Preis.',
      'La tua laminazione coreana a prezzo abbonamento.',
    ),
    kind: 'single',
    minutes: 50,
    price: 62,
    was: 70,
    service: 'lash-lift',
  },
  {
    id: 'brow-lamination',
    name: same('Brow lamination'),
    body: t(
      'Je brow lamination met abonnementskorting.',
      'Your brow lamination at the subscription price.',
      'Brow lamination بسعر الاشتراك.',
      'Ta brow lamination au prix abonnement.',
      'Deine Brow Lamination zum Abo-Preis.',
      'La tua laminazione sopracciglia a prezzo abbonamento.',
    ),
    kind: 'single',
    minutes: 50,
    price: 52,
    was: 60,
    service: 'brow-lamination',
  },
  {
    id: 'biab-lash',
    name: t('BIAB nude + Korean lash lift', 'BIAB nude + Korean lash lift', 'BIAB نود + Korean lash lift', 'BIAB nude + rehaussement coréen', 'BIAB Nude + Korean Lash Lift', 'BIAB nude + laminazione coreana'),
    body: t(
      'Nagels en wimpers in één afspraak.',
      'Nails and lashes in one appointment.',
      'الأظافر والرموش في موعد واحد.',
      'Ongles et cils en un rendez-vous.',
      'Nägel und Wimpern in einem Termin.',
      'Unghie e ciglia in un solo appuntamento.',
    ),
    kind: 'combi',
    minutes: 130,
    price: 120,
    was: 140,
    service: 'biab-nude',
  },
  {
    id: 'biab-brow',
    name: t('BIAB nude + brow lamination', 'BIAB nude + brow lamination', 'BIAB نود + brow lamination', 'BIAB nude + brow lamination', 'BIAB Nude + Brow Lamination', 'BIAB nude + laminazione sopracciglia'),
    body: t(
      'Nagels en brows in één afspraak.',
      'Nails and brows in one appointment.',
      'الأظافر والحواجب في موعد واحد.',
      'Ongles et sourcils en un rendez-vous.',
      'Nägel und Brauen in einem Termin.',
      'Unghie e sopracciglia in un solo appuntamento.',
    ),
    kind: 'combi',
    minutes: 130,
    price: 110,
    was: 130,
    service: 'biab-nude',
  },
  {
    id: 'lash-brow',
    name: t('Korean lash lift + brow lamination', 'Korean lash lift + brow lamination', 'Korean lash lift + brow lamination', 'Rehaussement coréen + brow lamination', 'Korean Lash Lift + Brow Lamination', 'Laminazione coreana + sopracciglia'),
    body: t(
      'Wimpers en brows in één afspraak: wakker worden met een fresh face.',
      'Lashes and brows in one appointment: wake up with a fresh face.',
      'الرموش والحواجب في موعد واحد: استيقظي بوجه منتعش.',
      'Cils et sourcils en un rendez-vous : un visage frais au réveil.',
      'Wimpern und Brauen in einem Termin: mit Fresh Face aufwachen.',
      'Ciglia e sopracciglia in un solo appuntamento: risvegliati con un viso fresco.',
    ),
    kind: 'combi',
    minutes: 80,
    price: 120,
    was: 140,
    service: 'lash-lift',
  },
];

/** The words around the plans (the app's Club tab). */
export const PLANS_TEXT = {
  title: t('Abonnementen', 'Subscriptions', 'الاشتراكات', 'Abonnements', 'Abos', 'Abbonamenti'),
  sub: t(
    'Met een abonnement betaal je minder per behandeling. Aanmelden doe je in de studio.',
    'With a subscription you pay less per treatment. You sign up in the studio.',
    'مع الاشتراك تدفعين أقل لكل جلسة. التسجيل يتم في الاستوديو.',
    'Avec un abonnement, tu paies moins par soin. L’inscription se fait au studio.',
    'Mit einem Abo zahlst du pro Behandlung weniger. Anmelden kannst du dich im Studio.',
    'Con un abbonamento paghi meno per trattamento. L’iscrizione si fa in studio.',
  ),
  single: t('Abonnement', 'Subscription', 'اشتراك', 'Abonnement', 'Abo', 'Abbonamento'),
  combi: t('Combi-abonnement', 'Combination subscription', 'اشتراك مزدوج', 'Abonnement combiné', 'Kombi-Abo', 'Abbonamento combinato'),
  perVisit: t('per afspraak', 'per visit', 'للموعد', 'par rendez-vous', 'pro Termin', 'a appuntamento'),
  /** {p}: the price without the subscription. */
  usually: t('normaal {p}', 'usually {p}', 'عادةً {p}', 'normalement {p}', 'sonst {p}', 'di solito {p}'),
  ask: t('Vraag ernaar', 'Ask about it', 'اسألي عنه', 'Se renseigner', 'Nachfragen', 'Chiedi info'),
  /** The WhatsApp message a client sends when she asks about a plan; {name} is the plan. */
  askMessage: t(
    'Hoi Blanche, ik heb interesse in het abonnement “{name}”.',
    'Hi Blanche, I’m interested in the “{name}” subscription.',
    'مرحبًا Blanche، أنا مهتمة باشتراك «{name}».',
    'Bonjour Blanche, l’abonnement « {name} » m’intéresse.',
    'Hallo Blanche, ich interessiere mich für das Abo „{name}“.',
    'Ciao Blanche, mi interessa l’abbonamento “{name}”.',
  ),
};
