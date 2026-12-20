import { jsonInit, teamCall } from './client';
import type { LiveOrder, LiveRequest, WaitEntry } from './data';
import { reloadHuidly } from './data';
import { reloadResources, setResource } from './resource';

// Blanche's clients as Huidly knows them, over all time (huidly `GET beheer/clients`, H1 contract of 20 Dec 2026): one
// client per e-mail address (else per phone number, else per name for a walk-in), with every visit, order, waiting
// list entry, gift card (amounts for an admin or the front desk) and the team's notes. `key` stays the same for her.

export type ClientRow = {
  key: string;
  name: string;
  email: string;
  phone: string;
  /** She has an account on Blanche's website or app. */
  account: boolean;
  since: string | null;
  visits: number;
  noShows: number;
  lastVisit: string | null;
  nextVisit: string | null;
  notes: number;
  /** What she paid over all time: an admin or the front desk only. */
  spent?: number;
};

export type ClientNote = { id: string; text: string; at: string; by: string; byId: string; editedAt?: string | null };

export type ClientGiftCard = { code: string; value: number; balance: number; expires: string | null; status: string; to?: string; order?: { id: string; number: string } | null };

export type RefillEntry = { id: string; at: string; appointment: string; treatment: string; to: string; name: string; by: string; auto?: boolean | string };

export type ClientFile = {
  client: { key: string; name: string; email: string; phone: string; account: boolean; birthDate?: string | null; locale?: string | null; since: string | null; refillReminders?: boolean };
  appointments: LiveRequest[];
  orders: LiveOrder[];
  waitlist: WaitEntry[];
  giftCards?: ClientGiftCard[];
  notes: ClientNote[];
  refills: RefillEntry[];
};

export const CLIENTS = '/clients';
export const clientPath = (key: string) => `/clients/${encodeURIComponent(key)}`;

/** Her name, phone or refill reminders; for an account it changes her own profile too. */
export async function patchClient(key: string, change: { name?: string; phone?: string; refillReminders?: boolean }) {
  const { client } = await teamCall<{ client: ClientFile['client'] }>(clientPath(key), jsonInit('PATCH', change));
  setResource<ClientFile>(clientPath(key), (file) => (file ? { ...file, client: { ...file.client, ...client } } : (file as unknown as ClientFile)));
  reloadResources(CLIENTS);
  // Her name shows on her appointments too.
  reloadHuidly();
  return client;
}

export async function addNote(key: string, text: string) {
  const { note } = await teamCall<{ note: ClientNote }>(`${clientPath(key)}/notes`, jsonInit('POST', { text }));
  setResource<ClientFile>(clientPath(key), (file) => (file ? { ...file, notes: [note, ...file.notes] } : (file as unknown as ClientFile)));
  reloadResources(CLIENTS);
  return note;
}

export async function editNote(key: string, id: string, text: string) {
  const { note } = await teamCall<{ note: ClientNote }>(`${clientPath(key)}/notes/${encodeURIComponent(id)}`, jsonInit('PATCH', { text }));
  setResource<ClientFile>(clientPath(key), (file) => (file ? { ...file, notes: file.notes.map((n) => (n.id === id ? note : n)) } : (file as unknown as ClientFile)));
  return note;
}

export async function removeNote(key: string, id: string) {
  await teamCall<{ ok: true }>(`${clientPath(key)}/notes/${encodeURIComponent(id)}`, { method: 'DELETE' });
  setResource<ClientFile>(clientPath(key), (file) => (file ? { ...file, notes: file.notes.filter((n) => n.id !== id) } : (file as unknown as ClientFile)));
  reloadResources(CLIENTS);
}
