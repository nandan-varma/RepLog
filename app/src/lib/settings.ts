import { eq } from 'drizzle-orm';
import { createContext, use } from 'react';
import { z } from 'zod';

import { db } from '@/db';
import { kv } from '@/db/schema';

export const ACCENTS = {
  ember: { label: 'Ember', light: '#F2551D', dark: '#FF6B35', onLight: '#FFFFFF', onDark: '#1A0A00' },
  ocean: { label: 'Ocean', light: '#1F6BFF', dark: '#4D8DFF', onLight: '#FFFFFF', onDark: '#FFFFFF' },
  mint: { label: 'Mint', light: '#0E9F62', dark: '#2BD48A', onLight: '#FFFFFF', onDark: '#00210F' },
  violet: { label: 'Violet', light: '#7047FF', dark: '#9C7DFF', onLight: '#FFFFFF', onDark: '#FFFFFF' },
  rose: { label: 'Rose', light: '#E2336F', dark: '#FF5E96', onLight: '#FFFFFF', onDark: '#2A0010' },
  sun: { label: 'Sun', light: '#D99A00', dark: '#FFC53D', onLight: '#FFFFFF', onDark: '#261A00' },
  mono: { label: 'Mono', light: '#111111', dark: '#F2F2F2', onLight: '#FFFFFF', onDark: '#111111' },
} as const;
export type Accent = keyof typeof ACCENTS;

const LB = 0.45359237;

/** Standard gym setups, stored in kilograms. */
export const UNIT_DEFAULTS: Record<'kg' | 'lb', { barWeight: number; increment: number; plates: number[] }> = {
  kg: { barWeight: 20, increment: 2.5, plates: [25, 20, 15, 10, 5, 2.5, 1.25] },
  lb: { barWeight: 45 * LB, increment: 5 * LB, plates: [45, 35, 25, 10, 5, 2.5].map((p) => p * LB) },
};

export const settingsSchema = z.object({
  onboarded: z.boolean().default(false),
  name: z.string().default(''),
  goal: z.enum(['strength', 'muscle', 'fitness']).default('muscle'),
  experience: z.enum(['new', 'some', 'experienced']).default('some'),
  equipment: z.enum(['gym', 'dumbbells', 'none']).default('gym'),
  unit: z.enum(['kg', 'lb']).default('kg'),
  restSeconds: z.number().int().min(0).max(600).default(90),
  /** Workouts a week you're aiming for; drives the weekly ring on Today. */
  weeklyGoal: z.number().int().min(1).max(7).default(3),
  theme: z.enum(['system', 'light', 'dark']).default('system'),
  accent: z.enum(Object.keys(ACCENTS) as [Accent, ...Accent[]]).default('ember'),
  barWeight: z.number().positive().default(UNIT_DEFAULTS.kg.barWeight),
  increment: z.number().positive().default(UNIT_DEFAULTS.kg.increment),
  plates: z.array(z.number().positive()).default([...UNIT_DEFAULTS.kg.plates]),
  haptics: z.boolean().default(true),
  keepAwake: z.boolean().default(true),
  liveActivity: z.boolean().default(true),
  health: z.boolean().default(false),
  /** Dev-only screenshot mode (see db/seed.ts): body weight comes from seeded data and HealthKit is never touched. */
  demo: z.boolean().default(false),
  reminders: z
    .object({
      days: z.array(z.number().int().min(1).max(7)),
      hour: z.number().int().min(0).max(23),
      minute: z.number().int().min(0).max(59),
    })
    .nullable()
    .default(null),
});

export type Settings = z.infer<typeof settingsSchema>;
export type Unit = Settings['unit'];


export async function getSettings(): Promise<Settings> {
  const [row] = await db.select().from(kv).where(eq(kv.key, 'settings'));
  return settingsSchema.parse(row ? JSON.parse(row.value) : {});
}

export async function updateSettings(patch: Partial<Settings>) {
  const current = await getSettings();
  // Switching units swaps in that unit's standard bar, plates and jumps.
  const unitChange = patch.unit && patch.unit !== current.unit ? UNIT_DEFAULTS[patch.unit] : {};
  const next = settingsSchema.parse({ ...current, ...unitChange, ...patch });
  await db
    .insert(kv)
    .values({ key: 'settings', value: JSON.stringify(next) })
    .onConflictDoUpdate({ target: kv.key, set: { value: JSON.stringify(next) } });
  return next;
}

/** Loaded once at the root (which renders nothing until then) and shared, so screens never see placeholder defaults. */
export const SettingsContext = createContext<Settings | null>(null);

export function useSettings() {
  const settings = use(SettingsContext);
  if (!settings) throw new Error('useSettings must be used below the root SettingsContext');
  return settings;
}