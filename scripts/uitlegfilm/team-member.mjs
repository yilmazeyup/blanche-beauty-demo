// The film's panel scenes run as a team member named Hawin, so the panel's top bar shows the studio's own name rather
// than the local test admin's. Only on the local Huidly's dev tables (never huidly.com):
//   node team-member.mjs          adds hawin.film@example.com as an admin of blanche (marked test)
//   node team-member.mjs remove   takes it away again
// Uses the Huidly repository next to this one (../huidly/api, or HUIDLY_API_DIR) and its local.settings.json.
import { readFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';

const api = process.env.HUIDLY_API_DIR ? pathToFileURL(`${process.env.HUIDLY_API_DIR.replace(/\/$/, '')}/`) : new URL('../../../huidly/api/', import.meta.url);
const local = JSON.parse(readFileSync(new URL('local.settings.json', api), 'utf8'));
for (const [k, v] of Object.entries(local.Values ?? {})) process.env[k] ??= String(v);
if (process.env.HUIDLY_TABLE_PREFIX !== 'dev') throw new Error('dev tables only');
const { merge } = await import(new URL('src/lib/store.js', api).href);
const { dropMember, ensureUser, memberOf, setMember, userByEmail } = await import(new URL('src/lib/model.js', api).href);

const SLUG = 'blanche';
const email = 'hawin.film@example.com';
if (process.argv[2] === 'remove') {
  const user = await userByEmail(email);
  if (user) await dropMember(SLUG, user.rowKey);
  console.log(user ? 'removed' : 'not there');
} else {
  const user = await ensureUser(email, 'Hawin');
  await merge('users', { partitionKey: 'u', rowKey: user.rowKey, test: true });
  await setMember(SLUG, user, { role: 'admin', name: 'Hawin', status: 'active', addedBy: 'test' });
  await merge('members', { partitionKey: SLUG, rowKey: user.rowKey, test: true });
  const m = await memberOf(SLUG, user.rowKey);
  console.log(`${m?.name}: ${m?.role}, ${m?.status}`);
}
