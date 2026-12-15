import Papa from 'papaparse';
import { z } from 'zod';

import { SET_KINDS, type SetKind } from '../db/schema.ts';
import { settingsSchema, type Unit } from './settings-schema.ts';
import { fromDisplay } from './units.ts';

/** Pure parsing, validation and de-duplication for backups and Strong/Hevy imports (no database), so it runs under node tests. */

const setSchema = z.object({
  kind: z.enum(SET_KINDS),
  weight: z.number().nullable(),
  reps: z.number().int().nullable(),
  seconds: z.number().int().nullable().default(null),
  rpe: z.number().nullable().default(null),
  done: z.boolean(),
});

const routineExerciseSchema = z.object({
  exerciseId: z.string().min(1),
  sets: z.number().int().min(1),
  reps: z.number().int().nullable(),
  seconds: z.number().int().nullable().default(null),
  restSeconds: z.number().int().nullable(),
  superset: z.number().int().nullable(),
});

const workoutSchema = z
  .object({
    name: z.string(),
    notes: z.string(),
    startedAt: z.coerce.date(),
    endedAt: z.coerce.date(),
    exercises: z.array(
      z.object({
        exerciseId: z.string().min(1),
        notes: z.string(),
        superset: z.number().int().nullable(),
        restSeconds: z.number().int().nullable(),
        sets: z.array(setSchema),
      }),
    ),
  })
  .refine((w) => w.endedAt >= w.startedAt, { message: 'A workout ends before it starts', path: ['endedAt'] });

export const backupSchema = z.object({
  app: z.literal('replog'),
  version: z.literal(3),
  settings: settingsSchema.optional(),
  customExercises: z.array(
    z.object({
      id: z.string().min(1),
      name: z.string(),
      muscle: z.string().nullable(),
      equipment: z.string().nullable(),
      measure: z.enum(['reps', 'time']).default('reps'),
    }),
  ),
  routines: z.array(
    z.object({
      name: z.string(),
      notes: z.string(),
      folder: z.string().nullable(),
      exercises: z.array(routineExerciseSchema),
    }),
  ),
  workouts: z.array(workoutSchema),
});

export type Backup = z.infer<typeof backupSchema>;
export type ImportedWorkout = Backup['workouts'][number];
export type ImportedRoutine = Backup['routines'][number];

const describe = (error: z.ZodError) =>
  error.issues
    .slice(0, 3)
    .map((i) => `${i.path.join('.') || 'file'}: ${i.message}`)
    .join('; ');

/** Parses and validates a whole backup before anything is written. Throws a readable error. */
export function parseBackup(text: string): Backup {
  let json: unknown;
  try {
    json = JSON.parse(text);
  } catch {
    throw new Error('This file is not valid JSON, so it is not a RepLog backup.');
  }
  const parsed = backupSchema.safeParse(json);
  if (!parsed.success) throw new Error(`This is not a valid RepLog backup (${describe(parsed.error)}). Nothing was imported.`);
  return parsed.data;
}

// ─── De-duplication ──────────────────────────────────────────────────────────

/** A workout is a duplicate when start time, name and total set count all match. */
export const workoutKey = (startedAt: Date, name: string, setCount: number) => `${startedAt.getTime()}|${name.trim()}|${setCount}`;
export const importedWorkoutKey = (w: ImportedWorkout) =>
  workoutKey(w.startedAt, w.name, w.exercises.reduce((n, e) => n + e.sets.length, 0));

const routineContent = (r: Pick<ImportedRoutine, 'folder' | 'exercises'>) =>
  JSON.stringify([
    r.folder ?? null,
    r.exercises.map((e) => [e.exerciseId, e.sets, e.reps ?? null, e.seconds ?? null, e.restSeconds ?? null, e.superset ?? null]),
  ]);

/**
 * Routines: identical name and content is skipped. Same name with different content is imported
 * as "Name (imported)" (then "(imported 2)" …), unless that copy already exists with the same content.
 */
export function planRoutines(existing: ImportedRoutine[], incoming: ImportedRoutine[]) {
  const known = [...existing];
  const toCreate: ImportedRoutine[] = [];
  let skipped = 0;
  for (const routine of incoming) {
    const base = routine.name.trim() || 'Routine';
    let chosen: string | null = null;
    for (let n = 0; chosen === null; n++) {
      const candidate = n === 0 ? base : n === 1 ? `${base} (imported)` : `${base} (imported ${n})`;
      const clash = known.find((k) => k.name === candidate);
      if (!clash) chosen = candidate;
      else if (routineContent(clash) === routineContent(routine)) break;
    }
    if (chosen === null) {
      skipped++;
      continue;
    }
    const created = { ...routine, name: chosen };
    known.push(created);
    toCreate.push(created);
  }
  return { toCreate, skipped };
}

// ─── Strong / Hevy CSV ───────────────────────────────────────────────────────

export interface FlatSet {
  key: string;
  title: string;
  start: Date;
  end: Date;
  exercise: string;
  kind: SetKind;
  weightKg: number | null;
  reps: number | null;
  seconds: number | null;
  rpe: number | null;
  workoutNotes: string;
  exerciseNotes: string;
}

export type CsvSource = 'strong' | 'hevy';
type Row = Record<string, string>;

const num = (v: unknown) => {
  const text = String(v ?? '').trim();
  const n = Number(text.replace(',', '.'));
  return text === '' || Number.isNaN(n) ? null : n;
};

const parseDate = (v: string) => {
  const d = new Date(v.replace(/(\d{1,2}) (\w{3}) (\d{4}),/, '$2 $1 $3'));
  if (Number.isNaN(d.getTime())) throw new Error(`Unrecognised date “${v}”`);
  return d;
};

const STRONG_REQUIRED = ['Date', 'Exercise Name', 'Set Order', 'Weight', 'Reps'];
const HEVY_REQUIRED = ['start_time', 'exercise_title', 'reps'];

function missing(fields: string[], required: string[]) {
  return required.filter((f) => !fields.includes(f));
}

/** Detects the export format and validates its columns. Throws a readable error. */
export function detectSource(fields: string[]): CsvSource {
  if (fields.includes('exercise_title')) {
    const gone = [...missing(fields, HEVY_REQUIRED), ...(fields.includes('weight_kg') || fields.includes('weight_lbs') ? [] : ['weight_kg or weight_lbs'])];
    if (gone.length) throw new Error(`This Hevy export is missing columns: ${gone.join(', ')}.`);
    return 'hevy';
  }
  if (fields.includes('Exercise Name')) {
    const gone = missing(fields, STRONG_REQUIRED);
    if (gone.length) throw new Error(`This Strong export is missing columns: ${gone.join(', ')}.`);
    return 'strong';
  }
  throw new Error('This doesn’t look like a Strong or Hevy export.');
}

/** Strong: Date, Workout Name, Duration ("1h 5m"), Exercise Name, Set Order, Weight, Reps, Seconds, Notes, Workout Notes, RPE. Weights carry no unit, so the caller supplies it. */
function fromStrong(rows: Row[], unit: Unit): FlatSet[] {
  return rows
    .filter((r) => r['Exercise Name'] && r['Set Order'] !== 'Rest Timer')
    .map((r) => {
      const start = parseDate(r.Date);
      const [, h = '0', m = '0'] = /(?:(\d+)h)?\s*(?:(\d+)m)?/.exec(r.Duration ?? '') ?? [];
      const weight = num(r.Weight);
      return {
        key: `${r.Date}|${r['Workout Name'] ?? ''}`,
        title: r['Workout Name'] || 'Workout',
        start,
        end: new Date(start.getTime() + (Number(h) * 60 + Number(m) || 60) * 60_000),
        exercise: r['Exercise Name'],
        kind: r['Set Order'] === 'W' ? 'warmup' : r['Set Order'] === 'D' ? 'drop' : r['Set Order'] === 'F' ? 'failure' : 'normal',
        weightKg: weight == null ? null : fromDisplay(weight, unit),
        reps: num(r.Reps),
        seconds: num(r.Seconds),
        rpe: num(r.RPE),
        workoutNotes: (r['Workout Notes'] ?? '').trim(),
        exerciseNotes: (r.Notes ?? '').trim(),
      };
    });
}

/** Hevy: title, start_time, end_time, description, exercise_title, exercise_notes, set_type, weight_kg | weight_lbs, reps, duration_seconds, rpe. The weight column names its unit. */
function fromHevy(rows: Row[]): FlatSet[] {
  return rows
    .filter((r) => r.exercise_title)
    .map((r) => {
      const lbs = num(r.weight_lbs);
      return {
        key: `${r.start_time}|${r.title ?? ''}`,
        title: r.title || 'Workout',
        start: parseDate(r.start_time),
        end: parseDate(r.end_time || r.start_time),
        exercise: r.exercise_title,
        kind: r.set_type === 'warmup' ? 'warmup' : r.set_type === 'dropset' ? 'drop' : r.set_type === 'failure' ? 'failure' : 'normal',
        weightKg: lbs != null ? fromDisplay(lbs, 'lb') : num(r.weight_kg),
        reps: num(r.reps),
        seconds: num(r.duration_seconds),
        rpe: num(r.rpe),
        workoutNotes: (r.description ?? '').trim(),
        exerciseNotes: (r.exercise_notes ?? '').trim(),
      };
    });
}

/** Parses CSV text into rows, throwing on malformed input and returning the detected source. */
export function readCsv(text: string) {
  const { data, meta, errors } = Papa.parse<Row>(text.trim(), { header: true, skipEmptyLines: true });
  // A one-column file has no delimiter to detect; the column check below reports it better.
  const fatal = errors.filter((e) => e.code !== 'UndetectableDelimiter');
  if (fatal.length) {
    const first = fatal[0];
    throw new Error(`The CSV is malformed${first.row != null ? ` at row ${first.row + 2}` : ''}: ${first.message}.`);
  }
  const source = detectSource(meta.fields ?? []);
  if (!data.length) throw new Error('The CSV has no rows.');
  return { source, rows: data };
}

export function parseCsvSets(source: CsvSource, rows: Row[], unit: Unit) {
  const flat = source === 'hevy' ? fromHevy(rows) : fromStrong(rows, unit);
  if (!flat.length) throw new Error('The CSV has no sets to import.');
  return flat;
}

/** Groups flat sets into workouts; `resolve` maps an exercise name to its id. Reports whether any notes were found. */
export function groupWorkouts(flat: FlatSet[], resolve: (name: string) => string) {
  const grouped = new Map<string, ImportedWorkout>();
  for (const s of flat) {
    const w = grouped.get(s.key) ?? { name: s.title, notes: '', startedAt: s.start, endedAt: s.end, exercises: [] };
    if (s.workoutNotes && !w.notes) w.notes = s.workoutNotes;
    const exerciseId = resolve(s.exercise);
    let exercise = w.exercises.at(-1);
    if (exercise?.exerciseId !== exerciseId) {
      exercise = { exerciseId, notes: '', superset: null, restSeconds: null, sets: [] };
      w.exercises.push(exercise);
    }
    if (s.exerciseNotes && !exercise.notes) exercise.notes = s.exerciseNotes;
    exercise.sets.push({
      kind: s.kind,
      weight: s.weightKg,
      reps: s.reps == null ? null : Math.round(s.reps),
      seconds: s.seconds == null ? null : Math.round(s.seconds),
      rpe: s.rpe,
      done: true,
    });
    grouped.set(s.key, w);
  }
  const workouts = [...grouped.values()];
  const hasNotes = workouts.some((w) => w.notes || w.exercises.some((e) => e.notes));
  return { workouts, hasNotes };
}
