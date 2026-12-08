// Blanche's subscriptions on the prices page (Hawin's "Blanche info", Drive, 6 Dec 2026): a treatment at a lower price
// for subscribers, alone or as a combination, per visit. The same plans as the app's Club tab
// (packages/shared/src/club.ts, PLANS): keep both alike. Signing up happens in the studio, so a plan's link asks the
// studio about it on WhatsApp. The passes below them are still our proposal (example prices at her menu's prices) and
// point to the app, where the Club keeps them (as a demo).
import { S, appLink, data, esc, money, state } from './core.js';
import { arrow } from './shell.js';

const t = (nl, en, ar, fr, de, it) => ({ nl, en, ar, fr, de, it });
const same = (x) => t(x, x, x, x, x, x);
const L = (v) => v[state.lang] ?? v.nl;

const PLANS = [
  {
    id: 'biab-nude',
    kind: 'single',
    name: same('BIAB nude'),
    body: t(
      'Je BIAB nude met abonnementskorting. Met nail art level 3 erbij krijg je 20% korting op de nail art.',
      'Your BIAB nude at the subscription price. Add level 3 nail art and the nail art is 20% off.',
      'BIAB نود بسعر الاشتراك. ومع رسم المستوى 3 تحصلين على خصم 20% على الرسم.',
      'Ton BIAB nude au prix abonnement. Avec un nail art niveau 3, le nail art est à −20 %.',
      'Dein BIAB Nude zum Abo-Preis. Mit Nail Art Level 3 gibt es 20 % Rabatt auf die Nail Art.',
      'Il tuo BIAB nude a prezzo abbonamento. Con nail art livello 3, il nail art è scontato del 20%.',
    ),
    minutes: 70,
    price: 62,
    was: 70,
  },
  {
    id: 'lash-lift',
    kind: 'single',
    name: same('Korean lash lift'),
    body: t(
      'Je Korean lash lift met abonnementskorting.',
      'Your Korean lash lift at the subscription price.',
      'Korean lash lift بسعر الاشتراك.',
      'Ton rehaussement coréen au prix abonnement.',
      'Dein Korean Lash Lift zum Abo-Preis.',
      'La tua laminazione coreana a prezzo abbonamento.',
    ),
    minutes: 50,
    price: 62,
    was: 70,
  },
  {
    id: 'brow-lamination',
    kind: 'single',
    name: same('Brow lamination'),
    body: t(
      'Je brow lamination met abonnementskorting.',
      'Your brow lamination at the subscription price.',
      'Brow lamination بسعر الاشتراك.',
      'Ta brow lamination au prix abonnement.',
      'Deine Brow Lamination zum Abo-Preis.',
      'La tua laminazione sopracciglia a prezzo abbonamento.',
    ),
    minutes: 50,
    price: 52,
    was: 60,
  },
  {
    id: 'biab-lash',
    kind: 'combi',
    name: t('BIAB nude + Korean lash lift', 'BIAB nude + Korean lash lift', 'BIAB نود + Korean lash lift', 'BIAB nude + rehaussement coréen', 'BIAB Nude + Korean Lash Lift', 'BIAB nude + laminazione coreana'),
    body: t('Nagels en wimpers in één afspraak.', 'Nails and lashes in one appointment.', 'الأظافر والرموش في موعد واحد.', 'Ongles et cils en un rendez-vous.', 'Nägel und Wimpern in einem Termin.', 'Unghie e ciglia in un solo appuntamento.'),
    minutes: 130,
    price: 120,
    was: 140,
  },
  {
    id: 'biab-brow',
    kind: 'combi',
    name: t('BIAB nude + brow lamination', 'BIAB nude + brow lamination', 'BIAB نود + brow lamination', 'BIAB nude + brow lamination', 'BIAB Nude + Brow Lamination', 'BIAB nude + laminazione sopracciglia'),
    body: t('Nagels en brows in één afspraak.', 'Nails and brows in one appointment.', 'الأظافر والحواجب في موعد واحد.', 'Ongles et sourcils en un rendez-vous.', 'Nägel und Brauen in einem Termin.', 'Unghie e sopracciglia in un solo appuntamento.'),
    minutes: 130,
    price: 110,
    was: 130,
  },
  {
    id: 'lash-brow',
    kind: 'combi',
    name: t('Korean lash lift + brow lamination', 'Korean lash lift + brow lamination', 'Korean lash lift + brow lamination', 'Rehaussement coréen + brow lamination', 'Korean Lash Lift + Brow Lamination', 'Laminazione coreana + sopracciglia'),
    body: t(
      'Wimpers en brows in één afspraak: wakker worden met een fresh face.',
      'Lashes and brows in one appointment: wake up with a fresh face.',
      'الرموش والحواجب في موعد واحد: استيقظي بوجه منتعش.',
      'Cils et sourcils en un rendez-vous : un visage frais au réveil.',
      'Wimpern und Brauen in einem Termin: mit Fresh Face aufwachen.',
      'Ciglia e sopracciglia in un solo appuntamento: risvegliati con un viso fresco.',
    ),
    minutes: 80,
    price: 120,
    was: 140,
  },
];

const PASSES = [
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
  },
];

const COPY = {
  nl: {
    eyebrow: 'Abonnementen',
    title: 'Abonnementen & *passen*.',
    lede: 'Met een abonnement betaal je minder per behandeling, ook voor een combinatie. Aanmelden doe je in de studio.',
    tab: 'Abonnementen & passen',
    plans: 'Abonnementen · per afspraak',
    combis: 'Combi-abonnementen · per afspraak',
    passes: 'Passen · vooraf betaald · voorstel',
    perVisit: 'per afspraak',
    usually: 'normaal {p}',
    minutes: '{n} min',
    visits: '{n} behandelingen',
    ask: 'Vraag ernaar',
    inApp: 'Bekijk in de app',
    askMessage: 'Hoi Blanche, ik heb interesse in het abonnement “{name}”.',
  },
  en: {
    eyebrow: 'Subscriptions',
    title: 'Subscriptions & *passes*.',
    lede: 'With a subscription you pay less per treatment, also for a combination. You sign up in the studio.',
    tab: 'Subscriptions & passes',
    plans: 'Subscriptions · per visit',
    combis: 'Combination subscriptions · per visit',
    passes: 'Passes · paid in advance · proposal',
    perVisit: 'per visit',
    usually: 'usually {p}',
    minutes: '{n} min',
    visits: '{n} treatments',
    ask: 'Ask about it',
    inApp: 'See it in the app',
    askMessage: 'Hi Blanche, I’m interested in the “{name}” subscription.',
  },
  ar: {
    eyebrow: 'الاشتراكات',
    title: 'الاشتراكات و*الباقات*.',
    lede: 'مع الاشتراك تدفعين أقل لكل جلسة، حتى للجلسات المزدوجة. التسجيل يتم في الاستوديو.',
    tab: 'الاشتراكات والباقات',
    plans: 'الاشتراكات · للموعد',
    combis: 'الاشتراكات المزدوجة · للموعد',
    passes: 'الباقات · مدفوعة مسبقًا · مقترح',
    perVisit: 'للموعد',
    usually: 'عادةً {p}',
    minutes: '{n} دقيقة',
    visits: 'عدد الجلسات: {n}',
    ask: 'اسألي عنه',
    inApp: 'شاهديها في التطبيق',
    askMessage: 'مرحبًا Blanche، أنا مهتمة باشتراك «{name}».',
  },
  fr: {
    eyebrow: 'Abonnements',
    title: 'Abonnements & *pass*.',
    lede: 'Avec un abonnement, tu paies moins par soin, aussi pour un combiné. L’inscription se fait au studio.',
    tab: 'Abonnements & pass',
    plans: 'Abonnements · par rendez-vous',
    combis: 'Abonnements combinés · par rendez-vous',
    passes: 'Pass · payés à l’avance · proposition',
    perVisit: 'par rendez-vous',
    usually: 'normalement {p}',
    minutes: '{n} min',
    visits: '{n} soins',
    ask: 'Se renseigner',
    inApp: 'Voir dans l’app',
    askMessage: 'Bonjour Blanche, l’abonnement « {name} » m’intéresse.',
  },
  de: {
    eyebrow: 'Abos',
    title: 'Abos & *Pässe*.',
    lede: 'Mit einem Abo zahlst du pro Behandlung weniger, auch für eine Kombination. Anmelden kannst du dich im Studio.',
    tab: 'Abos & Pässe',
    plans: 'Abos · pro Termin',
    combis: 'Kombi-Abos · pro Termin',
    passes: 'Pässe · im Voraus bezahlt · Vorschlag',
    perVisit: 'pro Termin',
    usually: 'sonst {p}',
    minutes: '{n} Min.',
    visits: '{n} Behandlungen',
    ask: 'Nachfragen',
    inApp: 'In der App ansehen',
    askMessage: 'Hallo Blanche, ich interessiere mich für das Abo „{name}“.',
  },
  it: {
    eyebrow: 'Abbonamenti',
    title: 'Abbonamenti & *pass*.',
    lede: 'Con un abbonamento paghi meno per trattamento, anche per un combinato. L’iscrizione si fa in studio.',
    tab: 'Abbonamenti & pass',
    plans: 'Abbonamenti · ad appuntamento',
    combis: 'Abbonamenti combinati · ad appuntamento',
    passes: 'Pass · pagati in anticipo · proposta',
    perVisit: 'ad appuntamento',
    usually: 'di solito {p}',
    minutes: '{n} min',
    visits: '{n} trattamenti',
    ask: 'Chiedi info',
    inApp: 'Vedi nell’app',
    askMessage: 'Ciao Blanche, mi interessa l’abbonamento “{name}”.',
  },
};

const C = () => COPY[state.lang] ?? COPY.nl;
const accent = (s) => esc(s).replace(/\*([^*]+)\*/g, '<em>$1</em>');

/** The tab on the prices page that leads to the section. */
export const plansTab = () => `<a href="#abonnementen">${esc(C().tab)}</a>`;

/** "Abonnementen & passen" on the prices page: her three subscriptions and three combinations, then our passes (a proposal). */
export function plansSection() {
  const c = C();
  const wa = data.content.studio.phoneLink.replace(/\D/g, '');
  const plan = (p) => `
    <article class="plan">
      <h3>${esc(L(p.name))}</h3>
      <p>${esc(L(p.body))}</p>
      <ul class="ticks"><li>${esc(c.minutes.replace('{n}', p.minutes))}</li></ul>
      <p class="plan-price"><b>${money(p.price)}</b> <span>${esc(c.perVisit)}</span><small>${esc(c.usually).replace('{p}', `<s>${money(p.was)}</s>`)}</small></p>
      <a class="link" href="https://wa.me/${esc(wa)}?text=${encodeURIComponent(c.askMessage.replace('{name}', L(p.name)))}" rel="noopener">${esc(c.ask)} ${arrow}</a>
    </article>`;
  const pass = (p) => `
    <article class="plan pass">
      <h3>${esc(L(p.name))}</h3>
      <p>${esc(L(p.body))}</p>
      <p class="plan-price"><b>${money(p.price)}</b> <span>${esc(c.visits.replace('{n}', p.visits))}</span><small>${esc(c.usually).replace('{p}', `<s>${money(p.was)}</s>`)}</small></p>
    </article>`;
  return `
    <section class="band plans-band" id="abonnementen">
      <div class="band-head row" data-reveal>
        <div>
          <p class="eyebrow">${esc(c.eyebrow)}</p>
          <h2 class="title">${accent(c.title)}</h2>
          <p class="lede">${esc(c.lede)}</p>
        </div>
        <a class="btn btn-line" href="${appLink('club')}">${esc(c.inApp)} ${arrow}</a>
      </div>
      <h3 class="menu-sub" data-reveal>${esc(c.plans)}</h3>
      <div class="plans" data-reveal>${PLANS.filter((p) => p.kind === 'single').map(plan).join('')}</div>
      <h3 class="menu-sub" data-reveal>${esc(c.combis)}</h3>
      <div class="plans" data-reveal>${PLANS.filter((p) => p.kind === 'combi').map(plan).join('')}</div>
      <h3 class="menu-sub" data-reveal>${esc(c.passes)}</h3>
      <div class="plans" data-reveal>${PASSES.map(pass).join('')}</div>
      <p class="vat" data-reveal>${S('vatIncl')}</p>
    </section>`;
}
