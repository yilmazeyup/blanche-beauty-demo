import type { L10n } from './locales';
import type { CategoryId, ServiceId } from './catalog';
import type { BlanchePhoto } from './photos';

// Blanche Club: points, levels, rewards, deals and passes. The studio has no loyalty scheme or packages today, so all of
// this is a demo proposal with demo values; rewards and deals are built from its real menu.

const t = (nl: string, en: string, ar: string, fr: string, de: string, it: string): L10n => ({ nl, en, ar, fr, de, it });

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
    id: 'combo',
    title: t(
      'Brows + lashes combi',
      'Brows + lashes combo',
      'ثنائي الحواجب والرموش',
      'Duo sourcils + cils',
      'Brauen + Wimpern Kombi',
      'Combo sopracciglia + ciglia',
    ),
    body: t(
      'Brow lamination én Korean lash lift in één afspraak.',
      'Brow lamination and a Korean lash lift in one appointment.',
      'تثبيت الحواجب ورفع الرموش الكوري في موعد واحد.',
      'Brow lamination et rehaussement coréen en un rendez-vous.',
      'Brow Lamination und Korean Lash Lift in einem Termin.',
      'Laminazione sopracciglia e ciglia coreana in un solo appuntamento.',
    ),
    price: 99,
    was: 110,
    service: 'brow-lash-combo',
    photo: 'brows-serum',
    shade: 'lilac',
    when: t('Altijd', 'Always', 'دائمًا', 'Toujours', 'Immer', 'Sempre'),
  },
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
    price: 45,
    was: 50,
    service: 'biab-nude',
    photo: 'nails-peony',
    shade: 'cherry',
    when: t('Per persoon', 'Per person', 'للشخص الواحد', 'Par personne', 'Pro Person', 'A persona'),
  },
  {
    id: 'sparkle',
    title: t('Sparkle season', 'Sparkle season', 'موسم البريق', 'Saison sparkle', 'Sparkle Season', 'Sparkle season'),
    body: t(
      'BIAB + gelkleur met Blanche’s Sparkle set voor de prijs van een gewone set.',
      'BIAB + gel colour with Blanche’s Sparkle set for the price of a plain set.',
      'BIAB + لون جل مع مجموعة Sparkle بسعر المجموعة العادية.',
      'BIAB + couleur gel avec le Sparkle set au prix d’une pose simple.',
      'BIAB + Gel-Farbe mit Sparkle Set zum Preis eines normalen Sets.',
      'BIAB + colore gel con lo Sparkle set al prezzo di un set semplice.',
    ),
    price: 55,
    was: 70,
    service: 'biab-color',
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
    price: 185,
    was: 200,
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
    price: 110,
    was: 120,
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
    price: 135,
    was: 150,
    service: 'brow-lamination',
    shade: 'honey',
  },
];

/**
 * Subscriptions next to the passes (the user, 3 Dec 2026: "Passes ile birlikte beauty tarafına abonelik özelliği"): a
 * steady rhythm for a fixed price a month, cancelled any month. Built from the real menu (BIAB + gel colour € 55 with
 * polka dots or chrome € 5; Korean lash lift + tint € 65, brow lamination € 50, brow shaping € 20; Blanche's Sparkle set
 * € 15); `was` is what the same visits cost a month at those prices. The prices are a proposal ("voorstel"): nothing is
 * on sale yet, so the app only lets a client ask the studio about one. The website shows the same plans on its prices
 * page (site/website/js/plans.js).
 */
export type Plan = { id: string; name: L10n; body: L10n; rhythm: L10n; price: number; was: number; service: ServiceId };

export const PLANS: Plan[] = [
  {
    id: 'biab-month',
    name: t('BIAB elke maand', 'BIAB every month', 'BIAB كل شهر', 'BIAB chaque mois', 'BIAB jeden Monat', 'BIAB ogni mese'),
    body: t(
      'Elke maand je BIAB, nude of met gelkleur, met simpele nail art erbij: polka dots of chrome.',
      'Your BIAB every month, nude or with a gel colour, with simple nail art included: polka dots or chrome.',
      'جلسة BIAB كل شهر، نود أو بلون جل، مع فن أظافر بسيط: نقاط أو كروم.',
      'Ton BIAB chaque mois, nude ou avec couleur gel, avec un nail art simple inclus : pois ou chrome.',
      'Jeden Monat dein BIAB, nude oder mit Gel-Farbe, mit einfacher Nail Art dazu: Polka Dots oder Chrome.',
      'Ogni mese il tuo BIAB, nude o con colore gel, con nail art semplice inclusa: pois o chrome.',
    ),
    rhythm: t('1 afspraak per maand', '1 appointment a month', 'موعد واحد كل شهر', '1 rendez-vous par mois', '1 Termin im Monat', '1 appuntamento al mese'),
    price: 52,
    was: 60,
    service: 'biab-color',
  },
  {
    id: 'lash-brow',
    name: t('Lash & brow ritme', 'Lash & brow rhythm', 'إيقاع الرموش والحواجب', 'Rythme cils & sourcils', 'Lash & Brow Rhythmus', 'Ritmo ciglia & sopracciglia'),
    body: t(
      'Om de twee maanden Korean lash lift met verven én brow lamination; in de maand ertussen brow shaping.',
      'Every two months a Korean lash lift with tint and a brow lamination; brow shaping in the month between.',
      'كل شهرين رفع رموش كوري مع صبغة وتثبيت حواجب، وفي الشهر الذي بينهما تشكيل الحواجب.',
      'Tous les deux mois, rehaussement coréen avec teinture et brow lamination ; le mois entre les deux, restructuration des sourcils.',
      'Alle zwei Monate Korean Lash Lift mit Färben und Brow Lamination; im Monat dazwischen Brow Shaping.',
      'Ogni due mesi laminazione ciglia coreana con tintura e laminazione sopracciglia; nel mese in mezzo, brow shaping.',
    ),
    rhythm: t('1 afspraak per maand', '1 appointment a month', 'موعد واحد كل شهر', '1 rendez-vous par mois', '1 Termin im Monat', '1 appuntamento al mese'),
    price: 59,
    was: 67.5,
    service: 'lash-lift-tint',
  },
  {
    id: 'complete',
    name: t('Blanche compleet', 'Blanche complete', 'Blanche الكامل', 'Blanche complet', 'Blanche komplett', 'Blanche completo'),
    body: t(
      'BIAB elke maand én het lash & brow ritme, met elk kwartaal Blanche’s Sparkle set erbij.',
      'BIAB every month and the lash & brow rhythm, with Blanche’s Sparkle set every quarter.',
      'BIAB كل شهر مع إيقاع الرموش والحواجب، ومجموعة Blanche’s Sparkle كل ثلاثة أشهر.',
      'BIAB chaque mois et le rythme cils & sourcils, avec le Sparkle set de Blanche chaque trimestre.',
      'BIAB jeden Monat und der Lash & Brow Rhythmus, dazu jedes Quartal Blanche’s Sparkle Set.',
      'BIAB ogni mese e il ritmo ciglia & sopracciglia, con lo Sparkle set di Blanche ogni trimestre.',
    ),
    rhythm: t('1 of 2 afspraken per maand', '1 or 2 appointments a month', 'موعد أو موعدان كل شهر', '1 ou 2 rendez-vous par mois', '1 oder 2 Termine im Monat', '1 o 2 appuntamenti al mese'),
    price: 109,
    was: 132.5,
    service: 'biab-color',
  },
];

/** The words around the plans (the app's Club tab). */
export const PLANS_TEXT = {
  title: t('Abonnementen', 'Subscriptions', 'الاشتراكات', 'Abonnements', 'Abos', 'Abbonamenti'),
  sub: t(
    'Een vast ritme voor een vaste prijs per maand, maandelijks opzegbaar. Een voorstel: nog niet te koop.',
    'A steady rhythm for a fixed price a month, cancel any month. A proposal: not on sale yet.',
    'إيقاع ثابت بسعر شهري ثابت، يمكن إلغاؤه في أي شهر. مقترح: غير متاح للشراء بعد.',
    'Un rythme régulier pour un prix fixe par mois, résiliable chaque mois. Une proposition : pas encore en vente.',
    'Ein fester Rhythmus zu einem festen Monatspreis, monatlich kündbar. Ein Vorschlag: noch nicht zu kaufen.',
    'Un ritmo fisso a un prezzo fisso al mese, disdetta ogni mese. Una proposta: non ancora in vendita.',
  ),
  proposal: t('Voorstel', 'Proposal', 'مقترح', 'Proposition', 'Vorschlag', 'Proposta'),
  perMonth: t('per maand', 'a month', 'شهريًا', 'par mois', 'im Monat', 'al mese'),
  /** {p}: what the same visits cost a month at the menu's prices. */
  usually: t('normaal {p}', 'usually {p}', 'عادةً {p}', 'normalement {p}', 'sonst {p}', 'di solito {p}'),
  perks: [
    t('Maandelijks opzegbaar', 'Cancel any month', 'يمكن إلغاؤه في أي شهر', 'Résiliable chaque mois', 'Monatlich kündbar', 'Disdetta ogni mese'),
    t(
      'Je vaste dag en tijd houden we voor je vrij',
      'We keep your regular day and time for you',
      'نحجز لك يومك ووقتك المعتادين',
      'On te garde ton jour et ton heure habituels',
      'Wir halten dir deinen festen Tag und deine Uhrzeit frei',
      'Teniamo per te il tuo giorno e il tuo orario fissi',
    ),
  ],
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
