// Quick screenshots for writing and checking the film's scenes (free, local only):
//   node look.mjs plan.json
// plan.json: { "signin": "lotte@example.com", "width": 1920, "height": 1080, "shots": [
//   { "url": "http://localhost:8099/website/?api=local", "out": "work/look/home.jpg", "wait": 3000,
//     "eval": "window.scrollTo(0, 900)", "inPhone": "…js run inside the app's phone…", "after": 800 } ] }
// With "signin", the local Huidly (HUIDLY_DEV=1 on :7071) hands out a code by itself; the token and client are stored
// under the website's keys, so the website and the app open signed in.
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

import { openChrome, sleep } from './cdp.mjs';

const HERE = dirname(fileURLToPath(import.meta.url));
const plan = JSON.parse(readFileSync(process.argv[2], 'utf8'));
const API = 'http://localhost:7071/api/klant/blanche';

export async function signIn(email) {
  const post = async (path, body) => {
    const res = await fetch(`${API}/${path}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
    const json = await res.json();
    if (!res.ok) throw new Error(`${path}: ${res.status} ${JSON.stringify(json).slice(0, 200)}`);
    return json;
  };
  const { devCode } = await post('auth/code', { email, locale: 'nl' });
  if (!devCode) throw new Error('no devCode: is the local Huidly running with HUIDLY_DEV=1?');
  const { token, me } = await post('auth/token', { email, code: devCode });
  return { token, me };
}

const b = await openChrome({ port: plan.port ?? 9361, width: plan.width ?? 1920, height: plan.height ?? 1080 });
await b.send('Page.addScriptToEvaluateOnNewDocument', { source: readFileSync(join(HERE, 'page-helpers.js'), 'utf8') });
const origin = new URL(plan.shots[0].url).origin;
await b.send('Page.navigate', { url: `${origin}/website/` });
await sleep(1500);
if (plan.signin) {
  const { token, me } = await signIn(plan.signin);
  await b.evaluate(`localStorage.setItem('blanche-token', ${JSON.stringify(token)}); localStorage.setItem('blanche-me', ${JSON.stringify(JSON.stringify(me))}); true`);
}
for (const [k, v] of Object.entries(plan.storage ?? {})) await b.evaluate(`localStorage.setItem(${JSON.stringify(k)}, ${JSON.stringify(v)})`);
for (const shot of plan.shots) {
  if (shot.url) {
    await b.send('Page.navigate', { url: shot.url });
    await sleep(shot.wait ?? 3500);
  }
  if (shot.eval) await b.evaluate(shot.eval);
  if (shot.inPhone) await b.evaluate(`window.__vxIn(${JSON.stringify(shot.inPhone)})`);
  if (shot.eval || shot.inPhone) await sleep(shot.after ?? 900);
  if (shot.text) console.log(`--- ${shot.out}\n${await b.evaluate(shot.text)}`);
  const r = await b.send('Page.captureScreenshot', { format: 'jpeg', quality: 80 });
  mkdirSync(dirname(shot.out), { recursive: true });
  writeFileSync(shot.out, Buffer.from(r.result.data, 'base64'));
  console.log('shot', shot.out);
}
b.close();
