import { z } from 'zod';

/** Pure settings definitions (no database), so they can be unit-tested under node. settings.ts re-exports them. */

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

/** Device-specific values that a backup must never overwrite: permissions and one-time state live on the phone. */
const DEVICE_KEYS = ['onboarded', 'demo', 'health', 'reminders'] as const;

/** What a restored backup does to settings: everything portable comes from the file, device state stays as it is. */
export function restoreSettings(current: Settings, imported: Settings): Settings {
  const kept = Object.fromEntries(DEVICE_KEYS.map((k) => [k, current[k]]));
  return settingsSchema.parse({ ...imported, ...kept });
}

/**
 * Reads a stored settings row for launch. A corrupt row must not brick the app forever, so unlike
 * writes (which always throw) this falls back to defaults, keeping every field that is still valid,
 * and warns. The next write stores a clean row.
 */
export function parseStoredSettings(raw: string | null, warn: (...args: unknown[]) => void = console.warn): Settings {
  if (raw == null) return settingsSchema.parse({});
  let json: unknown;
  try {
    json = JSON.parse(raw);
  } catch (error) {
    warn('Stored settings are not valid JSON; using defaults.', error);
    return settingsSchema.parse({});
  }
  const whole = settingsSchema.safeParse(json);
  if (whole.success) return whole.data;
  warn('Stored settings are invalid; keeping the valid fields and using defaults for the rest.', whole.error.issues);
  const stored = typeof json === 'object' && json !== null && !Array.isArray(json) ? (json as Record<string, unknown>) : {};
  const valid: Record<string, unknown> = {};
  for (const [key, field] of Object.entries(settingsSchema.shape)) {
    if (key in stored && field.safeParse(stored[key]).success) valid[key] = stored[key];
  }
  return settingsSchema.parse(valid);
}
