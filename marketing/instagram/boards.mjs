// The artboards of Blanche's Instagram: feed posts at 1080×1440 (3:4, the shape of the profile grid since 2025),
// stories at 1080×1920 and highlight covers at 1080×1080. They follow the website's classic system
// (site/website/css/site.css): crème and sand, espresso and one dark bordeaux, Noto Serif Display for titles,
// Instrument Sans for text, square corners and hairlines, and the Pinyon Script "Blanche" only as the logo.
// Bordeaux never sits on brown, nor brown on bordeaux.
//
// Every function returns { kind, tone, cls, body } for one artboard; build.mjs wraps it in a page, checks the layout
// and photographs it with Chrome. Posts keep their headline inside the central 1080×1080 square (class "key") and all
// text inside the 4:5 crop, so they survive every crop Instagram makes.
import fs from 'node:fs';
import path from 'node:path';

const ROOT = path.resolve(new URL('../..', import.meta.url).pathname);
const PHOTOS = path.join(ROOT, 'apps/app/assets/photos');
const FONTS = path.join(ROOT, 'site/website/fonts');
const read = (p) => fs.readFileSync(path.join(ROOT, p), 'utf8');
const catalog = JSON.parse(read('site/website/data/catalog.json'));
const content = JSON.parse(read('site/website/data/content.json'));

export const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
/** "Het *menu*." → Het <em>menu</em>. */
export const rich = (s) => esc(s).replace(/\*(.+?)\*/g, '<em>$1</em>');
/** Prices the way the website writes them: "€ 50", "€ 17,50". */
export const money = (n) =>
  new Intl.NumberFormat('nl-NL', { style: 'currency', currency: 'EUR', minimumFractionDigits: n % 1 ? 2 : 0, maximumFractionDigits: 2 }).format(n);
export const plus = (n) => `+ ${money(n)}`;

// ── Photos: only Blanche's own ──────────────────────────────────────────────────────────────────────────────────

/** Blanche's own photos: the files in the "Blanche Beauty" part of the photo credits. The rest of that file is stock,
 *  and a stock photo must never pass for her work, so photo() refuses it and the build stops. */
const credits = fs.readFileSync(path.join(PHOTOS, 'CREDITS.md'), 'utf8');
const ownPart = credits.split(/^## /m).find((part) => part.startsWith('Blanche Beauty')) ?? '';
export const OWN = new Set([...ownPart.matchAll(/^\|\s*([\w-]+)\.jpg\s*\|/gm)].map((m) => m[1]));
/** Where each of her photos was published first (for the page's footer). */
export const SOURCES = new Map([...ownPart.matchAll(/^\|\s*([\w-]+)\.jpg\s*\|\s*(.+?)\s*\|/gm)].map((m) => [m[1], m[2]]));
export const USED = new Set();
const photo = (name) => {
  if (!OWN.has(name)) throw new Error(`${name} is not one of Blanche's own photos (apps/app/assets/photos/CREDITS.md)`);
  USED.add(name);
  return `file://${PHOTOS}/${name}.jpg`;
};

// ── The studio's data, from the files the website and Huidly use ────────────────────────────────────────────────

const T = Object.fromEntries(catalog.treatments.map((t) => [t.id, t]));
const row = (id) => ({ id, name: T[id].name.nl, minutes: T[id].minutes, price: T[id].priceFrom, lasts: T[id].lasts?.nl ?? T[id].lasts });
const inCategory = (cat) => catalog.treatments.filter((t) => t.category === cat).map((t) => row(t.id));
export const MENU = {
  nails: inCategory('nails'),
  lashes: inCategory('lashes'),
  brows: inCategory('brows'),
  art: catalog.addOns.filter((a) => a.id !== 'removal').map((a) => ({ id: a.id, name: a.name.nl, minutes: a.minutes, price: a.price, from: !!a.from })),
};
export const treatment = (id) => row(id);
export const addOn = (id) => MENU.art.find((a) => a.id === id);
const lowest = (rows) => Math.min(...rows.filter((r) => r.minutes > 15).map((r) => r.price));
export const FROM = { nails: lowest(MENU.nails), lashes: Math.min(...MENU.lashes.map((r) => r.price)), brows: lowest(MENU.brows) };
export const BUSINESS = catalog.business;
export const LOCATION = catalog.locations.find((l) => l.id === 'nijmegen');
export const [STREET, POSTCODE] = LOCATION.address.split(',').map((s) => s.trim());
export const REVIEWS = content.reviews;
export const AFTERCARE = Object.fromEntries(Object.entries(content.aftercare).map(([k, lines]) => [k, lines.map((l) => l.nl)]));
export const DESCRIPTION = (id) => T[id].description.nl;
export const shades = (ids) => ids.map((id) => content.polish.find((p) => p.id === id)).map((p) => ({ name: p.name, hex: p.hex, finish: p.finish }));
/** Gift cards: Hawin's amounts and an amount of your own (2 Dec 2026), as on the website's gift card page. */
export const GIFT = { amounts: [25, 50, 75, 100], min: 10, max: 150 };
const DAY = ['Zondag', 'Maandag', 'Dinsdag', 'Woensdag', 'Donderdag', 'Vrijdag', 'Zaterdag'];
export const HOURS = [1, 2, 3, 4, 5, 6, 0].map((d) => {
  const h = LOCATION.hours[String(d)];
  return { day: DAY[d], open: !!h, text: h ? `${h.open}–${h.close}` : 'Gesloten' };
});
export const OPEN_DAYS = HOURS.filter((h) => h.open).map((h) => h.day);

// ── The look ────────────────────────────────────────────────────────────────────────────────────────────────────

/** The website's own @font-face rules for its three families, pointed at `base` (a file:// folder or a URL). */
const SITE_CSS = read('site/website/css/site.css');
export const fontFaces = (base) =>
  [...SITE_CSS.matchAll(/@font-face\s*\{[^}]*\}/g)]
    .map((m) => m[0])
    .filter((face) => /'(Noto Serif Display|Instrument Sans|Pinyon Script)'/.test(face))
    .map((face) => face.replaceAll("url('../fonts/", `url('${base}`))
    .join('\n');

export const COLOURS = {
  creme: '#FFFDF8', sand: '#F5EEE8', sandDeep: '#EBE0D9', espresso: '#40272A', chocolate: '#5A3D41', cacao: '#7A6064',
  hair: '#E7DCD8', bordeaux: '#4A252B',
};

export const CSS = `
${fontFaces(`file://${FONTS}/`)}
:root{--creme:#FFFDF8;--sand:#F5EEE8;--sand-deep:#EBE0D9;--espresso:#40272A;--chocolate:#5A3D41;--cacao:#7A6064;--hair:#E7DCD8;
  --line-strong:#D5C3BE;--bordeaux:#4A252B;--serif:'Noto Serif Display',Georgia,serif;--sans:'Instrument Sans','Helvetica Neue',Arial,sans-serif;
  --script:'Pinyon Script',cursive}
*{margin:0;padding:0;box-sizing:border-box}
html,body{width:var(--w);height:var(--h);overflow:hidden}
body{position:relative;background:var(--bg);color:var(--fg);font-family:var(--sans);-webkit-font-smoothing:antialiased;font-kerning:normal}
/* The four grounds. Light: crème and sand. Dark: espresso (never with bordeaux on it) and bordeaux (never with brown on it). */
.creme{--bg:var(--creme);--fg:var(--espresso);--soft:var(--chocolate);--muted:var(--cacao);--rule:var(--hair);--strong:var(--espresso);--dots:var(--line-strong)}
.sand{--bg:var(--sand);--fg:var(--espresso);--soft:var(--chocolate);--muted:var(--cacao);--rule:var(--line-strong);--strong:var(--espresso);--dots:#B9A288}
.espresso{--bg:var(--espresso);--fg:var(--creme);--soft:var(--sand-deep);--muted:#BDAC9A;--rule:rgba(255, 253, 248,.22);--strong:rgba(255, 253, 248,.72);--dots:rgba(255, 253, 248,.34)}
.bordeaux{--bg:var(--bordeaux);--fg:var(--creme);--soft:var(--sand);--muted:rgba(255, 253, 248,.74);--rule:rgba(255, 253, 248,.28);--strong:rgba(255, 253, 248,.8);--dots:rgba(255, 253, 248,.4)}
em{font-style:italic}
.blk{position:absolute;left:80px;right:80px}
.title{font:400 112px/1.04 var(--serif);letter-spacing:-.012em;color:var(--fg);text-wrap:balance}
.display{font:400 200px/.98 var(--serif);letter-spacing:-.02em;color:var(--fg)}
.lede{font:400 36px/1.45 var(--sans);color:var(--soft);text-wrap:pretty}
.eyebrow,.mast span,.row2 span,.cta{font:600 24px/1.2 var(--sans);letter-spacing:.2em;text-transform:uppercase;color:var(--muted)}
.mast{top:104px;display:flex;justify-content:space-between;align-items:baseline;gap:30px;padding-bottom:22px;border-bottom:2px solid var(--rule)}
.row2{display:flex;justify-content:space-between;align-items:baseline;gap:30px}
.foot{bottom:100px;display:flex;justify-content:space-between;align-items:flex-end;gap:30px;padding-top:26px;border-top:2px solid var(--rule)}
.cta{display:inline-flex;align-items:center;gap:16px;color:var(--fg);white-space:nowrap}
.cta svg{width:54px;height:18px;flex:none}
.story .mast{top:270px}
.story .foot{bottom:290px}
.brand{display:inline-flex;flex-direction:column;align-items:center;line-height:1;color:var(--fg)}
.brand .script{font:400 64px/.95 var(--script);padding:0 8px}
.brand .beauty{font:500 16px/1 var(--sans);letter-spacing:10px;margin-left:10px;margin-top:4px}
/* Price lists, as on the website's menu: a strong rule on top, hairlines, dotted leaders, the price in bold. */
.prices{list-style:none;border-top:3px solid var(--strong)}
.prices li{display:flex;align-items:baseline;gap:18px;padding:24px 0 22px;border-bottom:2px solid var(--rule)}
.prices .nm{font:500 36px/1.2 var(--sans);color:var(--fg)}
.prices .nm small{display:block;font:400 25px/1.3 var(--sans);color:var(--muted);margin-top:4px}
.prices .dots{flex:1;min-width:40px;border-bottom:3px dotted var(--dots);transform:translateY(-12px)}
.prices .pr{font:600 36px/1.2 var(--sans);white-space:nowrap;font-variant-numeric:tabular-nums;color:var(--fg)}
.prices.tight li{padding:18px 0 16px}
.prices.big li{padding:24px 0 22px}
.prices.big .nm,.prices.big .pr{font-size:42px}
.prices.big .nm small{font-size:28px}
/* Numbered lines: steps, aftercare, hygiene. */
.steps{list-style:none;border-top:3px solid var(--strong)}
.steps li{display:flex;gap:36px;align-items:baseline;padding:32px 0 30px;border-bottom:2px solid var(--rule)}
.steps .no{flex:none;width:84px;font:italic 400 60px/1 var(--serif);color:var(--muted)}
.steps .tx{font:400 33px/1.42 var(--sans);color:var(--soft)}
.steps .tx b{display:block;font:600 38px/1.25 var(--sans);color:var(--fg);margin-bottom:8px}
.steps.plain .tx{font:500 40px/1.34 var(--sans);color:var(--fg)}
.box{border:2px solid var(--strong);padding:34px 40px 36px}
.box .eyebrow{display:block;margin-bottom:14px}
.box p{font:400 46px/1.15 var(--serif);color:var(--fg)}
.ph{overflow:hidden;background:var(--sand-deep)}
.ph img{display:block;width:100%;height:100%;object-fit:cover}
.duo{display:flex;gap:30px}
.duo .ph{position:relative;flex:1;height:100%}
.chips{display:grid;column-gap:30px;row-gap:36px}
.chip i{display:block;box-shadow:inset 0 0 0 2px rgba(64, 39, 42,.12)}
.chip b{display:block;margin-top:18px;font:600 26px/1.2 var(--sans);color:var(--fg);white-space:nowrap}
.chip small{display:block;margin-top:4px;font:400 22px/1.3 var(--sans);color:var(--muted)}
.opts{display:grid;grid-template-columns:1fr 1fr;gap:24px}
.opts span{display:flex;align-items:center;justify-content:center;height:120px;border:2px solid var(--strong);font:500 36px/1 var(--sans);color:var(--fg)}
.amts{display:flex;gap:14px}
.amts span{flex:1;display:flex;align-items:center;justify-content:center;height:88px;border:2px solid var(--strong);font:400 38px/1 var(--serif);color:var(--fg);white-space:nowrap}
.amts span.own{flex:1.75;font:600 22px/1 var(--sans);letter-spacing:.16em;text-transform:uppercase}
.gcard{background:var(--card-bg);color:var(--card-fg)}
.gcard.dark{--card-bg:var(--espresso);--card-fg:var(--creme);--card-rule:rgba(255, 253, 248,.32)}
.gcard.light{--card-bg:var(--creme);--card-fg:var(--espresso);--card-rule:var(--hair)}
.gcard .in{position:absolute;inset:24px;border:2px solid var(--card-rule);display:flex;flex-direction:column;justify-content:space-between;padding:30px 38px 34px}
.gcard .top{display:flex;justify-content:space-between;align-items:flex-start}
.gcard .brand{color:var(--card-fg)}
.gcard .lbl{font:600 22px/1 var(--sans);letter-spacing:.2em;text-transform:uppercase;color:var(--card-fg);opacity:.8;padding-top:10px}
.gcard .amt{font:400 132px/.9 var(--serif);color:var(--card-fg)}
.hours{list-style:none;border-top:3px solid var(--strong)}
.hours li{display:flex;justify-content:space-between;align-items:baseline;padding:20px 0 18px;border-bottom:2px solid var(--rule);font:500 36px/1.2 var(--sans);color:var(--fg)}
.hours li.closed span:last-child{color:var(--muted)}
.hours .dots{flex:1;margin:0 18px;border-bottom:3px dotted var(--dots);transform:translateY(-10px)}
/* Highlight covers: one style for all. */
.cover .ring{position:absolute;left:100px;top:100px;width:880px;height:880px;border-radius:50%;border:3px solid var(--espresso)}
.cover .w{position:absolute;left:50%;top:50%;transform:translate(-50%,-50%);text-align:center;white-space:nowrap;font:400 120px/1 var(--serif);
  letter-spacing:-.01em;color:var(--espresso)}
.cover .w::before,.cover .w::after{content:'';display:block;width:110px;height:3px;background:var(--espresso);margin:44px auto}
`;

// ── Shared pieces ───────────────────────────────────────────────────────────────────────────────────────────────

const ARROW = '<svg viewBox="0 0 54 18" aria-hidden="true"><path d="M0 9h51M43 1l8 8-8 8" fill="none" stroke="currentColor" stroke-width="2.2"/></svg>';
const STAR = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2.5l2.9 6.1 6.6.8-4.9 4.6 1.3 6.6L12 17.3l-5.9 3.3 1.3-6.6L2.5 9.4l6.6-.8z" fill="currentColor"/></svg>';
/** The wordmark: "Blanche" alone, as Hawin asked on 3 Dec 2026 (no "Beauty"). */
export const brand = () => '<span class="brand"><span class="script">Blanche</span></span>';
const mast = (left, right) => `<div class="blk mast"><span>${esc(left)}</span><span>${esc(right)}</span></div>`;
const foot = (left, right = '') => `<div class="blk foot">${left}${right}</div>`;
const cta = (text) => `<span class="cta">${esc(text)}</span>`;
const swipe = () => `<span class="cta">Swipe ${ARROW}</span>`;
const at = (top, extra = '') => `style="top:${top}px;${extra}"`;
const priceRow = (name, small, price) =>
  `<li><span class="nm">${esc(name)}${small ? `<small>${esc(small)}</small>` : ''}</span><span class="dots"></span><span class="pr">${esc(price)}</span></li>`;
const prices = (rows, cls = '') =>
  `<ul class="prices ${cls}">${rows.map((r) => priceRow(r.name, `${r.minutes} min`, money(r.price))).join('')}</ul>`;
const steps = (items, cls = '') =>
  `<ol class="steps ${cls}">${items
    .map((it, i) => `<li><span class="no">${String(i + 1).padStart(2, '0')}</span><span class="tx">${typeof it === 'string' ? esc(it) : `<b>${esc(it.title)}</b>${esc(it.text)}`}</span></li>`)
    .join('')}</ol>`;
const figure = (src, pos, style) => `<figure class="blk ph" style="${style}"><img src="${photo(src)}" style="object-position:${pos}" alt=""></figure>`;
const chip = (s, height) =>
  `<div class="chip"><i style="background:${s.hex};height:${height}px"></i><b>${esc(s.name)}</b><small>${esc(s.finish)}</small></div>`;
const giftCard = (variant, amount, { left, top, width }) => {
  const height = Math.round(width / 1.586);
  return `<div class="blk gcard ${variant}" style="left:${left}px;right:auto;top:${top}px;width:${width}px;height:${height}px">
  <div class="in"><div class="top">${brand()}<span class="lbl">Cadeaubon</span></div><span class="amt">${money(amount)}</span></div></div>`;
};
const amounts = (top) =>
  `<div class="blk amts" ${at(top)}>${GIFT.amounts.map((a) => `<span>${money(a)}</span>`).join('')}<span class="own">Eigen bedrag</span></div>`;

const post = (tone, cls, body) => ({ kind: 'post', tone, cls, body });
const story = (tone, cls, body) => ({ kind: 'story', tone, cls, body });

// ── Feed posts (1080×1440) ──────────────────────────────────────────────────────────────────────────────────────

/** Pinned 1/3 · the gift card. */
export const giftCover = () =>
  post('creme', 'gift-cover', `
${mast('Cadeaubon', 'Nagels · Wimpers · Brows')}
<h1 class="blk title key" ${at(200)} data-lines="2">${rich('Geef een *moment* cadeau.')}</h1>
${giftCard('dark', 50, { left: 180, top: 520, width: 720 })}
${amounts(1010)}
${foot(brand(), swipe())}`);

export const giftHow = () =>
  post('creme', 'gift-how', `
${mast('Cadeaubon · 2/2', 'Zo werkt het')}
<h2 class="blk title" ${at(200)} data-lines="1">${rich('Zo werkt *het.*')}</h2>
<div class="blk" ${at(420)}>${steps([
    { title: 'Kies een bedrag', text: `${GIFT.amounts.slice(0, -1).map(money).join(', ')} of ${money(GIFT.amounts.at(-1))}, of een eigen bedrag van ${money(GIFT.min)} tot ${money(GIFT.max)}.` },
    { title: 'Voor elke behandeling', text: 'Nagels, wimpers of brows: de ontvanger kiest zelf.' },
    { title: 'Ophalen of laten bezorgen', text: 'Haal hem op in de studio of laat hem thuis bezorgen.' },
  ])}</div>
${foot(brand(), cta('Vragen? Stuur ons een DM'))}`);

/** Pinned 2/3 · the menu, four slides. */
export const menuCover = () =>
  post('creme', 'menu-cover', `<style>
.menu-cover .crafts{list-style:none;border-top:3px solid var(--strong)}
.menu-cover .crafts li{display:flex;align-items:baseline;justify-content:space-between;padding:30px 0 28px;border-bottom:2px solid var(--rule)}
.menu-cover .crafts .cn{font:400 84px/1 var(--serif)}
.menu-cover .crafts .from{font:600 30px/1 var(--sans);font-variant-numeric:tabular-nums}
.menu-cover .crafts .from small{font:600 22px/1 var(--sans);letter-spacing:.18em;text-transform:uppercase;color:var(--muted);margin-right:14px}
</style>
${mast('Het menu', 'Prijzen incl. btw')}
<h1 class="blk title key" ${at(200)} data-lines="2">${rich('Nagels, wimpers & *brows.*')}</h1>
<ul class="blk crafts" ${at(560)}>${[['Nagels', FROM.nails], ['Wimpers', FROM.lashes], ['Brows', FROM.brows]]
    .map(([n, p]) => `<li><span class="cn">${n}</span><span class="from"><small>vanaf</small>${money(p)}</span></li>`)
    .join('')}</ul>
${foot(brand(), swipe())}`);

export const menuNails = () =>
  post('creme', 'menu-nails', `
${mast('Het menu · 2/4', 'Nagels')}
<h2 class="blk title" ${at(200)} data-lines="1">${rich('*Nagels.*')}</h2>
<div class="blk" ${at(380)}>${prices(MENU.nails)}</div>
${foot(cta(`BIAB gaat ${treatment('biab-nude').lasts} mee`), swipe())}`);

export const menuArt = () =>
  post('creme', 'menu-art', `
${mast('Het menu · 3/4', 'Nail art')}
<h2 class="blk title" ${at(200)} data-lines="1">${rich('Nail *art.*')}</h2>
<div class="blk" ${at(380)}><ul class="prices tight">${MENU.art
    .map((a) => priceRow(a.name, `+ ${a.minutes} min`, a.from ? `vanaf ${money(a.price)}` : plus(a.price)))
    .join('')}</ul></div>
${foot(cta('Bovenop je BIAB'), swipe())}`);

export const menuLashesBrows = () =>
  post('creme', 'menu-lb', `<style>.menu-lb .sub{font-size:84px}</style>
${mast('Het menu · 4/4', 'Wimpers & Brows')}
<h2 class="blk title sub" ${at(196)} data-lines="1">${rich('*Wimpers*')}</h2>
<div class="blk" ${at(316)}>${prices(MENU.lashes)}</div>
<h2 class="blk title sub" ${at(752)} data-lines="1">${rich('*Brows*')}</h2>
<div class="blk" ${at(872)}>${prices(MENU.brows)}</div>
${foot(brand(), cta('Boek via de link in bio'))}`);

/** Pinned 3/3 · Zo werken wij: hygiene and care, three slides. Every line waits for Hawin's yes. */
export const howCover = () =>
  post('creme', 'how-cover', `<style>
.how-cover .parts{list-style:none;border-top:3px solid var(--strong)}
.how-cover .parts li{display:flex;align-items:baseline;gap:40px;padding:30px 0 28px;border-bottom:2px solid var(--rule)}
.how-cover .parts .no{font:italic 400 56px/1 var(--serif);color:var(--muted);width:80px}
.how-cover .parts .cn{font:400 84px/1 var(--serif)}
</style>
${mast('Zo werken wij', 'Hygiëne & zorg')}
<h1 class="blk title key" ${at(200)} data-lines="2">${rich('Verzorgd tot in de *puntjes.*')}</h1>
<p class="blk lede" ${at(462)} data-lines="1">Zo werken Hawin en Kinga, bij elke afspraak.</p>
<ul class="blk parts" ${at(700)}><li><span class="no">01</span><span class="cn">Hygiëne</span></li><li><span class="no">02</span><span class="cn">Zorg</span></li></ul>
${foot(brand(), swipe())}`);

export const howList = ({ n, right, title, lines, last = false }) =>
  post('creme', 'how-list', `
${mast(`Zo werken wij · ${n}/3`, right)}
<h2 class="blk title" ${at(200)} data-lines="1">${rich(title)}</h2>
<div class="blk" ${at(400)}>${steps(lines, 'plain')}</div>
${foot(last ? brand() : cta('Bij elke afspraak'), last ? cta('Vragen? Stuur ons een DM') : swipe())}`);

/** Trend van de maand, four slides: the cover in bordeaux. */
export const trendCover = () =>
  post('bordeaux', 'trend-cover', `
${mast('Trend van de maand', 'December')}
<h1 class="blk display key" ${at(470)} data-lines="1">${rich('*Bordeaux.*')}</h1>
<p class="blk lede" ${at(720, 'font-size:40px')} data-lines="1">Diep, warm en glanzend.</p>
${foot(brand(), swipe())}`);

export const trendTones = (tones) =>
  post('creme', 'trend-tones', `
${mast('Trend van de maand · 2/4', 'De tinten')}
<h2 class="blk title" ${at(200)} data-lines="1">${rich('Donker en *warm.*')}</h2>
<p class="blk lede" ${at(350)} data-lines="2">Bordeaux, kers, chocolade en mokka, met melkwit als lichte tegenhanger.</p>
<div class="blk chips" ${at(540, 'grid-template-columns:repeat(5,1fr)')}>${tones.map((s) => chip(s, 340)).join('')}</div>
${foot(cta('Deze winter'), swipe())}`);

export const trendWear = () =>
  post('sand', 'trend-wear', `
${mast('Trend van de maand · 3/4', 'Zo dragen we hem')}
<h2 class="blk title" ${at(200, 'font-size:104px')} data-lines="2">${rich('Kort, glanzend, *verzorgd.*')}</h2>
<div class="blk" ${at(500)}>${steps([
    { title: 'Kort', text: 'Kort gevijld, in een vorm die bij je handen past.' },
    { title: 'Glanzend', text: 'Diepe kleur met een hoogglans finish.' },
    { title: 'Verzorgd', text: 'Nagelriemen netjes weg met een Russische manicure.' },
  ])}</div>
${foot(cta('Zo doen we het bij Blanche'), swipe())}`);

export const trendBook = () => {
  const colour = treatment('biab-color');
  const chrome = addOn('chrome');
  return post('bordeaux', 'trend-book', `
${mast('Trend van de maand · 4/4', 'Boek hem zo')}
<h2 class="blk title" ${at(400)} data-lines="1">${rich('Boek *bordeaux.*')}</h2>
<div class="blk" ${at(600)}><ul class="prices">${priceRow(colour.name, `${colour.minutes} min`, money(colour.price))}${priceRow('Chrome erbij', `+ ${chrome.minutes} min`, plus(chrome.price))}</ul></div>
<p class="blk lede" ${at(920)} data-lines="1">Vraag naar onze bordeaux als je boekt.</p>
${foot(brand(), cta('Boek via de link in bio'))}`);
};

/** A light photo post: the photo large in a crème frame, the headline and the set underneath. */
export const photoLight = ({ src, pos = '50% 50%', left, right, title, info }) =>
  post('creme', 'photo-light', `
${figure(src, pos, 'top:80px;height:930px')}
<div class="blk row2" ${at(1046)}><span>${esc(left)}</span><span>${esc(right)}</span></div>
<h2 class="blk title key" ${at(1098, 'font-size:68px')} data-lines="1">${rich(title)}</h2>
${foot(brand(), cta(info))}`);

/** A dark photo post: espresso, the headline on top, the photo to the right and the set's details beside it. */
export const photoDarkSide = ({ src, pos = '50% 50%', left, right, title, set, service, price, minutes }) =>
  post('espresso', 'photo-dark-side', `<style>
.photo-dark-side .side p{margin-bottom:10px}
.photo-dark-side .set{font:400 56px/1.05 var(--serif);color:var(--fg)}
.photo-dark-side .pr{font:400 84px/1 var(--serif);color:var(--fg);margin-top:34px;padding-top:30px;border-top:2px solid var(--rule)}
</style>
${mast(left, right)}
<h2 class="blk title key" ${at(200)} data-lines="2">${rich(title)}</h2>
<div class="blk side" ${at(500, 'right:auto;width:250px')}><p class="set">${esc(set)}</p><p class="eyebrow">${esc(service)}</p><p class="pr">${esc(price)}</p><p class="eyebrow">${esc(minutes)}</p></div>
${figure(src, pos, 'left:380px;top:500px;height:700px')}
${foot(brand(), cta('Boek via de link in bio'))}`);

/** A dark photo post with the photo square on top and the headline under it. */
export const photoDarkTop = ({ src, pos = '50% 50%', left, right, title, info }) =>
  post('espresso', 'photo-dark-top', `
${mast(left, right)}
${figure(src, pos, 'left:190px;right:190px;top:200px;height:700px')}
<h2 class="blk title key" ${at(950, 'font-size:100px;text-align:center')} data-lines="2">${rich(title)}</h2>
${foot(brand(), cta(info))}`);

/** "Stil of kletsen?": a real choice in the studio since 2 Dec 2026. */
export const quietOrChat = () =>
  post('bordeaux', 'quiet', `
${mast('Jouw moment', 'Bij Blanche')}
<h1 class="blk display key" ${at(290, 'font-size:190px')} data-lines="2">${rich('Stil of *kletsen?*')}</h1>
<div class="blk opts" ${at(760)}><span>Liever rustig</span><span>Gezellig kletsen</span></div>
<p class="blk lede" ${at(940)} data-lines="2">Geef het aan als je boekt. Je stylist houdt er rekening mee.</p>
${foot(brand(), cta('Boek via de link in bio'))}`);

/** Aftercare, two slides: a cover and the lines from the website, plus when to come back. */
export const careCover = ({ tone, left, title, size = 124, line }) =>
  post(tone, 'care-cover', `
${mast(left, 'Bewaar deze post')}
<h1 class="blk title key" ${at(440, `font-size:${size}px`)} data-lines="2">${rich(title)}</h1>
<p class="blk lede" ${at(440 + Math.round(size * 1.04 * 2) + 50)} data-lines="1">${esc(line)}</p>
${foot(brand(), swipe())}`);

export const careList = ({ tone, left, right, lines, next, ctaText }) =>
  post(tone, 'care-list', `
${mast(left, right)}
<div class="blk" ${at(220)}>${steps(lines, 'plain')}</div>
<div class="blk box" ${at(lines.length > 2 ? 840 : 660)}><span class="eyebrow">Daarna</span><p>${esc(next)}</p></div>
${foot(brand(), cta(ctaText))}`);

/** Soft brows: two of Blanche's own brow photos with the two brow treatments. */
export const softBrows = () =>
  post('sand', 'soft-brows', `
${mast('Trend · Brows', 'Zacht & natuurlijk')}
<h1 class="blk title key" ${at(200)} data-lines="2">${rich('Zacht en *natuurlijk.*')}</h1>
<p class="blk lede" ${at(462)} data-lines="1">In de vorm die bij jouw gezicht past.</p>
<div class="blk duo" ${at(560, 'height:330px')}>
  <figure class="ph"><img src="${photo('brows-map')}" style="object-position:50% 38%" alt=""></figure>
  <figure class="ph"><img src="${photo('brows-serum')}" style="object-position:60% 50%" alt=""></figure>
</div>
<div class="blk" ${at(930)}>${prices(MENU.brows, 'tight')}</div>
${foot(brand(), cta('Boek via de link in bio'))}`);

/** This winter's gel colours as chips, with a question. */
export const winterColours = (list) =>
  post('creme', 'colours', `
${mast('De kleuren van deze winter', 'Gelkleuren')}
<h1 class="blk title key" ${at(200, 'font-size:120px')} data-lines="2">${rich('Welke wordt *het?*')}</h1>
<div class="blk chips" ${at(530, 'grid-template-columns:repeat(3,1fr)')}>${list.map((s) => chip(s, 200)).join('')}</div>
${foot(brand(), cta('Jouw favoriet in de comments'))}`);

// ── Stories (1080×1920). Instagram covers about 250 px at the top and the bottom. ───────────────────────────────

export const storyPrices = ({ title, right, rows, cls = 'big', extra = '', tone = 'creme' }) =>
  story(tone, 'story-prices', `
${mast('Prijzen', right)}
<h2 class="blk title" ${at(350, 'font-size:140px')} data-lines="1">${rich(title)}</h2>
<div class="blk" ${at(560)}>${cls === 'art' ? `<ul class="prices tight">${rows}</ul>` : prices(rows, cls)}</div>
${extra}
${foot(brand(), cta('Boek via de link in bio'))}`);

export const storyNails = () =>
  storyPrices({ title: '*Nagels.*', right: 'Nagels', rows: MENU.nails, cls: '', extra: `<p class="blk lede" ${at(1420)} data-lines="1">BIAB gaat ${treatment('biab-nude').lasts} mee.</p>` });

export const storyArt = () =>
  storyPrices({
    title: 'Nail *art.*',
    right: 'Bovenop je BIAB',
    cls: 'art',
    rows: MENU.art.map((a) => priceRow(a.name, `+ ${a.minutes} min`, a.from ? `vanaf ${money(a.price)}` : plus(a.price))).join(''),
  });

export const storyLashesBrows = () =>
  story('sand', 'story-lb', `<style>.story-lb .sub{font-size:120px}</style>
${mast('Prijzen', 'Wimpers & Brows')}
<h2 class="blk title sub" ${at(350)} data-lines="1">${rich('*Wimpers*')}</h2>
<div class="blk" ${at(500)}>${prices(MENU.lashes)}</div>
<h2 class="blk title sub" ${at(950)} data-lines="1">${rich('*Brows*')}</h2>
<div class="blk" ${at(1100)}>${prices(MENU.brows)}</div>
${foot(brand(), cta('Boek via de link in bio'))}`);

export const storyGift = () =>
  story('creme', 'story-gift', `
${mast('Cadeaubon', 'Nagels · Wimpers · Brows')}
<h2 class="blk title" ${at(350, 'font-size:112px')} data-lines="2">${rich('Geef een *moment* cadeau.')}</h2>
${giftCard('dark', 50, { left: 160, top: 690, width: 760 })}
${amounts(1250)}
<p class="blk lede" ${at(1380)} data-lines="1">Ophalen in de studio of thuis laten bezorgen.</p>
${foot(brand(), cta('Vragen? Stuur ons een DM'))}`);

export const storyGiftDated = ({ tone, left, right, title, line }) =>
  story(tone, 'story-gift-dated', `
${mast(left, right)}
<h2 class="blk title" ${at(350, 'font-size:124px')} data-lines="2">${rich(title)}</h2>
${giftCard('light', 50, { left: 160, top: 690, width: 760 })}
<p class="blk lede" ${at(1240)} data-lines="3">${esc(line)}</p>
${foot(brand(), cta('Vragen? Stuur ons een DM'))}`);

export const storyWhere = () =>
  story('creme', 'story-where', `<style>
.story-where .addr{font:400 64px/1.05 var(--serif);color:var(--fg)}
</style>
${mast('Info', 'Waar & wanneer')}
<h2 class="blk title" ${at(350, 'font-size:130px')} data-lines="2">${rich('Waar & *wanneer.*')}</h2>
<p class="blk addr" ${at(680)} data-lines="1">${esc(STREET)}</p>
<p class="blk lede" ${at(770, 'font-size:32px')} data-lines="1">${esc(POSTCODE)} Nijmegen · in het pand van Pure Clinics</p>
<ul class="blk hours" ${at(880)}>${HOURS.map((h) => `<li class="${h.open ? '' : 'closed'}"><span>${h.day}</span><span class="dots"></span><span>${h.text}</span></li>`).join('')}</ul>
${foot(brand(), cta('Boek via de link in bio'))}`);

export const storyBook = () =>
  story('sand', 'story-book', `
${mast('Info', 'Zo boek je')}
<h2 class="blk title" ${at(350, 'font-size:150px')} data-lines="1">${rich('Zo *boek* je.')}</h2>
<div class="blk" ${at(600)}>${steps([
    { title: 'Via de link in bio', text: 'Kies je behandeling en vraag een moment aan. De studio bevestigt de tijd.' },
    { title: 'Bellen of WhatsApp', text: BUSINESS.phone },
    { title: 'Mail of DM', text: BUSINESS.email },
  ])}</div>
<p class="blk eyebrow" ${at(1300)} data-lines="1">Blanche · KvK ${esc(BUSINESS.kvk)}</p>
${foot(brand(), cta('Tot snel'))}`);

export const storyHow = (lines) =>
  story('creme', 'story-how', `
${mast('Info', 'Zo werken wij')}
<h2 class="blk title" ${at(350, 'font-size:140px')} data-lines="2">${rich('Zo werken *wij.*')}</h2>
<div class="blk" ${at(720)}>${steps(lines, 'plain')}</div>
${foot(brand(), cta('Vragen? Stuur ons een DM'))}`);

export const storyPhoto = ({ tone, left, right, title, src, pos, photoTop, photoHeight, line, lineTop, note, noteTop }) =>
  story(tone, 'story-photo', `
${mast(left, right)}
<h2 class="blk title" ${at(350, 'font-size:130px')} data-lines="2">${rich(title)}</h2>
${figure(src, pos, `top:${photoTop}px;height:${photoHeight}px`)}
<p class="blk lede" ${at(lineTop)} data-lines="3">${esc(line)}</p>
${note ? `<p class="blk eyebrow" ${at(noteTop)} data-lines="1">${esc(note)}</p>` : ''}
${foot(brand(), cta('Boek via de link in bio'))}`);

export const storyCare = ({ tone, left, title, size = 124, lines, next }) =>
  story(tone, 'story-care', `
${mast(left, 'Nazorg')}
<h2 class="blk title" ${at(350, `font-size:${size}px`)} data-lines="2">${rich(title)}</h2>
<div class="blk" ${at(700)}>${steps(lines, 'plain')}</div>
<div class="blk box" ${at(lines.length > 2 ? 1290 : 1110)}><span class="eyebrow">Daarna</span><p>${esc(next)}</p></div>
${foot(brand(), cta('Boek via de link in bio'))}`);

export const storyBrows = () =>
  story('sand', 'story-brows', `
${mast('Brows', 'Zacht & natuurlijk')}
<h2 class="blk title" ${at(350, 'font-size:130px')} data-lines="1">${rich('Zachte *brows.*')}</h2>
<div class="blk duo" ${at(560, 'height:440px')}>
  <figure class="ph"><img src="${photo('brows-map')}" style="object-position:50% 40%" alt=""></figure>
  <figure class="ph"><img src="${photo('brows-serum')}" style="object-position:60% 50%" alt=""></figure>
</div>
<div class="blk" ${at(1060)}>${prices(MENU.brows, 'big')}</div>
${foot(brand(), cta('Boek via de link in bio'))}`);

export const storyTrend = () => {
  const colour = treatment('biab-color');
  return story('bordeaux', 'story-trend', `
${mast('Trends', 'Trend van de maand')}
<h2 class="blk display" ${at(620)} data-lines="1">${rich('*Bordeaux.*')}</h2>
<p class="blk lede" ${at(880, 'font-size:40px')} data-lines="2">Diep, warm en glanzend: de trend van december.</p>
<div class="blk" ${at(1100)}><ul class="prices big">${priceRow(colour.name, `${colour.minutes} min`, money(colour.price))}</ul></div>
${foot(brand(), cta('Boek via de link in bio'))}`);
};

export const storyColours = (list) =>
  story('creme', 'story-colours', `
${mast('Trends', 'Gelkleuren')}
<h2 class="blk title" ${at(350, 'font-size:112px')} data-lines="2">${rich('De kleuren van deze *winter.*')}</h2>
<div class="blk chips" ${at(660, 'grid-template-columns:repeat(3,1fr)')}>${list.map((s) => chip(s, 250)).join('')}</div>
${foot(brand(), cta('Jouw favoriet? Stuur een DM'))}`);

export const storyReviews = () => {
  const score = REVIEWS.score.toFixed(1).replace('.', ',');
  const checked = new Intl.DateTimeFormat('nl-NL', { day: 'numeric', month: 'long', year: 'numeric' }).format(new Date(`${REVIEWS.checked}T12:00:00`));
  return story('creme', 'story-reviews', `<style>
.story-reviews .score{font:400 330px/.9 var(--serif);letter-spacing:-.03em;color:var(--fg)}
.story-reviews .stars{display:flex;gap:14px;color:var(--fg)}
.story-reviews .stars svg{width:54px;height:54px}
.story-reviews .of{font:400 56px/1.1 var(--serif);color:var(--fg)}
</style>
${mast('Reviews', REVIEWS.source)}
<div class="blk stars" ${at(420)}>${STAR.repeat(5)}</div>
<p class="blk score" ${at(520)} data-lines="1">${score}</p>
<p class="blk of" ${at(860)} data-lines="1">uit ${REVIEWS.count} reviews op ${esc(REVIEWS.source)}</p>
<p class="blk eyebrow" ${at(950)} data-lines="1">Stand van ${checked}</p>
<p class="blk lede" ${at(1060)} data-lines="2">Dank je wel voor je lieve woorden. Deel je set en tag @${esc(BUSINESS.instagram)}.</p>
${foot(brand(), cta('Bedankt'))}`);
};

/** Weekly templates: Hawin types the times or adds Instagram's poll or question sticker in the open space. */
export const storyOpenSlots = () =>
  story('creme', 'story-slots', `
${mast('Deze week', 'Nog plek')}
<h2 class="blk title" ${at(350, 'font-size:130px')} data-lines="2">${rich('Nog *plek* deze week.')}</h2>
<ul class="blk hours" ${at(700)}>${OPEN_DAYS.map((d) => `<li><span>${d}</span><span class="dots"></span><span></span></li>`).join('')}</ul>
<p class="blk lede" ${at(1250)} data-lines="1">Tik op de link om te boeken.</p>
${foot(brand(), cta('Boek via de link in bio'))}`);

export const storyPoll = () =>
  story('bordeaux', 'story-poll', `
${mast('Jouw moment', 'Poll')}
<h2 class="blk display" ${at(350, 'font-size:170px')} data-lines="2">${rich('Stil of *kletsen?*')}</h2>
<p class="blk lede" ${at(1330)} data-lines="1">Stem, en zeg het ook als je boekt.</p>
${foot(brand(), cta('Jouw moment'))}`);

export const storyQuestion = () =>
  story('sand', 'story-question', `
${mast('Vraag het ons', 'BIAB · Lash lift · Brows')}
<h2 class="blk title" ${at(350, 'font-size:150px')} data-lines="2">${rich('Wat wil je *weten?*')}</h2>
<p class="blk lede" ${at(1300)} data-lines="1">We beantwoorden je vragen in onze stories.</p>
${foot(brand(), cta('Vraag maar'))}`);

export const storyNewYear = () => {
  const sparkle = addOn('sparkle');
  return story('espresso', 'story-new-year', `
${mast('Oud en nieuw', 'Nail art')}
${figure('nails-sparkle', '58% 42%', 'left:160px;right:160px;top:360px;height:760px')}
<h2 class="blk title" ${at(1170, 'font-size:104px;text-align:center')} data-lines="2">${rich('Klaar voor oud en *nieuw.*')}</h2>
<p class="blk eyebrow" ${at(1420, 'text-align:center')} data-lines="1">${esc(sparkle.name)} · ${plus(sparkle.price)} op je BIAB</p>
${foot(brand(), cta('Boek via de link in bio'))}`);
};

// ── Highlight covers (1080×1080): Instagram shows them as a circle with the name underneath ─────────────────────

export const cover = (word) => ({ kind: 'cover', tone: 'sand', cls: 'cover', body: `<div class="ring"></div><span class="w">${esc(word)}</span>` });
