// The texts of the service pages (treatment.js; which pages there are: ../services.js). Written for the questions people
// ask a search engine about these treatments in Nijmegen, answered with what the studio does: the facts are Hawin's (the
// menu, the steps and the aftercare in data/, "Blanche info" of 6 Dec 2026). Prices, minutes and how long a treatment
// lasts are never typed here but taken from the menu, so they stay right when the studio changes them in Huidly:
//   {p:biab-nude} its price   {p2:biab-art-3} its highest price   {m:…} its minutes   {d:…} how long it lasts
// A line that names a treatment the studio no longer has is left out.
//   title, description   of the page in search results, Dutch only (scripts/service-pages.mjs writes them in its HTML)
//   lede                 under the page's name, when the main treatment's own description does not fit
//   about                a heading (*accent*) and its paragraphs
//   faq                  question and answer, or the key of one in i18n.js
const t = (nl, en, ar, fr, de, it) => ({ nl, en, ar, fr, de, it });

/** What every service page says itself, per language. */
export const COPY = {
  nl: {
    inCity: '{s} in *{c}*.',
    title: '{s} in {c} · Blanche',
    choose: 'Kies je *behandeling*.',
    level: 'Kies je *level*.',
    ask: 'Goed om te *weten*.',
    visitQ: 'Waar zit Blanche en wanneer is de studio open?',
    visitA: 'Aan de {a} in {c}, in het pand van Pure Clinics. Open {h}.',
  },
  en: {
    inCity: '{s} in *{c}*.',
    title: '{s} in {c} · Blanche',
    choose: 'Choose your *treatment*.',
    level: 'Choose your *level*.',
    ask: 'Good to *know*.',
    visitQ: 'Where is Blanche and when is the studio open?',
    visitA: '{a}, {c}, inside Pure Clinics. Open {h}.',
  },
  ar: {
    inCity: '{s} في *{c}*.',
    title: '{s} في {c} · Blanche',
    choose: 'اختاري *خدمتك*.',
    level: 'اختاري *المستوى*.',
    ask: 'معلومات *تهمّك*.',
    visitQ: 'أين يقع Blanche ومتى يفتح؟',
    visitA: '{a}، {c}، داخل مبنى Pure Clinics. مفتوح: {h}.',
  },
  fr: {
    inCity: '{s} à *{c}*.',
    title: '{s} à {c} · Blanche',
    choose: 'Choisis ton *soin*.',
    level: 'Choisis ton *niveau*.',
    ask: 'Bon à *savoir*.',
    visitQ: 'Où se trouve Blanche et quand le studio est-il ouvert ?',
    visitA: '{a}, {c}, dans les locaux de Pure Clinics. Ouvert {h}.',
  },
  de: {
    inCity: '{s} in *{c}*.',
    title: '{s} in {c} · Blanche',
    choose: 'Wähl deine *Behandlung*.',
    level: 'Wähl dein *Level*.',
    ask: 'Gut zu *wissen*.',
    visitQ: 'Wo ist Blanche und wann hat das Studio geöffnet?',
    visitA: '{a}, {c}, im Gebäude von Pure Clinics. Geöffnet {h}.',
  },
  it: {
    inCity: '{s} a *{c}*.',
    title: '{s} a {c} · Blanche',
    choose: 'Scegli il tuo *trattamento*.',
    level: 'Scegli il tuo *livello*.',
    ask: 'Da *sapere*.',
    visitQ: 'Dove si trova Blanche e quando è aperto lo studio?',
    visitA: '{a}, {c}, nella sede di Pure Clinics. Aperto {h}.',
  },
};

export const TEXTS = {
  'biab-nagels': {
    title: 'BIAB nagels in Nijmegen: nude of met nail art · Blanche',
    description: 'BIAB nagels in Nijmegen, met Russische manicure: {p:biab-nude}, {m:biab-nude} minuten, {d:biab-nude} mooi. Bekijk echte sets en boek online een vrije tijd.',
    about: {
      title: t('Wat is *BIAB*?', 'What is *BIAB*?', 'ما هو *BIAB*؟', 'C’est quoi, le *BIAB* ?', 'Was ist *BIAB*?', 'Cos’è il *BIAB*?'),
      text: [
        t(
          'BIAB staat voor builder in a bottle: een stevige gel die we in een dunne laag op je eigen nagel aanbrengen en onder de lamp uitharden. Je nagel wordt er sterker van en kan mooi doorgroeien.',
          'BIAB stands for builder in a bottle: a strong gel that we apply to your own nail in a thin layer and cure under the lamp. It makes your nail stronger, so it can grow out nicely.',
          'BIAB اختصار لعبارة builder in a bottle: جل متين نضعه طبقةً رقيقة على ظفرك الطبيعي ثم نجففه تحت المصباح. يصبح ظفرك أقوى ويطول بشكل جميل.',
          'BIAB veut dire builder in a bottle : un gel solide que l’on pose en fine couche sur ton ongle naturel et que l’on fait durcir sous la lampe. Ton ongle devient plus résistant et pousse joliment.',
          'BIAB steht für Builder in a Bottle: ein festes Gel, das wir in einer dünnen Schicht auf deinen eigenen Nagel auftragen und unter der Lampe aushärten. Dein Nagel wird stärker und kann schön herauswachsen.',
          'BIAB sta per builder in a bottle: un gel resistente che stendiamo in uno strato sottile sulla tua unghia naturale e facciamo indurire sotto la lampada. L’unghia diventa più forte e cresce bene.',
        ),
        t(
          'Elke afspraak begint met een Russische manicure: je nagelriemen worden heel precies verwijderd, zodat de gel strak aansluit en de uitgroei netjes blijft.',
          'Every appointment starts with a Russian manicure: your cuticles are removed very precisely, so the gel sits neatly against them and still looks tidy as it grows out.',
          'يبدأ كل موعد بمانيكير روسي: نزيل الجلد المحيط بالأظافر بدقة كبيرة ليلتصق الجل بإحكام ويبقى مظهره مرتبًا مع نمو الظفر.',
          'Chaque rendez-vous commence par une manucure russe : les cuticules sont retirées avec une grande précision, pour que le gel épouse bien l’ongle et que la repousse reste nette.',
          'Jeder Termin beginnt mit einer russischen Maniküre: Die Nagelhaut wird sehr präzise entfernt, damit das Gel sauber anliegt und auch beim Herauswachsen gepflegt aussieht.',
          'Ogni appuntamento inizia con una manicure russa: le cuticole vengono rimosse con grande precisione, così il gel aderisce bene e la ricrescita resta ordinata.',
        ),
        t(
          'Je kiest zelf de lengte, de vorm (vierkant, rond, ovaal of amandel) en een nude tint. Liever kleur, French of chrome? Dat is nail art, en ook die komt altijd op een laag BIAB.',
          'You choose the length, the shape (square, round, oval or almond) and a nude shade. Prefer colour, French or chrome? That is nail art, which we always do on a layer of BIAB.',
          'تختارين الطول والشكل (مربع أو دائري أو بيضاوي أو لوزي) ودرجة النود. تفضّلين لونًا أو فرنسيًا أو كروم؟ هذا رسم أظافر، وننفّذه دائمًا فوق طبقة BIAB.',
          'Tu choisis la longueur, la forme (carrée, ronde, ovale ou amande) et une teinte nude. Tu préfères de la couleur, une french ou du chrome ? C’est du nail art, toujours posé sur une couche de BIAB.',
          'Du wählst die Länge, die Form (eckig, rund, oval oder mandelförmig) und einen Nude-Ton. Lieber Farbe, French oder Chrome? Das ist Nail Art, und auch die kommt immer auf eine Schicht BIAB.',
          'Scegli tu la lunghezza, la forma (quadrata, rotonda, ovale o a mandorla) e una tonalità nude. Preferisci un colore, la french o il chrome? È nail art, sempre su uno strato di BIAB.',
        ),
      ],
    },
    faq: [
      [
        t('Wat kost BIAB in Nijmegen?', 'What does BIAB cost in Nijmegen?', 'كم يكلّف BIAB في Nijmegen؟', 'Combien coûte le BIAB à Nijmegen ?', 'Was kostet BIAB in Nijmegen?', 'Quanto costa il BIAB a Nijmegen?'),
        t(
          'Bij Blanche kost BIAB nude {p:biab-nude}, inclusief de Russische manicure. Met nail art betaal je {p:biab-art-1} tot {p2:biab-art-3}, afhankelijk van het level. Met een abonnement betaal je per keer minder.',
          'At Blanche, BIAB nude costs {p:biab-nude}, Russian manicure included. With nail art you pay {p:biab-art-1} to {p2:biab-art-3}, depending on the level. With a subscription you pay less each time.',
          'في Blanche يكلّف BIAB nude {p:biab-nude}، شاملًا المانيكير الروسي. ومع رسم الأظافر من {p:biab-art-1} إلى {p2:biab-art-3} حسب المستوى. ومع الاشتراك تدفعين أقل في كل مرة.',
          'Chez Blanche, le BIAB nude coûte {p:biab-nude}, manucure russe comprise. Avec du nail art, compte de {p:biab-art-1} à {p2:biab-art-3} selon le niveau. Avec un abonnement, tu paies moins à chaque fois.',
          'Bei Blanche kostet BIAB Nude {p:biab-nude}, inklusive russischer Maniküre. Mit Nail Art zahlst du {p:biab-art-1} bis {p2:biab-art-3}, je nach Level. Mit einem Abo zahlst du pro Termin weniger.',
          'Da Blanche il BIAB nude costa {p:biab-nude}, manicure russa inclusa. Con la nail art paghi da {p:biab-art-1} a {p2:biab-art-3}, a seconda del livello. Con un abbonamento paghi meno ogni volta.',
        ),
      ],
      [
        t('Is BIAB goed voor je nagels?', 'Is BIAB good for your nails?', 'هل BIAB جيد للأظافر؟', 'Le BIAB est-il bon pour les ongles ?', 'Ist BIAB gut für die Nägel?', 'Il BIAB fa bene alle unghie?'),
        t(
          'BIAB beschermt je eigen nagel, zodat hij minder snel breekt of splijt. Het moet wel goed worden aangebracht en netjes worden verwijderd. Pulk de gel er dus nooit zelf af: dan gaat er een laagje van je eigen nagel mee.',
          'BIAB protects your own nail, so it breaks or splits less easily. It does need to be applied well and removed neatly. So never pick the gel off yourself: that takes a layer of your own nail with it.',
          'يحمي BIAB ظفرك الطبيعي فلا ينكسر أو يتشقق بسهولة. لكن من المهم أن يوضع بشكل صحيح ويُزال بعناية. لذلك لا تنزعي الجل بنفسك أبدًا، لأنه يأخذ معه طبقة من ظفرك.',
          'Le BIAB protège ton ongle naturel, qui casse ou se dédouble moins vite. Il doit être bien posé et retiré avec soin. Ne l’arrache donc jamais toi-même : une couche de ton ongle partirait avec.',
          'BIAB schützt deinen eigenen Nagel, sodass er weniger schnell bricht oder splittert. Es muss aber gut aufgetragen und sauber entfernt werden. Zieh das Gel also nie selbst ab: Sonst geht eine Schicht deines Nagels mit.',
          'Il BIAB protegge la tua unghia naturale, che si spezza o si sfalda meno facilmente. Va però applicato bene e rimosso con cura. Non staccare mai il gel da sola: porterebbe via uno strato della tua unghia.',
        ),
      ],
      'faq_nails_2',
      'faq_nails_1',
      [
        t('Wat is het verschil tussen BIAB en gel?', 'What is the difference between BIAB and gel?', 'ما الفرق بين BIAB والجل؟', 'Quelle est la différence entre le BIAB et le gel ?', 'Was ist der Unterschied zwischen BIAB und Gel?', 'Che differenza c’è tra BIAB e gel?'),
        t(
          'Gel is harder en wordt vooral gebruikt om nagels te verlengen. BIAB is soepeler en beweegt mee met je eigen nagel: het is bedoeld om die sterker te maken.',
          'Gel is harder and mainly used to extend nails. BIAB is more flexible and moves with your own nail: it is meant to make that nail stronger.',
          'الجل أكثر صلابة ويُستخدم غالبًا لإطالة الأظافر. أما BIAB فهو أكثر مرونة ويتحرك مع ظفرك الطبيعي، وهدفه أن يجعله أقوى.',
          'Le gel est plus dur et sert surtout à rallonger les ongles. Le BIAB est plus souple et suit les mouvements de ton ongle naturel : il est fait pour le renforcer.',
          'Gel ist härter und wird vor allem zum Verlängern benutzt. BIAB ist flexibler und bewegt sich mit deinem eigenen Nagel: Es soll ihn stärker machen.',
          'Il gel è più duro e serve soprattutto ad allungare le unghie. Il BIAB è più flessibile e segue la tua unghia naturale: serve a renderla più forte.',
        ),
      ],
      'faq_nails_3',
    ],
  },

  'nail-art': {
    title: 'Nail art in Nijmegen: French, chrome & babyboom · Blanche',
    description: 'Nail art op BIAB in Nijmegen: swirls, French, chrome, blooming gel of elke nagel anders. Drie levels, vanaf {p:biab-art-1}. Bekijk echte sets en boek online.',
    lede: t(
      'Van twee nagels met swirls tot een ander design op elke nagel: kies je level, je kleur en je vorm.',
      'From two nails with swirls to a different design on every nail: choose your level, your colour and your shape.',
      'من ظفرين بالدوّامات إلى تصميم مختلف لكل ظفر: اختاري المستوى واللون والشكل.',
      'De deux ongles avec des swirls à un design différent sur chaque ongle : choisis ton niveau, ta couleur et ta forme.',
      'Von zwei Nägeln mit Swirls bis zu einem anderen Design auf jedem Nagel: Wähl dein Level, deine Farbe und deine Form.',
      'Da due unghie con swirl a un design diverso su ogni unghia: scegli livello, colore e forma.',
    ),
    about: {
      title: t('Altijd op een laag *BIAB*.', 'Always on a layer of *BIAB*.', 'دائمًا فوق طبقة *BIAB*.', 'Toujours sur une couche de *BIAB*.', 'Immer auf einer Schicht *BIAB*.', 'Sempre su uno strato di *BIAB*.'),
      text: [
        t(
          'Bij Blanche is nail art altijd een complete set: een Russische manicure, een sterke laag BIAB en daarop je design. Zo blijft het net zo lang mooi als je nagels zelf: {d:biab-art-2}.',
          'At Blanche nail art is always a full set: a Russian manicure, a strong layer of BIAB and your design on top. That way it lasts as long as your nails do: {d:biab-art-2}.',
          'في Blanche رسم الأظافر مجموعة كاملة دائمًا: مانيكير روسي وطبقة BIAB قوية وفوقها تصميمك. هكذا يبقى جميلًا طوال مدة أظافرك: {d:biab-art-2}.',
          'Chez Blanche, le nail art est toujours un set complet : une manucure russe, une couche solide de BIAB et ton design par-dessus. Il tient donc aussi longtemps que tes ongles : {d:biab-art-2}.',
          'Bei Blanche ist Nail Art immer ein komplettes Set: russische Maniküre, eine starke Schicht BIAB und darauf dein Design. So bleibt es so lange schön wie deine Nägel: {d:biab-art-2}.',
          'Da Blanche la nail art è sempre un set completo: manicure russa, uno strato resistente di BIAB e sopra il tuo design. Così dura quanto le tue unghie: {d:biab-art-2}.',
        ),
        t(
          'Heb je een foto van een set die je mooi vindt? Voeg hem toe als je boekt, dan weet je stylist precies wat je zoekt.',
          'Do you have a photo of a set you love? Add it when you book, so your stylist knows exactly what you are after.',
          'لديك صورة لمجموعة أعجبتك؟ أضيفيها عند الحجز لتعرف خبيرتك بالضبط ما تريدين.',
          'Tu as une photo d’un set que tu adores ? Ajoute-la en réservant, ta styliste saura exactement ce que tu veux.',
          'Hast du ein Foto von einem Set, das dir gefällt? Füg es bei der Buchung hinzu, dann weiß deine Stylistin genau, was du möchtest.',
          'Hai la foto di un set che ti piace? Aggiungila quando prenoti, così la tua stylist sa esattamente cosa cerchi.',
        ),
      ],
    },
    faq: [
      [
        t('Wat kost nail art in Nijmegen?', 'What does nail art cost in Nijmegen?', 'كم يكلّف رسم الأظافر في Nijmegen؟', 'Combien coûte le nail art à Nijmegen ?', 'Was kostet Nail Art in Nijmegen?', 'Quanto costa la nail art a Nijmegen?'),
        t(
          'Bij Blanche kost een complete set met nail art {p:biab-art-1} (level 1), {p:biab-art-2} (level 2) of {p:biab-art-3} tot {p2:biab-art-3} (level 3). De BIAB en de Russische manicure zitten daarbij.',
          'At Blanche a full set with nail art costs {p:biab-art-1} (level 1), {p:biab-art-2} (level 2) or {p:biab-art-3} to {p2:biab-art-3} (level 3). BIAB and the Russian manicure are included.',
          'في Blanche تكلّف المجموعة الكاملة مع رسم الأظافر {p:biab-art-1} (المستوى 1) أو {p:biab-art-2} (المستوى 2) أو من {p:biab-art-3} إلى {p2:biab-art-3} (المستوى 3)، شاملةً BIAB والمانيكير الروسي.',
          'Chez Blanche, un set complet avec nail art coûte {p:biab-art-1} (niveau 1), {p:biab-art-2} (niveau 2) ou de {p:biab-art-3} à {p2:biab-art-3} (niveau 3). Le BIAB et la manucure russe sont compris.',
          'Bei Blanche kostet ein komplettes Set mit Nail Art {p:biab-art-1} (Level 1), {p:biab-art-2} (Level 2) oder {p:biab-art-3} bis {p2:biab-art-3} (Level 3). BIAB und russische Maniküre sind inklusive.',
          'Da Blanche un set completo con nail art costa {p:biab-art-1} (livello 1), {p:biab-art-2} (livello 2) o da {p:biab-art-3} a {p2:biab-art-3} (livello 3). BIAB e manicure russa sono inclusi.',
        ),
      ],
      [
        t('Hoe lang duurt een set met nail art?', 'How long does a set with nail art take?', 'كم تستغرق مجموعة مع رسم الأظافر؟', 'Combien de temps dure un set avec nail art ?', 'Wie lange dauert ein Set mit Nail Art?', 'Quanto dura un set con nail art?'),
        t(
          'Reken op {m:biab-art-1} minuten voor level 1, {m:biab-art-2} voor level 2 en {m:biab-art-3} voor level 3.',
          'Count on {m:biab-art-1} minutes for level 1, {m:biab-art-2} for level 2 and {m:biab-art-3} for level 3.',
          'حوالي {m:biab-art-1} دقيقة للمستوى 1 و{m:biab-art-2} للمستوى 2 و{m:biab-art-3} للمستوى 3.',
          'Compte {m:biab-art-1} minutes pour le niveau 1, {m:biab-art-2} pour le niveau 2 et {m:biab-art-3} pour le niveau 3.',
          'Rechne mit {m:biab-art-1} Minuten für Level 1, {m:biab-art-2} für Level 2 und {m:biab-art-3} für Level 3.',
          'Conta {m:biab-art-1} minuti per il livello 1, {m:biab-art-2} per il livello 2 e {m:biab-art-3} per il livello 3.',
        ),
      ],
      [
        t('Doen jullie ook gellak zonder BIAB?', 'Do you also do gel polish without BIAB?', 'هل تضعون طلاء الجل من دون BIAB؟', 'Faites-vous aussi du semi-permanent sans BIAB ?', 'Macht ihr auch Gellack ohne BIAB?', 'Fate anche il semipermanente senza BIAB?'),
        t(
          'Nee, kleur komt bij Blanche altijd op een laag BIAB. Een gelkleur op al je nagels is level 2.',
          'No, at Blanche colour always goes on a layer of BIAB. A gel colour on all your nails is level 2.',
          'لا، في Blanche يوضع اللون دائمًا فوق طبقة BIAB. لون جل على كل الأظافر هو المستوى 2.',
          'Non, chez Blanche la couleur se pose toujours sur une couche de BIAB. Une couleur de gel sur tous les ongles, c’est le niveau 2.',
          'Nein, bei Blanche kommt Farbe immer auf eine Schicht BIAB. Eine Gel-Farbe auf allen Nägeln ist Level 2.',
          'No, da Blanche il colore va sempre su uno strato di BIAB. Un colore gel su tutte le unghie è il livello 2.',
        ),
      ],
      'faq_nails_2',
    ],
  },

  manicure: {
    title: 'Manicure in Nijmegen: verzorgde nagels · Blanche',
    description: 'Manicure in Nijmegen bij Blanche: nagelriemen netjes verwijderd en je nagels gevijld of geknipt, zonder kleur. {m:manicure} minuten, {p:manicure}. Boek online.',
    about: {
      title: t('Verzorgd, *zonder kleur*.', 'Groomed, *no colour*.', 'عناية *دون لون*.', 'Soignés, *sans couleur*.', 'Gepflegt, *ohne Farbe*.', 'Curate, *senza colore*.'),
      text: [
        t(
          'Bij een manicure verwijderen we je nagelriemen netjes en vijlen of knippen we je nagels in model. Je nagels blijven helemaal naturel, zonder gel of kleur. In {m:manicure} minuten zien je handen er weer verzorgd uit.',
          'With a manicure we neatly remove your cuticles and file or clip your nails into shape. Your nails stay completely natural, without gel or colour. In {m:manicure} minutes your hands look groomed again.',
          'في المانيكير نزيل الجلد المحيط بالأظافر بعناية ونبرد أظافرك أو نقصّها بالشكل المناسب. تبقى أظافرك طبيعية تمامًا، دون جل أو لون. وخلال {m:manicure} دقيقة تبدو يداك مرتبتين من جديد.',
          'Pendant une manucure, on retire tes cuticules avec soin et on lime ou coupe tes ongles en forme. Tes ongles restent tout à fait naturels, sans gel ni couleur. En {m:manicure} minutes, tes mains sont à nouveau soignées.',
          'Bei einer Maniküre entfernen wir die Nagelhaut sauber und feilen oder schneiden deine Nägel in Form. Deine Nägel bleiben ganz natürlich, ohne Gel oder Farbe. Nach {m:manicure} Minuten sehen deine Hände wieder gepflegt aus.',
          'Con la manicure rimuoviamo le cuticole con cura e limiamo o tagliamo le unghie in forma. Le unghie restano del tutto naturali, senza gel né colore. In {m:manicure} minuti le tue mani sono di nuovo curate.',
        ),
        t(
          'Wil je dat je nagels ook sterker worden en weken mooi blijven? Kies dan BIAB nagels: daar hoort een Russische manicure altijd bij.',
          'Would you like your nails to get stronger too and stay pretty for weeks? Choose BIAB nails: a Russian manicure is always part of that.',
          'هل تريدين أيضًا أن تصبح أظافرك أقوى وتبقى جميلة لأسابيع؟ اختاري أظافر BIAB: فهي تشمل دائمًا مانيكيرًا روسيًا.',
          'Tu veux aussi des ongles plus forts, beaux pendant des semaines ? Choisis les ongles BIAB : une manucure russe en fait toujours partie.',
          'Sollen deine Nägel auch stärker werden und wochenlang schön bleiben? Dann nimm BIAB-Nägel: Eine russische Maniküre gehört immer dazu.',
          'Vuoi anche unghie più forti e belle per settimane? Scegli le unghie BIAB: la manicure russa è sempre inclusa.',
        ),
      ],
    },
    faq: [
      [
        t('Wat kost een manicure in Nijmegen?', 'What does a manicure cost in Nijmegen?', 'كم يكلّف المانيكير في Nijmegen؟', 'Combien coûte une manucure à Nijmegen ?', 'Was kostet eine Maniküre in Nijmegen?', 'Quanto costa una manicure a Nijmegen?'),
        t(
          'Bij Blanche kost een manicure {p:manicure} en duurt hij {m:manicure} minuten.',
          'At Blanche a manicure costs {p:manicure} and takes {m:manicure} minutes.',
          'في Blanche يكلّف المانيكير {p:manicure} ويستغرق {m:manicure} دقيقة.',
          'Chez Blanche, une manucure coûte {p:manicure} et dure {m:manicure} minutes.',
          'Bei Blanche kostet eine Maniküre {p:manicure} und dauert {m:manicure} Minuten.',
          'Da Blanche una manicure costa {p:manicure} e dura {m:manicure} minuti.',
        ),
      ],
      [
        t('Wat is een Russische manicure?', 'What is a Russian manicure?', 'ما هو المانيكير الروسي؟', 'Qu’est-ce qu’une manucure russe ?', 'Was ist eine russische Maniküre?', 'Cos’è una manicure russa?'),
        t(
          'Een droge manicure waarbij de nagelriemen heel precies worden verwijderd, tot vlak langs de nagel. Je nagel ziet er strak uit en BIAB sluit er mooi op aan. Bij Blanche hoort hij bij elke BIAB-behandeling voor je handen.',
          'A dry manicure in which the cuticles are removed very precisely, right along the nail. Your nail looks crisp and BIAB sits neatly against it. At Blanche it is part of every BIAB treatment for your hands.',
          'مانيكير جاف يُزال فيه الجلد المحيط بدقة كبيرة على طول حافة الظفر. يبدو ظفرك أنيقًا ويلتصق به BIAB بإحكام. وهو في Blanche جزء من كل خدمة BIAB لليدين.',
          'Une manucure à sec où les cuticules sont retirées avec une grande précision, au ras de l’ongle. L’ongle est net et le BIAB s’y pose parfaitement. Chez Blanche, elle fait partie de chaque soin BIAB pour les mains.',
          'Eine trockene Maniküre, bei der die Nagelhaut sehr präzise bis dicht an den Nagel entfernt wird. Der Nagel sieht sauber aus und BIAB liegt schön an. Bei Blanche gehört sie zu jeder BIAB-Behandlung für die Hände.',
          'Una manicure a secco in cui le cuticole vengono rimosse con grande precisione, lungo il bordo dell’unghia. L’unghia appare pulita e il BIAB aderisce bene. Da Blanche fa parte di ogni trattamento BIAB per le mani.',
        ),
      ],
    ],
  },

  'biab-teennagels': {
    title: 'BIAB teennagels in Nijmegen: nude of French · Blanche',
    description: 'BIAB op je teennagels in Nijmegen: nude voor {p:toes-nude} of met French tip voor {p:toes-french}, {d:toes-nude} mooi. Bekijk de prijzen en boek online bij Blanche.',
    about: {
      title: t('Mooie tenen, *wekenlang*.', 'Pretty toes, *for weeks*.', 'قدمان أنيقتان *لأسابيع*.', 'De jolis pieds, *pendant des semaines*.', 'Schöne Füße, *wochenlang*.', 'Piedi curati, *per settimane*.'),
      text: [
        t(
          'Met BIAB op je teennagels zien je voeten er weken verzorgd uit: in sandalen, op vakantie of gewoon thuis. Teennagels groeien langzamer dan vingernagels, dus het resultaat blijft {d:toes-nude} mooi.',
          'With BIAB on your toenails your feet look groomed for weeks: in sandals, on holiday or simply at home. Toenails grow more slowly than fingernails, so the result lasts {d:toes-nude}.',
          'مع BIAB على أظافر القدمين تبدو قدماك مرتبتين لأسابيع: في الصندل أو في العطلة أو في البيت. تنمو أظافر القدمين أبطأ من أظافر اليدين، لذلك تبقى النتيجة جميلة {d:toes-nude}.',
          'Avec du BIAB sur tes orteils, tes pieds restent soignés pendant des semaines : en sandales, en vacances ou simplement à la maison. Les ongles des pieds poussent moins vite que ceux des mains, le résultat tient donc {d:toes-nude}.',
          'Mit BIAB auf den Fußnägeln sehen deine Füße wochenlang gepflegt aus: in Sandalen, im Urlaub oder einfach zu Hause. Fußnägel wachsen langsamer als Fingernägel, darum bleibt das Ergebnis {d:toes-nude} schön.',
          'Con il BIAB sulle unghie dei piedi i tuoi piedi restano curati per settimane: nei sandali, in vacanza o semplicemente a casa. Le unghie dei piedi crescono più lentamente di quelle delle mani, quindi il risultato dura {d:toes-nude}.',
        ),
        t(
          'Je kiest een rustige nude of een strakke French tip. Het is een cosmetische behandeling: we verwijderen geen eelt en geven geen medische voetzorg.',
          'You choose a calm nude or a crisp French tip. It is a cosmetic treatment: we do not remove calluses or give medical foot care.',
          'تختارين نود هادئًا أو طرفًا فرنسيًا أنيقًا. إنها خدمة تجميلية: لا نزيل الجلد القاسي ولا نقدّم رعاية طبية للقدمين.',
          'Tu choisis un nude discret ou une french bien nette. C’est un soin esthétique : on ne retire pas les callosités et on ne fait pas de soins médicaux des pieds.',
          'Du wählst ein ruhiges Nude oder eine saubere French-Spitze. Die Behandlung ist rein kosmetisch: Wir entfernen keine Hornhaut und bieten keine medizinische Fußpflege an.',
          'Scegli un nude discreto o una french precisa. È un trattamento estetico: non rimuoviamo i calli e non offriamo cure mediche per i piedi.',
        ),
      ],
    },
    faq: [
      [
        t('Wat kost BIAB op je tenen?', 'What does BIAB on your toes cost?', 'كم يكلّف BIAB لأظافر القدمين؟', 'Combien coûte le BIAB sur les orteils ?', 'Was kostet BIAB auf den Fußnägeln?', 'Quanto costa il BIAB sui piedi?'),
        t(
          'BIAB nude op je teennagels kost {p:toes-nude} en duurt {m:toes-nude} minuten. Met een French tip is het {p:toes-french} en {m:toes-french} minuten.',
          'BIAB nude on your toenails costs {p:toes-nude} and takes {m:toes-nude} minutes. With a French tip it is {p:toes-french} and {m:toes-french} minutes.',
          'يكلّف BIAB nude لأظافر القدمين {p:toes-nude} ويستغرق {m:toes-nude} دقيقة. ومع الطرف الفرنسي {p:toes-french} و{m:toes-french} دقيقة.',
          'Le BIAB nude sur les orteils coûte {p:toes-nude} et dure {m:toes-nude} minutes. Avec une french, c’est {p:toes-french} et {m:toes-french} minutes.',
          'BIAB Nude auf den Fußnägeln kostet {p:toes-nude} und dauert {m:toes-nude} Minuten. Mit French-Spitze sind es {p:toes-french} und {m:toes-french} Minuten.',
          'Il BIAB nude sulle unghie dei piedi costa {p:toes-nude} e dura {m:toes-nude} minuti. Con la french costa {p:toes-french} e dura {m:toes-french} minuti.',
        ),
      ],
      [
        t('Doen jullie ook pedicure?', 'Do you also do pedicures?', 'هل تقدّمون الباديكير أيضًا؟', 'Faites-vous aussi des pédicures ?', 'Macht ihr auch Pediküre?', 'Fate anche la pedicure?'),
        t(
          'We doen BIAB op je teennagels, in nude of French. Een pedicure met eeltverwijdering of medische voetzorg doen we niet.',
          'We do BIAB on your toenails, in nude or French. We do not do pedicures with callus removal or medical foot care.',
          'نقدّم BIAB لأظافر القدمين، بلون نود أو فرنسي. لا نقدّم باديكير مع إزالة الجلد القاسي أو رعاية طبية للقدمين.',
          'On fait du BIAB sur tes orteils, en nude ou en french. On ne propose pas de pédicure avec retrait des callosités ni de soins médicaux des pieds.',
          'Wir machen BIAB auf deinen Fußnägeln, in Nude oder French. Eine Pediküre mit Hornhautentfernung oder medizinische Fußpflege bieten wir nicht an.',
          'Facciamo il BIAB sulle unghie dei piedi, in nude o french. Non facciamo pedicure con rimozione dei calli né cure mediche per i piedi.',
        ),
      ],
    ],
  },

  'biab-verwijderen': {
    title: 'BIAB verwijderen in Nijmegen · Blanche',
    description: 'BIAB laten verwijderen in Nijmegen, zonder je eigen nagel te beschadigen. Netjes gedaan in {m:biab-removal} minuten, voor {p:biab-removal}. Boek online bij Blanche.',
    about: {
      title: t('Netjes eraf, *je nagel heel*.', 'Off neatly, *your nail intact*.', 'إزالة نظيفة *وظفرك سليم*.', 'Retiré proprement, *ongle intact*.', 'Sauber entfernt, *Nagel heil*.', 'Via con cura, *unghia intatta*.'),
      text: [
        t(
          'Laat BIAB altijd in de studio verwijderen. We halen de gel er voorzichtig af, zonder je eigen nagel te beschadigen. Daarna is je nagel weer helemaal naturel.',
          'Always have BIAB removed in the studio. We take the gel off carefully, without harming your own nail. Afterwards your nail is completely natural again.',
          'أزيلي BIAB دائمًا في الاستوديو. نزيل الجل بحذر دون إيذاء ظفرك الطبيعي، ليعود ظفرك بعدها طبيعيًا تمامًا.',
          'Fais toujours retirer ton BIAB au studio. On enlève le gel avec précaution, sans abîmer ton ongle. Ensuite, ton ongle est de nouveau tout à fait naturel.',
          'Lass BIAB immer im Studio entfernen. Wir nehmen das Gel vorsichtig ab, ohne deinen eigenen Nagel zu schädigen. Danach ist dein Nagel wieder ganz natürlich.',
          'Fai sempre rimuovere il BIAB in studio. Togliamo il gel con attenzione, senza rovinare la tua unghia, che poi torna del tutto naturale.',
        ),
        t(
          'Wil je meteen een nieuwe set? Boek dan BIAB nagels of nail art en zet in de notitie dat er nog een oude set op zit, dan plant de studio er tijd voor in.',
          'Would you like a new set straight away? Book BIAB nails or nail art and put in the note that you still have an old set on, and the studio plans the time for it.',
          'تريدين مجموعة جديدة مباشرة؟ احجزي أظافر BIAB أو رسم أظافر واكتبي في الملاحظة أن لديك مجموعة قديمة، وسيخصّص الاستوديو الوقت اللازم.',
          'Tu veux un nouveau set tout de suite ? Réserve des ongles BIAB ou du nail art et note que tu as encore un ancien set : le studio prévoit le temps qu’il faut.',
          'Möchtest du gleich ein neues Set? Dann buch BIAB-Nägel oder Nail Art und schreib in die Notiz, dass noch ein altes Set drauf ist. Das Studio plant die Zeit dafür ein.',
          'Vuoi subito un nuovo set? Prenota le unghie BIAB o la nail art e scrivi nella nota che hai ancora il vecchio set: lo studio prevede il tempo necessario.',
        ),
      ],
    },
    faq: [
      [
        t('Kan ik BIAB zelf verwijderen?', 'Can I remove BIAB myself?', 'هل يمكنني إزالة BIAB بنفسي؟', 'Puis-je retirer le BIAB moi-même ?', 'Kann ich BIAB selbst entfernen?', 'Posso rimuovere il BIAB da sola?'),
        t(
          'Liever niet. Als je de gel lostrekt of wegvijlt, gaat er snel een laagje van je eigen nagel mee. In de studio is het in {m:biab-removal} minuten gedaan.',
          'Better not. If you pull or file the gel off, a layer of your own nail easily comes with it. In the studio it takes {m:biab-removal} minutes.',
          'من الأفضل ألا تفعلي. إذا نزعتِ الجل أو بردتِه قد تزول معه طبقة من ظفرك. في الاستوديو ننتهي خلال {m:biab-removal} دقيقة.',
          'Mieux vaut éviter. En arrachant ou en limant le gel, tu emportes vite une couche de ton ongle. Au studio, c’est fait en {m:biab-removal} minutes.',
          'Lieber nicht. Wenn du das Gel abziehst oder wegfeilst, geht schnell eine Schicht deines eigenen Nagels mit. Im Studio ist es in {m:biab-removal} Minuten erledigt.',
          'Meglio di no. Se stacchi o limi il gel, è facile portare via uno strato della tua unghia. In studio bastano {m:biab-removal} minuti.',
        ),
      ],
      [
        t('Wat kost BIAB verwijderen in Nijmegen?', 'What does BIAB removal cost in Nijmegen?', 'كم تكلّف إزالة BIAB في Nijmegen؟', 'Combien coûte le retrait du BIAB à Nijmegen ?', 'Was kostet es in Nijmegen, BIAB entfernen zu lassen?', 'Quanto costa rimuovere il BIAB a Nijmegen?'),
        t('Bij Blanche kost het {p:biab-removal}.', 'At Blanche it costs {p:biab-removal}.', 'في Blanche تكلّف {p:biab-removal}.', 'Chez Blanche, il coûte {p:biab-removal}.', 'Bei Blanche kostet es {p:biab-removal}.', 'Da Blanche costa {p:biab-removal}.'),
      ],
    ],
  },

  'korean-lash-lift': {
    title: 'Korean lash lift in Nijmegen (wimperlifting) · Blanche',
    description: 'Korean lash lift in Nijmegen: je eigen wimpers gelift vanaf de wortel, {d:lash-lift} mooi, zonder extensions. {p:lash-lift}, met verven {p:lash-lift-tint}. Boek online.',
    about: {
      title: t('Je eigen wimpers, *gelift*.', 'Your own lashes, *lifted*.', 'رموشك الطبيعية *مرفوعة*.', 'Tes propres cils, *rehaussés*.', 'Deine eigenen Wimpern, *geliftet*.', 'Le tue ciglia, *sollevate*.'),
      text: [
        t(
          'Een Korean lash lift is een zachte wimperlifting. Je eigen wimpers worden vanaf de wortel omhoog gezet en blijven zo {d:lash-lift} mooi. Er komen geen extensions aan te pas.',
          'A Korean lash lift is a gentle lash lift. Your own lashes are lifted from the root and stay that way for {d:lash-lift}. No extensions involved.',
          'الـ Korean lash lift هو رفع لطيف للرموش. تُرفع رموشك الطبيعية من الجذور وتبقى كذلك {d:lash-lift}، من دون رموش صناعية.',
          'Le Korean lash lift est un rehaussement de cils tout en douceur. Tes propres cils sont relevés dès la racine et le restent {d:lash-lift}. Sans aucune extension.',
          'Ein Korean Lash Lift ist ein sanftes Wimpernlifting. Deine eigenen Wimpern werden vom Ansatz an angehoben und bleiben {d:lash-lift} so. Ganz ohne Extensions.',
          'Il Korean lash lift è una laminazione ciglia delicata. Le tue ciglia vengono sollevate dalla radice e restano così {d:lash-lift}. Senza extension.',
        ),
        t(
          'Samen kiezen we de krul: zacht en natuurlijk, of juist extra open. Laat je je wimpers meteen verven, dan zijn ze donker tot in de puntjes en kan de mascara vaak in je tas blijven.',
          'Together we choose the curl: soft and natural, or extra open. Have your lashes tinted at the same time and they are dark to the very tips, so the mascara can often stay in your bag.',
          'نختار معًا الانحناءة: ناعمة وطبيعية، أو أكثر انفتاحًا. وإذا صبغتِ رموشك في الموعد نفسه تصبح داكنة حتى أطرافها، فلا تحتاجين غالبًا إلى الماسكارا.',
          'On choisit ensemble la courbe : douce et naturelle, ou bien ouverte. Si tu fais teindre tes cils en même temps, ils sont foncés jusqu’aux pointes et le mascara peut souvent rester dans ton sac.',
          'Gemeinsam wählen wir den Schwung: weich und natürlich oder extra offen. Lässt du deine Wimpern gleich mitfärben, sind sie bis in die Spitzen dunkel, und die Mascara kann oft in der Tasche bleiben.',
          'Scegliamo insieme la curva: morbida e naturale, o più aperta. Se nello stesso appuntamento fai anche la tinta, le ciglia sono scure fino alle punte e il mascara può spesso restare in borsa.',
        ),
      ],
    },
    faq: [
      [
        t('Wat kost een lash lift in Nijmegen?', 'What does a lash lift cost in Nijmegen?', 'كم يكلّف رفع الرموش في Nijmegen؟', 'Combien coûte un rehaussement de cils à Nijmegen ?', 'Was kostet ein Lash Lift in Nijmegen?', 'Quanto costa un lash lift a Nijmegen?'),
        t(
          'Bij Blanche kost een Korean lash lift {p:lash-lift}, met verven {p:lash-lift-tint}. Alleen je wimpers laten verven kan ook, voor {p:lash-tint}.',
          'At Blanche a Korean lash lift costs {p:lash-lift}, with a tint {p:lash-lift-tint}. Just having your lashes tinted is possible too, for {p:lash-tint}.',
          'في Blanche يكلّف الـ Korean lash lift {p:lash-lift}، ومع الصبغ {p:lash-lift-tint}. ويمكنك أيضًا صبغ الرموش فقط مقابل {p:lash-tint}.',
          'Chez Blanche, le Korean lash lift coûte {p:lash-lift}, et {p:lash-lift-tint} avec la teinture. La teinture seule est possible aussi, pour {p:lash-tint}.',
          'Bei Blanche kostet ein Korean Lash Lift {p:lash-lift}, mit Färben {p:lash-lift-tint}. Nur die Wimpern färben geht auch, für {p:lash-tint}.',
          'Da Blanche il Korean lash lift costa {p:lash-lift}, con la tinta {p:lash-lift-tint}. Puoi fare anche solo la tinta, a {p:lash-tint}.',
        ),
      ],
      [
        t('Is een lash lift goed voor je wimpers?', 'Is a lash lift good for your lashes?', 'هل رفع الرموش جيد لرموشك؟', 'Un rehaussement est-il bon pour les cils ?', 'Ist ein Lash Lift gut für die Wimpern?', 'Il lash lift fa bene alle ciglia?'),
        t(
          'Een lash lift werkt met je eigen wimpers: er wordt niets aan vastgeplakt, dus er hangt ook geen gewicht aan. We sluiten af met een voedend serum. Houd tussen twee lifts {d:lash-lift} aan, dan zijn je wimpers weer vernieuwd.',
          'A lash lift works with your own lashes: nothing is glued on, so there is no extra weight on them. We finish with a nourishing serum. Leave {d:lash-lift} between two lifts, so your lashes have renewed themselves.',
          'يعتمد رفع الرموش على رموشك الطبيعية: لا يُلصق بها شيء، فلا تحمل وزنًا إضافيًا. وننهي الجلسة بسيروم مغذٍّ. اتركي بين جلستين {d:lash-lift} حتى تتجدد رموشك.',
          'Le rehaussement travaille avec tes propres cils : rien n’y est collé, ils ne portent donc aucun poids. On termine avec un sérum nourrissant. Laisse {d:lash-lift} entre deux séances, le temps que tes cils se renouvellent.',
          'Ein Lash Lift arbeitet mit deinen eigenen Wimpern: Es wird nichts angeklebt, also hängt auch kein Gewicht daran. Zum Schluss kommt ein pflegendes Serum. Lass zwischen zwei Lifts {d:lash-lift} Abstand, dann haben sich deine Wimpern erneuert.',
          'Il lash lift lavora sulle tue ciglia: non si incolla nulla, quindi non c’è peso in più. Finiamo con un siero nutriente. Tra un lift e l’altro lascia passare {d:lash-lift}, così le ciglia si rinnovano.',
        ),
      ],
      'faq_lashes_2',
      [
        t('Wat zijn de nadelen van een lash lift?', 'What are the downsides of a lash lift?', 'ما عيوب رفع الرموش؟', 'Quels sont les inconvénients d’un rehaussement de cils ?', 'Welche Nachteile hat ein Lash Lift?', 'Quali sono gli svantaggi del lash lift?'),
        t(
          'Je wimpers moeten de eerste 24 uur droog blijven, en na {d:lash-lift} is de krul eruit gegroeid. Heb je gevoelige ogen of een allergie, vertel het ons dan voor je afspraak.',
          'Your lashes have to stay dry for the first 24 hours, and after {d:lash-lift} the curl has grown out. If you have sensitive eyes or an allergy, tell us before your appointment.',
          'يجب أن تبقى رموشك جافة أول 24 ساعة. وتدوم الانحناءة {d:lash-lift} ثم تزول مع نمو الرموش. إن كانت عيناك حساستين أو لديك حساسية، أخبرينا قبل موعدك.',
          'Tes cils doivent rester au sec pendant les premières 24 heures, et la courbe s’estompe après {d:lash-lift}, quand les cils ont repoussé. Yeux sensibles ou allergie ? Dis-le-nous avant ton rendez-vous.',
          'Deine Wimpern müssen die ersten 24 Stunden trocken bleiben, und nach {d:lash-lift} ist der Schwung herausgewachsen. Hast du empfindliche Augen oder eine Allergie, sag uns vor dem Termin Bescheid.',
          'Le ciglia devono restare asciutte per le prime 24 ore, e la curva dura {d:lash-lift}, poi le ciglia ricrescono. Se hai gli occhi sensibili o un’allergia, diccelo prima dell’appuntamento.',
        ),
      ],
      'faq_lashes_3',
    ],
  },

  'wimpers-verven': {
    title: 'Wimpers verven in Nijmegen, klaar in {m:lash-tint} minuten · Blanche',
    description: 'Wimpers verven in Nijmegen: donkere wimpers tot in de puntjes, ook zonder mascara. {m:lash-tint} minuten, {p:lash-tint}, {d:lash-tint} mooi. Boek online bij Blanche.',
    about: {
      title: t('Donkere wimpers, *zonder mascara*.', 'Dark lashes, *no mascara*.', 'رموش داكنة *بلا ماسكارا*.', 'Des cils foncés, *sans mascara*.', 'Dunkle Wimpern, *ohne Mascara*.', 'Ciglia scure, *senza mascara*.'),
      text: [
        t(
          'De puntjes van je wimpers zijn vaak lichter dan je denkt. Als we ze verven, lijken je wimpers langer en voller en is je blik ook zonder make-up wakker.',
          'The tips of your lashes are often lighter than you think. Once tinted, your lashes look longer and fuller and your eyes look awake, even without make-up.',
          'أطراف رموشك غالبًا أفتح مما تظنين. بعد صبغها تبدو رموشك أطول وأكثف ونظرتك مشرقة حتى دون مكياج.',
          'Les pointes de tes cils sont souvent plus claires que tu ne le penses. Une fois teints, tes cils paraissent plus longs et plus fournis, et ton regard est éveillé même sans maquillage.',
          'Die Spitzen deiner Wimpern sind oft heller, als du denkst. Gefärbt wirken deine Wimpern länger und voller, und dein Blick ist auch ohne Make-up wach.',
          'Le punte delle ciglia sono spesso più chiare di quanto pensi. Con la tinta le ciglia sembrano più lunghe e folte e lo sguardo è sveglio anche senza trucco.',
        ),
        t(
          'Wil je ook meer krul? Kies dan de Korean lash lift met verven: je wimpers worden gelift en geverfd in één afspraak.',
          'Would you like more curl too? Choose the Korean lash lift with a tint: your lashes are lifted and tinted in one appointment.',
          'تريدين انحناءة أكثر أيضًا؟ اختاري الـ Korean lash lift مع الصبغ: رفع وصبغ في موعد واحد.',
          'Tu veux aussi plus de courbe ? Choisis le Korean lash lift avec teinture : tes cils sont rehaussés et teints en un seul rendez-vous.',
          'Möchtest du auch mehr Schwung? Dann nimm den Korean Lash Lift mit Färben: liften und färben in einem Termin.',
          'Vuoi anche più curva? Scegli il Korean lash lift con tinta: ciglia sollevate e tinte in un solo appuntamento.',
        ),
      ],
    },
    faq: [
      [
        t('Wat kost wimpers verven in Nijmegen?', 'What does a lash tint cost in Nijmegen?', 'كم يكلّف صبغ الرموش في Nijmegen؟', 'Combien coûte une teinture des cils à Nijmegen ?', 'Was kostet Wimpern färben in Nijmegen?', 'Quanto costa la tinta ciglia a Nijmegen?'),
        t(
          'Bij Blanche kost het {p:lash-tint} en duurt het {m:lash-tint} minuten.',
          'At Blanche it costs {p:lash-tint} and takes {m:lash-tint} minutes.',
          'في Blanche يكلّف {p:lash-tint} ويستغرق {m:lash-tint} دقيقة.',
          'Chez Blanche, elle coûte {p:lash-tint} et dure {m:lash-tint} minutes.',
          'Bei Blanche kostet es {p:lash-tint} und dauert {m:lash-tint} Minuten.',
          'Da Blanche costa {p:lash-tint} e dura {m:lash-tint} minuti.',
        ),
      ],
      [
        t('Hoe lang blijft wimperverf mooi?', 'How long does a lash tint last?', 'كم يدوم صبغ الرموش؟', 'Combien de temps tient une teinture des cils ?', 'Wie lange hält die Wimpernfarbe?', 'Quanto dura la tinta ciglia?'),
        t(
          'Het effect blijft {d:lash-tint} mooi, tot je wimpers vernieuwd zijn.',
          'It lasts {d:lash-tint}, until your lashes have renewed themselves.',
          'يدوم {d:lash-tint}، حتى تتجدد رموشك.',
          'Elle tient {d:lash-tint}, jusqu’à ce que tes cils se soient renouvelés.',
          'Sie hält {d:lash-tint}, bis sich deine Wimpern erneuert haben.',
          'Dura {d:lash-tint}, finché le ciglia non si rinnovano.',
        ),
      ],
      [
        t('Kan iedereen zijn wimpers laten verven?', 'Can anyone have their lashes tinted?', 'هل يناسب صبغ الرموش الجميع؟', 'Tout le monde peut-il se faire teindre les cils ?', 'Kann sich jeder die Wimpern färben lassen?', 'Tutti possono fare la tinta ciglia?'),
        t(
          'Heb je gevoelige ogen, of reageerde je eerder op haarverf of wimperverf? Laat het ons dan weten voordat je boekt.',
          'Do you have sensitive eyes, or have you reacted to hair or lash dye before? Then let us know before you book.',
          'إن كانت عيناك حساستين أو سبق أن تحسّستِ من صبغة الشعر أو الرموش، فأخبرينا قبل الحجز.',
          'Tu as les yeux sensibles, ou tu as déjà réagi à une teinture pour cheveux ou pour cils ? Dis-le-nous avant de réserver.',
          'Hast du empfindliche Augen oder schon einmal auf Haar- oder Wimpernfarbe reagiert? Dann sag uns vor der Buchung Bescheid.',
          'Hai gli occhi sensibili o hai già avuto reazioni a tinte per capelli o ciglia? Faccelo sapere prima di prenotare.',
        ),
      ],
    ],
  },

  'brow-lamination': {
    title: 'Brow lamination in Nijmegen: vollere wenkbrauwen · Blanche',
    description: 'Brow lamination in Nijmegen: je wenkbrauwen voller, in model en {d:brow-lamination} mooi. {p:brow-lamination}, met verven {p:brow-lamination-tint}. Boek online bij Blanche.',
    about: {
      title: t('Vollere brows, *de hele dag*.', 'Fuller brows, *all day long*.', 'حواجب أكثف *طوال اليوم*.', 'Des sourcils plus fournis, *toute la journée*.', 'Vollere Brauen, *den ganzen Tag*.', 'Sopracciglia più piene, *tutto il giorno*.'),
      text: [
        t(
          'Bij brow lamination, ook wel wenkbrauwlift genoemd, geven we je wenkbrauwhaartjes een nieuwe richting en fixeren we ze. Open plekjes vallen minder op en je brows ogen voller, zonder dat je ze elke ochtend hoeft bij te tekenen.',
          'With brow lamination, also called a brow lift, we set your brow hairs in a new direction and fix them. Gaps stand out less and your brows look fuller, without having to fill them in every morning.',
          'في الـ brow lamination، ويُسمّى أيضًا رفع الحواجب، نعطي شعيرات حاجبيك اتجاهًا جديدًا ونثبّتها. تقل الفراغات الظاهرة وتبدو حواجبك أكثف، دون رسمها كل صباح.',
          'Avec le brow lamination, aussi appelé rehaussement des sourcils, on donne une nouvelle direction aux poils et on les fixe. Les petits trous se voient moins et tes sourcils paraissent plus fournis, sans avoir à les redessiner chaque matin.',
          'Bei der Brow Lamination, auch Brauenlifting genannt, geben wir deinen Brauenhärchen eine neue Richtung und fixieren sie. Lücken fallen weniger auf und deine Brauen wirken voller, ohne dass du sie jeden Morgen nachzeichnen musst.',
          'Con la brow lamination, detta anche laminazione sopracciglia, diamo ai peli una nuova direzione e li fissiamo. I vuoti si notano meno e le sopracciglia sembrano più piene, senza doverle ridisegnare ogni mattina.',
        ),
        t(
          'We meten je brows eerst uit op je gezicht en kiezen samen de vorm. Laat je ze meteen verven, dan zie je ook de lichtste haartjes en valt de vorm nog meer op.',
          'First we map your brows to your face and choose the shape together. Have them tinted at the same time and even the lightest hairs show, so the shape stands out more.',
          'نقيس أولًا حواجبك على ملامح وجهك ونختار الشكل معًا. وإذا صبغتِها في الموعد نفسه تظهر حتى أفتح الشعيرات ويبرز الشكل أكثر.',
          'On dessine d’abord tes sourcils selon ton visage et on choisit la forme ensemble. Avec la teinture en plus, même les poils les plus clairs se voient et la forme ressort davantage.',
          'Zuerst vermessen wir deine Brauen am Gesicht und wählen gemeinsam die Form. Lässt du sie gleich mitfärben, sieht man auch die hellsten Härchen und die Form kommt noch besser zur Geltung.',
          'Prima mappiamo le sopracciglia sul tuo viso e scegliamo insieme la forma. Con la tinta nello stesso appuntamento si vedono anche i peli più chiari e la forma risalta di più.',
        ),
      ],
    },
    faq: [
      [
        t('Wat kost brow lamination in Nijmegen?', 'What does brow lamination cost in Nijmegen?', 'كم يكلّف الـ brow lamination في Nijmegen؟', 'Combien coûte un brow lamination à Nijmegen ?', 'Was kostet eine Brow Lamination in Nijmegen?', 'Quanto costa la brow lamination a Nijmegen?'),
        t(
          'Bij Blanche kost brow lamination {p:brow-lamination}, met verven {p:brow-lamination-tint}. Alleen epileren en bijknippen kost {p:brow-shape}.',
          'At Blanche brow lamination costs {p:brow-lamination}, with a tint {p:brow-lamination-tint}. Just tweezing and trimming costs {p:brow-shape}.',
          'في Blanche يكلّف {p:brow-lamination}، ومع الصبغ {p:brow-lamination-tint}. أما نتف الحواجب وقصّها فقط فيكلّف {p:brow-shape}.',
          'Chez Blanche, le brow lamination coûte {p:brow-lamination}, et {p:brow-lamination-tint} avec la teinture. L’épilation et la taille seules coûtent {p:brow-shape}.',
          'Bei Blanche kostet die Brow Lamination {p:brow-lamination}, mit Färben {p:brow-lamination-tint}. Nur zupfen und trimmen kostet {p:brow-shape}.',
          'Da Blanche la brow lamination costa {p:brow-lamination}, con la tinta {p:brow-lamination-tint}. Solo pinzetta e taglio costano {p:brow-shape}.',
        ),
      ],
      'faq_brows_2',
      [
        t('Wat zijn de nadelen van brow lamination?', 'What are the downsides of brow lamination?', 'ما عيوب الـ brow lamination؟', 'Quels sont les inconvénients du brow lamination ?', 'Welche Nachteile hat eine Brow Lamination?', 'Quali sono gli svantaggi della brow lamination?'),
        t(
          'Je brows moeten de eerste 24 uur droog blijven, zonder make-up erop. Na {d:brow-lamination} is het resultaat eruit gegroeid. Heb je een gevoelige huid, vertel het ons dan voor je afspraak.',
          'Your brows have to stay dry for the first 24 hours, without make-up on them. After {d:brow-lamination} the result has grown out. If your skin is sensitive, tell us before your appointment.',
          'يجب أن تبقى حواجبك جافة ودون مكياج أول 24 ساعة. وتدوم النتيجة {d:brow-lamination} ثم تزول مع نمو الشعر. إن كانت بشرتك حساسة، أخبرينا قبل موعدك.',
          'Tes sourcils doivent rester au sec et sans maquillage pendant les premières 24 heures. Après {d:brow-lamination}, l’effet s’estompe avec la repousse. Peau sensible ? Dis-le-nous avant ton rendez-vous.',
          'Deine Brauen müssen die ersten 24 Stunden trocken und ohne Make-up bleiben. Nach {d:brow-lamination} ist das Ergebnis herausgewachsen. Hast du empfindliche Haut, sag uns vor dem Termin Bescheid.',
          'Le sopracciglia devono restare asciutte e senza trucco per le prime 24 ore. L’effetto dura {d:brow-lamination}, poi i peli ricrescono. Se hai la pelle sensibile, diccelo prima dell’appuntamento.',
        ),
      ],
      'faq_brows_3',
    ],
  },

  'wenkbrauwen-epileren': {
    title: 'Wenkbrauwen epileren in Nijmegen: brow shaping · Blanche',
    description: 'Wenkbrauwen epileren en bijknippen in Nijmegen, in de vorm die bij je gezicht past. Brow shaping bij Blanche: {m:brow-shape} minuten, {p:brow-shape}. Boek online.',
    about: {
      title: t('De vorm die *bij jou* past.', 'The shape that *suits you*.', 'الشكل الذي *يناسبك*.', 'La forme qui *te va*.', 'Die Form, die *zu dir* passt.', 'La forma *giusta per te*.'),
      text: [
        t(
          'Bij brow shaping kijken we eerst naar je gezicht en kiezen we samen de vorm. Daarna epileren we de haartjes die erbuiten vallen en knippen we te lange haartjes bij.',
          'With brow shaping we look at your face first and choose the shape together. Then we tweeze the hairs that fall outside it and trim the ones that are too long.',
          'في الـ brow shaping ننظر أولًا إلى ملامح وجهك ونختار الشكل معًا. ثم ننتف الشعيرات الخارجة عنه ونقصّ الطويلة منها.',
          'Pour le brow shaping, on regarde d’abord ton visage et on choisit la forme ensemble. Ensuite, on épile à la pince les poils qui dépassent et on taille ceux qui sont trop longs.',
          'Beim Brow Shaping schauen wir zuerst auf dein Gesicht und wählen gemeinsam die Form. Danach zupfen wir die Härchen außerhalb der Form und kürzen die zu langen.',
          'Con il brow shaping guardiamo prima il tuo viso e scegliamo insieme la forma. Poi togliamo con la pinzetta i peli in eccesso e accorciamo quelli troppo lunghi.',
        ),
        t(
          'Het resultaat blijft {d:brow-shape} mooi. Wil je dat je brows ook voller ogen en de hele dag op hun plek blijven? Kies dan brow lamination.',
          'The result lasts {d:brow-shape}. Would you like your brows to look fuller too and stay in place all day? Then choose brow lamination.',
          'تبقى النتيجة جميلة {d:brow-shape}. تريدين أيضًا حواجب أكثف تبقى في مكانها طوال اليوم؟ اختاري الـ brow lamination.',
          'Le résultat tient {d:brow-shape}. Tu veux aussi des sourcils plus fournis, qui restent en place toute la journée ? Choisis le brow lamination.',
          'Das Ergebnis bleibt {d:brow-shape} schön. Sollen deine Brauen auch voller wirken und den ganzen Tag an ihrem Platz bleiben? Dann nimm die Brow Lamination.',
          'Il risultato dura {d:brow-shape}. Vuoi anche sopracciglia più piene, al loro posto tutto il giorno? Scegli la brow lamination.',
        ),
      ],
    },
    faq: [
      [
        t('Wat kost wenkbrauwen epileren in Nijmegen?', 'What does brow shaping cost in Nijmegen?', 'كم يكلّف الـ brow shaping في Nijmegen؟', 'Combien coûte une épilation des sourcils à Nijmegen ?', 'Was kostet Augenbrauen zupfen in Nijmegen?', 'Quanto costa sistemare le sopracciglia a Nijmegen?'),
        t(
          'Bij Blanche kost het {p:brow-shape} en duurt het {m:brow-shape} minuten.',
          'At Blanche it costs {p:brow-shape} and takes {m:brow-shape} minutes.',
          'في Blanche يكلّف {p:brow-shape} ويستغرق {m:brow-shape} دقيقة.',
          'Chez Blanche, elle coûte {p:brow-shape} et dure {m:brow-shape} minutes.',
          'Bei Blanche kostet es {p:brow-shape} und dauert {m:brow-shape} Minuten.',
          'Da Blanche costa {p:brow-shape} e dura {m:brow-shape} minuti.',
        ),
      ],
      [
        t('Hoe vaak moet je je wenkbrauwen laten epileren?', 'How often should you have your brows shaped?', 'كم مرة ينبغي تشكيل الحواجب؟', 'À quelle fréquence faire épiler ses sourcils ?', 'Wie oft sollte man die Augenbrauen zupfen lassen?', 'Ogni quanto conviene sistemare le sopracciglia?'),
        t(
          'Ongeveer om de {d:brow-shape}. Dan blijft de vorm strak en hoeft er steeds maar weinig weg.',
          'About every {d:brow-shape}. That keeps the shape crisp, with only a little to take away each time.',
          'اتركي بين الموعدين {d:brow-shape}. هكذا يبقى الشكل مرتبًا ولا يلزم إلا القليل كل مرة.',
          'Environ toutes les {d:brow-shape}. La forme reste nette et il y a peu à retirer à chaque fois.',
          'Etwa alle {d:brow-shape}. So bleibt die Form sauber und es muss jedes Mal nur wenig weg.',
          'Lascia passare {d:brow-shape} tra un appuntamento e l’altro. Così la forma resta precisa e c’è sempre poco da togliere.',
        ),
      ],
      [
        t('Kan ik mijn wenkbrauwen ook laten verven?', 'Can I have my brows tinted too?', 'هل يمكنني صبغ حواجبي أيضًا؟', 'Puis-je aussi faire teindre mes sourcils ?', 'Kann ich meine Augenbrauen auch färben lassen?', 'Posso fare anche la tinta sopracciglia?'),
        t(
          'Ja, samen met een brow lamination: in model, gefixeerd en geverfd in één afspraak, voor {p:brow-lamination-tint}.',
          'Yes, together with a brow lamination: shaped, set and tinted in one appointment, for {p:brow-lamination-tint}.',
          'نعم، مع الـ brow lamination: تشكيل وتثبيت وصبغ في موعد واحد مقابل {p:brow-lamination-tint}.',
          'Oui, avec un brow lamination : mis en forme, fixés et teints en un seul rendez-vous, pour {p:brow-lamination-tint}.',
          'Ja, zusammen mit einer Brow Lamination: in Form gebracht, fixiert und gefärbt in einem Termin, für {p:brow-lamination-tint}.',
          'Sì, insieme alla brow lamination: modellate, fissate e tinte in un solo appuntamento, a {p:brow-lamination-tint}.',
        ),
      ],
    ],
  },
};
