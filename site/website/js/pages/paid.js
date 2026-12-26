// Betaald: where Stripe sends a client back to after paying (?b=<payment>; &app=1 when she came from the member app;
// &terug=1 when she went back without paying). It
// asks Huidly how the payment went (no sign-in: her bank's app brings her back in the phone's own browser, which need not
// be the one she left from), goes on asking while it is not decided, and says what she has now and where to go on.
// From the app she goes straight back to it: the phone's app by its own address (myblanche://), the app in this browser
// (it left a note in this tab) to its own screen for it. The page says how it went all the same.
import { account } from '../account.js';
import { api } from '../api.js';
import { myClub } from '../club.js';
import { $, S, appLink, esc, link, money, onUpdate, params } from '../core.js';

const id = params.get('b') ?? '';
const fromApp = params.get('app') === '1';
/** She left Stripe's page herself: nothing to wait for before saying that nothing was paid. */
const wentBack = params.get('terug') === '1';
/** Where each kind of payment is in Mijn Blanche. */
const PLACE = { sub: 'abonnement', period: 'abonnement', pass: 'passen', order: 'bestellingen' };
/** 'looking', 'unknown', or what Huidly said last ({ kind, status, amount, test }). */
const now = { state: 'looking', payment: null, book: 'afspraak/' };

/** The app's own screen for it. */
const appScreen = `betaald?b=${encodeURIComponent(id)}${wentBack ? '&terug=1' : ''}`;
const nativeApp = `myblanche://${appScreen}`;
/** The app in this browser leaves a note in the tab before it goes to Stripe (apps/app/src/pay.ts). */
const webApp = () => {
  try {
    return sessionStorage.getItem('blanche-pay-app') === '1';
  } catch {
    return false;
  }
};

function words() {
  const p = now.payment;
  if (now.state === 'unknown') return { title: S('paidUnknown'), text: S('paidUnknownText') };
  if (now.state === 'looking' || !p) return { title: S('paidLooking'), text: '', wait: true };
  if (p.status === 'paid') {
    return {
      sub: { title: S('paidSub'), text: S('paidSubText'), book: true },
      period: { title: S('paidPeriod'), text: S('paidPeriodText') },
      pass: { title: S('paidPass'), text: S('paidPassText'), book: true },
      // Pretend money gives no code.
      order: { title: S('orderThanks'), text: p.test ? '' : S('paidOrderText') },
    }[p.kind];
  }
  if (p.status === 'pending') return { title: S('paidWaiting'), text: S('paidWaitingText') };
  if (p.status === 'refunded') return { title: S('paidBack'), text: '' };
  return { title: S('paidNot'), text: S('paidNotText'), again: true };
}

function draw() {
  const w = words();
  const p = now.payment;
  const mine = `${link('account/')}#${PLACE[p?.kind] ?? ''}`;
  const buttons = [
    fromApp ? `<a class="btn btn-cherry" href="${esc(nativeApp)}">${S('paidToApp')}</a>` : '',
    w.book ? `<a class="btn ${fromApp ? 'btn-line' : 'btn-cherry'}" href="${link(now.book)}">${S('bookNow')}</a>` : '',
    `<a class="btn ${w.book || fromApp ? 'btn-line' : 'btn-ink'}" href="${mine}">${S(w.again ? 'paidTry' : 'myBlanche')}</a>`,
  ].join('');
  $('#main').innerHTML = `
    <section class="flow-done text-only" aria-live="polite"><div>
      <p class="eyebrow">${S('paidPlain')}${p && p.status === 'paid' ? ` · ${money(p.amount)}` : ''}</p>
      <h1 class="${w.wait ? 'title' : 'display'}">${w.title}</h1>
      ${w.text ? `<p class="lede">${w.text}</p>` : ''}
      ${p?.test ? `<p class="fine">${S('paidTest')}</p>` : ''}
      ${w.wait ? '' : `<div class="actions">${buttons}</div>`}
    </div></section>`;
}

/** The treatment of the subscription she just took, so booking opens on it (only when she is signed in here). */
async function bookTo() {
  if (!account.current() || now.payment?.kind !== 'sub') return;
  const s = ((await myClub())?.subs ?? []).filter((x) => x.status === 'active').sort((a, b) => String(b.orderedAt).localeCompare(String(a.orderedAt)))[0];
  if (s?.treatments?.[0]) now.book = `afspraak/?behandeling=${encodeURIComponent(s.treatments[0])}`;
}

const sleep = (ms) => new Promise((done) => setTimeout(done, ms));

/** Asks until it is decided: often at first, then now and then for a few minutes. One left open says so after a while. */
async function look() {
  const began = Date.now();
  for (let gap = 1000; ; gap = Math.min(8000, gap * 1.35)) {
    const passed = Date.now() - began;
    try {
      const { payment } = await api.payment(id);
      now.payment = payment;
      const open = payment.status === 'open';
      if (!open && payment.status !== 'pending') {
        now.state = 'decided';
        await bookTo();
        return draw();
      }
      // She came back without paying, or her bank takes its time.
      if (now.state === 'looking' && passed >= (!open ? 4000 : wentBack ? 0 : 7000)) {
        now.state = 'open';
        draw();
      }
    } catch (e) {
      if (e.status === 404) {
        now.state = 'unknown';
        return draw();
      }
      if (passed > 15000 && now.state === 'looking') {
        now.state = 'unknown';
        draw();
      }
    }
    if (passed > 5 * 60000) return undefined;
    await sleep(gap);
  }
}

export function start() {
  if (fromApp && webApp()) {
    try {
      sessionStorage.removeItem('blanche-pay-app');
    } catch {
      /* private mode */
    }
    location.replace(appLink(appScreen));
    return;
  }
  onUpdate(draw);
  if (!id) {
    now.state = 'unknown';
    draw();
    return;
  }
  look();
  // Straight back to the phone's app; the button does the same when the browser wants her to tap first.
  if (fromApp) location.href = nativeApp;
}
