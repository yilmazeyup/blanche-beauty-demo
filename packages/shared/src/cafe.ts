import type { L10n, Locale } from './locales';

// Blanche Café: a coffee corner next to the studio with a name of its own (the user, 3 Dec 2026: "iki kahve farklı bir
// brand"). Walk in without an appointment, also only for a coffee; ordering and paying at the café's own till, a system
// apart from the studio's bookings. The menu, its prices and the café's own hours are Hawin's ("Blanche info", Drive,
// 6 Dec 2026), with the same ids as Huidly's catalogue (catalog.cafe), so a client can have her drink ready when she
// comes in for an appointment. The stamp card (every fifth coffee half price) is still our proposal ("voorstel"); the
// stamps on the demo member's card are demo data. The website keeps the same menu in site/website/js/pages/cafe.js.

const t = (nl: string, en: string, ar: string, fr: string, de: string, it: string): L10n => ({ nl, en, ar, fr, de, it });
const same = (text: string): L10n => ({ nl: text, en: text, ar: text, fr: text, de: text, it: text });

/** The stamp card: a stamp per coffee, and the fifth at half price (a proposal). */
export const CAFE = {
  name: 'Blanche Café',
  /** Coffees on a full card; the last one is the one with the discount. */
  card: 5,
  /** Off the fifth coffee: half. */
  discount: 0.5,
  /** Stamps on the demo member's card. */
  demoStamps: 3,
  /** An extra espresso shot in any coffee, on top of the price. */
  extraShot: 1,
};

/** The café's own hours, as Date#getDay() values: Monday to Friday 08:00–16:00, Saturday and Sunday 08:00–17:00. */
export const CAFE_HOURS: Record<number, { open: number; close: number }> = {
  0: { open: 8, close: 17 },
  1: { open: 8, close: 16 },
  2: { open: 8, close: 16 },
  3: { open: 8, close: 16 },
  4: { open: 8, close: 16 },
  5: { open: 8, close: 16 },
  6: { open: 8, close: 17 },
};

export type CafeItem = { id: string; name: L10n; note?: L10n; price: number };
export type CafeGroup = { id: 'coffee' | 'more'; name: L10n; items: CafeItem[] };

export const CAFE_MENU: CafeGroup[] = [
  {
    id: 'coffee',
    name: t('Koffie', 'Coffee', 'القهوة', 'Café', 'Kaffee', 'Caffè'),
    items: [
      { id: 'espresso', name: same('Espresso'), price: 3 },
      { id: 'espresso-double', name: t('Espresso (dubbel)', 'Espresso (double)', 'إسبريسو (مزدوج)', 'Espresso (double)', 'Espresso (doppelt)', 'Espresso (doppio)'), price: 3.8 },
      { id: 'americano', name: same('Americano'), price: 3.5 },
      { id: 'cappuccino', name: same('Cappuccino'), price: 4 },
      { id: 'flat-white', name: same('Flat white'), price: 4.5 },
      { id: 'latte-warm', name: t('Latte (warm)', 'Latte (hot)', 'لاتيه (ساخن)', 'Latte (chaud)', 'Latte (warm)', 'Latte (caldo)'), price: 4.5 },
      { id: 'latte-cold', name: t('Latte (koud)', 'Latte (cold)', 'لاتيه (بارد)', 'Latte (froid)', 'Latte (kalt)', 'Latte (freddo)'), price: 4.8 },
      { id: 'iced-coffee', name: same('Iced coffee'), price: 5 },
      { id: 'iced-coffee-syrup', name: t('Iced coffee + siroop', 'Iced coffee + syrup', 'قهوة مثلجة + شراب', 'Iced coffee + sirop', 'Iced Coffee + Sirup', 'Iced coffee + sciroppo'), price: 5.5 },
    ],
  },
  {
    id: 'more',
    name: t('Matcha & thee', 'Matcha & tea', 'ماتشا وشاي', 'Matcha & thé', 'Matcha & Tee', 'Matcha & tè'),
    items: [
      { id: 'matcha', name: same('Matcha'), price: 7 },
      { id: 'matcha-syrup', name: t('Matcha + siroop', 'Matcha + syrup', 'ماتشا + شراب', 'Matcha + sirop', 'Matcha + Sirup', 'Matcha + sciroppo'), price: 7.5 },
      { id: 'matcha-warm', name: t('Matcha warm', 'Hot matcha', 'ماتشا ساخنة', 'Matcha chaud', 'Matcha warm', 'Matcha caldo'), price: 6.5 },
      { id: 'tea', name: t('Thee', 'Tea', 'شاي', 'Thé', 'Tee', 'Tè'), price: 3 },
    ],
  },
];

/** Every drink on the menu, for picking one with a booking. */
export const CAFE_DRINKS: CafeItem[] = CAFE_MENU.flatMap((g) => g.items);

export const cafeDrink = (id: string | null | undefined): CafeItem | undefined => CAFE_DRINKS.find((d) => d.id === id);

/** The words of the café screen; the website keeps its own in js/pages/cafe.js. */
export const CAFE_TEXT = {
  eyebrow: t('Naast de studio', 'Next to the studio', 'بجوار الاستوديو', 'À côté du studio', 'Neben dem Studio', 'Accanto allo studio'),
  intro: t(
    'Koffie naast Blanche. Loop binnen zonder afspraak: voor je behandeling, erna, of gewoon voor een koffie.',
    'Coffee next to Blanche. Walk in without an appointment: before your treatment, after it, or just for a coffee.',
    'قهوة بجوار Blanche. ادخلي دون موعد: قبل جلستك أو بعدها، أو لمجرد فنجان قهوة.',
    'Du café à côté de Blanche. Entre sans rendez-vous : avant ton soin, après, ou simplement pour un café.',
    'Kaffee neben Blanche. Komm ohne Termin vorbei: vor deiner Behandlung, danach oder einfach auf einen Kaffee.',
    'Caffè accanto a Blanche. Entra senza appuntamento: prima del trattamento, dopo, o solo per un caffè.',
  ),
  proposal: t('Voorstel', 'Proposal', 'مقترح', 'Proposition', 'Vorschlag', 'Proposta'),
  /** The same word inside a sentence, between brackets. */
  proposalInline: t('voorstel', 'proposal', 'مقترح', 'proposition', 'Vorschlag', 'proposta'),
  demo: t('Demo', 'Demo', 'تجريبي', 'Démo', 'Demo', 'Demo'),
  cardTitle: t('Je stempelkaart', 'Your stamp card', 'بطاقة الأختام', 'Ta carte de fidélité', 'Deine Stempelkarte', 'La tua tessera'),
  /** {n}: coffees still to go. */
  cardToGo: t(
    'Nog {n} tot je vijfde koffie: die is voor de helft.',
    '{n} more to your fifth coffee: that one is half price.',
    'تبقّى {n} حتى قهوتك الخامسة، وهي بنصف السعر.',
    'Encore {n} avant ton cinquième café : il est à moitié prix.',
    'Noch {n} bis zu deinem fünften Kaffee: Der kostet die Hälfte.',
    'Ancora {n} al quinto caffè: quello è a metà prezzo.',
  ),
  cardRule: t(
    'Bij elke koffie een stempel. Elke vijfde koffie de helft eraf.',
    'A stamp with every coffee. Every fifth coffee half price.',
    'ختم مع كل قهوة. كل خامس قهوة بنصف السعر.',
    'Un tampon à chaque café. Chaque cinquième café à moitié prix.',
    'Zu jedem Kaffee ein Stempel. Jeder fünfte Kaffee zum halben Preis.',
    'Un timbro a ogni caffè. Ogni quinto caffè a metà prezzo.',
  ),
  codeTitle: t('Laat dit zien aan de bar', 'Show this at the bar', 'أظهري هذا عند البار', 'Montre ceci au bar', 'Zeig das an der Bar', 'Mostralo al bancone'),
  codeText: t(
    'Bij het afrekenen scannen we je code en zetten we je stempel.',
    'When you pay, we scan your code and add your stamp.',
    'عند الدفع نمسح رمزك ونضيف ختمك.',
    'Au moment de payer, on scanne ton code et on ajoute ton tampon.',
    'Beim Bezahlen scannen wir deinen Code und setzen deinen Stempel.',
    'Quando paghi, scansioniamo il codice e aggiungiamo il timbro.',
  ),
  menu: t('De kaart', 'The menu', 'القائمة', 'La carte', 'Die Karte', 'Il menù'),
  menuSub: t(
    'Extra espresso shot in je koffie: + {p}.',
    'An extra espresso shot in your coffee: + {p}.',
    'جرعة إسبريسو إضافية في قهوتك: + {p}.',
    'Un shot d’espresso en plus dans ton café : + {p}.',
    'Ein extra Espresso-Shot in deinem Kaffee: + {p}.',
    'Uno shot di espresso in più nel tuo caffè: + {p}.',
  ),
  facts: [
    [
      t('Zonder afspraak', 'No appointment needed', 'دون موعد', 'Sans rendez-vous', 'Ohne Termin', 'Senza appuntamento'),
      t(
        'Ook als je alleen voor koffie komt. Neem plaats of neem je koffie mee.',
        'Also when you only come for coffee. Take a seat or take it with you.',
        'حتى لو جئتِ للقهوة فقط. اجلسي أو خذي قهوتك معك.',
        'Même si tu viens juste pour un café. Installe-toi ou emporte-le.',
        'Auch wenn du nur auf einen Kaffee kommst. Setz dich oder nimm ihn mit.',
        'Anche se vieni solo per un caffè. Siediti o portalo via.',
      ),
    ],
    [
      t('Afrekenen aan de bar', 'Pay at the bar', 'الدفع عند البار', 'On paie au bar', 'Bezahlt wird an der Bar', 'Si paga al bancone'),
      t(
        'Blanche Café heeft een eigen kassa, los van je afspraak bij Blanche. Online bestellen kan niet.',
        'Blanche Café has its own till, separate from your appointment at Blanche. There is no online ordering.',
        'لـ Blanche Café صندوق دفع خاص، منفصل عن موعدك في Blanche. لا يوجد طلب عبر الإنترنت.',
        'Blanche Café a sa propre caisse, séparée de ton rendez-vous chez Blanche. Pas de commande en ligne.',
        'Blanche Café hat eine eigene Kasse, getrennt von deinem Termin bei Blanche. Online bestellen geht nicht.',
        'Blanche Café ha una cassa tutta sua, separata dal tuo appuntamento da Blanche. Non si ordina online.',
      ),
    ],
    [
      t('Klaar als je binnenkomt', 'Ready when you come in', 'جاهزة عند وصولك', 'Prêt à ton arrivée', 'Fertig, wenn du kommst', 'Pronto quando arrivi'),
      t(
        'Een afspraak bij Blanche? Kies bij het boeken je koffie, dan staat hij klaar. Je betaalt hem in het café.',
        'An appointment at Blanche? Pick your coffee when you book and it will be ready. You pay for it in the café.',
        'لديك موعد في Blanche؟ اختاري قهوتك عند الحجز وستكون جاهزة. تدفعين ثمنها في المقهى.',
        'Un rendez-vous chez Blanche ? Choisis ton café en réservant, il sera prêt. Tu le paies au café.',
        'Ein Termin bei Blanche? Wähl beim Buchen deinen Kaffee, dann steht er bereit. Bezahlt wird im Café.',
        'Un appuntamento da Blanche? Scegli il caffè quando prenoti e sarà pronto. Lo paghi al bar.',
      ),
    ],
  ] as [L10n, L10n][],
  note: t(
    'De kaart, de prijzen en de openingstijden zijn die van Blanche Café. De stempelkaart is een voorstel en de stempels op deze kaart zijn een demo.',
    'The menu, the prices and the opening hours are Blanche Café’s own. The stamp card is a proposal and the stamps on this card are a demo.',
    'القائمة والأسعار وساعات العمل خاصة بـ Blanche Café. بطاقة الأختام مقترح، والأختام على هذه البطاقة تجريبية.',
    'La carte, les prix et les horaires sont ceux de Blanche Café. La carte de fidélité est une proposition et les tampons de cette carte sont une démo.',
    'Karte, Preise und Öffnungszeiten sind die von Blanche Café. Die Stempelkarte ist ein Vorschlag, die Stempel auf dieser Karte sind eine Demo.',
    'Menù, prezzi e orari sono quelli di Blanche Café. La tessera timbri è una proposta e i timbri di questa tessera sono una demo.',
  ),
  /** With a booking: a drink ready when she comes in (paid in the café, nothing online). */
  atBooking: t('Koffie klaar als je binnenkomt?', 'Coffee ready when you come in?', 'قهوة جاهزة عند وصولك؟', 'Un café prêt à ton arrivée ?', 'Kaffee fertig, wenn du kommst?', 'Un caffè pronto quando arrivi?'),
  atBookingSub: t(
    'Kies je drankje, dan staat het klaar. Je betaalt het in het café.',
    'Pick your drink and it will be ready. You pay for it in the café.',
    'اختاري مشروبك وسيكون جاهزًا. تدفعين ثمنه في المقهى.',
    'Choisis ta boisson, elle sera prête. Tu la paies au café.',
    'Wähl dein Getränk, dann steht es bereit. Bezahlt wird im Café.',
    'Scegli la bevanda e sarà pronta. La paghi al bar.',
  ),
  noDrink: t('Geen drankje', 'No drink', 'دون مشروب', 'Pas de boisson', 'Kein Getränk', 'Nessuna bevanda'),
  /** The card on the home and Club tabs. */
  teaserTitle: t('Koffie naast de studio', 'Coffee next to the studio', 'قهوة بجوار الاستوديو', 'Du café à côté du studio', 'Kaffee neben dem Studio', 'Caffè accanto allo studio'),
  teaserText: t(
    'Ook zonder afspraak, elke dag vanaf 08:00. Elke vijfde koffie de helft eraf.',
    'No appointment needed, every day from 08:00. Every fifth coffee half price.',
    'دون موعد، كل يوم من الساعة 08:00. كل خامس قهوة بنصف السعر.',
    'Sans rendez-vous, tous les jours dès 8 h. Le cinquième café à moitié prix.',
    'Ohne Termin, jeden Tag ab 8 Uhr. Jeder fünfte Kaffee zum halben Preis.',
    'Senza appuntamento, ogni giorno dalle 8. Ogni quinto caffè a metà prezzo.',
  ),
  teaserCta: t('Naar Blanche Café', 'To Blanche Café', 'إلى Blanche Café', 'Vers Blanche Café', 'Zu Blanche Café', 'Vai a Blanche Café'),
  hours: t('Openingstijden', 'Opening hours', 'ساعات العمل', 'Horaires', 'Öffnungszeiten', 'Orari'),
};

/** A menu price always with its cents, as a printed menu sets them ("€ 4,00", "€4.00", "4,00 €"). */
export function cafePrice(amount: number, locale: Locale): string {
  const value = amount.toFixed(2).replace('.', locale === 'en' ? '.' : ',');
  if (locale === 'nl') return `€ ${value}`;
  if (locale === 'en') return `€${value}`;
  return `${value} €`;
}

/** The member's code at the bar: a fixed demo code from her first name. */
export const cafeCode = (firstName: string) => `CAFÉ · ${(firstName || 'Blanche').toUpperCase().slice(0, 10)} · 0312`;
