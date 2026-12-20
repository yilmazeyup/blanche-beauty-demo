import type { L10n } from './locales';
import type { CategoryId, ServiceId } from './catalog';

// Blanche's own subscriptions (Hawin's "Blanche info", 6 Dec 2026), shown with the menu. The Club itself (points, a
// level, rewards, the friend code, deals, passes and the café stamp card) lives in Huidly; the app reads it from there
// (apps/app/src/state/club.ts) and keeps no example values of its own.

const t = (nl: string, en: string, ar: string, fr: string, de: string, it: string): L10n => ({ nl, en, ar, fr, de, it });
const same = (text: string): L10n => ({ nl: text, en: text, ar: text, fr: text, de: text, it: text });

/**
 * Blanche's own subscriptions (Hawin's "Blanche info", 6 Dec 2026): a treatment at a lower price for subscribers, alone
 * or as a combination. The price without it is the menu's (Huidly's) prices of what it holds added up, as on the
 * website (her sheet says € 140 for lash lift + brow lamination, the tinted prices; the menu gives € 130 until she says
 * the combination includes the tints); `minutes` the visit. Signing up happens in the studio, so the app and the
 * website (site/website/js/plans.js) let a client ask about one on WhatsApp.
 */
export type Plan = {
  id: string;
  name: L10n;
  body: L10n;
  kind: 'single' | 'combi';
  minutes: number;
  price: number;
  /** What it holds: the treatments of the menu whose prices together are the price without the subscription. */
  treatments: ServiceId[];
  service: ServiceId;
  /** The crafts it holds, so the menu can show it under each of them. */
  crafts: CategoryId[];
};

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
    treatments: ['biab-nude'],
    service: 'biab-nude',
    crafts: ['nails'],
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
    treatments: ['lash-lift'],
    service: 'lash-lift',
    crafts: ['lashes'],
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
    treatments: ['brow-lamination'],
    service: 'brow-lamination',
    crafts: ['brows'],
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
    treatments: ['biab-nude', 'lash-lift'],
    service: 'biab-nude',
    crafts: ['nails', 'lashes'],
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
    treatments: ['biab-nude', 'brow-lamination'],
    service: 'biab-nude',
    crafts: ['nails', 'brows'],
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
    treatments: ['lash-lift', 'brow-lamination'],
    service: 'lash-lift',
    crafts: ['lashes', 'brows'],
  },
];

/** The words around the plans (the app's menu tab). */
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
