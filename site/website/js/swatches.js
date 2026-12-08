// Real swatches in the kleurstudio (8 Dec 2026): the 14 pictures in Hawin's "Color palet" folder, HEYLOVE's own photos of
// its swatch fans, two bottles and a hand (her screenshots, trimmed: img/swatch/), credited to the brand. They show more
// colours than the studio keeps, so each caption names only the ones Blanche has; a name picks that colour on the hand
// above. A colour picked in the studio lights up the pictures it is on (35 of her 40 are on one).
import { $, $$, data, esc, link, state } from './core.js';

/** Each picture and the colours of the palette on it (ids from data/content.json → polish), roughly by family. */
export const SWATCHES = [
  ['heylove-01', ['lipgloss', 'lace', 'clouds', 'hilton']],
  ['heylove-10', ['peony']],
  ['heylove-08', ['vivamagenta']],
  ['heylove-05', ['goji', 'blossom', 'leaf']],
  ['heylove-07', ['bliss', 'bloomy', 'sunburnt', 'balanced']],
  ['heylove-02', ['bride', 'peach', 'flirt', 'russet', 'nude']],
  ['heylove-13', ['womanly']],
  ['heylove-12', ['sand']],
  ['heylove-06', ['macadamia', 'teddy']],
  ['heylove-11', ['tiramisu']],
  ['heylove-04', ['tomato', 'fire', 'truered', 'wine', 'redwood']],
  ['heylove-14', ['glam', 'flannel', 'funky']],
  ['heylove-09', ['gelato']],
  ['heylove-03', ['dorblu', 'ginger', 'guacamole']],
];

const COPY = {
  nl: { eyebrow: 'Echte swatches', title: 'Zo zien ze er *echt* uit.', lede: 'De gellak van Blanche is van HEYLOVE. Op de swatches van het merk staan ook kleuren die we niet hebben: onder elke foto staan de kleuren die je bij ons kunt kiezen.', has: 'Bij Blanche', credit: 'Foto’s: HEYLOVE', on: 'Bekijk op de echte swatch' },
  en: { eyebrow: 'Real swatches', title: 'How they *really* look.', lede: 'Blanche’s gel polish is HEYLOVE. The brand’s swatches also show colours we don’t carry: under each photo are the colours you can choose with us.', has: 'At Blanche', credit: 'Photos: HEYLOVE', on: 'See it on the real swatch' },
  ar: { eyebrow: 'عيّنات حقيقية', title: 'هكذا تبدو *فعلًا*.', lede: 'طلاء الجل في Blanche من HEYLOVE. تظهر في عيّنات العلامة ألوان لا نملكها أيضًا: تحت كل صورة الألوان التي يمكنكِ اختيارها عندنا.', has: 'لدى Blanche', credit: 'الصور: HEYLOVE', on: 'شاهديه على العيّنة الحقيقية' },
  fr: { eyebrow: 'Vrais nuanciers', title: 'Leur *vrai* rendu.', lede: 'Le vernis gel de Blanche est HEYLOVE. Les nuanciers de la marque montrent aussi des couleurs que nous n’avons pas : sous chaque photo, les couleurs que vous pouvez choisir chez nous.', has: 'Chez Blanche', credit: 'Photos : HEYLOVE', on: 'Voir sur le vrai nuancier' },
  de: { eyebrow: 'Echte Swatches', title: 'So sehen sie *wirklich* aus.', lede: 'Der Gellack von Blanche ist von HEYLOVE. Auf den Swatches der Marke sind auch Farben, die wir nicht haben: Unter jedem Foto stehen die Farben, die du bei uns wählen kannst.', has: 'Bei Blanche', credit: 'Fotos: HEYLOVE', on: 'Auf dem echten Swatch ansehen' },
  it: { eyebrow: 'Swatch reali', title: 'Come sono *davvero*.', lede: 'Lo smalto gel di Blanche è HEYLOVE. Gli swatch del marchio mostrano anche colori che non abbiamo: sotto ogni foto trovi i colori che puoi scegliere da noi.', has: 'Da Blanche', credit: 'Foto: HEYLOVE', on: 'Guardalo sullo swatch reale' },
};
const C = () => COPY[state.lang] ?? COPY.nl;
const accent = (s) => esc(s).replace(/\*([^*]+)\*([.,!?;:…’”»)،؟]*)/g, (m, word, after) => (after ? `<span class="nobr"><em>${word}</em>${after}</span>` : `<em>${word}</em>`));
const shadeOf = (id) => data.content.polish.find((p) => p.id === id);

/** The band of real swatches, for under the studio. */
export function swatchBand() {
  const figures = SWATCHES.map(([file, ids]) => {
    const names = ids.map(shadeOf).filter(Boolean);
    return `
          <figure class="swatch" data-colours="${ids.join(' ')}">
            <img src="${link(`img/swatch/${file}.webp`)}" alt="${esc(`HEYLOVE: ${names.map((s) => s.name).join(', ')}`)}" loading="lazy" decoding="async" />
            <figcaption><span class="swatch-has">${esc(C().has)}</span>${names.map((s) => `<button type="button" data-swatch-pick="${s.id}"><i style="background:${esc(s.hex)}" aria-hidden="true"></i>${esc(s.name)}</button>`).join('')}</figcaption>
          </figure>`;
  }).join('');
  return `
      <section class="band swatch-band" id="swatches">
        <div class="band-head">
          <p class="eyebrow">${esc(C().eyebrow)}</p>
          <h2 class="title">${accent(C().title)}</h2>
          <p class="lede">${esc(C().lede)}</p>
        </div>
        <div class="swatch-row" tabindex="0" aria-label="${esc(C().eyebrow)}">${figures}</div>
        <p class="fine swatch-credit">${esc(C().credit)}</p>
      </section>`;
}

/** Lights up the pictures a colour is on; gives the first of them (or null). */
export function markSwatches(root, id) {
  let first = null;
  for (const f of $$('.swatch', root)) {
    const on = f.dataset.colours.split(' ').includes(id);
    f.classList.toggle('is-on', on);
    for (const b of $$('[data-swatch-pick]', f)) b.setAttribute('aria-pressed', String(b.dataset.swatchPick === id));
    if (on && !first) first = f;
  }
  return first;
}

/** A colour's name under a picture picks it in the studio; a link next to the picked colour scrolls to its picture. */
let off = null;
export function mountSwatches(root, pick) {
  off?.abort();
  off = new AbortController();
  root.addEventListener('click', (e) => {
    const b = e.target.closest('[data-swatch-pick]');
    if (b) pick(b.dataset.swatchPick);
    const to = e.target.closest('[data-swatch-go]');
    if (to) {
      e.preventDefault();
      const f = $('.swatch.is-on', root);
      if (!f) return;
      f.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'nearest', inline: 'center' });
      $('#swatches', root)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  }, { signal: off.signal });
}

/** The link next to a picked colour, when it is on one of the pictures. */
export const swatchLink = (id) => (SWATCHES.some(([, ids]) => ids.includes(id)) ? `<a class="link swatch-go" href="#swatches" data-swatch-go>${esc(C().on)}</a>` : '');
