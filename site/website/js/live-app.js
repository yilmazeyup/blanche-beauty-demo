// "Live op je hand" inside the member app (kleurstudio/live/?in=app): only the hand with the nails on it, as large as the
// app gives it. The app draws the colours, the shapes, the nail art and the buttons itself (apps/app/src/app/(studio)/live.tsx)
// and tells this page what to do; the page says back what happens. The camera image stays on the phone here too: the only
// picture that goes to the app is the one she takes herself.
//
//   from the app:  { do: 'look', shade: { hex, finish }, shape, art }   what goes on the nails
//                  { do: 'camera', facing: 'environment' | 'user' }     start or switch the camera
//                  { do: 'photo' }                                      the studio's own photo of a hand instead
//                  { do: 'capture' }                                    take the picture
//   to the app:    { is: 'ready' }                                      it may ask now
//                  { is: 'status', status, facing, cameras }            live-nails.js's status, and how many cameras there are
//                  { is: 'picture', data }                              the picture as a data: address (JPEG), or null
import { $, img } from './core.js';
import { onApp, tellApp } from './in-app.js';
import { liveNails } from './live-nails.js';

/** A photo with the whole hand in it, for a phone without a camera or without its permission (as pages/live.js). */
const SAMPLE = 'nails-hand';

const dataUrl = (blob) =>
  new Promise((resolve) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = () => resolve(null);
    reader.readAsDataURL(blob);
  });

export function startInApp() {
  $('#main').innerHTML = '<div class="live-stage" id="live-stage"></div>';
  let status = '';
  let facing = 'environment';
  let cameras = 0;
  let turn = 0; // the last thing asked for: an earlier one that is still loading no longer counts
  const say = () => tellApp({ is: 'status', status, facing, cameras });
  const live = liveNails($('#live-stage'), {
    onStatus: (next) => {
      status = next;
      say();
    },
  });

  async function camera(want) {
    const mine = ++turn;
    facing = want === 'user' ? 'user' : 'environment';
    try {
      await live.camera(facing);
      if (mine !== turn) return;
      cameras = (await navigator.mediaDevices.enumerateDevices()).filter((d) => d.kind === 'videoinput').length;
      say();
    } catch {
      // the status says what went wrong; the app offers the photo and the phone's settings
    }
  }

  onApp(async (ask) => {
    if (ask.do === 'look') live.set(ask);
    if (ask.do === 'camera') await camera(ask.facing ?? facing);
    if (ask.do === 'photo') {
      turn++;
      await live.photo(img(SAMPLE)).catch(() => {});
    }
    if (ask.do === 'capture') {
      const blob = await live.capture();
      tellApp({ is: 'picture', data: blob ? await dataUrl(blob) : null });
    }
  });

  // The phone locked or another app in front: the camera goes off, and comes back with her.
  let paused = false;
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) {
      paused = live.mode === 'camera';
      if (paused) live.stop();
    } else if (paused) {
      paused = false;
      camera(facing);
    }
  });
  addEventListener('pagehide', () => live.stop());

  tellApp({ is: 'ready' });
}
