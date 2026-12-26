// Privacy: what the site keeps and why, in Dutch (binding) and English (the other languages show the English with a note
// that the Dutch is binding). Accounts, appointments, the waiting list and orders are kept in Huidly, the studio's
// program, on Amazon Web Services in Frankfurt (since 18 Dec 2026; mail through Amazon SES there too); the site sets no
// cookies and uses no analytics. What it keeps in the browser is listed by name. The paragraph on photos with a booking
// (8 Dec 2026) is in the visitor's own language (js/i18n.js photosPrivacyText). Keep this text true when the site starts
// keeping something new (an SMS reminder, say): it is the studio's promise to its clients. The Blanche Club's part is
// there while Huidly answers for the Club (club/program, 20 Dec 2026); subscriptions and paying online through Stripe
// while the studio has them on (`offer`, 26 Dec 2026).
import { offerNow, program } from '../club.js';
import { $, S, data, esc, link, onUpdate, state } from '../core.js';

const NL = (b, club, offer) => `
  <h2>Wie zijn wij</h2>
  <p>${esc(b.name)}, ${esc(b.address)} ${esc(b.city)}, in het pand van Pure Clinics. Telefoon ${esc(b.phone)}, e-mail <a href="mailto:${esc(b.email)}">${esc(b.email)}</a>.${b.kvk ? ` KvK-nummer ${esc(b.kvk)}.` : ''} Blanche is verantwoordelijk voor de gegevens op deze site.</p>
  <h2>Wat we bewaren</h2>
  <p>Alleen wat je zelf invult als je een account maakt, een afspraak boekt, op de wachtlijst gaat of ${offer.subs ? 'een cadeaubon, een pass of een abonnement neemt' : 'een cadeaubon bestelt'}:</p>
  <ul>
    <li><b>Je account:</b> je naam, je e-mailadres en, als je het geeft, je telefoonnummer, zodat de studio je kan bereiken over je afspraak.</li>
    <li><b>Je afspraken:</b> de behandeling, de dag en de tijd, je stylist, wat je kiest voor je nagels (het nail art-level en de designs, de kleur, de look), of je liever rustig bent of wilt kletsen, een drankje uit Blanche Café dat klaar moet staan, en de notitie die je meestuurt.</li>
    <li><b>Foto’s van je inspiratie,</b> als je die zelf meestuurt met een afspraak voor nail art (zie hieronder).</li>
    <li><b>Je plek op de wachtlijst:</b> de behandeling, de dag of de weekdagen en dagdelen die je kunt, en je stylist als je er een kiest.</li>
    <li><b>Je bestellingen:</b> de cadeaubonnen met hun bedrag en aantal, de naam en het berichtje voor op de bon, ophalen of bezorgen met het afleveradres, of je al betaald hebt, en daarna de code van elke bon en wat erop staat.</li>
    ${club ? '<li><b>Je Blanche Club:</b> je kaartnummer en je vriendencode, je punten (uit afspraken die je in de studio betaalt) en wat je ermee inwisselt, wie er met jouw code kwam, je passen, je stempels van Blanche Café en de looks die je in de app bewaart.</li>' : ''}
    ${offer.subs ? '<li><b>Je abonnement:</b> welk abonnement je hebt en sinds wanneer, de behandelingen die je ermee neemt, wat je per periode betaalt en of dat gelukt is, en wanneer je opzegt.</li>' : ''}
    ${offer.online ? '<li><b>Je online betalingen:</b> wat je betaalt, wanneer, waarmee (bijvoorbeeld iDEAL | Wero) en of het gelukt is. Je bank- of kaartgegevens vul je alleen bij je bank of bij Stripe in; Huidly bewaart ze niet.</li>' : ''}
  </ul>
  <p>Meer vragen we niet.</p>
  <h2>Waarom</h2>
  <p>Om je afspraak vast te zetten en uit te voeren, je te laten weten als er op de wachtlijst een plek vrijkomt, je bestelling klaar te zetten of te versturen, en je daarover te mailen: de bevestiging, een wijziging en je inlogcode. Dat is nodig om de afspraak of de koop met je uit te voeren. We sturen geen nieuwsbrief zonder dat je daar zelf om vraagt.</p>
  <h2>Waar</h2>
  <p>Je gegevens staan in Huidly (huidly.com), het programma waarin de studio werkt; Huidly verwerkt ze in opdracht van Blanche. Alles staat bij Amazon Web Services in het datacenter in Frankfurt, in Duitsland, binnen de EU, en ook je verzoeken worden daar verwerkt. E-mails gaan via Amazon SES, ook in Frankfurt. Inloggen gaat met een code per e-mail; we bewaren geen wachtwoorden. De website zelf staat bij Cloudflare, en ook de verbindingen met Huidly lopen via Cloudflare: zoals bij elke website ziet het je IP-adres om de pagina’s te kunnen leveren.</p>
  ${offer.online ? '<p>Online betalen gaat via Stripe, de betaaldienst waar Blanche een account heeft. Stripe krijgt van ons het bedrag, een omschrijving met je bestelnummer, je e-mailadres en, bij een abonnement, je naam. Je bank- of kaartgegevens geef je zelf aan je bank of aan Stripe; bij een abonnement bewaart Stripe ook je machtiging, zodat het vaste bedrag afgeschreven kan worden. De studio ziet in haar Stripe-account hoe je betaald hebt en op welke naam, maar niet je volledige rekening- of kaartnummer. Hoe Stripe met je gegevens omgaat, lees je in <a href="https://stripe.com/nl/privacy" rel="noopener">de privacyverklaring van Stripe</a>.</p>' : ''}
  <h2>Hoe lang</h2>
  <p>Zolang je account bestaat. In Mijn Blanche kun je je account zelf verwijderen; afspraken en bestellingen die al vaststaan, bewaart de studio zolang de wet dat vraagt (voor de boekhouding zeven jaar). Foto’s bij een afspraak worden 30 dagen na de afspraak verwijderd.</p>
  <h2>Foto’s bij je afspraak</h2>
  <p>${S('photosPrivacyText')}</p>
  <h2>Camera</h2>
  <p>Bij “Live op je hand”, op de site en in de app, gaat je camera alleen aan als je dat zelf kiest. Je hand wordt op je eigen toestel herkend (met MediaPipe van Google, dat via deze site zelf wordt geladen); het camerabeeld wordt niet opgeslagen en gaat nergens heen, ook niet naar Blanche, Huidly of Google. Een foto die je maakt, blijft op je toestel en wordt alleen bewaard of gedeeld als je dat zelf doet. Ook de omtrek van je nagels wordt op je toestel bepaald, door een klein model: NailNet, voor Blanche getraind op foto’s met een open licentie (<a href="${link('vendor/nails/CREDITS.md')}">de bronnen</a>).</p>
  <h2>Cookies, je browser en de app</h2>
  <p>Deze site zet geen cookies en gebruikt geen analytics of trackers. In je browser bewaren we alleen wat de site nodig heeft: je taal (<code>blanche-lang</code>), je login (<code>blanche-token</code>) met je naam, e-mailadres en telefoonnummer voor de begroeting (<code>blanche-me</code>), de looks die je hebt bewaard (<code>blanche-saved</code>) en de nagelkleur die je het laatst koos (<code>blanche-coat</code>).${offer.online ? ' Betaal je vanuit de app in je browser, dan onthoudt je browser tot je terug bent dat je daarheen teruggaat (<code>blanche-pay-app</code>).' : ''} Uitloggen haalt je login weg; de rest wis je in je browser. De app op je telefoon bewaart je taal, je login en je bewaarde looks in de beveiligde opslag van je telefoon, en gebruikt ook geen analytics of trackers.</p>
  <h2 id="account-verwijderen">Je account verwijderen</h2>
  <p>In de app tik je op Profiel en kies je “Account verwijderen”. Op de website ga je naar <a href="../account/">myblanche.nl/account</a>, log je in met je e-mailadres en de code die je krijgt, en kies je “Account verwijderen”. Je account bij Blanche, je Club-punten en codes en je bewaarde looks worden meteen verwijderd, en open aanvragen worden geannuleerd.${offer.subs ? ' Ook je abonnement stopt dan meteen: er wordt niets meer afgeschreven.' : ''} Afspraken en bestellingen die al vaststaan, bewaart de studio zolang de wet dat vraagt (voor de boekhouding zeven jaar). Lukt het niet, mail ons dan op ${b.email}.</p>
  <h2>Je rechten</h2>
  <p>Je mag je gegevens inzien, laten verbeteren of laten verwijderen, en je kunt bezwaar maken. Je naam en telefoonnummer pas je zelf aan in Mijn Blanche, waar je ook je account verwijdert; voor de rest mail je ons. Ben je het niet met ons eens, dan kun je een klacht indienen bij de Autoriteit Persoonsgegevens.</p>`;

const EN = (b, club, offer) => `
  <h2>Who we are</h2>
  <p>${esc(b.name)}, ${esc(b.address)} ${esc(b.city)}, in the Pure Clinics building. Phone ${esc(b.phone)}, e-mail <a href="mailto:${esc(b.email)}">${esc(b.email)}</a>.${b.kvk ? ` Chamber of Commerce (KvK) number ${esc(b.kvk)}.` : ''} Blanche is responsible for the details on this site.</p>
  <h2>What we keep</h2>
  <p>Only what you fill in yourself when you make an account, book an appointment, join the waiting list or ${offer.subs ? 'take a gift card, a pass or a subscription' : 'order a gift card'}:</p>
  <ul>
    <li><b>Your account:</b> your name, your e-mail address and, if you give it, your phone number, so the studio can reach you about your appointment.</li>
    <li><b>Your appointments:</b> the treatment, the day and time, your stylist, what you choose for your nails (the nail art level and designs, the colour, the look), whether you would rather be quiet or chat, a drink from Blanche Café to have ready, and the note you add.</li>
    <li><b>Photos of your inspiration,</b> if you send them yourself with a nail art appointment (see below).</li>
    <li><b>Your place on the waiting list:</b> the treatment, the day or the weekdays and parts of the day that suit you, and your stylist if you pick one.</li>
    <li><b>Your orders:</b> the gift cards with their amount and number, the name and message for the card, pick-up or delivery with the address, whether you have paid, and then each card’s code and what is left on it.</li>
    ${club ? '<li><b>Your Blanche Club:</b> your card number and friend code, your points (from appointments you pay in the studio) and what you exchange them for, who came with your code, your passes, your Blanche Café stamps and the looks you save in the app.</li>' : ''}
    ${offer.subs ? '<li><b>Your subscription:</b> which one you have and since when, the treatments you take with it, what you pay each period and whether that went through, and when you stop it.</li>' : ''}
    ${offer.online ? '<li><b>Your online payments:</b> what you pay, when, how (iDEAL | Wero, for example) and whether it went through. You only fill in your bank or card details with your bank or with Stripe; Huidly does not keep them.</li>' : ''}
  </ul>
  <p>Nothing more.</p>
  <h2>Why</h2>
  <p>To book and carry out your appointment, to let you know when a place on the waiting list comes free, to prepare or send your order, and to e-mail you about it: the confirmation, a change and your sign-in code. That is what carrying out the appointment or purchase takes. No newsletter unless you ask for one.</p>
  <h2>Where</h2>
  <p>Your details are kept in Huidly (huidly.com), the program the studio works in; Huidly processes them on Blanche’s behalf. Everything is stored with Amazon Web Services in the Frankfurt data centre, in Germany, inside the EU, and your requests are processed there too. E-mails go through Amazon SES, also in Frankfurt. You sign in with a code by e-mail; no passwords are kept. The website itself is hosted by Cloudflare, and connections to Huidly run through Cloudflare too: as with any website, it sees your IP address to deliver the pages.</p>
  ${offer.online ? '<p>Paying online goes through Stripe, the payment service where Blanche has an account. From us Stripe gets the amount, a description with your order number, your e-mail address and, for a subscription, your name. You give your bank or card details to your bank or to Stripe yourself; for a subscription Stripe also keeps your authorisation, so the fixed amount can be collected. In its Stripe account the studio sees how you paid and in which name, but not your full account or card number. How Stripe handles your details is in <a href="https://stripe.com/privacy" rel="noopener">Stripe’s privacy statement</a>.</p>' : ''}
  <h2>How long</h2>
  <p>As long as your account exists. You can delete it yourself in My Blanche; appointments and orders already confirmed are kept as long as the law requires (seven years for the books). Photos with an appointment are deleted 30 days after it.</p>
  <h2>${S('photosPrivacyTitle')}</h2>
  <p>${S('photosPrivacyText')}</p>
  <h2>Camera</h2>
  <p>“Live on your hand”, on the site and in the app, only uses your camera when you choose to switch it on. Your hand is recognised on your own device (with Google’s MediaPipe, served by this site itself); the camera image is not stored and goes nowhere, not to Blanche, Huidly or Google. A photo you take stays on your device and is only saved or shared when you do that yourself. The outline of your nails is found on your device too, by a small model: NailNet, trained for Blanche on openly licensed photos (<a href="${link('vendor/nails/CREDITS.md')}">the sources</a>).</p>
  <h2>Cookies, your browser and the app</h2>
  <p>This site sets no cookies and uses no analytics or trackers. Your browser only keeps what the site needs: your language (<code>blanche-lang</code>), your sign-in (<code>blanche-token</code>) with your name, e-mail address and phone number for the greeting (<code>blanche-me</code>), the looks you saved (<code>blanche-saved</code>) and the nail colour you picked last (<code>blanche-coat</code>).${offer.online ? ' If you pay from the app in your browser, your browser remembers until you are back that you return there (<code>blanche-pay-app</code>).' : ''} Signing out removes your sign-in; you clear the rest in your browser. The app on your phone keeps your language, your sign-in and your saved looks in your phone’s secure storage, and uses no analytics or trackers either.</p>
  <h2 id="account-verwijderen">Deleting your account</h2>
  <p>In the app, tap Profile and choose “Delete account”. On the website, go to <a href="../account/">myblanche.nl/account</a>, sign in with your e-mail address and the code you receive, and choose “Delete account”. Your account at Blanche, your Club points and codes and your saved looks are deleted at once, and open requests are cancelled.${offer.subs ? ' Your subscription ends at once too: nothing more is collected.' : ''} Appointments and orders that are already fixed are kept by the studio for as long as the law requires (seven years for the accounts). If it does not work, e-mail us at ${b.email}.</p>
  <h2>Your rights</h2>
  <p>You may see, correct or delete your details and object to their use. You change your name and phone number yourself in My Blanche, where you can also delete your account; for anything else, e-mail us. If you disagree with us, you can complain to the Dutch Data Protection Authority (Autoriteit Persoonsgegevens).</p>`;

export function start() {
  const main = $('#main');
  let club = false;
  let offer = { online: false, subs: null };
  const draw = () => {
    const place = data.catalog.locations.find((l) => l.id === 'nijmegen');
    const b = { ...data.catalog.business, address: place?.address ?? '', city: place?.city ?? '' };
    main.innerHTML = `
      <section class="page-head compact"><p class="eyebrow">${S('privacy')}</p><h1 class="display">${S('privacyTitle')}</h1></section>
      <section class="band prose">${state.lang === 'nl' ? NL(b, club, offer) : `<p class="note">${S('privacyBinding')}</p>${EN(b, club, offer)}`}</section>`;
  };
  onUpdate(draw);
  Promise.all([program(), offerNow()]).then(([p, o]) => {
    if (!p?.program) return;
    club = true;
    offer = o;
    draw();
  });
}
