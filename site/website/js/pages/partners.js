// Samenwerken & pers: for creators, brands, local businesses and the press (Hawin, 2 Dec 2026: collaborations and
// sponsorships are under way). After the research in blanche-research-2026-12 (nl-practical.md, section 9, and the
// Reclamecode Social Media & Influencer Marketing of 1 July 2026): who Blanche is, who it works with, what it offers,
// its ground rules, press facts and how to propose something. Only real, checked facts: no audience numbers until the
// studio gives them. Since the go-live (20 Dec 2026) the app is named only once the site leads to it (core.js APP_OPEN),
// and "a personal discount code" is not offered until Huidly can make such codes. The page's own texts are here, per
// language; the shared ones come from js/i18n.js.
import { $, APP_OPEN, LOCALE, S, data, esc, img, link, onUpdate, reveal, state } from '../core.js';
import { arrow } from '../shell.js';

const COPY = {
  nl: {
    title: 'Samenwerken met *Blanche*.',
    lede: 'Nagels, wimpers en brows aan de Sint Annastraat in Nijmegen, door Hawin en Kinga. We werken graag samen met creators, merken en ondernemers uit Nijmegen en omgeving die net als wij houden van verzorgd en eerlijk resultaat.',
    propose: 'Stuur je voorstel',
    pressLink: 'Persfeiten',
    aboutTitle: 'Over *Blanche*.',
    about: 'Blanche is de studio van Hawin, midden in Nijmegen, in het pand van Pure Clinics. Hier draait alles om verzorgde nagels, wimpers en brows: BIAB, Korean lash lift en brow lamination. Rustig, precies en met de prijs vooraf.',
    aboutApp: 'De website en de eigen app van Blanche zijn er in zes talen.',
    aboutSite: 'De website van Blanche is er in zes talen.',
    withTitle: 'Met wie we *samenwerken*.',
    with: [
      ['Creators', 'Beauty-, lifestyle- en studentencreators uit Nijmegen en omgeving. Kleine accounts zijn ook welkom.'],
      ['Merken', 'Producten voor nagels, wimpers, brows en verzorging die passen bij onze kwaliteitseisen.'],
      ['Ondernemers en events', 'Fotografen, kappers, bruidsmode, studentenverenigingen en evenementen in de stad.'],
      ['Sponsoring', 'Goede doelen, sportclubs en gala’s in Nijmegen, in natura: behandelingen en cadeaubonnen.'],
    ],
    offerTitle: 'Wat we *bieden*.',
    offer: ['Een behandeling in ruil voor content, altijd zichtbaar vermeld', 'Betaalde opdrachten', 'Cadeaubonnen voor events en winacties', 'Een expert voor interviews en quotes'],
    rulesTitle: 'Onze *spelregels*.',
    rules: [
      ['Reclame is herkenbaar', 'Bovenaan je post of in de eerste woorden van je video: “Reclame” of “Betaald partnerschap met @blanche.nl”. Kreeg je een gratis behandeling? Schrijf “Gekregen van @blanche.nl”.'],
      ['Echte resultaten', 'Geen filters of bewerking op nagels, wimpers of brows.'],
      ['Toestemming', 'Foto’s van klanten alleen met hun toestemming.'],
      ['We kijken mee', 'We bekijken de posts en vragen je zo nodig er een aan te passen.'],
    ],
    pressTitle: 'Persfeiten',
    labels: ['Naam', 'Wat', 'Waar', 'Team', 'Reviews', 'Online', 'KvK', 'Instagram'],
    what: 'Nagels, wimpers en brows: BIAB, Korean lash lift, brow lamination',
    where: '{a}, in het pand van Pure Clinics',
    team: 'Hawin (eigenaar) en Kinga (nagels)',
    reviews: '{s} uit {n} reviews op Salonized',
    online: 'Eigen website, in zes talen',
    onlineApp: 'Eigen website en app, in zes talen',
    contactTitle: 'Stuur je *voorstel*.',
    contact: 'Mail ons met je naam en kanaal, je publiek, je idee, de periode die je in gedachten hebt en eventueel je budget.',
    privacy: 'We gebruiken je gegevens alleen om je voorstel te beoordelen. Lees onze {p}.',
    privacyWord: 'privacyverklaring',
    subject: 'Samenwerking met Blanche',
  },
  en: {
    title: 'Working with *Blanche*.',
    lede: 'Nails, lashes and brows on the Sint Annastraat in Nijmegen, by Hawin and Kinga. We like working with creators, brands and businesses from Nijmegen and around who, like us, care about polished, honest results.',
    propose: 'Send your proposal',
    pressLink: 'Press facts',
    aboutTitle: 'About *Blanche*.',
    about: 'Blanche is Hawin’s studio in the heart of Nijmegen, inside Pure Clinics. It is all about polished nails, lashes and brows: BIAB, Korean lash lift and brow lamination. Calm, precise, and with the price up front.',
    aboutApp: 'Blanche’s website and its own app come in six languages.',
    aboutSite: 'Blanche’s website comes in six languages.',
    withTitle: 'Who we *work with*.',
    with: [
      ['Creators', 'Beauty, lifestyle and student creators from Nijmegen and around. Small accounts are welcome too.'],
      ['Brands', 'Products for nails, lashes, brows and care that meet our standards.'],
      ['Businesses and events', 'Photographers, hairdressers, bridal shops, student associations and events in the city.'],
      ['Sponsoring', 'Charities, sports clubs and galas in Nijmegen, in kind: treatments and gift cards.'],
    ],
    offerTitle: 'What we *offer*.',
    offer: ['A treatment in exchange for content, always clearly disclosed', 'Paid assignments', 'Gift cards for events and giveaways', 'An expert for interviews and quotes'],
    rulesTitle: 'Our *ground rules*.',
    rules: [
      ['Advertising is recognisable', 'At the top of your post or in the first words of your video: “Ad” or “Paid partnership with @blanche.nl”. Got a free treatment? Write “Gifted by @blanche.nl”.'],
      ['Real results', 'No filters or editing on nails, lashes or brows.'],
      ['Consent', 'Photos of clients only with their consent.'],
      ['We keep an eye on it', 'We look at the posts and may ask you to adjust one.'],
    ],
    pressTitle: 'Press facts',
    labels: ['Name', 'What', 'Where', 'Team', 'Reviews', 'Online', 'KvK', 'Instagram'],
    what: 'Nails, lashes and brows: BIAB, Korean lash lift, brow lamination',
    where: '{a}, inside Pure Clinics',
    team: 'Hawin (owner) and Kinga (nails)',
    reviews: '{s} from {n} reviews on Salonized',
    online: 'Own website, in six languages',
    onlineApp: 'Own website and app, in six languages',
    contactTitle: 'Send your *proposal*.',
    contact: 'E-mail us your name and channel, your audience, your idea, the period you have in mind and, if you have one, your budget.',
    privacy: 'We only use your details to consider your proposal. Read our {p}.',
    privacyWord: 'privacy statement',
    subject: 'Collaboration with Blanche',
  },
  ar: {
    title: 'التعاون مع *Blanche*.',
    lede: 'أظافر ورموش وحواجب في شارع Sint Annastraat في Nijmegen، على يد Hawin وKinga. نحب التعاون مع صنّاع المحتوى والعلامات التجارية وأصحاب الأعمال في Nijmegen وما حولها ممن يهتمون مثلنا بنتيجة أنيقة وصادقة.',
    propose: 'أرسلوا اقتراحكم',
    pressLink: 'معلومات للصحافة',
    aboutTitle: 'عن *Blanche*.',
    about: 'Blanche هو استوديو Hawin في قلب Nijmegen، داخل مبنى Pure Clinics. كل شيء هنا يدور حول أظافر ورموش وحواجب معتنى بها: BIAB وKorean lash lift وbrow lamination. بهدوء ودقة، والسعر واضح مسبقًا.',
    aboutApp: 'موقع Blanche وتطبيقها متاحان بست لغات.',
    aboutSite: 'موقع Blanche متاح بست لغات.',
    withTitle: 'مع من *نتعاون*.',
    with: [
      ['صنّاع المحتوى', 'صنّاع محتوى الجمال وأسلوب الحياة والطلاب في Nijmegen وما حولها. الحسابات الصغيرة مرحّب بها أيضًا.'],
      ['العلامات التجارية', 'منتجات للأظافر والرموش والحواجب والعناية تتوافق مع معاييرنا للجودة.'],
      ['أصحاب الأعمال والفعاليات', 'مصوّرون وصالونات شعر ومتاجر فساتين الزفاف وجمعيات طلابية وفعاليات في المدينة.'],
      ['الرعاية', 'جمعيات خيرية ونوادٍ رياضية وحفلات في Nijmegen، عينيًا: جلسات وبطاقات هدايا.'],
    ],
    offerTitle: 'ما *نقدّمه*.',
    offer: ['جلسة مقابل محتوى، مع الإفصاح الواضح دائمًا', 'مهام مدفوعة', 'بطاقات هدايا للفعاليات والمسابقات', 'خبيرة للمقابلات والتصريحات'],
    rulesTitle: '*قواعدنا*.',
    rules: [
      ['الإعلان واضح', 'في أعلى المنشور أو في الكلمات الأولى من الفيديو: «إعلان» أو «شراكة مدفوعة مع ‎@blanche.nl». حصلتم على جلسة مجانية؟ اكتبوا «هدية من ‎@blanche.nl».'],
      ['نتائج حقيقية', 'بلا فلاتر أو تعديل على الأظافر أو الرموش أو الحواجب.'],
      ['الموافقة', 'صور العملاء فقط بموافقتهم.'],
      ['نتابع معكم', 'نطّلع على المنشورات وقد نطلب تعديل أحدها.'],
    ],
    pressTitle: 'معلومات للصحافة',
    labels: ['الاسم', 'ماذا', 'أين', 'الفريق', 'التقييمات', 'على الإنترنت', 'KvK', 'Instagram'],
    what: 'أظافر ورموش وحواجب: BIAB وKorean lash lift وbrow lamination',
    where: '{a}، داخل مبنى Pure Clinics',
    team: 'Hawin (المالكة) وKinga (الأظافر)',
    reviews: '{s} من {n} تقييمًا على Salonized',
    online: 'موقع خاص، بست لغات',
    onlineApp: 'موقع وتطبيق خاصّان، بست لغات',
    contactTitle: 'أرسلوا *اقتراحكم*.',
    contact: 'راسلونا بالبريد الإلكتروني مع الاسم والقناة والجمهور والفكرة والفترة التي تفكّرون فيها، والميزانية إن وُجدت.',
    privacy: 'نستخدم بياناتكم فقط لدراسة اقتراحكم. اقرؤوا {p}.',
    privacyWord: 'بيان الخصوصية',
    subject: 'تعاون مع Blanche',
  },
  fr: {
    title: 'Collaborer avec *Blanche*.',
    lede: 'Ongles, cils et sourcils sur la Sint Annastraat à Nijmegen, par Hawin et Kinga. Nous aimons collaborer avec des créateurs, des marques et des entrepreneurs de Nijmegen et des environs qui, comme nous, aiment un résultat soigné et honnête.',
    propose: 'Envoyer votre proposition',
    pressLink: 'Infos presse',
    aboutTitle: 'À propos de *Blanche*.',
    about: 'Blanche est le studio de Hawin, au cœur de Nijmegen, dans les locaux de Pure Clinics. Tout tourne autour d’ongles, de cils et de sourcils soignés : BIAB, Korean lash lift et brow lamination. Au calme, avec précision, et le prix annoncé d’avance.',
    aboutApp: 'Le site et l’application de Blanche existent en six langues.',
    aboutSite: 'Le site de Blanche existe en six langues.',
    withTitle: 'Avec qui nous *collaborons*.',
    with: [
      ['Créateurs', 'Créateurs beauté, lifestyle et étudiants de Nijmegen et des environs. Les petits comptes sont aussi les bienvenus.'],
      ['Marques', 'Des produits pour les ongles, les cils, les sourcils et les soins qui répondent à nos exigences.'],
      ['Entrepreneurs et événements', 'Photographes, coiffeurs, boutiques de mariage, associations étudiantes et événements en ville.'],
      ['Sponsoring', 'Associations, clubs de sport et galas à Nijmegen, en nature : soins et cartes cadeaux.'],
    ],
    offerTitle: 'Ce que nous *offrons*.',
    offer: ['Un soin en échange de contenu, toujours clairement signalé', 'Des missions rémunérées', 'Des cartes cadeaux pour vos événements et concours', 'Une experte pour interviews et citations'],
    rulesTitle: 'Nos *règles*.',
    rules: [
      ['La publicité se voit', 'En haut de la publication ou dans les premiers mots de la vidéo : « Publicité » ou « Partenariat rémunéré avec @blanche.nl ». Un soin offert ? Écrivez « Offert par @blanche.nl ».'],
      ['De vrais résultats', 'Aucun filtre ni retouche sur les ongles, les cils ou les sourcils.'],
      ['Consentement', 'Des photos de clientes uniquement avec leur accord.'],
      ['Nous suivons', 'Nous regardons les publications et pouvons demander d’en modifier une.'],
    ],
    pressTitle: 'Infos presse',
    labels: ['Nom', 'Quoi', 'Où', 'Équipe', 'Avis', 'En ligne', 'KvK', 'Instagram'],
    what: 'Ongles, cils et sourcils : BIAB, Korean lash lift, brow lamination',
    where: '{a}, dans les locaux de Pure Clinics',
    team: 'Hawin (propriétaire) et Kinga (ongles)',
    reviews: '{s} · {n} avis sur Salonized',
    online: 'Site propre, en six langues',
    onlineApp: 'Site et application propres, en six langues',
    contactTitle: 'Envoyez votre *proposition*.',
    contact: 'Écrivez-nous avec votre nom et votre canal, votre audience, votre idée, la période envisagée et, le cas échéant, votre budget.',
    privacy: 'Nous utilisons vos données uniquement pour étudier votre proposition. Lisez notre {p}.',
    privacyWord: 'déclaration de confidentialité',
    subject: 'Collaboration avec Blanche',
  },
  de: {
    title: 'Mit *Blanche* zusammenarbeiten.',
    lede: 'Nägel, Wimpern und Brauen in der Sint Annastraat in Nijmegen, von Hawin und Kinga. Wir arbeiten gern mit Creators, Marken und Unternehmen aus Nijmegen und Umgebung, denen ein gepflegtes, ehrliches Ergebnis genauso wichtig ist wie uns.',
    propose: 'Vorschlag senden',
    pressLink: 'Pressefakten',
    aboutTitle: 'Über *Blanche*.',
    about: 'Blanche ist Hawins Studio mitten in Nijmegen, im Haus von Pure Clinics. Hier dreht sich alles um gepflegte Nägel, Wimpern und Brauen: BIAB, Korean lash lift und Brow Lamination. Ruhig, präzise und mit dem Preis vorab.',
    aboutApp: 'Website und App von Blanche gibt es in sechs Sprachen.',
    aboutSite: 'Die Website von Blanche gibt es in sechs Sprachen.',
    withTitle: 'Mit wem wir *zusammenarbeiten*.',
    with: [
      ['Creators', 'Beauty-, Lifestyle- und Studierenden-Creators aus Nijmegen und Umgebung. Auch kleine Accounts sind willkommen.'],
      ['Marken', 'Produkte für Nägel, Wimpern, Brauen und Pflege, die zu unseren Qualitätsansprüchen passen.'],
      ['Unternehmen und Events', 'Fotografen, Friseure, Brautmode, Studierendenvereine und Events in der Stadt.'],
      ['Sponsoring', 'Gemeinnützige Vereine, Sportclubs und Galas in Nijmegen, als Sachleistung: Behandlungen und Gutscheine.'],
    ],
    offerTitle: 'Was wir *bieten*.',
    offer: ['Eine Behandlung gegen Content, immer klar gekennzeichnet', 'Bezahlte Aufträge', 'Gutscheine für Events und Gewinnspiele', 'Eine Expertin für Interviews und Zitate'],
    rulesTitle: 'Unsere *Spielregeln*.',
    rules: [
      ['Werbung ist erkennbar', 'Oben im Post oder in den ersten Worten des Videos: „Werbung“ oder „Bezahlte Partnerschaft mit @blanche.nl“. Gratis-Behandlung bekommen? Schreib „Geschenkt von @blanche.nl“.'],
      ['Echte Ergebnisse', 'Keine Filter oder Bearbeitung an Nägeln, Wimpern oder Brauen.'],
      ['Einwilligung', 'Fotos von Kundinnen nur mit deren Einwilligung.'],
      ['Wir schauen mit', 'Wir sehen uns die Posts an und bitten dich bei Bedarf, einen anzupassen.'],
    ],
    pressTitle: 'Pressefakten',
    labels: ['Name', 'Was', 'Wo', 'Team', 'Bewertungen', 'Online', 'KvK', 'Instagram'],
    what: 'Nägel, Wimpern und Brauen: BIAB, Korean lash lift, Brow Lamination',
    where: '{a}, im Haus von Pure Clinics',
    team: 'Hawin (Inhaberin) und Kinga (Nägel)',
    reviews: '{s} aus {n} Bewertungen auf Salonized',
    online: 'Eigene Website, in sechs Sprachen',
    onlineApp: 'Eigene Website und App, in sechs Sprachen',
    contactTitle: 'Schick uns deinen *Vorschlag*.',
    contact: 'Schreib uns mit deinem Namen und Kanal, deinem Publikum, deiner Idee, dem gewünschten Zeitraum und, falls vorhanden, deinem Budget.',
    privacy: 'Wir nutzen deine Daten nur, um deinen Vorschlag zu prüfen. Lies unsere {p}.',
    privacyWord: 'Datenschutzerklärung',
    subject: 'Zusammenarbeit mit Blanche',
  },
  it: {
    title: 'Collaborare con *Blanche*.',
    lede: 'Unghie, ciglia e sopracciglia sulla Sint Annastraat a Nijmegen, di Hawin e Kinga. Ci piace collaborare con creator, brand e imprese di Nijmegen e dintorni che, come noi, amano un risultato curato e onesto.',
    propose: 'Invia la tua proposta',
    pressLink: 'Info stampa',
    aboutTitle: 'Chi è *Blanche*.',
    about: 'Blanche è lo studio di Hawin nel cuore di Nijmegen, nella sede di Pure Clinics. Qui tutto ruota attorno a unghie, ciglia e sopracciglia curate: BIAB, Korean lash lift e brow lamination. Con calma, con precisione e con il prezzo chiaro fin dall’inizio.',
    aboutApp: 'Il sito e l’app di Blanche sono disponibili in sei lingue.',
    aboutSite: 'Il sito di Blanche è disponibile in sei lingue.',
    withTitle: 'Con chi *collaboriamo*.',
    with: [
      ['Creator', 'Creator di beauty, lifestyle e studenti di Nijmegen e dintorni. Anche i profili piccoli sono i benvenuti.'],
      ['Brand', 'Prodotti per unghie, ciglia, sopracciglia e cura in linea con i nostri standard.'],
      ['Imprese ed eventi', 'Fotografi, parrucchieri, atelier da sposa, associazioni studentesche ed eventi in città.'],
      ['Sponsorizzazioni', 'Associazioni benefiche, club sportivi e gala a Nijmegen, in natura: trattamenti e buoni regalo.'],
    ],
    offerTitle: 'Cosa *offriamo*.',
    offer: ['Un trattamento in cambio di contenuti, sempre dichiarato chiaramente', 'Incarichi retribuiti', 'Buoni regalo per eventi e concorsi', 'Un’esperta per interviste e citazioni'],
    rulesTitle: 'Le nostre *regole*.',
    rules: [
      ['La pubblicità si riconosce', 'In cima al post o nelle prime parole del video: «Pubblicità» o «Partnership retribuita con @blanche.nl». Trattamento in regalo? Scrivi «Regalato da @blanche.nl».'],
      ['Risultati veri', 'Nessun filtro o ritocco su unghie, ciglia o sopracciglia.'],
      ['Consenso', 'Foto delle clienti solo con il loro consenso.'],
      ['Seguiamo i contenuti', 'Guardiamo i post e possiamo chiederti di modificarne uno.'],
    ],
    pressTitle: 'Info stampa',
    labels: ['Nome', 'Cosa', 'Dove', 'Team', 'Recensioni', 'Online', 'KvK', 'Instagram'],
    what: 'Unghie, ciglia e sopracciglia: BIAB, Korean lash lift, brow lamination',
    where: '{a}, nella sede di Pure Clinics',
    team: 'Hawin (titolare) e Kinga (unghie)',
    reviews: '{s} · {n} recensioni su Salonized',
    online: 'Sito proprio, in sei lingue',
    onlineApp: 'Sito e app propri, in sei lingue',
    contactTitle: 'Invia la tua *proposta*.',
    contact: 'Scrivici con il tuo nome e canale, il tuo pubblico, la tua idea, il periodo che hai in mente e, se c’è, il budget.',
    privacy: 'Usiamo i tuoi dati solo per valutare la tua proposta. Leggi la nostra {p}.',
    privacyWord: 'informativa sulla privacy',
    subject: 'Collaborazione con Blanche',
  },
};

const C = () => COPY[state.lang] ?? COPY.nl;
/** *word* becomes the serif accent, as in the shared texts. */
const accent = (s) => esc(s).replace(/\*([^*]+)\*/g, '<em>$1</em>');
const fill = (s, vars) => s.replace(/\{(\w+)\}/g, (m, k) => (k in vars ? vars[k] : m));

function page() {
  const c = C();
  const business = data.catalog.business ?? {};
  const place = data.catalog.locations[0];
  const r = data.content.reviews;
  const studio = data.content.studio;
  const mail = business.email ? `mailto:${business.email}?subject=${encodeURIComponent(c.subject)}` : '';
  const score = r ? new Intl.NumberFormat(LOCALE[state.lang], { minimumFractionDigits: 1, maximumFractionDigits: 1 }).format(r.score) : '';
  const facts = [
    'Blanche',
    esc(c.what),
    esc(fill(c.where, { a: `${place?.address ?? ''} ${place?.city ?? ''}` })),
    esc(c.team),
    r ? `<a class="link" href="${esc(r.url)}" rel="noopener">${esc(fill(c.reviews, { s: score, n: r.count }))}</a>` : '',
    esc(APP_OPEN ? c.onlineApp : c.online),
    esc(business.kvk ?? ''),
    `<a class="link" href="https://www.instagram.com/${esc(studio.instagram)}/" rel="noopener">@${esc(studio.instagram)}</a>`,
  ];
  return `
    <section class="page-head">
      <p class="eyebrow">${S('partnersEyebrow')}</p>
      <h1 class="display">${accent(c.title)}</h1>
      <p class="lede">${esc(c.lede)}</p>
      <div class="actions">
        ${mail ? `<a class="btn btn-ink" href="${esc(mail)}">${esc(c.propose)}</a>` : ''}
        <a class="btn btn-line" href="#pers">${esc(c.pressLink)}</a>
      </div>
    </section>
    <section class="band two-col">
      <figure class="partners-photo" data-reveal><img src="${img('nails-sparkle')}" alt="" loading="lazy" /></figure>
      <div data-reveal>
        <p class="eyebrow">Blanche</p>
        <h2 class="title">${accent(c.aboutTitle)}</h2>
        <p class="lede">${esc(`${c.about} ${APP_OPEN ? c.aboutApp : c.aboutSite}`)}</p>
      </div>
    </section>
    <section class="band">
      <div class="band-head" data-reveal><h2 class="title">${accent(c.withTitle)}</h2></div>
      <div class="cols4" data-reveal>${c.with.map(([h, p]) => `<div><h3>${esc(h)}</h3><p>${esc(p)}</p></div>`).join('')}</div>
    </section>
    <section class="band two-col">
      <div data-reveal>
        <h2 class="title">${accent(c.offerTitle)}</h2>
        <ul class="ticks">${c.offer.map((o) => `<li>${esc(o)}</li>`).join('')}</ul>
      </div>
      <div data-reveal>
        <h2 class="title">${accent(c.rulesTitle)}</h2>
        <ul class="rules">${c.rules.map(([h, p]) => `<li><b>${esc(h)}</b>${esc(p)}</li>`).join('')}</ul>
      </div>
    </section>
    <section class="band" id="pers">
      <div class="band-head" data-reveal><p class="eyebrow">${esc(c.pressTitle)}</p><h2 class="title"><em>Blanche</em>.</h2></div>
      <dl class="press-facts" data-reveal>${c.labels.map((l, i) => (facts[i] ? `<div><dt>${esc(l)}</dt><dd>${facts[i]}</dd></div>` : '')).join('')}</dl>
    </section>
    <section class="band">
      <div class="partners-contact" data-reveal>
        <div>
          <h2 class="title">${accent(c.contactTitle)}</h2>
          <p class="lede">${esc(c.contact)}</p>
          <p class="fine">${fill(esc(c.privacy), { p: `<a class="link" href="${link('privacy/')}">${esc(c.privacyWord)}</a>` })}</p>
        </div>
        ${mail ? `<div class="partners-mail"><a class="btn btn-ink" href="${esc(mail)}">${esc(c.propose)} ${arrow}</a><a class="link" href="${esc(mail)}">${esc(business.email)}</a></div>` : ''}
      </div>
    </section>`;
}

export function start() {
  const main = $('#main');
  onUpdate(() => {
    main.innerHTML = page();
    reveal(main);
    document.title = `${S('partnersEyebrow')} · Blanche`;
  });
}
