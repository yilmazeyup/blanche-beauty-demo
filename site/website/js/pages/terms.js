// Voorwaarden: the short terms a client agrees to online (go-live, 20 Dec 2026), in Dutch (binding) and English (the
// other languages show the English with a note that the Dutch is binding), like the privacy page. Only what the studio
// really does: booking at once, cancelling free of charge until the hours Huidly's setting says (Kliniek › Online boeken;
// /catalog "booking"), paying in the studio with no deposit (Hawin, 6 Dec 2026), the menu's prices, gift cards valid for
// two years, and for orders placed online the right of withdrawal (14 days, art. 6:230o BW) with the model form. Live
// values (the hours, the delivery fee, the level 3 range) come from the catalogue. While Huidly answers for the Blanche
// Club (club/program, 20 Dec 2026) the page also has its passes (ordered online, paid online or in the studio; withdrawal
// as for a service: 14 days from the order, what was used paid in proportion) and the Club's rules, with Huidly's own
// values. Since 26 Dec 2026, and only while the studio has it on (`offer`, club.js): paying online through Stripe, and
// the subscriptions (#abonnementen: how often, collecting, what stays good, stopping, a payment that fails, withdrawal),
// with the studio's own rules from Huidly. The 14 days to pay after a failed collection and the mail three days before
// one are Huidly's (api/src/lib/subflow.js, GRACE_DAYS and NOTICE_DAYS): change them there and here together.
import { offerNow, program } from '../club.js';
import { $, S, byId, cancelRule, data, esc, link, money, onUpdate, state } from '../core.js';

const NL = (b, v) => `
  <h2 id="wie">Wie zijn wij</h2>
  <p>${esc(b.name)}, ${esc(b.address)} ${esc(b.city)}, in het pand van Pure Clinics. Telefoon en WhatsApp ${esc(b.phone)}, e-mail <a href="mailto:${esc(b.email)}">${esc(b.email)}</a>.${b.kvk ? ` KvK-nummer ${esc(b.kvk)}.` : ''}</p>
  <h2 id="afspraken">Afspraken</h2>
  <ul>
    <li>Je boekt online een vrije tijd. Je afspraak staat dan meteen vast en je krijgt een bevestiging per e-mail.</li>
    <li>${v.cancel.allowed ? `Annuleren is kosteloos tot ${v.cancel.hours} uur voor je afspraak, in Mijn Blanche. Daarna kan het niet meer online: bel of app de studio dan zo snel mogelijk.` : 'Annuleren gaat via de studio: bel of app ons zo snel mogelijk.'}</li>
    <li>Liever een andere tijd? Annuleer je afspraak en boek een nieuwe, of bel of app de studio.</li>
    <li>Je afspraak betaal je in de studio. Er is geen aanbetaling.</li>
    <li>De prijzen zijn die van het menu, inclusief btw.${v.level3 ? ` Bij nail art level 3 hangt de prijs af van je ontwerp: van ${v.level3.from} tot ${v.level3.to}.` : ''}</li>
  </ul>
  <h2 id="cadeaubonnen">Cadeaubonnen</h2>
  <ul>
    <li>Een cadeaubon van Blanche is twee jaar geldig vanaf de dag dat je hem koopt, voor elke behandeling in de studio.</li>
    <li>Haal je hem op in de studio, dan betaal je bij het ophalen.${v.fee ? ` Laat je hem bezorgen (${v.fee} verzendkosten), dan krijg je een betaalverzoek per e-mail; zodra je betaald hebt, gaat de bon op de post.` : ''}</li>
    ${v.offer.online ? '<li>Je kunt ook meteen online betalen, via Stripe, bijvoorbeeld met iDEAL | Wero of een kaart. Dan krijg je de code van je bon direct per e-mail; de bon zelf haal je op of sturen we op.</li>' : ''}
  </ul>
  <h2 id="herroepen">Online bestellen en herroepen</h2>
  <ul>
    <li>Je bestelling is geplaatst als je op “${S('orderWithDuty')}”${v.offer.online ? ` of “${S('payNow')}”` : ''} klikt; je krijgt een bevestiging per e-mail.</li>
    ${v.offer.online ? '<li>Kies je voor online betalen en rond je de betaling niet binnen 24 uur af, dan vervalt je bestelling vanzelf.</li>' : ''}
    <li>Bestel je online, dan mag je de koop binnen 14 dagen zonder opgave van reden ontbinden (herroepen). Die 14 dagen beginnen op de dag nadat je de cadeaubon hebt ontvangen: opgehaald of bezorgd.</li>
    <li>Staat je bestelling nog niet klaar, dan annuleer je hem zelf in Mijn Blanche. Anders laat je het ons weten per e-mail, bijvoorbeeld met het formulier hieronder.</li>
    ${v.offer.online ? `<li>Heb je online betaald en heb je de bon nog niet gebruikt, dan herroep je de koop zelf in Mijn Blanche, met de knop “${S('withdraw')}”, tot en met 14 dagen na je betaling. Je krijgt meteen een bevestiging per e-mail, en de code van de bon werkt dan niet meer.</li>` : ''}
    <li>Heb je al betaald, dan krijg je binnen 14 dagen alles terug, ook de verzendkosten, op dezelfde manier als je betaalde. Een bon die je al hebt, breng je terug in de studio of stuur je terug.</li>
  </ul>
  <p class="note">Modelformulier voor herroeping. Aan: ${esc(b.name)}, ${esc(b.address)} ${esc(b.city)}, ${esc(b.email)}. Ik deel hierbij mee dat ik onze overeenkomst betreffende ${v.offer.subs ? 'de volgende cadeaubon(nen), de volgende pass of het volgende abonnement' : 'de verkoop van de volgende cadeaubon(nen)'} herroep: … Besteld op / ontvangen op: … Bestelnummer: … Naam: … Adres: … Datum: …</p>
  ${v.offer.subs ? SUBS_NL(v.offer.subs) : ''}
  ${v.club ? CLUB_NL(v.club, v.offer) : ''}
  <h2 id="vragen">Vragen of klachten</h2>
  <p>Laat het ons zo snel mogelijk weten, in de studio, per telefoon, WhatsApp of e-mail; dan zoeken we samen een oplossing. Hoe we met je gegevens omgaan, lees je in onze <a href="${link('privacy/')}">privacyverklaring</a>.</p>`;

/** The discount on the difference for a treatment that is more than the plan's own (nail art level 3 on BIAB nude), or 0. */
const extraPct = (subs) => Math.max(0, ...subs.plans.flatMap((p) => p.slots.flatMap((s) => Object.values(s.extra ?? {}).map(Number))));
/** The months of the longest minimum term a plan has, or 0. */
const minMonths = (subs) => Math.max(0, ...subs.plans.map((p) => (p.min > 1 ? p.min * p.every : 0)));

/** Subscriptions, while the studio has them on. @param {{ pay: 'online' | 'studio', carry: number, plans: any[] }} s */
const SUBS_NL = (s) => `
  <h2 id="abonnementen">Abonnementen</h2>
  <ul>
    <li>Met een abonnement krijg je steeds dezelfde behandeling voor een vaste prijs. Welke behandeling het is, hoe vaak je die krijgt (elke maand of om de zoveel maanden: een periode) en wat het kost, staat bij elk abonnement op de <a href="${link('behandelingen/#abonnementen')}">prijzenpagina</a>. Bij een combinatie krijg je elke periode één keer elke behandeling. De prijs is inclusief btw; je blijft de prijs betalen die je bij het afsluiten zag.</li>
    ${
      s.pay === 'online'
        ? '<li>Je sluit je abonnement online af en betaalt de eerste periode meteen, via Stripe, bijvoorbeeld met iDEAL | Wero of een kaart. Je abonnement loopt vanaf die dag. Bij het afsluiten machtig je ons om daarna aan het begin van elke periode hetzelfde bedrag van dezelfde rekening of kaart af te schrijven. Drie dagen van tevoren krijg je daar een e-mail over.</li>'
        : '<li>Je meldt je online aan en betaalt in de studio. Je abonnement loopt vanaf de dag dat je de eerste keer betaalt. Daarna betaal je elke periode vooraf, in de studio.</li>'
    }
    <li>Je kiest je abonnement als je een afspraak boekt. Neem je iets uitgebreiders dan in je abonnement zit, zoals nail art op BIAB nude, dan betaal je in de studio alleen het verschil met het menu${extraPct(s) ? `; op dat verschil krijg je bij nail art level 3 ${extraPct(s)}% korting` : ''}.</li>
    <li>${s.carry > 0 ? `Gebruik je een behandeling niet in de periode waar ze bij hoort, dan blijft ze nog ${s.carry === 1 ? 'één periode' : `${s.carry} periodes`} staan. Daarna vervalt ze.` : 'Een behandeling die je niet gebruikt in de periode waar ze bij hoort, vervalt.'}</li>
    <li>${minMonths(s) ? `Een abonnement heeft een minimale looptijd van ten hoogste ${minMonths(s)} maanden; die staat erbij als je het afsluit. Daarna zeg je` : 'Je zegt'} op wanneer je wilt, zelf in Mijn Blanche met de knop “${S('subStop')}”, of per e-mail of in de studio. Je abonnement loopt dan nog tot het einde van de periode die je betaald hebt; daarna betaal je niets meer. Wat je betaald hebt, kun je gewoon gebruiken.</li>
    ${s.pay === 'online' ? '<li>Lukt een afschrijving niet, dan krijg je een e-mail en betaal je het bedrag zelf in Mijn Blanche. Is het na 14 dagen nog niet betaald, dan stopt je abonnement.</li>' : ''}
    <li>Een abonnement dat je online afsluit, mag je tot en met 14 dagen na het begin zonder opgave van reden herroepen, met de knop “${S('withdraw')}” in Mijn Blanche of per e-mail. Je abonnement stopt dan meteen en je krijgt binnen 14 dagen terug wat je betaald hebt, min de behandelingen die je al hebt gehad.</li>
  </ul>`;

/** Passes and the Club's rules, while Huidly has the Club. @param {{ program: any, passes: any[] }} c @param {any} offer */
const CLUB_NL = (c, offer) => `
  ${
    c.passes?.length
      ? `<h2 id="passen">Passen</h2>
  <ul>
    <li>Een pass bestel je hier online of in de studio. Online is het een bestelling met betaalverplichting: je betaalt ${offer.online ? 'meteen online, via Stripe, of in de studio' : 'in de studio'}, en je krijgt een bevestiging per e-mail.</li>
    <li>Zolang je pass niet betaald is, annuleer je hem zelf in Mijn Blanche.</li>
    <li>Een pass is ${esc(c.passes[0].validMonths ?? 24)} maanden geldig vanaf de dag dat je hem betaalt. Je gebruikt hem door hem te kiezen als je een afspraak boekt.</li>
    <li>Bestel je online, dan mag je de koop binnen 14 dagen na je bestelling herroepen${offer.online ? `; heb je ook online betaald, dan doe je dat zelf in Mijn Blanche met de knop “${S('withdraw')}”` : ''}. Heb je de pass in die tijd al gebruikt, dan betaal je alleen de behandelingen die je al hebt gehad, naar verhouding van de prijs van de pass.</li>
  </ul>`
      : ''
  }
  <h2 id="club">Blanche Club</h2>
  <ul>
    <li>Met een account bij Blanche ben je lid. Je spaart ${esc(c.program.pointsPerEuro)} punt per euro van elke afspraak die je in de studio betaalt; je punten verlopen niet.</li>
    <li>Een beloning kies je als je boekt; de punten gaan eraf als je afspraak betaald is. Per afspraak kies je één voordeel van de Club: een beloning, een aanbieding, een vriendencode${offer.subs ? ', je pass of je abonnement' : ' of je pass'}.</li>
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
    <li>You pay for your appointment in the studio. There is no deposit.</li>
    <li>Prices are those of the menu, VAT included.${v.level3 ? ` For nail art level 3 the price depends on your design: from ${v.level3.from} to ${v.level3.to}.` : ''}</li>
  </ul>
  <h2 id="cadeaubonnen">Gift cards</h2>
  <ul>
    <li>A Blanche gift card is valid for two years from the day you buy it, for any treatment in the studio.</li>
    <li>If you pick it up in the studio, you pay when you collect it.${v.fee ? ` If you have it delivered (${v.fee} shipping), you get a payment request by e-mail; once you have paid, the card is posted.` : ''}</li>
    ${v.offer.online ? '<li>You can also pay online at once, through Stripe, with iDEAL | Wero or a card, for example. You then get your card’s code by e-mail right away; the card itself you pick up, or we post it.</li>' : ''}
  </ul>
  <h2 id="herroepen">Ordering online and withdrawal</h2>
  <ul>
    <li>Your order is placed when you click “${S('orderWithDuty')}”${v.offer.online ? ` or “${S('payNow')}”` : ''}; you get a confirmation by e-mail.</li>
    ${v.offer.online ? '<li>If you choose to pay online and do not complete the payment within 24 hours, your order lapses by itself.</li>' : ''}
    <li>When you order online, you may withdraw from the purchase within 14 days without giving a reason. The 14 days start on the day after you received the gift card: picked up or delivered.</li>
    <li>While your order is not ready yet, you cancel it yourself in My Blanche. Otherwise let us know by e-mail, for example with the form below.</li>
    ${v.offer.online ? `<li>If you paid online and have not used the card yet, you withdraw yourself in My Blanche, with the button “${S('withdraw')}”, until 14 days after your payment. You get a confirmation by e-mail at once, and the card’s code then stops working.</li>` : ''}
    <li>If you have paid already, you get everything back within 14 days, shipping included, the same way you paid. A card you already have, you bring back to the studio or send back.</li>
  </ul>
  <p class="note">Model withdrawal form. To: ${esc(b.name)}, ${esc(b.address)} ${esc(b.city)}, ${esc(b.email)}. I hereby give notice that I withdraw from our contract for ${v.offer.subs ? 'the following gift card(s), pass or subscription' : 'the sale of the following gift card(s)'}: … Ordered on / received on: … Order number: … Name: … Address: … Date: …</p>
  ${v.offer.subs ? SUBS_EN(v.offer.subs) : ''}
  ${v.club ? CLUB_EN(v.club, v.offer) : ''}
  <h2 id="vragen">Questions or complaints</h2>
  <p>Let us know as soon as you can, in the studio, by phone, WhatsApp or e-mail, and we will find a solution together. How we handle your details is in our <a href="${link('privacy/')}">privacy statement</a>.</p>`;

/** @param {{ pay: 'online' | 'studio', carry: number, plans: any[] }} s */
const SUBS_EN = (s) => `
  <h2 id="abonnementen">Subscriptions</h2>
  <ul>
    <li>With a subscription you get the same treatment again and again for a fixed price. Which treatment it is, how often you get it (every month, or every so many months: a period) and what it costs is with each subscription on the <a href="${link('behandelingen/#abonnementen')}">price page</a>. With a combination you get each treatment once every period. The price includes VAT; you keep paying the price you saw when you signed up.</li>
    ${
      s.pay === 'online'
        ? '<li>You take out your subscription online and pay the first period at once, through Stripe, with iDEAL | Wero or a card, for example. Your subscription runs from that day. By signing up you authorise us to collect the same amount from the same account or card at the start of every following period. You get an e-mail about it three days before.</li>'
        : '<li>You sign up online and pay in the studio. Your subscription runs from the day you pay the first time. After that you pay each period in advance, in the studio.</li>'
    }
    <li>You choose your subscription when you book an appointment. If you take something more than your subscription holds, such as nail art on BIAB nude, you only pay the difference with the menu in the studio${extraPct(s) ? `; with nail art level 3 you get ${extraPct(s)}% off that difference` : ''}.</li>
    <li>${s.carry > 0 ? `A treatment you do not use in the period it belongs to stays good for ${s.carry === 1 ? 'one more period' : `${s.carry} more periods`}. After that it is lost.` : 'A treatment you do not use in the period it belongs to is lost.'}</li>
    <li>${minMonths(s) ? `A subscription has a minimum term of at most ${minMonths(s)} months, shown when you sign up. After that you stop` : 'You stop'} whenever you like, yourself in My Blanche with the button “${S('subStop')}”, or by e-mail or in the studio. Your subscription then runs until the end of the period you paid for; after that you pay nothing more. What you have paid for, you can still use.</li>
    ${s.pay === 'online' ? '<li>If a collection does not go through, you get an e-mail and pay the amount yourself in My Blanche. If it is still not paid after 14 days, your subscription ends.</li>' : ''}
    <li>You may withdraw from a subscription you took out online until 14 days after it started, without giving a reason, with the button “${S('withdraw')}” in My Blanche or by e-mail. Your subscription then ends at once and within 14 days you get back what you paid, less the treatments you have had.</li>
  </ul>`;

/** @param {{ program: any, passes: any[] }} c @param {any} offer */
const CLUB_EN = (c, offer) => `
  ${
    c.passes?.length
      ? `<h2 id="passen">Passes</h2>
  <ul>
    <li>You order a pass here online or in the studio. Online it is an order with an obligation to pay: you pay ${offer.online ? 'online at once, through Stripe, or in the studio' : 'in the studio'}, and you get a confirmation by e-mail.</li>
    <li>While your pass is not paid, you cancel it yourself in My Blanche.</li>
    <li>A pass is valid for ${esc(c.passes[0].validMonths ?? 24)} months from the day you pay for it. You use it by choosing it when you book an appointment.</li>
    <li>When you order online, you may withdraw within 14 days of your order${offer.online ? `; if you paid online too, you do that yourself in My Blanche with the button “${S('withdraw')}”` : ''}. If you have used the pass in that time, you only pay for the treatments you had, in proportion to the price of the pass.</li>
  </ul>`
      : ''
  }
  <h2 id="club">Blanche Club</h2>
  <ul>
    <li>With an account at Blanche you are a member. You earn ${esc(c.program.pointsPerEuro)} point per euro of every appointment you pay in the studio; your points do not expire.</li>
    <li>You choose a reward when you book; the points come off once your appointment is paid. One Club benefit per appointment: a reward, a deal, a friend code${offer.subs ? ', your pass or your subscription' : ' or your pass'}.</li>
    <li>With your friend code a new client gets ${money(c.program.referral.off)} off her first appointment, and you get ${esc(c.program.referral.points)} points once it is paid.</li>
    ${c.program.cafe?.card ? `<li>Blanche Café: a stamp on your card per coffee; after ${esc(c.program.cafe.card - 1)} stamps you get ${esc(c.program.cafe.pct)}% off your next coffee.</li>` : ''}
  </ul>`;

export function start() {
  const main = $('#main');
  /** The Club's program once Huidly answers (then the page draws again with passes and the Club). */
  let club = null;
  /** What can be bought online, as Huidly says; the team sees it before clients do, to try it. */
  let offer = { online: false, subs: null };
  const draw = () => {
    const place = data.catalog.locations.find((l) => l.id === 'nijmegen') ?? data.catalog.locations[0];
    const b = { ...data.catalog.business, address: place?.address ?? '', city: place?.city ?? '' };
    const art3 = byId['biab-art-3'];
    const v = {
      cancel: cancelRule(),
      fee: data.catalog.delivery ? money(data.catalog.delivery.fee) : '',
      level3: art3?.priceTo ? { from: money(art3.priceFrom), to: money(art3.priceTo) } : null,
      club,
      offer,
    };
    main.innerHTML = `
      <section class="page-head compact"><p class="eyebrow">${S('terms')}</p><h1 class="display">${S('termsTitle')}</h1></section>
      <section class="band prose">${state.lang === 'nl' ? NL(b, v) : `<p class="note">${S('privacyBinding')}</p>${EN(b, v)}`}</section>`;
    if (location.hash) document.getElementById(location.hash.slice(1))?.scrollIntoView();
  };
  onUpdate(draw);
  Promise.all([program(), offerNow()]).then(([p, o]) => {
    if (!p?.program) return;
    club = p;
    offer = o;
    draw();
  });
}
