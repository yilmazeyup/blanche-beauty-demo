import type { L10n } from '@blanche/shared';

import { HuidlyError, jsonInit, teamCall } from './client';
import { reloadCatalog } from './data';
import { reloadSchedule } from './schedule';
import { setResource } from './resource';

// The studio's settings as Huidly keeps them, for the admins (the same pieces Huidly's own program reads and writes,
// docs/customer-api.md "Online booking follows Kliniek"): online booking, opening hours, treatments' minutes and prices,
// mail to clients, what Huidly sends by itself, and the team's logins.

export type Hours = { open: string; close: string } | null;

/** `portal.settings`: what online booking on the website and in the app allows. */
export type BookingSettings = {
  open: boolean;
  closedTreatments: string[];
  closedLocations: string[];
  closedSpecialists: string[];
  minHours: number;
  maxWeeks: number;
  allowCancel: boolean;
  cancelHours: number;
  bookingUrl?: string;
};
export const BOOKING_DEFAULTS: BookingSettings = { open: true, closedTreatments: [], closedLocations: [], closedSpecialists: [], minHours: 0, maxWeeks: 16, allowCancel: true, cancelHours: 24 };

/** `settings.locations`: per location its address, phone and opening hours by weekday (0 = Sunday), over the catalogue's. */
export type LocationSettings = Record<string, { address?: string; phone?: string; hours?: Record<string, Hours> }>;
/** `catalog.treatments`: per treatment its own name and minutes, over the catalogue's. */
export type TreatmentSettings = Record<string, { name?: Partial<L10n>; description?: Partial<L10n>; minutes?: number }>;
/** `settings.prices`: per treatment its own price in euros, over the catalogue's. */
export type PriceSettings = Record<string, number>;
/** `settings.clientMail`: whether Huidly mails the studio's clients at all. */
export type ClientMailSettings = { on: boolean };

export type StoreItem<T> = { key: string; version: string | number | null; value: T | null };

export const SETTINGS_KEYS = ['portal.settings', 'settings.locations', 'catalog.treatments', 'settings.prices', 'settings.clientMail', 'settings.automations'] as const;
export type SettingsKey = (typeof SETTINGS_KEYS)[number];
export const STORE_PATH = `/store?values=1&keys=${SETTINGS_KEYS.join(',')}`;

/** Someone saved the same piece in between: what is there now, so the screen can show it and save again. */
export class Changed extends Error {
  constructor(
    readonly key: string,
    readonly version: string | number | null,
    readonly value: unknown,
  ) {
    super('changed');
  }
}

/** Saves one piece; `null` puts it back to the built-in values (the catalogue's). */
export async function savePiece<T>(key: SettingsKey, value: T | null, version: string | number | null): Promise<StoreItem<T>> {
  try {
    if (value === null) {
      await teamCall<{ ok: true }>(`/store/${encodeURIComponent(key)}`, { method: 'DELETE' });
      const item: StoreItem<T> = { key, version: null, value: null };
      keepItem(item);
      return item;
    }
    const saved = await teamCall<{ key: string; version: string | number }>(`/store/${encodeURIComponent(key)}`, jsonInit('POST', { value, ...(version !== null ? { version } : {}) }));
    const item: StoreItem<T> = { key, version: saved.version, value };
    keepItem(item);
    return item;
  } catch (error) {
    if (error instanceof HuidlyError && error.status === 409 && error.code === 'changed') {
      const d = error.detail as { key?: string; version?: string | number; value?: unknown };
      keepItem({ key, version: d.version ?? null, value: d.value ?? null });
      throw new Changed(key, d.version ?? null, d.value ?? null);
    }
    throw error;
  } finally {
    // The catalogue (hours, minutes, prices) and the agenda follow the settings: read them again.
    reloadCatalog();
    reloadSchedule();
  }
}

function keepItem(item: StoreItem<unknown>) {
  setResource<{ items: StoreItem<unknown>[] }>(STORE_PATH, (data) => {
    const items = (data?.items ?? []).filter((i) => i.key !== item.key);
    return { items: [...items, item] };
  });
}

// ── Automatic mail ────────────────────────────────────────────────────────

export type JobRun = { at: number | string; sent?: number; failed?: number; skipped?: number; manual?: boolean; off?: boolean; note?: string };
export type AutomationSettings = Record<string, { on: boolean } & Record<string, unknown>>;
export type Automations = {
  settings: AutomationSettings;
  mailOn: boolean;
  local: boolean;
  jobs: Record<string, { last: JobRun | null; today: number; week: number }>;
  notes: Record<string, string | null>;
  sms: { linked: boolean; provider: string | null; from: string };
};

export const automationsLoad = () => teamCall<Automations>('/automations', jsonInit('POST', {}));

// ── The team ──────────────────────────────────────────────────────────────

export type Member = { id: string; name: string; email: string; role: 'admin' | 'staff'; job: string; locationId: string; specialistId: string; status: 'active' | 'blocked' | 'invited' | string };
export type TeamList = { members: Member[]; me: string };

export const teamLoad = () => teamCall<TeamList>('/team/logins', jsonInit('POST', {}));
export const teamChange = (userId: string, change: { blocked?: boolean; role?: 'admin' | 'staff' }) => teamCall<TeamList>('/team/logins', jsonInit('POST', { userId, ...change }));
export const teamInvite = (invite: { email: string; name: string; role: 'admin' | 'staff'; job: string; locationId: string; specialistId: string; locale: string }) =>
  teamCall<TeamList & { member: Member; mailed: boolean; mailFailed?: boolean }>('/team/invite', jsonInit('POST', invite));
