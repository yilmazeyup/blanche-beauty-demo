import type { L10n, Locale } from './locales';

// Blanche Café: a coffee corner next to the studio with a name of its own (the user, 3 Dec 2026: "iki kahve farklı bir
// brand"). Walk in without an appointment, also only for a coffee; every fifth coffee with a discount; ordering and paying
// at the café's own till, a system apart from the studio's bookings, so the app only shows the menu and the stamp card.
// The menu, its prices, the discount and the hours are a proposal ("voorstel") until the café opens; the stamps on the
// demo member's card are demo data. The website keeps the same menu in site/website/js/pages/cafe.js.

const t = (nl: string, en: string, ar: string, fr: string, de: string, it: string): L10n => ({ nl, en, ar, fr, de, it });

/** The stamp card: a stamp per coffee, and the fifth at half price (a proposal). */
export const CAFE = {
  name: 'Blanche Café',
  /** Coffees on a full card; the last one is the one with the discount. */
  card: 5,
  /** Off the fifth coffee: half. */
  discount: 0.5,
  /** Stamps on the demo member's card. */
  demoStamps: 3,
  /** Oat milk in any coffee, on top of the price. */
  oatMilk: 0.5,
};

export type CafeItem = { id: string; name: L10n; note?: L10n; price: number };
export type CafeGroup = { id: 'coffee' | 'more' | 'sweet'; name: L10n; items: CafeItem[] };

/** Example prices, as a coffee bar in Nijmegen asks them in 2026. */
export const CAFE_MENU: CafeGroup[] = [
  {
    id: 'coffee',
    name: t('Koffie', 'Coffee', 'القهوة', 'Café', 'Kaffee', 'Caffè'),
    items: [
      { id: 'espresso', name: t('Espresso', 'Espresso', 'إسبريسو', 'Espresso', 'Espresso', 'Espresso'), price: 2.8 },
      { id: 'cortado', name: t('Cortado', 'Cortado', 'كورتادو', 'Cortado', 'Cortado', 'Cortado'), price: 3.3 },
      { id: 'cappuccino', name: t('Cappuccino', 'Cappuccino', 'كابتشينو', 'Cappuccino', 'Cappuccino', 'Cappuccino'), price: 3.6 },
      { id: 'flat-white', name: t('Flat white', 'Flat white', 'فلات وايت', 'Flat white', 'Flat White', 'Flat white'), price: 4 },
      { id: 'latte', name: t('Latte', 'Latte', 'لاتيه', 'Latte', 'Latte', 'Caffè latte'), price: 4 },
      { id: 'iced-latte', name: t('Iced latte', 'Iced latte', 'لاتيه مثلج', 'Latte glacé', 'Iced Latte', 'Caffè latte freddo'), price: 4.5 },
    ],
  },
  {
    id: 'more',
    name: t('Thee & meer', 'Tea & more', 'الشاي وغيره', 'Thé & plus', 'Tee & mehr', 'Tè e altro'),
    items: [
      { id: 'matcha', name: t('Matcha latte', 'Matcha latte', 'ماتشا لاتيه', 'Matcha latte', 'Matcha Latte', 'Matcha latte'), price: 4.8 },
      { id: 'chai', name: t('Chai latte', 'Chai latte', 'تشاي لاتيه', 'Chai latte', 'Chai Latte', 'Chai latte'), price: 4.5 },
      { id: 'mint', name: t('Verse muntthee', 'Fresh mint tea', 'شاي بالنعناع الطازج', 'Thé à la menthe fraîche', 'Frischer Minztee', 'Tè alla menta fresca'), price: 3.2 },
      { id: 'tea', name: t('Thee', 'Tea', 'شاي', 'Thé', 'Tee', 'Tè'), price: 2.8 },
      { id: 'chocolate', name: t('Warme chocolademelk', 'Hot chocolate', 'شوكولاتة ساخنة', 'Chocolat chaud', 'Heiße Schokolade', 'Cioccolata calda'), price: 3.8 },
    ],
  },
  {
    id: 'sweet',
    name: t('Iets lekkers', 'Something sweet', 'شيء حلو', 'Une douceur', 'Etwas Süßes', 'Qualcosa di dolce'),
    items: [
      { id: 'cookie', name: t('Cookie', 'Cookie', 'كوكيز', 'Cookie', 'Cookie', 'Cookie'), price: 2.75 },
      { id: 'banana-bread', name: t('Bananenbrood', 'Banana bread', 'خبز الموز', 'Banana bread', 'Bananenbrot', 'Banana bread'), price: 3.5 },
    ],
  },
];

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
    'Voorbeeldprijzen. Havermelk in elke koffie: + {p}.',
    'Example prices. Oat milk in any coffee: + {p}.',
    'أسعار على سبيل المثال. حليب الشوفان مع أي قهوة: + {p}.',
    'Prix donnés à titre d’exemple. Lait d’avoine dans chaque café : + {p}.',
    'Beispielpreise. Hafermilch in jedem Kaffee: + {p}.',
    'Prezzi di esempio. Latte d’avena in ogni caffè: + {p}.',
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
      t('Open als de studio', 'Open when the studio is', 'مفتوح حين يفتح الاستوديو', 'Ouvert comme le studio', 'Offen wie das Studio', 'Aperto come lo studio'),
      t(
        'Tijdens de openingstijden van de studio.',
        'During the studio’s opening hours.',
        'خلال ساعات عمل الاستوديو.',
        'Pendant les horaires du studio.',
        'Während der Öffnungszeiten des Studios.',
        'Negli orari dello studio.',
      ),
    ],
  ] as [L10n, L10n][],
  note: t(
    'Blanche Café is een voorstel: de kaart, de prijzen, de stempelkaart en de openingstijden zijn voorbeelden tot de koffiehoek opent. De stempels op deze kaart zijn een demo.',
    'Blanche Café is a proposal: the menu, the prices, the stamp card and the opening hours are examples until the coffee corner opens. The stamps on this card are a demo.',
    'Blanche Café مقترح: القائمة والأسعار وبطاقة الأختام وساعات العمل أمثلة إلى أن يفتح ركن القهوة. الأختام على هذه البطاقة تجريبية.',
    'Blanche Café est une proposition : la carte, les prix, la carte de fidélité et les horaires sont des exemples jusqu’à l’ouverture du coin café. Les tampons de cette carte sont une démo.',
    'Blanche Café ist ein Vorschlag: Karte, Preise, Stempelkarte und Öffnungszeiten sind Beispiele, bis die Kaffee-Ecke öffnet. Die Stempel auf dieser Karte sind eine Demo.',
    'Blanche Café è una proposta: menù, prezzi, tessera timbri e orari sono esempi finché l’angolo caffè non apre. I timbri di questa tessera sono una demo.',
  ),
  /** The card on the home and Club tabs. */
  teaserTitle: t('Koffie naast de studio', 'Coffee next to the studio', 'قهوة بجوار الاستوديو', 'Du café à côté du studio', 'Kaffee neben dem Studio', 'Caffè accanto allo studio'),
  teaserText: t(
    'Ook zonder afspraak. Elke vijfde koffie de helft eraf.',
    'No appointment needed. Every fifth coffee half price.',
    'دون موعد. كل خامس قهوة بنصف السعر.',
    'Sans rendez-vous. Le cinquième café à moitié prix.',
    'Ohne Termin. Jeder fünfte Kaffee zum halben Preis.',
    'Senza appuntamento. Ogni quinto caffè a metà prezzo.',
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
