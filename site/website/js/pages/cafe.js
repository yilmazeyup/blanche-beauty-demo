// Blanche Café: the coffee corner next to the studio, a name of its own in the Blanche family (the user, 3 Dec 2026:
// "iki kahve farklı bir brand"; every fifth coffee with a discount; people who only come for coffee are welcome; the
// café's shop is a system of its own). So this page shows what it is, the menu, the stamp card and when it is open;
// ordering and paying happen at the café's own till, never online. The menu, its prices, the discount and the hours are
// a proposal ("voorstel") until the café opens, and the page says so. No photos yet: the café has none of its own, and
// stock coffee would not be honest. The app shows the same menu (packages/shared/src/cafe.ts); keep both alike.
// The page's own texts are here, per language; the shared ones come from js/i18n.js.
import { $, LOCALE, S, appLink, data, esc, link, money, onUpdate, reveal, state } from '../core.js';
import { arrow, hoursList } from '../shell.js';

const t = (nl, en, ar, fr, de, it) => ({ nl, en, ar, fr, de, it });

/** Example prices (a proposal), as a coffee bar in Nijmegen asks them in 2026. */
export const MENU = [
  {
    name: t('Koffie', 'Coffee', 'القهوة', 'Café', 'Kaffee', 'Caffè'),
    items: [
      [t('Espresso', 'Espresso', 'إسبريسو', 'Espresso', 'Espresso', 'Espresso'), 2.8],
      [t('Cortado', 'Cortado', 'كورتادو', 'Cortado', 'Cortado', 'Cortado'), 3.3],
      [t('Cappuccino', 'Cappuccino', 'كابتشينو', 'Cappuccino', 'Cappuccino', 'Cappuccino'), 3.6],
      [t('Flat white', 'Flat white', 'فلات وايت', 'Flat white', 'Flat White', 'Flat white'), 4],
      [t('Latte', 'Latte', 'لاتيه', 'Latte', 'Latte', 'Caffè latte'), 4],
      [t('Iced latte', 'Iced latte', 'لاتيه مثلج', 'Latte glacé', 'Iced Latte', 'Caffè latte freddo'), 4.5],
    ],
  },
  {
    name: t('Thee & meer', 'Tea & more', 'الشاي وغيره', 'Thé & plus', 'Tee & mehr', 'Tè e altro'),
    items: [
      [t('Matcha latte', 'Matcha latte', 'ماتشا لاتيه', 'Matcha latte', 'Matcha Latte', 'Matcha latte'), 4.8],
      [t('Chai latte', 'Chai latte', 'تشاي لاتيه', 'Chai latte', 'Chai Latte', 'Chai latte'), 4.5],
      [t('Verse muntthee', 'Fresh mint tea', 'شاي بالنعناع الطازج', 'Thé à la menthe fraîche', 'Frischer Minztee', 'Tè alla menta fresca'), 3.2],
      [t('Thee', 'Tea', 'شاي', 'Thé', 'Tee', 'Tè'), 2.8],
      [t('Warme chocolademelk', 'Hot chocolate', 'شوكولاتة ساخنة', 'Chocolat chaud', 'Heiße Schokolade', 'Cioccolata calda'), 3.8],
    ],
  },
  {
    name: t('Iets lekkers', 'Something sweet', 'شيء حلو', 'Une douceur', 'Etwas Süßes', 'Qualcosa di dolce'),
    items: [
      [t('Cookie', 'Cookie', 'كوكيز', 'Cookie', 'Cookie', 'Cookie'), 2.75],
      [t('Bananenbrood', 'Banana bread', 'خبز الموز', 'Banana bread', 'Bananenbrot', 'Banana bread'), 3.5],
    ],
  },
];
/** Oat milk in any coffee, on top. */
const OAT = 0.5;
/** Stamps on the example card: three of five. */
const SAMPLE = 3;

const COPY = {
  nl: {
    eyebrow: 'Naast de studio',
    lede: 'Koffie naast Blanche in Nijmegen. Loop binnen zonder afspraak: voor je behandeling, erna, of gewoon voor een koffie.',
    toMenu: 'Bekijk de kaart',
    toCard: 'De stempelkaart',
    proposal: 'Voorstel',
    card: 'Stempelkaart',
    cardLine: 'Elke vijfde koffie de *helft* eraf.',
    cardSample: 'Voorbeeld: drie van de vijf',
    facts: [
      ['Zonder afspraak', 'Loop gewoon binnen.'],
      ['Ook alleen voor koffie', 'Je hoeft geen behandeling te hebben.'],
      ['Afrekenen aan de bar', 'Een eigen kassa, los van je afspraak bij Blanche.'],
      ['Open als de studio', 'Tijdens de openingstijden van de studio.'],
    ],
    menuTitle: 'De *kaart*.',
    menuNote: 'Voorbeeldprijzen (voorstel). Havermelk in elke koffie: + {p}. Bestellen en betalen doe je aan de bar; online bestellen kan niet.',
    stampTitle: 'Elke vijfde koffie: de *helft* eraf.',
    stampText: 'Je stempelkaart zit in de Blanche-app, naast je afspraken. Geen app? Vraag om een kaartje aan de bar.',
    steps: [
      ['Laat je code zien', 'Open de app en laat je code scannen als je afrekent.'],
      ['Een stempel per koffie', 'Bij elke koffie zetten we een stempel.'],
      ['De vijfde voor de helft', 'Is je kaart vol, dan krijg je je vijfde koffie voor de helft (voorstel). Daarna begint een nieuwe kaart.'],
    ],
    visitTitle: 'Open als de *studio*.',
    visitText: 'Blanche Café zit naast de studio en is open tijdens de openingstijden van Blanche (voorstel). Kom wat eerder voor je afspraak, of blijf nog even.',
    note: 'Blanche Café is een voorstel: de kaart, de prijzen, de stempelkaart en de openingstijden zijn voorbeelden tot de koffiehoek opent.',
    homeTitle: 'Koffie *naast* de studio.',
    homeText: 'Ook zonder afspraak, ook alleen voor koffie. Elke vijfde koffie de helft eraf (voorstel).',
    homeCta: 'Naar Blanche Café',
  },
  en: {
    eyebrow: 'Next to the studio',
    lede: 'Coffee next to Blanche in Nijmegen. Walk in without an appointment: before your treatment, after it, or just for a coffee.',
    toMenu: 'See the menu',
    toCard: 'The stamp card',
    proposal: 'Proposal',
    card: 'Stamp card',
    cardLine: 'Every fifth coffee *half* price.',
    cardSample: 'Example: three of five',
    facts: [
      ['No appointment needed', 'Just walk in.'],
      ['Also just for coffee', 'No treatment needed.'],
      ['Pay at the bar', 'A till of its own, separate from your appointment at Blanche.'],
      ['Open when the studio is', 'During the studio’s opening hours.'],
    ],
    menuTitle: 'The *menu*.',
    menuNote: 'Example prices (proposal). Oat milk in any coffee: + {p}. You order and pay at the bar; there is no online ordering.',
    stampTitle: 'Every fifth coffee: *half* price.',
    stampText: 'Your stamp card lives in the Blanche app, next to your appointments. No app? Ask for a paper card at the bar.',
    steps: [
      ['Show your code', 'Open the app and have your code scanned when you pay.'],
      ['A stamp per coffee', 'We add a stamp with every coffee.'],
      ['The fifth at half price', 'When your card is full, your fifth coffee is half price (proposal). Then a new card begins.'],
    ],
    visitTitle: 'Open when the *studio* is.',
    visitText: 'Blanche Café is right next to the studio and open during Blanche’s opening hours (proposal). Come a little early for your appointment, or stay a while.',
    note: 'Blanche Café is a proposal: the menu, the prices, the stamp card and the opening hours are examples until the coffee corner opens.',
    homeTitle: 'Coffee *next* to the studio.',
    homeText: 'No appointment needed, also just for coffee. Every fifth coffee half price (proposal).',
    homeCta: 'To Blanche Café',
  },
  ar: {
    eyebrow: 'بجوار الاستوديو',
    lede: 'قهوة بجوار Blanche في Nijmegen. ادخلي دون موعد: قبل جلستك أو بعدها، أو لمجرد فنجان قهوة.',
    toMenu: 'اطّلعي على القائمة',
    toCard: 'بطاقة الأختام',
    proposal: 'مقترح',
    card: 'بطاقة الأختام',
    cardLine: 'كل خامس قهوة *بنصف* السعر.',
    cardSample: 'مثال: ثلاثة من خمسة',
    facts: [
      ['دون موعد', 'ادخلي ببساطة.'],
      ['للقهوة فقط أيضًا', 'لا حاجة إلى جلسة تجميل.'],
      ['الدفع عند البار', 'صندوق دفع خاص، منفصل عن موعدك في Blanche.'],
      ['مفتوح حين يفتح الاستوديو', 'خلال ساعات عمل الاستوديو.'],
    ],
    menuTitle: '*القائمة*.',
    menuNote: 'أسعار على سبيل المثال (مقترح). حليب الشوفان مع أي قهوة: + {p}. تطلبين وتدفعين عند البار؛ لا يوجد طلب عبر الإنترنت.',
    stampTitle: 'كل خامس قهوة *بنصف* السعر.',
    stampText: 'بطاقة الأختام في تطبيق Blanche بجانب مواعيدك. ليس لديك التطبيق؟ اطلبي بطاقة ورقية عند البار.',
    steps: [
      ['أظهري رمزك', 'افتحي التطبيق ودعينا نمسح رمزك عند الدفع.'],
      ['ختم لكل قهوة', 'نضيف ختمًا مع كل قهوة.'],
      ['الخامسة بنصف السعر', 'عندما تمتلئ بطاقتك، تحصلين على قهوتك الخامسة بنصف السعر (مقترح). ثم تبدأ بطاقة جديدة.'],
    ],
    visitTitle: 'مفتوح حين يفتح *الاستوديو*.',
    visitText: 'يقع Blanche Café بجوار الاستوديو مباشرة ويفتح خلال ساعات عمل Blanche (مقترح). تعالي قبل موعدك بقليل، أو ابقي بعض الوقت.',
    note: 'Blanche Café مقترح: القائمة والأسعار وبطاقة الأختام وساعات العمل أمثلة إلى أن يفتح ركن القهوة.',
    homeTitle: 'قهوة *بجوار* الاستوديو.',
    homeText: 'دون موعد، وللقهوة فقط أيضًا. كل خامس قهوة بنصف السعر (مقترح).',
    homeCta: 'إلى Blanche Café',
  },
  fr: {
    eyebrow: 'À côté du studio',
    lede: 'Du café à côté de Blanche, à Nijmegen. Entre sans rendez-vous : avant ton soin, après, ou simplement pour un café.',
    toMenu: 'Voir la carte',
    toCard: 'La carte de fidélité',
    proposal: 'Proposition',
    card: 'Carte de fidélité',
    cardLine: 'Le cinquième café à *moitié* prix.',
    cardSample: 'Exemple : trois sur cinq',
    facts: [
      ['Sans rendez-vous', 'Entre, tout simplement.'],
      ['Aussi juste pour un café', 'Pas besoin d’avoir un soin.'],
      ['On paie au bar', 'Une caisse à part, séparée de ton rendez-vous chez Blanche.'],
      ['Ouvert comme le studio', 'Pendant les horaires du studio.'],
    ],
    menuTitle: 'La *carte*.',
    menuNote: 'Prix donnés à titre d’exemple (proposition). Lait d’avoine dans chaque café : + {p}. Tu commandes et tu paies au bar ; pas de commande en ligne.',
    stampTitle: 'Chaque cinquième café : à *moitié* prix.',
    stampText: 'Ta carte de fidélité est dans l’app Blanche, à côté de tes rendez-vous. Pas d’app ? Demande une carte papier au bar.',
    steps: [
      ['Montre ton code', 'Ouvre l’app et fais scanner ton code au moment de payer.'],
      ['Un tampon par café', 'On ajoute un tampon à chaque café.'],
      ['Le cinquième à moitié prix', 'Quand ta carte est pleine, ton cinquième café est à moitié prix (proposition). Ensuite, une nouvelle carte commence.'],
    ],
    visitTitle: 'Ouvert comme le *studio*.',
    visitText: 'Blanche Café est juste à côté du studio et ouvert pendant les horaires de Blanche (proposition). Viens un peu plus tôt pour ton rendez-vous, ou reste un moment.',
    note: 'Blanche Café est une proposition : la carte, les prix, la carte de fidélité et les horaires sont des exemples jusqu’à l’ouverture du coin café.',
    homeTitle: 'Du café *à côté* du studio.',
    homeText: 'Sans rendez-vous, aussi juste pour un café. Le cinquième café à moitié prix (proposition).',
    homeCta: 'Vers Blanche Café',
  },
  de: {
    eyebrow: 'Neben dem Studio',
    lede: 'Kaffee neben Blanche in Nijmegen. Komm ohne Termin vorbei: vor deiner Behandlung, danach oder einfach auf einen Kaffee.',
    toMenu: 'Zur Karte',
    toCard: 'Die Stempelkarte',
    proposal: 'Vorschlag',
    card: 'Stempelkarte',
    cardLine: 'Jeder fünfte Kaffee zum *halben* Preis.',
    cardSample: 'Beispiel: drei von fünf',
    facts: [
      ['Ohne Termin', 'Komm einfach vorbei.'],
      ['Auch nur auf einen Kaffee', 'Du brauchst keine Behandlung.'],
      ['Bezahlt wird an der Bar', 'Eine eigene Kasse, getrennt von deinem Termin bei Blanche.'],
      ['Offen wie das Studio', 'Während der Öffnungszeiten des Studios.'],
    ],
    menuTitle: 'Die *Karte*.',
    menuNote: 'Beispielpreise (Vorschlag). Hafermilch in jedem Kaffee: + {p}. Bestellt und bezahlt wird an der Bar; online bestellen geht nicht.',
    stampTitle: 'Jeder fünfte Kaffee: zum *halben* Preis.',
    stampText: 'Deine Stempelkarte ist in der Blanche-App, neben deinen Terminen. Keine App? Frag an der Bar nach einer Karte aus Papier.',
    steps: [
      ['Zeig deinen Code', 'Öffne die App und lass beim Bezahlen deinen Code scannen.'],
      ['Ein Stempel pro Kaffee', 'Zu jedem Kaffee setzen wir einen Stempel.'],
      ['Der fünfte zum halben Preis', 'Ist deine Karte voll, bekommst du deinen fünften Kaffee zum halben Preis (Vorschlag). Danach beginnt eine neue Karte.'],
    ],
    visitTitle: 'Offen wie das *Studio*.',
    visitText: 'Blanche Café liegt direkt neben dem Studio und ist während der Öffnungszeiten von Blanche geöffnet (Vorschlag). Komm etwas früher zu deinem Termin oder bleib noch ein bisschen.',
    note: 'Blanche Café ist ein Vorschlag: Karte, Preise, Stempelkarte und Öffnungszeiten sind Beispiele, bis die Kaffee-Ecke öffnet.',
    homeTitle: 'Kaffee *neben* dem Studio.',
    homeText: 'Ohne Termin, auch nur auf einen Kaffee. Jeder fünfte Kaffee zum halben Preis (Vorschlag).',
    homeCta: 'Zu Blanche Café',
  },
  it: {
    eyebrow: 'Accanto allo studio',
    lede: 'Caffè accanto a Blanche, a Nijmegen. Entra senza appuntamento: prima del trattamento, dopo, o solo per un caffè.',
    toMenu: 'Vedi il menù',
    toCard: 'La tessera timbri',
    proposal: 'Proposta',
    card: 'Tessera timbri',
    cardLine: 'Ogni quinto caffè a *metà* prezzo.',
    cardSample: 'Esempio: tre su cinque',
    facts: [
      ['Senza appuntamento', 'Entra e basta.'],
      ['Anche solo per un caffè', 'Non serve un trattamento.'],
      ['Si paga al bancone', 'Una cassa tutta sua, separata dal tuo appuntamento da Blanche.'],
      ['Aperto come lo studio', 'Negli orari dello studio.'],
    ],
    menuTitle: 'Il *menù*.',
    menuNote: 'Prezzi di esempio (proposta). Latte d’avena in ogni caffè: + {p}. Ordini e paghi al bancone; non si ordina online.',
    stampTitle: 'Ogni quinto caffè: a *metà* prezzo.',
    stampText: 'La tua tessera timbri è nell’app Blanche, accanto ai tuoi appuntamenti. Niente app? Chiedi una tessera di carta al bancone.',
    steps: [
      ['Mostra il tuo codice', 'Apri l’app e fai scansionare il codice quando paghi.'],
      ['Un timbro per caffè', 'Aggiungiamo un timbro a ogni caffè.'],
      ['Il quinto a metà prezzo', 'Quando la tessera è piena, il quinto caffè è a metà prezzo (proposta). Poi inizia una nuova tessera.'],
    ],
    visitTitle: 'Aperto come lo *studio*.',
    visitText: 'Blanche Café è proprio accanto allo studio ed è aperto negli orari di Blanche (proposta). Vieni un po’ prima del tuo appuntamento, o resta ancora un po’.',
    note: 'Blanche Café è una proposta: menù, prezzi, tessera timbri e orari sono esempi finché l’angolo caffè non apre.',
    homeTitle: 'Caffè *accanto* allo studio.',
    homeText: 'Senza appuntamento, anche solo per un caffè. Ogni quinto caffè a metà prezzo (proposta).',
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

/** Five cups: crema once stamped, an outline still to come, and on the fifth the half it costs. */
const cup = `<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4.5 9.5h11.5v4.8a5.2 5.2 0 0 1-5.2 5.2h-1.1a5.2 5.2 0 0 1-5.2-5.2z"/><path d="M16 11h1.4a2.6 2.6 0 0 1 0 5.2H16"/><path d="M8.5 3.6c-.9 1.1.9 2 0 3.2M12 3.6c-.9 1.1.9 2 0 3.2"/></svg>`;
export const stamps = (n, label = '') =>
  `<ol class="stamps" aria-label="${esc(label)}">${[0, 1, 2, 3, 4]
    .map((i) => `<li class="${i < n ? 'on' : ''}${i === 4 ? ' last' : ''}">${i === 4 && i >= n ? '<span>½</span>' : cup}</li>`)
    .join('')}</ol>`;

/** The band on the home page: the mark, one line and the way in. */
export function cafeBand() {
  const c = C();
  return `
    <section class="band cafe-band">
      <div class="cafe-line" data-reveal>
        <a class="cafe-line-mark" href="${link('cafe/')}" tabindex="-1" aria-hidden="true">${cafeMark()}</a>
        <div class="cafe-line-text">
          <h2 class="title small">${accent(c.homeTitle)}</h2>
          <p>${esc(c.homeText)}</p>
        </div>
        <a class="btn btn-line" href="${link('cafe/')}">${esc(c.homeCta)} ${arrow}</a>
      </div>
    </section>`;
}

function page() {
  const c = C();
  const place = data.catalog.locations[0];
  const menu = MENU.map(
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
          <a class="btn btn-line" href="#stempelkaart">${esc(c.toCard)}</a>
        </div>
      </div>
      <div class="stamp-card" data-reveal>
        <div class="stamp-card-top"><span class="eyebrow">${esc(c.card)}</span><span class="tag tag-soft">${esc(c.proposal)}</span></div>
        <p class="stamp-card-line">${accent(c.cardLine)}</p>
        ${stamps(SAMPLE, c.cardSample)}
        <p class="stamp-card-foot">${cafeMark('small')}<span>${esc(c.cardSample)}</span></p>
      </div>
    </section>
    <section class="cafe-facts" data-reveal>
      ${c.facts.map(([h, p]) => `<div><b>${esc(h)}</b><span>${esc(p)}</span></div>`).join('')}
    </section>
    <section class="band" id="kaart">
      <div class="band-head row" data-reveal>
        <div><p class="eyebrow">Blanche Café</p><h2 class="title">${accent(c.menuTitle)}</h2></div>
        <span class="tag">${esc(c.proposal)}</span>
      </div>
      <div class="cafe-menu" data-reveal>${menu}</div>
      <p class="fine" data-reveal>${esc(c.menuNote).replace('{p}', money(OAT))}</p>
    </section>
    <section class="band dark cafe-stamps" id="stempelkaart">
      <div class="band-head" data-reveal>
        <p class="eyebrow">${esc(c.card)} · ${esc(c.proposal)}</p>
        <h2 class="title">${accent(c.stampTitle)}</h2>
        <p class="lede">${esc(c.stampText)}</p>
      </div>
      <ol class="cafe-steps" data-reveal>${c.steps.map(([h, p], i) => `<li><span class="moment-n">0${i + 1}</span><h3>${esc(h)}</h3><p>${esc(p)}</p></li>`).join('')}</ol>
      <div class="actions" data-reveal><a class="btn btn-light" href="${appLink('cafe')}">${S('openApp')} ${arrow}</a></div>
    </section>
    <section class="band two-col cafe-visit">
      <div data-reveal>
        <p class="eyebrow">${esc(place?.city ?? '')}</p>
        <h2 class="title">${accent(c.visitTitle)}</h2>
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
        <ul class="hours">${place ? hoursList(place) : ''}</ul>
      </div>
    </section>
    <section class="band">
      <p class="fine cafe-note" data-reveal>${esc(c.note)}</p>
    </section>`;
}

export function start() {
  const main = $('#main');
  onUpdate(() => {
    main.innerHTML = page();
    reveal(main);
    document.title = 'Blanche Café';
  });
}
