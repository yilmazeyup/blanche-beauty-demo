// Subscriptions and passes on the prices page (the user, 3 Dec 2026: "Passes ile birlikte beauty tarafına abonelik
// özelliği"; example prices marked "voorstel"). The same plans and passes as the app's Club tab
// (packages/shared/src/club.ts, PLANS and PACKS): keep both alike. Nothing is on sale yet, so a plan's link asks the
// studio about it on WhatsApp and the passes point to the app, where the Club keeps them (as a demo).
import { S, appLink, data, esc, money, state } from './core.js';
import { arrow } from './shell.js';

const t = (nl, en, ar, fr, de, it) => ({ nl, en, ar, fr, de, it });
const L = (v) => v[state.lang] ?? v.nl;

const PLANS = [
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
  },
];

const PERKS = [
  t('Maandelijks opzegbaar', 'Cancel any month', 'يمكن إلغاؤه في أي شهر', 'Résiliable chaque mois', 'Monatlich kündbar', 'Disdetta ogni mese'),
  t(
    'Je vaste dag en tijd houden we voor je vrij',
    'We keep your regular day and time for you',
    'نحجز لك يومك ووقتك المعتادين',
    'On te garde ton jour et ton heure habituels',
    'Wir halten dir deinen festen Tag und deine Uhrzeit frei',
    'Teniamo per te il tuo giorno e il tuo orario fissi',
  ),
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
    price: 185,
    was: 200,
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
  },
];

const COPY = {
  nl: {
    eyebrow: 'Voorstel',
    title: 'Abonnementen & *passen*.',
    lede: 'Een vast ritme voor een vaste prijs per maand, of een paar behandelingen vooraf betaald. Dit is een voorstel: de prijzen zijn voorbeelden en nog niet te koop.',
    tab: 'Abonnementen & passen',
    plans: 'Abonnementen · per maand',
    passes: 'Passen · vooraf betaald',
    perMonth: 'per maand',
    usually: 'normaal {p}',
    visits: '{n} behandelingen',
    ask: 'Vraag ernaar',
    inApp: 'Bekijk in de app',
    askMessage: 'Hoi Blanche, ik heb interesse in het abonnement “{name}”.',
  },
  en: {
    eyebrow: 'Proposal',
    title: 'Subscriptions & *passes*.',
    lede: 'A steady rhythm for a fixed price a month, or a few treatments paid in advance. This is a proposal: the prices are examples and not on sale yet.',
    tab: 'Subscriptions & passes',
    plans: 'Subscriptions · a month',
    passes: 'Passes · paid in advance',
    perMonth: 'a month',
    usually: 'usually {p}',
    visits: '{n} treatments',
    ask: 'Ask about it',
    inApp: 'See it in the app',
    askMessage: 'Hi Blanche, I’m interested in the “{name}” subscription.',
  },
  ar: {
    eyebrow: 'مقترح',
    title: 'الاشتراكات و*الباقات*.',
    lede: 'إيقاع ثابت بسعر شهري ثابت، أو بضع جلسات مدفوعة مسبقًا. هذا مقترح: الأسعار أمثلة وغير متاحة للشراء بعد.',
    tab: 'الاشتراكات والباقات',
    plans: 'الاشتراكات · شهريًا',
    passes: 'الباقات · مدفوعة مسبقًا',
    perMonth: 'شهريًا',
    usually: 'عادةً {p}',
    visits: 'عدد الجلسات: {n}',
    ask: 'اسألي عنه',
    inApp: 'شاهديها في التطبيق',
    askMessage: 'مرحبًا Blanche، أنا مهتمة باشتراك «{name}».',
  },
  fr: {
    eyebrow: 'Proposition',
    title: 'Abonnements & *pass*.',
    lede: 'Un rythme régulier pour un prix fixe par mois, ou quelques soins payés à l’avance. C’est une proposition : les prix sont des exemples et pas encore en vente.',
    tab: 'Abonnements & pass',
    plans: 'Abonnements · par mois',
    passes: 'Pass · payés à l’avance',
    perMonth: 'par mois',
    usually: 'normalement {p}',
    visits: '{n} soins',
    ask: 'Se renseigner',
    inApp: 'Voir dans l’app',
    askMessage: 'Bonjour Blanche, l’abonnement « {name} » m’intéresse.',
  },
  de: {
    eyebrow: 'Vorschlag',
    title: 'Abos & *Pässe*.',
    lede: 'Ein fester Rhythmus zu einem festen Monatspreis oder ein paar Behandlungen im Voraus bezahlt. Das ist ein Vorschlag: Die Preise sind Beispiele und noch nicht zu kaufen.',
    tab: 'Abos & Pässe',
    plans: 'Abos · im Monat',
    passes: 'Pässe · im Voraus bezahlt',
    perMonth: 'im Monat',
    usually: 'sonst {p}',
    visits: '{n} Behandlungen',
    ask: 'Nachfragen',
    inApp: 'In der App ansehen',
    askMessage: 'Hallo Blanche, ich interessiere mich für das Abo „{name}“.',
  },
  it: {
    eyebrow: 'Proposta',
    title: 'Abbonamenti & *pass*.',
    lede: 'Un ritmo fisso a un prezzo fisso al mese, o qualche trattamento pagato in anticipo. È una proposta: i prezzi sono esempi e non ancora in vendita.',
    tab: 'Abbonamenti & pass',
    plans: 'Abbonamenti · al mese',
    passes: 'Pass · pagati in anticipo',
    perMonth: 'al mese',
    usually: 'di solito {p}',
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

/** "Abonnementen & passen" on the prices page: three plans a month, then the three passes, all marked as a proposal. */
export function plansSection() {
  const c = C();
  const wa = data.content.studio.phoneLink.replace(/\D/g, '');
  const plan = (p) => `
    <article class="plan">
      <h3>${esc(L(p.name))}</h3>
      <p>${esc(L(p.body))}</p>
      <ul class="ticks">${[p.rhythm, ...PERKS].map((x) => `<li>${esc(L(x))}</li>`).join('')}</ul>
      <p class="plan-price"><b>${money(p.price)}</b> <span>${esc(c.perMonth)}</span><small>${esc(c.usually).replace('{p}', `<s>${money(p.was)}</s>`)}</small></p>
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
      <div class="plans" data-reveal>${PLANS.map(plan).join('')}</div>
      <h3 class="menu-sub" data-reveal>${esc(c.passes)}</h3>
      <div class="plans" data-reveal>${PASSES.map(pass).join('')}</div>
      <p class="vat" data-reveal>${S('vatIncl')}</p>
    </section>`;
}
