// Privacy: what the site keeps and why, in Dutch (binding) and English. Accounts, requests and orders are kept in Huidly,
// the studio's booking system; the site sets no cookies and uses no tracking. The paragraph on photos of her nails with
// a booking (8 Dec 2026) is in the visitor's own language (js/i18n.js photosPrivacyText).
import { $, S, data, esc, onUpdate, state } from '../core.js';

const NL = (b) => `
  <h2>Wie zijn wij</h2>
  <p>${esc(b.name)}, ${esc(b.address)}, ${esc(b.city)}. Telefoon ${esc(b.phone)}, e-mail <a href="mailto:${esc(b.email)}">${esc(b.email)}</a>.${b.kvk ? ` KvK-nummer ${esc(b.kvk)}.` : ''}</p>
  <h2>Wat we bewaren</h2>
  <p>Als je een account maakt, een afspraak aanvraagt of een cadeaubon bestelt: je naam, e-mailadres en (als je het geeft) je telefoonnummer, je aanvragen en afspraken met de notitie die je meestuurt, en je bestellingen met het afleveradres. Meer vragen we niet.</p>
  <h2>Waarom</h2>
  <p>Om je aanvraag te bevestigen of te verzetten, je bestelling klaar te zetten of te versturen, en je daarover te mailen. Dat is nodig om de afspraak of de koop met je uit te voeren. We sturen geen nieuwsbrief zonder dat je daar zelf om vraagt.</p>
  <h2>Waar</h2>
  <p>Je gegevens staan in Huidly, het programma waarin de studio werkt (huidly.com). Huidly bewaart ze in Europa (Ierland); je aanvragen worden verwerkt via Microsoft Azure in de Verenigde Staten. Inloggen gaat met een code per e-mail; we bewaren geen wachtwoorden.</p>
  <h2>Hoe lang</h2>
  <p>Zolang je account bestaat. In Mijn Blanche kun je je account zelf verwijderen; afspraken en bestellingen die al bevestigd zijn, bewaart de studio zolang de wet dat vraagt (voor de boekhouding zeven jaar).</p>
  <h2>Foto’s bij je afspraak</h2>
  <p>${S('photosPrivacyText')}</p>
  <h2>Camera</h2>
  <p>Bij “Live op je hand” gebruikt de site je camera alleen als je hem zelf aanzet. Je hand wordt op je eigen toestel herkend (met MediaPipe van Google, dat via deze site zelf wordt geladen); het camerabeeld wordt niet opgeslagen en gaat nergens heen, ook niet naar Blanche, Huidly of Google. Een foto die je maakt, blijft op je toestel en wordt alleen bewaard als je dat zelf doet. Ook de omtrek van je nagels wordt op je toestel bepaald, door een klein model: NailNet, voor Blanche getraind op foto’s met een open licentie (<a href="../vendor/nails/CREDITS.md">de bronnen</a>).</p>
  <h2>Cookies</h2>
  <p>Deze site zet geen cookies en volgt je niet. In je browser bewaren we alleen je taal, je login en de looks die je hebt bewaard.</p>
  <h2>Je rechten</h2>
  <p>Je mag je gegevens inzien, laten verbeteren of laten verwijderen, en je kunt bezwaar maken. Mail ons daarvoor. Ben je het niet met ons eens, dan kun je een klacht indienen bij de Autoriteit Persoonsgegevens.</p>`;

const EN = (b) => `
  <h2>Who we are</h2>
  <p>${esc(b.name)}, ${esc(b.address)}, ${esc(b.city)}. Phone ${esc(b.phone)}, e-mail <a href="mailto:${esc(b.email)}">${esc(b.email)}</a>.${b.kvk ? ` Chamber of Commerce (KvK) number ${esc(b.kvk)}.` : ''}</p>
  <h2>What we keep</h2>
  <p>When you make an account, ask for an appointment or order a gift card: your name, e-mail address and (if you give it) phone number, your requests and appointments with the note you add, and your orders with the delivery address. Nothing more.</p>
  <h2>Why</h2>
  <p>To confirm or move your request, to prepare or send your order, and to e-mail you about it: that is what carrying out the appointment or purchase takes. No newsletter unless you ask for one.</p>
  <h2>Where</h2>
  <p>Your details are kept in Huidly, the program the studio works in (huidly.com), which stores them in Europe (Ireland); your requests are processed through Microsoft Azure in the United States. You sign in with a code by e-mail; no passwords are kept.</p>
  <h2>How long</h2>
  <p>As long as your account exists. You can delete it yourself in My Blanche; appointments and orders already confirmed are kept as long as the law requires (seven years for the books).</p>
  <h2>${S('photosPrivacyTitle')}</h2>
  <p>${S('photosPrivacyText')}</p>
  <h2>Camera</h2>
  <p>“Live on your hand” only uses your camera when you switch it on yourself. Your hand is recognised on your own device (with Google’s MediaPipe, served by this site itself); the camera image is not stored and goes nowhere, not to Blanche, Huidly or Google. A photo you take stays on your device until you save it yourself. The outline of your nails is found on your device too, by a small model: NailNet, trained for Blanche on openly licensed photos (<a href="../vendor/nails/CREDITS.md">the sources</a>).</p>
  <h2>Cookies</h2>
  <p>This site sets no cookies and does not track you. Your browser only keeps your language, your sign-in and the looks you saved.</p>
  <h2>Your rights</h2>
  <p>You may see, correct or delete your details and object to their use: e-mail us. If you disagree with us, you can complain to the Dutch Data Protection Authority (Autoriteit Persoonsgegevens).</p>`;

export function start() {
  const main = $('#main');
  onUpdate(() => {
    const place = data.catalog.locations.find((l) => l.id === 'nijmegen');
    const b = { ...data.catalog.business, address: place?.address ?? '', city: place?.city ?? '' };
    main.innerHTML = `
      <section class="page-head compact"><p class="eyebrow">${S('privacy')}</p><h1 class="display">${S('privacyTitle')}</h1></section>
      <section class="band prose">${state.lang === 'nl' ? NL(b) : `<p class="note">${S('privacyBinding')}</p>${EN(b)}`}</section>`;
  });
}
