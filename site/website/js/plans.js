// Blanche's subscriptions on the prices page (Hawin's "Blanche info", Drive, 6 Dec 2026): a treatment at a lower price
// for subscribers, alone or as a combination, per visit. The same plans as the app's Club tab
// (packages/shared/src/club.ts, PLANS): keep both alike. Signing up happens in the studio, so a plan's link asks the
// studio about it on WhatsApp. The crossed-out price is what the same treatments cost on the menu now (Huidly's
// catalogue), so it is always a real price: for lash lift + brow lamination that is € 130 (€ 70 + € 60), where Hawin's
// sheet says € 140 (the prices with tinting, € 75 + € 65); a plan's own price and its minutes are hers (the singles'
// minutes follow the menu). Below them the Club's passes and the studio's deals, as Huidly has them (club/program,
// 20 Dec 2026; none of it while Huidly has no Club): a pass is ordered here ("Bestellen met betaalverplichting") and paid
// in the studio, then used when booking; a deal leads to the booking with it. Their crossed-out prices are the menu's.
import { account } from './account.js';
import { api } from './api.js';
import { dealPrice, menuPriceOf, program } from './club.js';
import { $, APP_OPEN, L as Lx, LOCALE, S, appLink, byId, data, esc, link, money, state } from './core.js';
import { arrow } from './shell.js';
import { errorText, signIn } from './signin.js';

const t = (nl, en, ar, fr, de, it) => ({ nl, en, ar, fr, de, it });
const same = (x) => t(x, x, x, x, x, x);
const L = (v) => v[state.lang] ?? v.nl;

const PLANS = [
  {
    id: 'biab-nude',
    treatments: ['biab-nude'],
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
  },
  {
    id: 'lash-lift',
    treatments: ['lash-lift'],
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
  },
  {
    id: 'brow-lamination',
    treatments: ['brow-lamination'],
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
  },
  {
    id: 'biab-lash',
    treatments: ['biab-nude', 'lash-lift'],
    kind: 'combi',
    name: t('BIAB nude + Korean lash lift', 'BIAB nude + Korean lash lift', 'BIAB نود + Korean lash lift', 'BIAB nude + rehaussement coréen', 'BIAB Nude + Korean Lash Lift', 'BIAB nude + laminazione coreana'),
    body: t('Nagels en wimpers in één afspraak.', 'Nails and lashes in one appointment.', 'الأظافر والرموش في موعد واحد.', 'Ongles et cils en un rendez-vous.', 'Nägel und Wimpern in einem Termin.', 'Unghie e ciglia in un solo appuntamento.'),
    minutes: 130,
    price: 120,
  },
  {
    id: 'biab-brow',
    treatments: ['biab-nude', 'brow-lamination'],
    kind: 'combi',
    name: t('BIAB nude + brow lamination', 'BIAB nude + brow lamination', 'BIAB نود + brow lamination', 'BIAB nude + brow lamination', 'BIAB Nude + Brow Lamination', 'BIAB nude + laminazione sopracciglia'),
    body: t('Nagels en brows in één afspraak.', 'Nails and brows in one appointment.', 'الأظافر والحواجب في موعد واحد.', 'Ongles et sourcils en un rendez-vous.', 'Nägel und Brauen in einem Termin.', 'Unghie e sopracciglia in un solo appuntamento.'),
    minutes: 130,
    price: 110,
  },
  {
    id: 'lash-brow',
    treatments: ['lash-lift', 'brow-lamination'],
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
  },
];

const COPY = {
  nl: {
    eyebrow: 'Abonnementen',
    title: 'Vaker komen, *minder* betalen.',
    lede: 'Met een abonnement betaal je minder per behandeling, ook voor een combinatie. Aanmelden doe je in de studio.',
    tab: 'Abonnementen',
    plans: 'Abonnementen · per afspraak',
    combis: 'Combi-abonnementen · per afspraak',
    perVisit: 'per afspraak',
    usually: 'normaal {p}',
    minutes: '{n} min',
    ask: 'Vraag ernaar',
    inApp: 'Bekijk in de app',
    askMessage: 'Hoi Blanche, ik heb interesse in het abonnement “{name}”.',
  },
  en: {
    eyebrow: 'Subscriptions',
    title: 'Come more often, pay *less*.',
    lede: 'With a subscription you pay less per treatment, also for a combination. You sign up in the studio.',
    tab: 'Subscriptions',
    plans: 'Subscriptions · per visit',
    combis: 'Combination subscriptions · per visit',
    perVisit: 'per visit',
    usually: 'usually {p}',
    minutes: '{n} min',
    ask: 'Ask about it',
    inApp: 'See it in the app',
    askMessage: 'Hi Blanche, I’m interested in the “{name}” subscription.',
  },
  ar: {
    eyebrow: 'الاشتراكات',
    title: 'زيارات أكثر، *ودفع* أقل.',
    lede: 'مع الاشتراك تدفعين أقل لكل جلسة، حتى للجلسات المزدوجة. التسجيل يتم في الاستوديو.',
    tab: 'الاشتراكات',
    plans: 'الاشتراكات · للموعد',
    combis: 'الاشتراكات المزدوجة · للموعد',
    perVisit: 'للموعد',
    usually: 'عادةً {p}',
    minutes: '{n} دقيقة',
    ask: 'اسألي عنه',
    inApp: 'شاهديها في التطبيق',
    askMessage: 'مرحبًا Blanche، أنا مهتمة باشتراك «{name}».',
  },
  fr: {
    eyebrow: 'Abonnements',
    title: 'Venir plus souvent, payer *moins*.',
    lede: 'Avec un abonnement, tu paies moins par soin, aussi pour un combiné. L’inscription se fait au studio.',
    tab: 'Abonnements',
    plans: 'Abonnements · par rendez-vous',
    combis: 'Abonnements combinés · par rendez-vous',
    perVisit: 'par rendez-vous',
    usually: 'normalement {p}',
    minutes: '{n} min',
    ask: 'Se renseigner',
    inApp: 'Voir dans l’app',
    askMessage: 'Bonjour Blanche, l’abonnement « {name} » m’intéresse.',
  },
  de: {
    eyebrow: 'Abos',
    title: 'Öfter kommen, *weniger* zahlen.',
    lede: 'Mit einem Abo zahlst du pro Behandlung weniger, auch für eine Kombination. Anmelden kannst du dich im Studio.',
    tab: 'Abos',
    plans: 'Abos · pro Termin',
    combis: 'Kombi-Abos · pro Termin',
    perVisit: 'pro Termin',
    usually: 'sonst {p}',
    minutes: '{n} Min.',
    ask: 'Nachfragen',
    inApp: 'In der App ansehen',
    askMessage: 'Hallo Blanche, ich interessiere mich für das Abo „{name}“.',
  },
  it: {
    eyebrow: 'Abbonamenti',
    title: 'Vieni più spesso, paga *meno*.',
    lede: 'Con un abbonamento paghi meno per trattamento, anche per un combinato. L’iscrizione si fa in studio.',
    tab: 'Abbonamenti',
    plans: 'Abbonamenti · ad appuntamento',
    combis: 'Abbonamenti combinati · ad appuntamento',
    perVisit: 'ad appuntamento',
    usually: 'di solito {p}',
    minutes: '{n} min',
    ask: 'Chiedi info',
    inApp: 'Vedi nell’app',
    askMessage: 'Ciao Blanche, mi interessa l’abbonamento “{name}”.',
  },
};

const C = () => COPY[state.lang] ?? COPY.nl;
const accent = (s) => esc(s).replace(/\*([^*]+)\*/g, '<em>$1</em>');

/** The tab on the prices page that leads to the section. */
export const plansTab = () => `<a href="#abonnementen">${esc(C().tab)}</a>`;

/** What the plan's treatments cost on the menu now (the live catalogue), or null when one of them is not on it. */
const menuPrice = (p) => {
  const prices = p.treatments.map((id) => byId[id]?.priceFrom);
  return prices.every(Number.isFinite) ? prices.reduce((a, b) => a + b, 0) : null;
};
/** A single plan takes as long as its treatment on the menu; a combination as long as Hawin's sheet says. */
const minutesOf = (p) => (p.kind === 'single' && Number.isFinite(byId[p.treatments[0]]?.minutes) ? byId[p.treatments[0]].minutes : p.minutes);

/** "Abonnementen" on the prices page: her three subscriptions and three combinations. */
export function plansSection() {
  const c = C();
  const wa = data.content.studio.phoneLink.replace(/\D/g, '');
  const plan = (p) => {
    const was = menuPrice(p);
    return `
    <article class="plan">
      <h3>${esc(L(p.name))}</h3>
      <p>${esc(L(p.body))}</p>
      <ul class="ticks"><li>${esc(c.minutes.replace('{n}', minutesOf(p)))}</li></ul>
      <p class="plan-price"><b>${money(p.price)}</b> <span>${esc(c.perVisit)}</span>${was > p.price ? `<small>${esc(c.usually).replace('{p}', `<s>${money(was)}</s>`)}</small>` : ''}</p>
      <a class="link" href="https://wa.me/${esc(wa)}?text=${encodeURIComponent(c.askMessage.replace('{name}', L(p.name)))}" rel="noopener">${esc(c.ask)} ${arrow}</a>
    </article>`;
  };
  return `
    <section class="band plans-band" id="abonnementen">
      <div class="band-head row" data-reveal>
        <div>
          <p class="eyebrow">${esc(c.eyebrow)}</p>
          <h2 class="title">${accent(c.title)}</h2>
          <p class="lede">${esc(c.lede)}</p>
        </div>
        ${APP_OPEN ? `<a class="btn btn-line" href="${appLink('club')}">${esc(c.inApp)} ${arrow}</a>` : ''}
      </div>
      <h3 class="menu-sub" data-reveal>${esc(c.plans)}</h3>
      <div class="plans" data-reveal>${PLANS.filter((p) => p.kind === 'single').map(plan).join('')}</div>
      <h3 class="menu-sub" data-reveal>${esc(c.combis)}</h3>
      <div class="plans" data-reveal>${PLANS.filter((p) => p.kind === 'combi').map(plan).join('')}</div>
      <div id="passen"></div>
      <div id="aanbiedingen"></div>
      <p class="vat" data-reveal>${S('vatIncl')}</p>
    </section>`;
}

// ── The Club's passes and the studio's deals ───────────────────────────────

/** The pass she is ordering, and the order once placed. */
const order = { type: null, placed: null, busy: false };
/** Draws the passes and deals of the page as it is now (the page draws itself again in another language). */
let redraw = () => {};
const day = (iso) => new Intl.DateTimeFormat(LOCALE[state.lang], { day: 'numeric', month: 'long', year: 'numeric' }).format(new Date(`${iso}T12:00`));

function passCard(p) {
  const was = menuPriceOf(p.treatments, p.visits);
  return `
    <article class="plan pass">
      <h3>${esc(Lx(p.name))}</h3>
      ${p.text ? `<p>${esc(Lx(p.text))}</p>` : ''}
      ${p.validMonths ? `<ul class="ticks"><li>${S('passValid', { n: p.validMonths })}</li></ul>` : ''}
      <p class="plan-price"><b>${money(p.price)}</b> <span>${S('passVisits', { n: p.visits })}</span>${was > p.price ? `<small>${esc(C().usually).replace('{p}', `<s>${money(was)}</s>`)}</small>` : ''}</p>
      <button type="button" class="link" data-pass-order="${esc(p.id)}" aria-controls="pass-order">${S('passOrder')} ${arrow}</button>
    </article>`;
}

/** The order of a pass: who she is (signing in here), the button that says what it is, and what happens next. */
function orderBox(p) {
  if (!p) return '';
  if (order.placed) {
    return `<div class="pass-order" id="pass-order" role="status"><p class="eyebrow">${S('passOrderTitle')}</p><h3>${esc(Lx(order.placed.name))}</h3>
      <p>${S('passOrdered', { n: esc(order.placed.number) })}</p>
      <a class="btn btn-ink btn-sm" href="${link('account/')}#passen">${S('myBlanche')}</a></div>`;
  }
  const me = account.current();
  return `
    <div class="pass-order" id="pass-order">
      <p class="eyebrow">${S('passOrderTitle')}</p>
      <h3>${esc(Lx(p.name))} · ${money(p.price)}</h3>
      <div id="pass-you">${me ? `<div class="you"><p><b>${esc(me.name ?? '')}</b><br />${esc(me.email ?? '')}</p><button type="button" class="link" data-pass-signout>${S('notYou')}</button></div>` : ''}</div>
      <p class="form-error" id="pass-error" role="alert" hidden></p>
      <button class="btn btn-cherry" type="button" data-pass-submit${me && !order.busy ? '' : ' disabled'}>${S('orderWithDuty')}</button>
      <p class="fine">${S('passOrderNote', { n: p.validMonths ?? 24 })}</p>
      <p class="fine"><a class="link" href="${link('voorwaarden/#passen')}">${S('terms')}</a></p>
    </div>`;
}

function deal(d) {
  const was = menuPriceOf(d.treatments);
  const names = (d.treatments ?? []).map((id) => Lx(byId[id]?.name)).filter(Boolean).join(' · ');
  return `
    <article class="plan deal">
      <h3>${esc(Lx(d.title))}</h3>
      ${d.text ? `<p>${esc(Lx(d.text))}</p>` : ''}
      <ul class="ticks">${names ? `<li>${esc(names)}</li>` : ''}${d.until ? `<li>${S('dealUntil', { d: esc(day(d.until)) })}</li>` : ''}</ul>
      <p class="plan-price"><b>${esc(dealPrice(d))}</b>${Number.isFinite(d.price) && was > d.price ? `<small>${esc(C().usually).replace('{p}', `<s>${money(was)}</s>`)}</small>` : ''}</p>
      ${d.treatments?.[0] ? `<a class="link" href="${link(`afspraak/?behandeling=${encodeURIComponent(d.treatments[0])}&deal=${encodeURIComponent(d.id)}`)}">${S('dealBook')} ${arrow}</a>` : ''}
    </article>`;
}

/**
 * After the prices page has drawn itself: the passes and deals once Huidly's Club answers (nothing while it does not),
 * and the order of a pass. Called again after every redraw (another language, the live menu).
 */
export async function mountPlans(main) {
  const p = await program();
  const passes = $('#passen', main);
  const deals = $('#aanbiedingen', main);
  if (!p || !passes || !deals) return;
  const draw = () => {
    if (!passes.isConnected) return;
    const chosen = (p.passes ?? []).find((x) => x.id === order.type) ?? null;
    passes.innerHTML = p.passes?.length
      ? `<h3 class="menu-sub">${S('passesSub')}</h3><div class="plans">${p.passes.map(passCard).join('')}</div>${orderBox(chosen)}`
      : '';
    deals.innerHTML = p.deals?.length ? `<h3 class="menu-sub">${S('dealsSub')}</h3><div class="plans">${p.deals.map(deal).join('')}</div>` : '';
    if (chosen && !order.placed && !account.current()) signIn($('#pass-you', main), { intro: S('passSignIn') });
  };
  redraw = draw;
  draw();
  if (main.dataset.plansListening) return;
  main.dataset.plansListening = '1';
  main.addEventListener('click', async (e) => {
    const pick = e.target.closest('[data-pass-order]');
    if (pick) {
      order.type = pick.dataset.passOrder;
      order.placed = null;
      redraw();
      $('#pass-order', main)?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }
    if (e.target.closest('[data-pass-signout]')) await account.signOut();
    const submit = e.target.closest('[data-pass-submit]');
    if (submit && !submit.disabled) {
      order.busy = true;
      submit.disabled = true;
      try {
        const res = await api.orderPass(order.type);
        order.placed = res?.pass ?? null;
        redraw();
      } catch (err) {
        const box = $('#pass-error', main);
        box.textContent = errorText(err);
        box.hidden = false;
        submit.disabled = false;
      } finally {
        order.busy = false;
      }
    }
  });
  account.onChange(() => redraw());
}
