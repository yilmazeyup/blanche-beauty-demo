// Voorwaarden: the short terms a client agrees to online (go-live, 20 Dec 2026), in Dutch (binding) and English (the
// other languages show the English with a note that the Dutch is binding), like the privacy page. Only what the studio
// really does: booking at once, cancelling free of charge until the hours Huidly's setting says (Kliniek › Online boeken;
// /catalog "booking"), paying in the studio with no deposit (Hawin, 6 Dec 2026), the menu's prices, gift cards valid for
// two years, and for orders placed online the right of withdrawal (14 days, art. 6:230o BW) with the model form. Live
// values (the hours, the delivery fee, the level 3 range) come from the catalogue. While Huidly answers for the Blanche
// Club (club/program, 20 Dec 2026) the page also has its passes (ordered online, paid in the studio; withdrawal as for
// a service: 14 days from the order, what was used paid in proportion) and the Club's rules, with Huidly's own values.
import { program } from '../club.js';
import { $, S, byId, cancelRule, data, esc, link, money, onUpdate, state } from '../core.js';

const NL = (b, v) => `
  <h2 id="wie">Wie zijn wij</h2>
  <p>${esc(b.name)}, ${esc(b.address)} ${esc(b.city)}, in het pand van Pure Clinics. Telefoon en WhatsApp ${esc(b.phone)}, e-mail <a href="mailto:${esc(b.email)}">${esc(b.email)}</a>.${b.kvk ? ` KvK-nummer ${esc(b.kvk)}.` : ''}</p>
  <h2 id="afspraken">Afspraken</h2>
  <ul>
    <li>Je boekt online een vrije tijd. Je afspraak staat dan meteen vast en je krijgt een bevestiging per e-mail.</li>
    <li>${v.cancel.allowed ? `Annuleren is kosteloos tot ${v.cancel.hours} uur voor je afspraak, in Mijn Blanche. Daarna kan het niet meer online: bel of app de studio dan zo snel mogelijk.` : 'Annuleren gaat via de studio: bel of app ons zo snel mogelijk.'}</li>
    <li>Liever een andere tijd? Annuleer je afspraak en boek een nieuwe, of bel of app de studio.</li>
    <li>Je betaalt in de studio. Er is geen aanbetaling.</li>
    <li>De prijzen zijn die van het menu, inclusief btw.${v.level3 ? ` Bij nail art level 3 hangt de prijs af van je ontwerp: van ${v.level3.from} tot ${v.level3.to}.` : ''}</li>
  </ul>
  <h2 id="cadeaubonnen">Cadeaubonnen</h2>
  <ul>
    <li>Een cadeaubon van Blanche is twee jaar geldig vanaf de dag dat je hem koopt, voor elke behandeling in de studio.</li>
    <li>Haal je hem op in de studio, dan betaal je bij het ophalen.${v.fee ? ` Laat je hem bezorgen (${v.fee} verzendkosten), dan krijg je een betaalverzoek per e-mail; zodra je betaald hebt, gaat de bon op de post.` : ''}</li>
  </ul>
  <h2 id="herroepen">Online bestellen en herroepen</h2>
  <ul>
    <li>Je bestelling is geplaatst als je op “${S('orderWithDuty')}” klikt; je krijgt een bevestiging per e-mail.</li>
    <li>Bestel je online, dan mag je de koop binnen 14 dagen zonder opgave van reden ontbinden (herroepen). Die 14 dagen beginnen op de dag nadat je de cadeaubon hebt ontvangen: opgehaald of bezorgd.</li>
    <li>Staat je bestelling nog niet klaar, dan annuleer je hem zelf in Mijn Blanche. Anders laat je het ons weten per e-mail, bijvoorbeeld met het formulier hieronder.</li>
    <li>Heb je al betaald, dan krijg je binnen 14 dagen alles terug, ook de verzendkosten, op dezelfde manier als je betaalde. Een bon die je al hebt, breng je terug in de studio of stuur je terug.</li>
  </ul>
  <p class="note">Modelformulier voor herroeping. Aan: ${esc(b.name)}, ${esc(b.address)} ${esc(b.city)}, ${esc(b.email)}. Ik deel hierbij mee dat ik onze overeenkomst betreffende de verkoop van de volgende cadeaubon(nen) herroep: … Besteld op / ontvangen op: … Bestelnummer: … Naam: … Adres: … Datum: …</p>
  ${v.club ? CLUB_NL(v.club) : ''}
  <h2 id="vragen">Vragen of klachten</h2>
  <p>Laat het ons zo snel mogelijk weten, in de studio, per telefoon, WhatsApp of e-mail; dan zoeken we samen een oplossing. Hoe we met je gegevens omgaan, lees je in onze <a href="${link('privacy/')}">privacyverklaring</a>.</p>`;

/** Passes and the Club's rules, while Huidly has the Club. @param {{ program: any, passes: any[] }} c */
const CLUB_NL = (c) => `
  ${
    c.passes?.length
      ? `<h2 id="passen">Passen</h2>
  <ul>
    <li>Een pass bestel je hier online of in de studio. Online is het een bestelling met betaalverplichting: je betaalt in de studio, en je krijgt een bevestiging per e-mail.</li>
    <li>Zolang je pass niet betaald is, annuleer je hem zelf in Mijn Blanche.</li>
    <li>Een pass is ${esc(c.passes[0].validMonths ?? 24)} maanden geldig vanaf de dag dat je hem betaalt. Je gebruikt hem door hem te kiezen als je een afspraak boekt.</li>
    <li>Bestel je online, dan mag je de koop binnen 14 dagen na je bestelling herroepen. Heb je de pass in die tijd al gebruikt, dan betaal je alleen de behandelingen die je al hebt gehad, naar verhouding van de prijs van de pass.</li>
  </ul>`
      : ''
  }
  <h2 id="club">Blanche Club</h2>
  <ul>
    <li>Met een account bij Blanche ben je lid. Je spaart ${esc(c.program.pointsPerEuro)} punt per euro van elke afspraak die je in de studio betaalt; je punten verlopen niet.</li>
    <li>Een beloning kies je als je boekt; de punten gaan eraf als je afspraak betaald is. Per afspraak kies je één voordeel van de Club: een beloning, een aanbieding, een vriendencode of je pass.</li>
    <li>Met jouw vriendencode krijgt een nieuwe klant ${money(c.program.referral.off)} korting op haar eerste afspraak, en jij ${esc(c.program.referral.points)} punten zodra die betaald is.</li>
    ${c.program.cafe?.card ? `<li>Blanche Café: per koffie een stempel op je kaart; na ${esc(c.program.cafe.card - 1)} stempels krijg je ${esc(c.program.cafe.pct)}% korting op je volgende koffie.</li>` : ''}
  </ul>`;

const EN = (b, v) => `
  <h2 id="wie">Who we are</h2>
  <p>${esc(b.name)}, ${esc(b.address)} ${esc(b.city)}, in the Pure Clinics building. Phone and WhatsApp ${esc(b.phone)}, e-mail <a href="mailto:${esc(b.email)}">${esc(b.email)}</a>.${b.kvk ? ` Chamber of Commerce (KvK) number ${esc(b.kvk)}.` : ''}</p>
  <h2 id="afspraken">Appointments</h2>
  <ul>
    <li>You book a free time online. Your appointment is then confirmed at once and you get a confirmation by e-mail.</li>
    <li>${v.cancel.allowed ? `Cancelling is free of charge until ${v.cancel.hours} hours before your appointment, in My Blanche. After that it can no longer be done online: please call or message the studio as soon as you can.` : 'Cancelling goes through the studio: please call or message us as soon as you can.'}</li>
    <li>Rather another time? Cancel your appointment and book a new one, or call or message the studio.</li>
    <li>You pay in the studio. There is no deposit.</li>
    <li>Prices are those of the menu, VAT included.${v.level3 ? ` For nail art level 3 the price depends on your design: from ${v.level3.from} to ${v.level3.to}.` : ''}</li>
  </ul>
  <h2 id="cadeaubonnen">Gift cards</h2>
  <ul>
    <li>A Blanche gift card is valid for two years from the day you buy it, for any treatment in the studio.</li>
    <li>If you pick it up in the studio, you pay when you collect it.${v.fee ? ` If you have it delivered (${v.fee} shipping), you get a payment request by e-mail; once you have paid, the card is posted.` : ''}</li>
  </ul>
  <h2 id="herroepen">Ordering online and withdrawal</h2>
  <ul>
    <li>Your order is placed when you click “${S('orderWithDuty')}”; you get a confirmation by e-mail.</li>
    <li>When you order online, you may withdraw from the purchase within 14 days without giving a reason. The 14 days start on the day after you received the gift card: picked up or delivered.</li>
    <li>While your order is not ready yet, you cancel it yourself in My Blanche. Otherwise let us know by e-mail, for example with the form below.</li>
    <li>If you have paid already, you get everything back within 14 days, shipping included, the same way you paid. A card you already have, you bring back to the studio or send back.</li>
  </ul>
  <p class="note">Model withdrawal form. To: ${esc(b.name)}, ${esc(b.address)} ${esc(b.city)}, ${esc(b.email)}. I hereby give notice that I withdraw from our contract for the sale of the following gift card(s): … Ordered on / received on: … Order number: … Name: … Address: … Date: …</p>
  ${v.club ? CLUB_EN(v.club) : ''}
  <h2 id="vragen">Questions or complaints</h2>
  <p>Let us know as soon as you can, in the studio, by phone, WhatsApp or e-mail, and we will find a solution together. How we handle your details is in our <a href="${link('privacy/')}">privacy statement</a>.</p>`;

/** @param {{ program: any, passes: any[] }} c */
const CLUB_EN = (c) => `
  ${
    c.passes?.length
      ? `<h2 id="passen">Passes</h2>
  <ul>
    <li>You order a pass here online or in the studio. Online it is an order with an obligation to pay: you pay in the studio, and you get a confirmation by e-mail.</li>
    <li>While your pass is not paid, you cancel it yourself in My Blanche.</li>
    <li>A pass is valid for ${esc(c.passes[0].validMonths ?? 24)} months from the day you pay for it. You use it by choosing it when you book an appointment.</li>
    <li>When you order online, you may withdraw within 14 days of your order. If you have used the pass in that time, you only pay for the treatments you had, in proportion to the price of the pass.</li>
  </ul>`
      : ''
  }
  <h2 id="club">Blanche Club</h2>
  <ul>
    <li>With an account at Blanche you are a member. You earn ${esc(c.program.pointsPerEuro)} point per euro of every appointment you pay in the studio; your points do not expire.</li>
    <li>You choose a reward when you book; the points come off once your appointment is paid. One Club benefit per appointment: a reward, a deal, a friend code or your pass.</li>
    <li>With your friend code a new client gets ${money(c.program.referral.off)} off her first appointment, and you get ${esc(c.program.referral.points)} points once it is paid.</li>
    ${c.program.cafe?.card ? `<li>Blanche Café: a stamp on your card per coffee; after ${esc(c.program.cafe.card - 1)} stamps you get ${esc(c.program.cafe.pct)}% off your next coffee.</li>` : ''}
  </ul>`;

export function start() {
  const main = $('#main');
  /** The Club's program once Huidly answers (then the page draws again with passes and the Club). */
  let club = null;
  const draw = () => {
    const place = data.catalog.locations.find((l) => l.id === 'nijmegen') ?? data.catalog.locations[0];
    const b = { ...data.catalog.business, address: place?.address ?? '', city: place?.city ?? '' };
    const art3 = byId['biab-art-3'];
    const v = {
      cancel: cancelRule(),
      fee: data.catalog.delivery ? money(data.catalog.delivery.fee) : '',
      level3: art3?.priceTo ? { from: money(art3.priceFrom), to: money(art3.priceTo) } : null,
      club,
    };
    main.innerHTML = `
      <section class="page-head compact"><p class="eyebrow">${S('terms')}</p><h1 class="display">${S('termsTitle')}</h1></section>
      <section class="band prose">${state.lang === 'nl' ? NL(b, v) : `<p class="note">${S('privacyBinding')}</p>${EN(b, v)}`}</section>`;
    if (location.hash) document.getElementById(location.hash.slice(1))?.scrollIntoView();
  };
  onUpdate(draw);
  program().then((p) => {
    if (!p?.program) return;
    club = p;
    draw();
  });
}
