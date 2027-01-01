// Blanche Café: the coffee corner next to the studio, a name of its own in the Blanche family (the user, 3 Dec 2026:
// "iki kahve farklı bir brand"; people who only come for coffee are welcome; the café's shop is a system of its own).
// So this page shows what it is, the menu and when it is open; ordering and paying happen at the café's own till,
// never online. The menu, its prices and the café's own hours are Hawin's ("Blanche info", 6 Dec 2026) and come from
// Huidly's catalogue (catalog.cafe), where a booking picks a drink to have ready. The stamp card (every fifth coffee
// half price) is real since 20 Dec 2026: Huidly's Club keeps it, the bar stamps it on her card number or name, and the
// page shows it (with her own card when she is signed in) only while Huidly answers for the Club. No photos yet: the
// café has none of its own, and stock coffee would not be honest. The app keeps the same menu
// (packages/shared/src/cafe.ts); keep both alike.
// The page's own texts are here, per language; the shared ones come from js/i18n.js.
import { account } from '../account.js';
import { cafeDeal, myClub, program, spaced } from '../club.js';
import { $, LOCALE, S, data, esc, hoursLine, hoursOn, link, onUpdate, openDaily, put, reveal, state } from '../core.js';
import { arrow, hoursList } from '../shell.js';

const t = (nl, en, ar, fr, de, it) => ({ nl, en, ar, fr, de, it });

const GROUPS = [
  { name: t('Koffie', 'Coffee', 'القهوة', 'Café', 'Kaffee', 'Caffè'), ids: ['espresso', 'espresso-double', 'americano', 'cappuccino', 'flat-white', 'latte-warm', 'latte-cold', 'iced-coffee', 'iced-coffee-syrup'] },
  { name: t('Matcha & thee', 'Matcha & tea', 'ماتشا وشاي', 'Matcha & thé', 'Matcha & Tee', 'Matcha & tè'), ids: ['matcha', 'matcha-syrup', 'matcha-warm', 'tea'] },
];
/** The café's menu from the catalogue, in her groups: [name, price] per drink. */
export const menuGroups = () => {
  const menu = data.catalog.cafe?.menu ?? [];
  return GROUPS.map((g) => ({ name: g.name, items: g.ids.map((id) => menu.find((d) => d.id === id)).filter(Boolean).map((d) => [d.name, d.price]) }));
};
/** An extra espresso shot in any coffee, on top. */
const shot = () => data.catalog.cafe?.menu?.find((d) => d.id === 'extra-shot')?.price ?? 1;
/** The drinks on the small card at the top: her matcha first, then the classics. */
const FEATURED = ['matcha', 'latte-warm', 'cappuccino', 'flat-white'];
/** "Vandaag open 08:00–16:00" or "Vandaag gesloten", from the café's hours in the catalogue. */
const today = () => {
  const h = hoursOn(data.catalog.cafe);
  return h ? S('todayOpen', { a: h.open, b: h.close }) : S('todayClosed');
};

const COPY = {
  nl: {
    eyebrow: 'Naast de studio',
    lede: 'Koffie naast Blanche in Nijmegen. Loop binnen zonder afspraak: voor je behandeling, erna, of gewoon voor een koffie.',
    toMenu: 'Bekijk de kaart',
    cardEyebrow: 'Van de kaart',
    facts: [
      ['Zonder afspraak', 'Loop gewoon binnen.'],
      ['Ook alleen voor koffie', 'Je hoeft geen behandeling te hebben.'],
      ['Afrekenen aan de bar', 'Een eigen kassa, los van je afspraak bij Blanche.'],
    ],
    everyDay: 'Elke dag open',
    hoursTitle: 'Openingstijden',
    menuTitle: 'De *kaart*.',
    menuNote: 'Extra espresso shot: + {p}. Bestellen en betalen doe je aan de bar. Een afspraak bij Blanche? Kies je koffie bij het boeken, dan staat hij klaar.',
    visitTitle: 'Elke dag *open*.',
    visitTitleSome: 'Kom *langs*.',
    visitText: 'Blanche Café zit naast de studio. Kom wat eerder voor je afspraak, of blijf nog even.',
    note: 'De kaart, de prijzen en de openingstijden zijn die van Blanche Café.',
    homeTitle: 'Koffie *naast* de studio.',
    homeText: 'Loop binnen zonder afspraak, ook alleen voor koffie.',
    homeCta: 'Naar Blanche Café',
  },
  en: {
    eyebrow: 'Next to the studio',
    lede: 'Coffee next to Blanche in Nijmegen. Walk in without an appointment: before your treatment, after it, or just for a coffee.',
    toMenu: 'See the menu',
    cardEyebrow: 'From the menu',
    facts: [
      ['No appointment needed', 'Just walk in.'],
      ['Also just for coffee', 'No treatment needed.'],
      ['Pay at the bar', 'A till of its own, separate from your appointment at Blanche.'],
    ],
    everyDay: 'Open every day',
    hoursTitle: 'Opening hours',
    menuTitle: 'The *menu*.',
    menuNote: 'Extra espresso shot: + {p}. You order and pay at the bar. An appointment at Blanche? Pick your coffee when you book and it will be ready.',
    visitTitle: 'Open *every* day.',
    visitTitleSome: 'Come *by*.',
    visitText: 'Blanche Café is right next to the studio. Come a little early for your appointment, or stay a while.',
    note: 'The menu, the prices and the opening hours are Blanche Café’s own.',
    homeTitle: 'Coffee *next* to the studio.',
    homeText: 'Walk in without an appointment, also just for coffee.',
    homeCta: 'To Blanche Café',
  },
  ar: {
    eyebrow: 'بجوار الاستوديو',
    lede: 'قهوة بجوار Blanche في Nijmegen. ادخلي دون موعد: قبل جلستك أو بعدها، أو لمجرد فنجان قهوة.',
    toMenu: 'اطّلعي على القائمة',
    cardEyebrow: 'من القائمة',
    facts: [
      ['دون موعد', 'ادخلي ببساطة.'],
      ['للقهوة فقط أيضًا', 'لا حاجة إلى جلسة تجميل.'],
      ['الدفع عند البار', 'صندوق دفع خاص، منفصل عن موعدك في Blanche.'],
    ],
    everyDay: 'مفتوح كل يوم',
    hoursTitle: 'ساعات العمل',
    menuTitle: '*القائمة*.',
    menuNote: 'جرعة إسبريسو إضافية: + {p}. تطلبين وتدفعين عند البار. لديك موعد في Blanche؟ اختاري قهوتك عند الحجز وستكون جاهزة.',
    visitTitle: 'مفتوح *كل* يوم.',
    visitTitleSome: 'تفضّلي *بزيارتنا*.',
    visitText: 'يقع Blanche Café بجوار الاستوديو مباشرة. تعالي قبل موعدك بقليل، أو ابقي بعض الوقت.',
    note: 'القائمة والأسعار وساعات العمل خاصة بـ Blanche Café.',
    homeTitle: 'قهوة *بجوار* الاستوديو.',
    homeText: 'ادخلي دون موعد، ولو لمجرد فنجان قهوة.',
    homeCta: 'إلى Blanche Café',
  },
  fr: {
    eyebrow: 'À côté du studio',
    lede: 'Du café à côté de Blanche, à Nijmegen. Entre sans rendez-vous : avant ton soin, après, ou simplement pour un café.',
    toMenu: 'Voir la carte',
    cardEyebrow: 'À la carte',
    facts: [
      ['Sans rendez-vous', 'Entre, tout simplement.'],
      ['Aussi juste pour un café', 'Pas besoin d’avoir un soin.'],
      ['On paie au bar', 'Une caisse à part, séparée de ton rendez-vous chez Blanche.'],
    ],
    everyDay: 'Ouvert tous les jours',
    hoursTitle: 'Horaires',
    menuTitle: 'La *carte*.',
    menuNote: 'Shot d’espresso en plus : + {p}. Tu commandes et tu paies au bar. Un rendez-vous chez Blanche ? Choisis ton café en réservant, il sera prêt.',
    visitTitle: 'Ouvert *tous* les jours.',
    visitTitleSome: 'Passe nous *voir*.',
    visitText: 'Blanche Café est juste à côté du studio. Viens un peu plus tôt pour ton rendez-vous, ou reste un moment.',
    note: 'La carte, les prix et les horaires sont ceux de Blanche Café.',
    homeTitle: 'Du café *à côté* du studio.',
    homeText: 'Entre sans rendez-vous, même juste pour un café.',
    homeCta: 'Vers Blanche Café',
  },
  de: {
    eyebrow: 'Neben dem Studio',
    lede: 'Kaffee neben Blanche in Nijmegen. Komm ohne Termin vorbei: vor deiner Behandlung, danach oder einfach auf einen Kaffee.',
    toMenu: 'Zur Karte',
    cardEyebrow: 'Von der Karte',
    facts: [
      ['Ohne Termin', 'Komm einfach vorbei.'],
      ['Auch nur auf einen Kaffee', 'Du brauchst keine Behandlung.'],
      ['Bezahlt wird an der Bar', 'Eine eigene Kasse, getrennt von deinem Termin bei Blanche.'],
    ],
    everyDay: 'Jeden Tag geöffnet',
    hoursTitle: 'Öffnungszeiten',
    menuTitle: 'Die *Karte*.',
    menuNote: 'Extra Espresso-Shot: + {p}. Bestellt und bezahlt wird an der Bar. Ein Termin bei Blanche? Wähl beim Buchen deinen Kaffee, dann steht er bereit.',
    visitTitle: '*Jeden* Tag geöffnet.',
    visitTitleSome: 'Komm *vorbei*.',
    visitText: 'Blanche Café liegt direkt neben dem Studio. Komm etwas früher zu deinem Termin oder bleib noch ein bisschen.',
    note: 'Karte, Preise und Öffnungszeiten sind die von Blanche Café.',
    homeTitle: 'Kaffee *neben* dem Studio.',
    homeText: 'Komm ohne Termin vorbei, auch nur auf einen Kaffee.',
    homeCta: 'Zu Blanche Café',
  },
  it: {
    eyebrow: 'Accanto allo studio',
    lede: 'Caffè accanto a Blanche, a Nijmegen. Entra senza appuntamento: prima del trattamento, dopo, o solo per un caffè.',
    toMenu: 'Vedi il menù',
    cardEyebrow: 'Dal menù',
    facts: [
      ['Senza appuntamento', 'Entra e basta.'],
      ['Anche solo per un caffè', 'Non serve un trattamento.'],
      ['Si paga al bancone', 'Una cassa tutta sua, separata dal tuo appuntamento da Blanche.'],
    ],
    everyDay: 'Aperto ogni giorno',
    hoursTitle: 'Orari',
    menuTitle: 'Il *menù*.',
    menuNote: 'Shot di espresso in più: + {p}. Ordini e paghi al bancone. Un appuntamento da Blanche? Scegli il caffè quando prenoti e sarà pronto.',
    visitTitle: 'Aperto *ogni* giorno.',
    visitTitleSome: 'Passa a *trovarci*.',
    visitText: 'Blanche Café è proprio accanto allo studio. Vieni un po’ prima del tuo appuntamento, o resta ancora un po’.',
    note: 'Menù, prezzi e orari sono quelli di Blanche Café.',
    homeTitle: 'Caffè *accanto* allo studio.',
    homeText: 'Entra senza appuntamento, anche solo per un caffè.',
    homeCta: 'Vai a Blanche Café',
  },
};

const C = () => COPY[state.lang] ?? COPY.nl;
/** A menu price always with its cents, as a printed menu sets them. */
const price = (n) => new Intl.NumberFormat(LOCALE[state.lang], { style: 'currency', currency: 'EUR', minimumFractionDigits: 2 }).format(n);
const L = (v) => v[state.lang] ?? v.nl;
/** *word* becomes the serif accent, as in the shared texts. */
const accent = (s) => esc(s).replace(/\*([^*]+)\*/g, '<em>$1</em>');

/** Blanche Café's mark: Blanche's script, and CAFÉ in spaced capitals between two crema rules (css/site.css). */
export const cafeMark = (cls = '') =>
  `<span class="cafe-mark ${cls}" role="img" aria-label="Blanche Café"><span class="script">Blanche</span><span class="cafe-word"><span>Café</span></span></span>`;

/** The card's cups: crema once stamped, an outline still to come, and on the last the discount it brings. */
const cup = `<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4.5 9.5h11.5v4.8a5.2 5.2 0 0 1-5.2 5.2h-1.1a5.2 5.2 0 0 1-5.2-5.2z"/><path d="M16 11h1.4a2.6 2.6 0 0 1 0 5.2H16"/><path d="M8.5 3.6c-.9 1.1.9 2 0 3.2M12 3.6c-.9 1.1.9 2 0 3.2"/></svg>`;
export const stamps = (n, label = '', { card = 5, pct = 50, ready = false } = {}) =>
  `<ol class="stamps" aria-label="${esc(label)}">${Array.from({ length: card }, (_, i) =>
    i === card - 1 ? `<li class="last${ready ? ' on' : ''}"><span>${pct === 50 ? '½' : `${pct}%`}</span></li>` : `<li class="${i < n ? 'on' : ''}">${cup}</li>`,
  ).join('')}</ol>`;

/**
 * The stamp card, on espresso: how it works, and her own card (her number to give at the bar, her stamps) once she is
 * signed in. Only while Huidly's Club answers.
 */
function stampBand(p, mine) {
  const cafe = p.program.cafe;
  const need = Math.max(1, cafe.card - 1);
  const own = mine?.cafe;
  const card = own
    ? `<div class="stamp-card stamp-mine" data-reveal>
        <div class="stamp-card-top"><span class="eyebrow">${S('stampYours')}</span>${mine.member?.card ? `<span class="tag tag-soft">${S('stampCardNo', { c: esc(spaced(mine.member.card)) })}</span>` : ''}</div>
        ${stamps(own.ready ? need : own.stamps, S('stampOf', { n: own.ready ? need : own.stamps, m: need }), { card: cafe.card, pct: cafe.pct, ready: own.ready > 0 })}
        <p class="stamp-card-foot">${cafeMark('small')}<span>${own.ready ? S('stampReady', { p: cafe.pct }) : S(own.toGo === 1 ? 'stampToGoOne' : 'stampToGo', { n: own.toGo })}</span></p>
      </div>`
    : `<div class="actions" data-reveal><a class="btn btn-light" href="${link('account/')}">${S('stampSignIn')} ${arrow}</a></div>`;
  return `
    <section class="band dark cafe-stamps" id="stempelkaart">
      <div class="band-head" data-reveal>
        <p class="eyebrow">${S('stampEyebrow')}</p>
        <h2 class="title">${cafeDeal(cafe)}</h2>
        <p class="lede">${S('stampText')}</p>
      </div>
      <ol class="cafe-steps" data-reveal>${[1, 2, 3]
        .map((i) => `<li><span class="moment-n">0${i}</span><h3>${S(`stampStep${i}Title`)}</h3><p>${S(`stampStep${i}`, { s: need, p: cafe.pct })}</p></li>`)
        .join('')}</ol>
      ${card}
    </section>`;
}

/** The band on the home page: the mark, one line and the way in. */
export function cafeBand() {
  const c = C();
  return `
    <section class="band cafe-band">
      <div class="cafe-line" data-reveal>
        <a class="cafe-line-mark" href="${link('cafe/')}" tabindex="-1" aria-hidden="true">${cafeMark()}</a>
        <div class="cafe-line-text">
          <h2 class="title small">${accent(c.homeTitle)}</h2>
          <p>${esc(c.homeText)}${data.catalog.cafe ? ` <span data-today>${esc(today())}.</span>` : ''} <span data-cafe-deal></span></p>
        </div>
        <a class="btn btn-line" href="${link('cafe/')}">${esc(c.homeCta)} ${arrow}</a>
      </div>
    </section>`;
}

function page() {
  const c = C();
  const place = data.catalog.locations[0];
  const cafe = data.catalog.cafe;
  const drinks = cafe?.menu ?? [];
  const featured = FEATURED.map((id) => drinks.find((d) => d.id === id)).filter(Boolean);
  const facts = [...c.facts, ...(cafe ? [[openDaily(cafe) ? c.everyDay : c.hoursTitle, hoursLine(cafe)]] : [])];
  const menu = menuGroups().map(
    (g) => `
      <div class="cafe-group">
        <h3>${esc(L(g.name))}</h3>
        <ul class="addons cafe-list">${g.items.map(([name, amount]) => `<li><span>${esc(L(name))}</span><span class="dots"></span><b>${price(amount)}</b></li>`).join('')}</ul>
      </div>`,
  ).join('');
  return `
    <section class="cafe-head">
      <div class="cafe-intro" data-reveal>
        <p class="eyebrow">${esc(c.eyebrow)}</p>
        <h1 class="cafe-title">${cafeMark('big')}</h1>
        <p class="lede">${esc(c.lede)}</p>
        <div class="actions">
          <a class="btn btn-ink" href="#kaart">${esc(c.toMenu)}</a>
          ${cafe ? `<span class="tag tag-soft" data-today>${esc(today())}</span>` : ''}
        </div>
      </div>
      ${
        featured.length
          ? `<div class="stamp-card cafe-card" data-reveal>
        <div class="stamp-card-top"><span class="eyebrow">${esc(c.cardEyebrow)}</span></div>
        <ul class="addons cafe-list">${featured.map((d) => `<li><span>${esc(L(d.name))}</span><span class="dots"></span><b>${price(d.price)}</b></li>`).join('')}</ul>
        <p class="stamp-card-foot">${cafeMark('small')}<a class="link" href="#kaart">${esc(c.toMenu)} ${arrow}</a></p>
      </div>`
          : ''
      }
    </section>
    <section class="cafe-facts" data-reveal>
      ${facts.map(([h, p]) => `<div><b>${esc(h)}</b><span>${esc(p)}</span></div>`).join('')}
    </section>
    <section class="band" id="kaart">
      <div class="band-head row" data-reveal>
        <div><p class="eyebrow">Blanche Café</p><h2 class="title">${accent(c.menuTitle)}</h2></div>
      </div>
      <div class="cafe-menu" data-reveal>${menu}</div>
      <p class="fine" data-reveal>${esc(c.menuNote).replace('{p}', price(shot()))}</p>
    </section>
    <div id="stempelkaart-slot"></div>
    <section class="band two-col cafe-visit">
      <div data-reveal>
        <p class="eyebrow">${esc(place?.city ?? '')}</p>
        <h2 class="title">${accent(cafe && openDaily(cafe) ? c.visitTitle : c.visitTitleSome)}</h2>
        <p class="lede">${esc(c.visitText)}</p>
        <div class="actions">
          <a class="btn btn-cherry" href="${link('afspraak/')}">${S('bookNow')}</a>
          <a class="link" href="https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${place?.address ?? ''} ${place?.city ?? ''}`)}" rel="noopener">${S('route')} ${arrow}</a>
        </div>
      </div>
      <div class="place" data-reveal>
        <p class="eyebrow">Blanche Café</p>
        <h3>${esc(place?.address ?? '')}</h3>
        <p>${S('insidePure')}</p>
        <ul class="hours">${cafe ? hoursList(cafe) : ''}</ul>
      </div>
    </section>
    <section class="band">
      <p class="fine cafe-note" data-reveal>${esc(c.note)}</p>
    </section>`;
}

/** The stamp card once Huidly's Club answers, with her own card when she is signed in. */
async function mountStamps(main) {
  const [p, mine] = await Promise.all([program(), account.current() ? myClub() : null]);
  const slot = $('#stempelkaart-slot', main);
  if (!slot || !p?.program?.cafe?.card) return;
  slot.innerHTML = stampBand(p, mine);
  reveal(slot);
  if (location.hash === '#stempelkaart') slot.scrollIntoView();
}

/** On the home page's band: the stamp card's line, once Huidly's Club answers. */
export async function mountCafeBand(root) {
  const p = await program();
  const el = $('[data-cafe-deal]', root);
  if (el && p?.program?.cafe?.card) el.innerHTML = cafeDeal(p.program.cafe);
}

export function start() {
  const main = $('#main');
  onUpdate(() => {
    put(main, page());
    reveal(main);
    if (state.lang !== 'nl') document.title = 'Blanche Café';
    mountStamps(main);
  });
  account.onChange(() => mountStamps(main));
}
