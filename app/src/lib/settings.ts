import { eq } from 'drizzle-orm';
import { createContext, use } from 'react';

import { db } from '@/db';
import { kv } from '@/db/schema';

import { parseStoredSettings, type Settings, settingsSchema, UNIT_DEFAULTS } from './settings-schema';

export * from './settings-schema';

export async function getSettings(): Promise<Settings> {
  const [row] = await db.select().from(kv).where(eq(kv.key, 'settings'));
  return parseStoredSettings(row?.value ?? null);
}

type SettingsPatch = Partial<Settings> | ((current: Settings) => Partial<Settings>);

/** Updates run one at a time so concurrent writers (a toggle and a picker) never overwrite each other's fields. */
let queue: Promise<unknown> = Promise.resolve();

async function applyUpdate(patch: SettingsPatch) {
  const current = await getSettings();
  const changes = typeof patch === 'function' ? patch(current) : patch;
  // Switching units swaps in that unit's standard bar, plates and jumps.
  const unitChange = changes.unit && changes.unit !== current.unit ? UNIT_DEFAULTS[changes.unit] : {};
  const next = settingsSchema.parse({ ...current, ...unitChange, ...changes });
  const value = JSON.stringify(next);
  await db.insert(kv).values({ key: 'settings', value }).onConflictDoUpdate({ target: kv.key, set: { value } });
  return next;
}

/**
 * Merges a patch into the stored settings. Pass a function to compute the patch from the latest
 * stored value (toggles, lists), never from a possibly stale render.
 */
export function updateSettings(patch: SettingsPatch): Promise<Settings> {
  const run = queue.then(() => applyUpdate(patch));
  queue = run.catch(() => undefined);
  return run;
}

/** Loaded once at the root (which renders nothing until then) and shared, so screens never see placeholder defaults. */
export const SettingsContext = createContext<Settings | null>(null);

export function useSettings() {
  const settings = use(SettingsContext);
  if (!settings) throw new Error('useSettings must be used below the root SettingsContext');
  return settings;
}