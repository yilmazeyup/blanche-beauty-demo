// The artboards of Blanche's Instagram: feed posts (1080×1350), stories (1080×1920) and highlight covers (1080×1080),
// in the website's fonts and colours. Every function returns { cls, style, body } for one artboard; build.mjs wraps it
// in a page and photographs it with Chrome.
import fs from 'node:fs';
import path from 'node:path';

const ROOT = path.resolve(new URL('../..', import.meta.url).pathname);
const PHOTOS = path.join(ROOT, 'apps/app/assets/photos');
const FONTS = path.join(ROOT, 'site/website/fonts');
const catalog = JSON.parse(fs.readFileSync(path.join(ROOT, 'site/website/data/catalog.json'), 'utf8'));

export const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
/** "Het *menu*." → Het <em>menu</em>. */
const rich = (s) => esc(s).replace(/\*(.+?)\*/g, '<em>$1</em>');
export const eur = (n) => `€${Number.isInteger(n) ? n : n.toFixed(2).replace('.', ',')}`;
const photo = (name) => `file://${PHOTOS}/${name}.jpg`;

// ── The menu, straight from the catalogue the website and Huidly use ─────────────────────────────────────────────

const byId = Object.fromEntries(catalog.treatments.map((t) => [t.id, t]));
const row = (id) => ({ name: byId[id].name.nl, minutes: byId[id].minutes, price: byId[id].priceFrom });
export const MENU = {
  nails: ['biab-nude', 'biab-color', 'manicure', 'toes-nude', 'toes-french', 'biab-removal'].map(row),
  lashes: ['lash-lift', 'lash-lift-tint', 'lash-tint'].map(row),
  brows: ['brow-lamination', 'brow-shape'].map(row),
  art: catalog.addOns.filter((a) => a.id !== 'removal'),
};
const fromPrice = (rows) => Math.min(...rows.filter((r) => r.minutes > 15).map((r) => r.price));
export const FROM = { nails: fromPrice(MENU.nails), lashes: Math.min(...MENU.lashes.map((r) => r.price)), brows: fromPrice(MENU.brows) };
export const NIJMEGEN = catalog.locations.find((l) => l.id === 'nijmegen');
export const PHONE = catalog.business.phone;

// ── Shared look ─────────────────────────────────────────────────────────────────────────────────────────────────

const font = (family, file, extra = '') => `@font-face{font-family:'${family}';src:url('file://${FONTS}/${file}');${extra}}`;
export const CSS = `
${font('Instrument Serif', 'InstrumentSerif_400Regular.ttf')}
${font('Instrument Serif', 'InstrumentSerif_400Regular_Italic.ttf', 'font-style:italic;')}
${font('Pinyon Script', 'PinyonScript_400Regular.ttf')}
${font('Bricolage Grotesque', 'BricolageGrotesque_400Regular.ttf', 'font-weight:400;')}
${font('Bricolage Grotesque', 'BricolageGrotesque_600SemiBold.ttf', 'font-weight:600;')}
${font('Bricolage Grotesque', 'BricolageGrotesque_700Bold.ttf', 'font-weight:700;')}
:root{--paper:#fff;--chalk:#f6f4f8;--ink:#141114;--ink-soft:#3a333e;--muted:#776f7e;--cherry:#d81e47;--cherry-soft:#ffe3ea;
  --lilac:#6f4fe8;--lilac-soft:#ece6ff;--honey:#b86e0f;--honey-soft:#fff0c9;--mint:#14876a;--mint-soft:#ddf4ea;--bubble:#ff8dc0;
  --accent:var(--cherry);--rule:rgba(20,17,20,.16)}
*{margin:0;padding:0;box-sizing:border-box}
html,body{width:var(--w);height:var(--h);overflow:hidden}
body{position:relative;background:var(--bg,var(--paper));color:var(--fg,var(--ink));font-family:'Bricolage Grotesque',sans-serif;
  -webkit-font-smoothing:antialiased}
em{font-family:'Instrument Serif',serif;font-style:italic;color:var(--accent)}
h1,h2{font-family:'Instrument Serif',serif;font-weight:400;letter-spacing:-.02em;line-height:.88}
.brand{display:inline-flex;flex-direction:column;align-items:center;line-height:1;color:var(--fg,var(--ink))}
.brand .script{font:400 84px/.95 'Pinyon Script',cursive;padding:0 10px}
.brand .beauty{font:400 22px/1 'Instrument Serif',serif;letter-spacing:11px;margin-left:11px}
.sticker{display:inline-flex;align-items:center;gap:16px;background:var(--paper);color:var(--ink);border:3px solid var(--ink);
  border-radius:20px;box-shadow:5px 7px 0 var(--ink);padding:17px 26px 16px;font:700 29px/1 'Bricolage Grotesque';
  letter-spacing:.12em;text-transform:uppercase;white-space:nowrap}
.sticker.fill{background:var(--accent);color:#fff}
.sticker.ink{background:var(--ink);color:#fff;box-shadow:5px 7px 0 var(--accent)}
.nail{display:inline-block;flex:none;width:var(--nw,26px);height:calc(var(--nw,26px) * 1.3);background:var(--c);
  border-radius:48% 48% 34% 34% / 40% 40% 26% 26%;box-shadow:inset 0 0 0 2px rgba(20,17,20,.16);position:relative;overflow:hidden}
.nail::after{content:'';position:absolute;left:16%;top:12%;width:22%;height:46%;border-radius:999px;background:rgba(255,255,255,.42)}
.nail.chrome{background:linear-gradient(135deg,#fbfbfd 0%,#b5bac7 34%,#eef0f5 56%,#959bab 100%)}
.pad{position:absolute;inset:0;padding:76px 72px}
.foot{position:absolute;left:72px;right:72px;bottom:66px;display:flex;align-items:center;justify-content:space-between;gap:24px}
.foot .brand .script{font-size:64px}.foot .brand .beauty{font-size:17px;letter-spacing:8px;margin-left:8px}
.small{font:500 30px/1.35 'Bricolage Grotesque';color:var(--ink-soft)}

/* Photo posts: the photo full bleed, the set's name on a sticker */
.photo .bg{position:absolute;inset:0;width:100%;height:100%;object-fit:cover}
.photo .sig{position:absolute;left:66px;top:46px;font:400 80px/1 'Pinyon Script',cursive;color:#fff;
  text-shadow:0 2px 22px rgba(0,0,0,.30)}
.photo .sig.dark{color:var(--ink);text-shadow:0 1px 16px rgba(255,255,255,.5)}
.photo .tags{position:absolute;left:66px;bottom:74px;display:flex;align-items:center;gap:20px}
.photo .tags .sticker:first-child{font-size:34px;padding:19px 30px 18px}
.photo .tags .fill{transform:rotate(-4deg);font-size:26px}

/* Price lists: hairlines, name with minutes, the price in the serif */
.list{list-style:none}
.list li{display:flex;align-items:baseline;justify-content:space-between;gap:28px;padding:25px 0 23px;border-bottom:2px solid var(--rule)}
.list li:first-child{border-top:2px solid var(--rule)}
.list .nm{font:600 37px/1.15 'Bricolage Grotesque'}
.list .nm small{display:block;font:400 25px/1.3 'Bricolage Grotesque';color:var(--muted);margin-top:4px}
.list .pr{font:400 66px/1 'Instrument Serif',serif;white-space:nowrap}
`;

const nail = (c, w = 26, cls = '') => `<i class="nail ${cls}" style="--c:${c};--nw:${w}px"></i>`;
const brand = () => `<span class="brand"><span class="script">Blanche</span><span class="beauty">BEAUTY</span></span>`;
const list = (rows) => `<ul class="list">${rows.map((r) => `<li><span class="nm">${esc(r.name)}<small>${r.minutes} min</small></span><span class="pr">${eur(r.price)}</span></li>`).join('')}</ul>`;

// ── Feed: photo posts ───────────────────────────────────────────────────────────────────────────────────────────

/** A set from Blanche's own work: the photo full bleed, a white sticker with the set's colour and name, the craft. */
export const photoPost = ({ src, pos = '50% 50%', name, colour, craft = 'BIAB', accent = 'cherry', chrome = false, dark = false }) => ({
  cls: 'photo',
  style: `--accent:var(--${accent})`,
  body: `<img class="bg" src="${photo(src)}" style="object-position:${pos}" alt="">
<div class="sig${dark ? ' dark' : ''}">Blanche</div>
<div class="tags"><span class="sticker">${nail(colour, 28, chrome ? 'chrome' : '')}${esc(name)}</span><span class="sticker fill">${esc(craft)}</span></div>`,
});

// ── Feed: the menu (three slides) ───────────────────────────────────────────────────────────────────────────────

export const menuCover = () => ({
  cls: 'menu-cover',
  style: '--accent:var(--cherry)',
  body: `<style>
.menu-cover h1{position:absolute;left:66px;top:300px;font-size:250px}
.menu-cover .brand{position:absolute;left:62px;top:70px}
.crafts{position:absolute;left:72px;right:72px;top:640px;list-style:none}
.crafts li{display:flex;align-items:center;gap:28px;padding:30px 0 28px;border-bottom:2px solid var(--rule)}
.crafts li:first-child{border-top:2px solid var(--rule)}
.crafts .cn{font:400 92px/1 'Instrument Serif',serif;flex:1;letter-spacing:-.01em}
.crafts .from{font:600 32px/1 'Bricolage Grotesque';color:var(--ink-soft)}
.menu-cover .swipe{position:absolute;right:72px;bottom:70px}
.menu-cover .where{position:absolute;left:72px;bottom:84px}
</style>
${brand()}
<h1>Het <em>menu.</em></h1>
<ul class="crafts">
  <li>${nail('var(--cherry)', 46)}<span class="cn">Nagels</span><span class="from">vanaf ${eur(FROM.nails)}</span></li>
  <li>${nail('var(--lilac)', 46)}<span class="cn">Wimpers</span><span class="from">vanaf ${eur(FROM.lashes)}</span></li>
  <li>${nail('var(--honey)', 46)}<span class="cn">Brows</span><span class="from">vanaf ${eur(FROM.brows)}</span></li>
</ul>
<span class="small where">Nijmegen · lash lifts ook in Uden</span>
<span class="sticker swipe">Swipe →</span>`,
});

export const menuNails = () => ({
  cls: 'menu-nails',
  style: '--bg:var(--cherry-soft);--accent:var(--cherry)',
  body: `<style>
.menu-nails h2{font-size:132px;margin:0 0 30px}
.menu-nails .list li{padding:20px 0 18px}
.menu-nails .art{margin-top:34px;display:flex;flex-direction:column;gap:12px}
.menu-nails .art b{font:600 37px/1.1 'Bricolage Grotesque'}
.menu-nails .art b span{font:400 66px/1 'Instrument Serif',serif;float:right;margin-top:-12px}
.menu-nails .art b small{font:400 27px/1 'Bricolage Grotesque';color:var(--muted);margin-right:12px;vertical-align:middle}
.menu-nails .art p{font:400 28px/1.4 'Bricolage Grotesque';color:var(--ink-soft);max-width:760px}
</style>
<div class="pad"><h2><em>Nagels</em></h2>${list(MENU.nails)}
<div class="art"><b>Nail art erbij<span><small>vanaf</small>${eur(Math.min(...MENU.art.map((a) => a.price)))}</span></b>
<p>${MENU.art.map((a) => esc(a.name.nl)).join(' · ')}</p></div></div>`,
});

export const menuLashesBrows = () => ({
  cls: 'menu-lb',
  style: '--bg:var(--lilac-soft)',
  body: `<style>
.menu-lb .half{position:absolute;left:0;right:0;padding:62px 72px 0}
.menu-lb .top{top:0;height:700px;--accent:var(--lilac)}
.menu-lb .bottom{top:700px;bottom:0;background:var(--honey-soft);--accent:var(--honey)}
.menu-lb h2{font-size:116px;margin:0 0 26px}
.menu-lb .list li{padding:19px 0 17px}
.menu-lb .note{margin-top:20px}
</style>
<div class="half top"><h2><em>Wimpers</em></h2>${list(MENU.lashes)}<p class="small note">Korean lash lift ook in Uden</p></div>
<div class="half bottom"><h2><em>Brows</em></h2>${list(MENU.brows)}</div>
<div class="foot">${brand()}<span class="sticker">Boek via de link in bio</span></div>`,
});

// ── Feed: type posts ────────────────────────────────────────────────────────────────────────────────────────────

const giftCard = (amount) => `<div class="gift-card">
  <div class="gc-top">${brand()}<span class="sticker fill">Voor jou</span></div>
  <div class="gc-bottom"><span class="gc-label">Cadeaubon</span><span class="gc-amount">${eur(amount)}</span></div>
</div>`;
const GIFT_CSS = `
.gift-card{position:absolute;width:780px;height:492px;background:var(--paper);border:4px solid var(--ink);border-radius:36px;
  box-shadow:9px 12px 0 var(--ink);padding:44px 48px;display:flex;flex-direction:column;justify-content:space-between;transform:rotate(-5deg)}
.gc-top{display:flex;align-items:flex-start;justify-content:space-between}
.gc-top .sticker{transform:rotate(5deg);font-size:24px}
.gc-bottom{display:flex;align-items:flex-end;justify-content:space-between}
.gc-label{font:700 28px/1 'Bricolage Grotesque';letter-spacing:.16em;text-transform:uppercase;padding-bottom:16px}
.gc-amount{font:400 170px/.8 'Instrument Serif',serif;color:var(--cherry)}
.amounts{display:flex;gap:18px}
.amounts .sticker{font-size:30px;padding:16px 22px 15px}`;

export const giftPost = (amounts) => ({
  cls: 'gift',
  style: '--bg:var(--cherry-soft);--accent:var(--cherry)',
  body: `<style>${GIFT_CSS}
.gift h1{position:absolute;left:66px;top:84px;font-size:150px}
.gift .gift-card{left:150px;top:500px}
.gift .amounts{position:absolute;left:72px;bottom:150px}
.gift .small{position:absolute;left:72px;bottom:76px}
</style>
<h1>Geef een<br><em>moment</em> cadeau.</h1>
${giftCard(50)}
<div class="amounts">${amounts.map((a) => `<span class="sticker">${eur(a)}</span>`).join('')}</div>
<p class="small">Te koop in de studio in Nijmegen</p>`,
});

export const browsPost = () => ({
  cls: 'brows',
  style: '--bg:var(--honey-soft);--accent:var(--honey)',
  body: `<style>
.brows h1{position:absolute;left:66px;top:80px;font-size:138px}
.brows figure{position:absolute;background:var(--paper);padding:16px 16px 18px;border:3px solid var(--ink);border-radius:10px;box-shadow:7px 9px 0 var(--ink)}
.brows figure img{display:block;width:100%;border-radius:4px}
.brows .one{left:70px;top:420px;width:560px;transform:rotate(-5deg)}
.brows .two{right:68px;top:610px;width:470px;transform:rotate(4deg)}
.brows .prices{position:absolute;left:72px;bottom:76px;display:flex;gap:18px}
</style>
<h1>Brows die<br><em>blijven liggen.</em></h1>
<figure class="one"><img src="${photo('brows-map')}" alt=""></figure>
<figure class="two"><img src="${photo('brows-serum')}" alt=""></figure>
<div class="prices">${MENU.brows.map((r) => `<span class="sticker">${esc(r.name)} ${eur(r.price)}</span>`).join('')}</div>`,
});

export const coloursPost = (shades) => ({
  cls: 'colours',
  style: '--bg:var(--paper);--accent:var(--cherry)',
  body: `<style>
.colours h1{position:absolute;left:66px;top:84px;font-size:150px}
.colours .grid{position:absolute;left:72px;right:72px;top:450px;display:grid;grid-template-columns:repeat(3,1fr);row-gap:40px}
.colours .sw{display:flex;flex-direction:column;align-items:center;gap:20px}
.colours .sw .nail{box-shadow:inset 0 0 0 3px rgba(20,17,20,.12),5px 7px 0 var(--ink);border:3px solid var(--ink)}
.colours .sw span{font:600 29px/1 'Bricolage Grotesque'}
.colours .sticker{position:absolute;left:72px;bottom:72px}
</style>
<h1>Welke kleur<br><em>wordt het?</em></h1>
<div class="grid">${shades.map((s) => `<div class="sw">${nail(s.hex, 168, s.chrome ? 'chrome' : '')}<span>${esc(s.name)}</span></div>`).join('')}</div>
<span class="sticker fill">Jouw kleur in de comments ↓</span>`,
});

export const momentPost = () => ({
  cls: 'moment',
  style: '--bg:var(--lilac-soft);--accent:var(--lilac)',
  body: `<style>
.moment h1{position:absolute;left:66px;top:150px;font-size:230px}
.moment .choices{position:absolute;left:72px;top:720px;display:flex;flex-direction:column;align-items:flex-start;gap:40px}
.moment .choices .sticker{font-size:46px;padding:28px 40px 26px;letter-spacing:.06em}
.moment .choices .sticker:nth-child(1){transform:rotate(-3deg)}
.moment .choices .sticker:nth-child(2){transform:rotate(2deg);margin-left:150px}
.moment .small{position:absolute;left:72px;bottom:150px;max-width:700px}
.moment .brand{position:absolute;right:62px;bottom:52px}
</style>
<h1>Stil of<br><em>kletsen?</em></h1>
<div class="choices"><span class="sticker">Liever rustig</span><span class="sticker fill">Gezellig kletsen</span></div>
<p class="small">Zeg het als je boekt.</p>
${brand()}`,
});

export const tipsCover = () => ({
  cls: 'tips',
  style: '--bg:var(--ink);--fg:#fff;--accent:var(--bubble)',
  body: `<style>
.tips h1{position:absolute;left:66px;top:300px;font-size:200px}
.tips .small{position:absolute;left:72px;top:700px;font-size:38px;color:rgba(255,255,255,.8)}
.tips .brand{position:absolute;left:62px;top:70px}
.tips .swipe{position:absolute;right:72px;bottom:70px;box-shadow:5px 7px 0 var(--bubble);border-color:#fff}
</style>
${brand()}
<h1>3 tips voor<br>je <em>BIAB.</em></h1>
<p class="small">Zo blijft hij mooi tot je refill.</p>
<span class="sticker swipe">Swipe →</span>`,
});

export const tipsList = (tips, refill) => ({
  cls: 'tips-list',
  style: '--bg:var(--ink);--fg:#fff;--accent:var(--bubble)',
  body: `<style>
.tips-list ol{position:absolute;left:72px;right:72px;top:96px;list-style:none}
.tips-list li{display:flex;gap:36px;align-items:baseline;padding:44px 0 42px;border-bottom:2px solid rgba(255,255,255,.18)}
.tips-list li:first-child{border-top:2px solid rgba(255,255,255,.18)}
.tips-list .no{font:400 132px/.8 'Instrument Serif',serif;font-style:italic;color:var(--bubble);width:150px;flex:none}
.tips-list .tx{font:500 44px/1.28 'Bricolage Grotesque'}
.tips-list .sticker{position:absolute;left:72px;bottom:72px;box-shadow:5px 7px 0 var(--bubble);border-color:#fff}
</style>
<ol>${tips.map((t, i) => `<li><span class="no">0${i + 1}</span><span class="tx">${esc(t)}</span></li>`).join('')}</ol>
<span class="sticker">${esc(refill)}</span>`,
});

// ── Stories (1080×1920): the highlights' content. Instagram covers the top ~250 px and the bottom ~300 px. ─────────

const STORY_PAD = `.pad{padding:270px 72px 0}.foot{bottom:300px}`;

export const storyList = ({ title, accent, bg, rows, extra = '' }) => ({
  cls: 'story-list',
  style: `--bg:var(--${bg});--accent:var(--${accent})`,
  body: `<style>${STORY_PAD}
.story-list h2{font-size:156px;margin-bottom:40px}
.story-list .list li{padding:21px 0 19px}
.story-list .list .nm{font-size:41px}
.story-list .list .pr{font-size:76px}
.story-list .extra{margin-top:32px}
</style>
<div class="pad"><h2><em>${esc(title)}</em></h2>${list(rows)}<div class="extra">${extra}</div></div>
<div class="foot">${brand()}<span class="sticker">Boek via de link in bio</span></div>`,
});

/** Lashes above, brows below, like the menu's third slide. */
export const storyLashesBrows = () => ({
  cls: 'story-lb',
  style: '--bg:var(--lilac-soft)',
  body: `<style>${STORY_PAD}
.story-lb .half{position:absolute;left:0;right:0;padding:0 72px}
.story-lb .top{top:0;height:950px;padding-top:270px;--accent:var(--lilac)}
.story-lb .bottom{top:950px;bottom:0;padding-top:60px;background:var(--honey-soft);--accent:var(--honey)}
.story-lb h2{font-size:150px;margin-bottom:30px}
.story-lb .list li{padding:22px 0 20px}
.story-lb .list .nm{font-size:40px}
.story-lb .list .pr{font-size:72px}
.story-lb .note{margin-top:20px}
</style>
<div class="half top"><h2><em>Wimpers</em></h2>${list(MENU.lashes)}<p class="small note">Korean lash lift ook in Uden</p></div>
<div class="half bottom"><h2><em>Brows</em></h2>${list(MENU.brows)}</div>
<div class="foot">${brand()}<span class="sticker">Boek via de link in bio</span></div>`,
});

export const storyGift = (amounts) => ({
  cls: 'story-gift',
  style: '--bg:var(--cherry-soft);--accent:var(--cherry)',
  body: `<style>${GIFT_CSS}
.story-gift h1{position:absolute;left:66px;top:290px;font-size:170px}
.story-gift .gift-card{left:150px;top:820px}
.story-gift .amounts{position:absolute;left:72px;top:1420px}
.story-gift .small{position:absolute;left:72px;top:1530px;max-width:880px}
</style>
<h1>Geef een<br><em>moment</em> cadeau.</h1>
${giftCard(50)}
<div class="amounts">${amounts.map((a) => `<span class="sticker">${eur(a)}</span>`).join('')}</div>
<p class="small">Te koop in de studio. Vragen? Stuur ons een DM.</p>`,
});

const DAYS = ['Zondag', 'Maandag', 'Dinsdag', 'Woensdag', 'Donderdag', 'Vrijdag', 'Zaterdag'];
export const storyWhere = () => {
  const hours = [1, 2, 3, 4, 5, 6, 0].map((d) => {
    const h = NIJMEGEN.hours[String(d)];
    return { name: DAYS[d], value: h ? `${h.open.replace(/^0/, '')}–${h.close}` : 'gesloten', closed: !h };
  });
  return {
    cls: 'story-where',
    style: '--bg:var(--chalk);--accent:var(--cherry)',
    body: `<style>${STORY_PAD}
.story-where h2{font-size:170px;margin-bottom:50px}
.story-where .addr{font:400 64px/1.05 'Instrument Serif',serif;margin-bottom:12px}
.story-where .addr + .small{margin-bottom:56px}
.story-where .hours{list-style:none}
.story-where .hours li{display:flex;justify-content:space-between;font:500 38px/1 'Bricolage Grotesque';padding:22px 0 20px;border-bottom:2px solid var(--rule)}
.story-where .hours li:first-child{border-top:2px solid var(--rule)}
.story-where .hours li.closed span:last-child{color:var(--muted)}
</style>
<div class="pad"><h2>Waar &amp; <em>wanneer</em></h2>
<p class="addr">${esc(NIJMEGEN.address.split(',')[0])}, Nijmegen</p>
<p class="small">In het pand van Pure Clinics</p>
<ul class="hours">${hours.map((h) => `<li class="${h.closed ? 'closed' : ''}"><span>${h.name}</span><span>${h.value}</span></li>`).join('')}</ul></div>
<div class="foot">${brand()}<span class="sticker fill">Lash lifts ook in Uden</span></div>`,
  };
};

export const storyBook = () => ({
  cls: 'story-book',
  style: '--bg:var(--paper);--accent:var(--cherry)',
  body: `<style>${STORY_PAD}
.story-book h2{font-size:190px;margin-bottom:80px}
.story-book ol{list-style:none}
.story-book li{display:flex;gap:40px;align-items:baseline;padding:54px 0 52px;border-bottom:2px solid var(--rule)}
.story-book li:first-child{border-top:2px solid var(--rule)}
.story-book .no{font:400 150px/.8 'Instrument Serif',serif;font-style:italic;color:var(--cherry);width:130px;flex:none}
.story-book .tx{font:600 56px/1.2 'Bricolage Grotesque'}
.story-book .tx small{display:block;font:400 36px/1.35 'Bricolage Grotesque';color:var(--muted);margin-top:12px}
</style>
<div class="pad"><h2>Zo <em>boek</em> je</h2>
<ol>
  <li><span class="no">1</span><span class="tx">Via de link in bio<small>Kies je behandeling en je moment.</small></span></li>
  <li><span class="no">2</span><span class="tx">Bel ${esc(PHONE)}<small>Wij plannen je afspraak in.</small></span></li>
  <li><span class="no">3</span><span class="tx">Stuur een DM<small>Ook voor vragen over kleur of nail art.</small></span></li>
</ol></div>
<div class="foot">${brand()}</div>`,
});

export const storyUden = () => ({
  cls: 'story-uden',
  style: '--bg:var(--lilac-soft);--accent:var(--lilac)',
  body: `<style>
.story-uden h1{position:absolute;left:66px;top:300px;font-size:200px}
.story-uden figure{position:absolute;left:150px;top:680px;width:780px;background:var(--paper);padding:18px;border:3px solid var(--ink);
  border-radius:12px;box-shadow:8px 10px 0 var(--ink);transform:rotate(-3deg)}
.story-uden figure img{display:block;width:100%;border-radius:4px}
.story-uden .info{position:absolute;left:72px;top:1500px;display:flex;flex-direction:column;gap:22px;align-items:flex-start}
.story-uden .addr{font:400 60px/1 'Instrument Serif',serif}
</style>
<h1>Ook in<br><em>Uden.</em></h1>
<figure><img src="${photo('lashes-lift')}" alt=""></figure>
<div class="info"><p class="addr">Korean lash lift bij Pure Clinics Uden</p><p class="small">Kastanjeweg 1 · vraag naar de dagen</p></div>`,
});

// ── Highlight covers (1080×1080): Instagram shows them as a circle, with the name underneath ────────────────────────

export const cover = ({ word, colour, chrome = false }) => ({
  cls: 'cover',
  style: '--bg:var(--chalk)',
  body: `<style>
.cover .in{position:absolute;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:40px}
.cover .nail{box-shadow:inset 0 0 0 3px rgba(20,17,20,.12)}
.cover .w{font:400 196px/1 'Instrument Serif',serif;font-style:italic;letter-spacing:-.01em;padding-bottom:30px}
</style>
<div class="in">${nail(colour, 164, chrome ? 'chrome' : '')}<span class="w">${esc(word)}</span></div>`,
});
