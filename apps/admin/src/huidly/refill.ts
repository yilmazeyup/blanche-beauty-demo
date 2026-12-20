import { jsonInit, teamCall } from './client';
import type { L10n } from '@blanche/shared';
import type { Visit } from './data';
import type { RefillEntry } from './clients';
import { reloadResources, setResource } from './resource';

// Refill reminders (H1 contract of 20 Dec 2026): Huidly mails a client `refillDays` after her visit (BIAB: 21 days) a
// button to book her next set, once per visit and never twice in 14 days, only while client mail is on and she did not
// unsubscribe. The panel lists who is due or nearly due, sends one now, and shows who was reminded when.

export type RefillBlock = null | 'booked' | 'opted-out' | 'no-email' | 'sent' | 'left' | string;

export type RefillDue = {
  appointment: string;
  client: { name: string; email: string; phone: string; key: string };
  treatment: string;
  treatmentName: L10n | null;
  specialist: string | null;
  visit: Visit | string | null;
  /** The day she is due, "YYYY-MM-DD". */
  due: string;
  status: 'due' | 'soon';
  blocked: RefillBlock;
};

export type RefillState = { on: boolean; mailOn: boolean; due: RefillDue[]; history: RefillEntry[] };

export const REFILL = '/refill';

/** "Remind now": `sent: false, disabled: true` while client mail is off. */
export async function remindNow(appointment: string): Promise<{ sent: boolean; disabled?: boolean; entry?: RefillEntry }> {
  const answer = await teamCall<{ sent: boolean; disabled?: boolean; entry?: RefillEntry }>(`/refill/${encodeURIComponent(appointment)}`, jsonInit('POST', {}));
  const entry = answer.entry;
  if (answer.sent && entry) {
    setResource<RefillState>(REFILL, (s) =>
      s ? { ...s, history: [entry, ...s.history], due: s.due.map((d) => (d.appointment === appointment ? { ...d, blocked: 'sent' } : d)) } : (s as unknown as RefillState),
    );
    reloadResources('/clients/');
  }
  return answer;
}
