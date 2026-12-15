import { getDocumentAsync } from 'expo-document-picker';
import { File, Paths } from 'expo-file-system';
import { shareAsync } from 'expo-sharing';
import Papa from 'papaparse';
import { z } from 'zod';

import { createCustomExercise, createRoutine } from '@/db/actions';
import { db } from '@/db';
import { listRoutines } from '@/db/queries';
import { customExercises, kv, SET_KINDS, type SetKind, sets, workoutExercises, workouts } from '@/db/schema';
import { buildCatalog, findByName } from '@/lib/catalog';
import { getSettings, type Unit } from '@/lib/settings';
import { fromDisplay, toDisplay } from '@/lib/units';

const setSchema = z.object({
  kind: z.enum(SET_KINDS),
  weight: z.number().nullable(),
  reps: z.number().int().nullable(),
  seconds: z.number().int().nullable().default(null),
  rpe: z.number().nullable().default(null),
  done: z.boolean(),
});
const backupSchema = z.object({
  app: z.literal('replog'),
  version: z.literal(3),
  settings: z.unknown(),
  customExercises: z.array(z.object({ id: z.string(), name: z.string(), muscle: z.string().nullable(), equipment: z.string().nullable() })),
  routines: z.array(
    z.object({
      name: z.string(),
      notes: z.string(),
      folder: z.string().nullable(),
      exercises: z.array(z.object({ exerciseId: z.string(), sets: z.number().int(), reps: z.number().int().nullable(), seconds: z.number().int().nullable().default(null), restSeconds: z.number().int().nullable(), superset: z.number().int().nullable() })),
    }),
  ),
  workouts: z.array(
    z.object({
      name: z.string(),
      notes: z.string(),
      startedAt: z.coerce.date(),
      endedAt: z.coerce.date(),
      exercises: z.array(z.object({ exerciseId: z.string(), notes: z.string(), superset: z.number().int().nullable(), restSeconds: z.number().int().nullable(), sets: z.array(setSchema) })),
    }),
  ),
});
type Backup = z.infer<typeof backupSchema>;
type ImportedWorkout = Backup['workouts'][number];

async function share(name: string, contents: string, mimeType: string, UTI: string) {
  const file = new File(Paths.cache, name);
  file.write(contents);
  await shareAsync(file.uri, { mimeType, UTI, dialogTitle: 'Export RepLog data' });
}

const stamp = () => new Date().toISOString().slice(0, 10);

async function allFinishedWorkouts() {
  const rows = await db.query.workouts.findMany({
    orderBy: (t, o) => [o.asc(t.startedAt)],
    with: { exercises: { orderBy: (t, o) => [o.asc(t.position)], with: { sets: { orderBy: (t, o) => [o.asc(t.position)] } } } },
  });
  return rows.filter((w) => w.endedAt);
}

/** Every workout, routine, custom exercise and setting as one JSON file. */
export async function exportJson() {
  const [all, routines, custom, settings] = await Promise.all([
    allFinishedWorkouts(),
    listRoutines(),
    db.select().from(customExercises),
    getSettings(),
  ]);
  const backup: Backup = {
    app: 'replog',
    version: 3,
    settings,
    customExercises: custom,
    routines: routines.map((r) => ({
      name: r.name,
      notes: r.notes,
      folder: r.folder,
      exercises: r.exercises.map(({ exerciseId, sets: n, reps, seconds, restSeconds, superset }) => ({ exerciseId, sets: n, reps, seconds, restSeconds, superset })),
    })),
    workouts: all.map((w) => ({
      name: w.name,
      notes: w.notes,
      startedAt: w.startedAt,
      endedAt: w.endedAt!,
      exercises: w.exercises.map((e) => ({
        exerciseId: e.exerciseId,
        notes: e.notes,
        superset: e.superset,
        restSeconds: e.restSeconds,
        sets: e.sets.map(({ kind, weight, reps, seconds, rpe, done }) => ({ kind, weight, reps, seconds, rpe, done })),
      })),
    })),
  };
  await share(`replog-${stamp()}.json`, JSON.stringify(backup, null, 2), 'application/json', 'public.json');
}

/** A flat CSV, one row per set, readable by spreadsheets and other apps. */
export async function exportCsv() {
  const [all, settings] = await Promise.all([allFinishedWorkouts(), getSettings()]);
  const catalog = buildCatalog(await db.select().from(customExercises));
  const rows = all.flatMap((w) =>
    w.exercises.flatMap((e) =>
      e.sets.map((s, i) => ({
        date: w.startedAt.toISOString(),
        workout: w.name,
        duration_min: Math.round((w.endedAt!.getTime() - w.startedAt.getTime()) / 60_000),
        exercise: catalog.get(e.exerciseId).name,
        set: i + 1,
        type: s.kind,
        [`weight_${settings.unit}`]: s.weight == null ? '' : toDisplay(s.weight, settings.unit),
        reps: s.reps ?? '',
        seconds: s.seconds ?? '',
        rpe: s.rpe ?? '',
      })),
    ),
  );
  await share(`replog-${stamp()}.csv`, Papa.unparse(rows), 'text/csv', 'public.comma-separated-values-text');
}

async function pick(type: string) {
  const picked = await getDocumentAsync({ type, copyToCacheDirectory: true });
  return picked.canceled ? null : new File(picked.assets[0].uri).text();
}

/** Inserts workouts, skipping any whose start time already exists. Returns how many were added. */
async function insertWorkouts(list: ImportedWorkout[]) {
  const existing = new Set((await db.select({ t: workouts.startedAt }).from(workouts)).map((w) => w.t.getTime()));
  let added = 0;
  for (const w of list) {
    if (existing.has(w.startedAt.getTime())) continue;
    const [{ id }] = await db
      .insert(workouts)
      .values({ name: w.name, notes: w.notes, startedAt: w.startedAt, endedAt: w.endedAt })
      .returning({ id: workouts.id });
    for (const [position, e] of w.exercises.entries()) {
      const [{ id: weId }] = await db
        .insert(workoutExercises)
        .values({ workoutId: id, exerciseId: e.exerciseId, position, notes: e.notes, superset: e.superset, restSeconds: e.restSeconds })
        .returning({ id: workoutExercises.id });
      if (e.sets.length) {
        await db.insert(sets).values(
          e.sets.map((s, i) => ({ ...s, workoutExerciseId: weId, position: i, completedAt: s.done ? w.endedAt : null })),
        );
      }
    }
    existing.add(w.startedAt.getTime());
    added++;
  }
  return added;
}

export async function importJson() {
  const text = await pick('application/json');
  if (text == null) return null;
  const backup = backupSchema.parse(JSON.parse(text));
  const knownCustom = new Set((await db.select().from(customExercises)).map((c) => c.id));
  const newCustom = backup.customExercises.filter((c) => !knownCustom.has(c.id));
  if (newCustom.length) await db.insert(customExercises).values(newCustom);
  const knownRoutines = new Set((await listRoutines()).map((r) => r.name));
  for (const r of backup.routines) if (!knownRoutines.has(r.name)) await createRoutine(r);
  if (backup.settings) {
    await db
      .insert(kv)
      .values({ key: 'settings', value: JSON.stringify(backup.settings) })
      .onConflictDoUpdate({ target: kv.key, set: { value: JSON.stringify(backup.settings) } });
  }
  return insertWorkouts(backup.workouts);
}

interface FlatSet {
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
}

const num = (v: unknown) => {
  const n = Number(String(v ?? '').replace(',', '.'));
  return String(v ?? '').trim() === '' || Number.isNaN(n) ? null : n;
};

const parseDate = (v: string) => {
  const d = new Date(v.replace(/(\d{1,2}) (\w{3}) (\d{4}),/, '$2 $1 $3'));
  if (Number.isNaN(d.getTime())) throw new Error(`Unrecognised date “${v}”`);
  return d;
};

/** Strong: Date, Workout Name, Duration ("1h 5m"), Exercise Name, Set Order, Weight, Reps, Seconds, RPE. Weights in the app's unit. */
function fromStrong(rows: Record<string, string>[], unit: Unit): FlatSet[] {
  return rows
    .filter((r) => r['Exercise Name'] && r['Set Order'] !== 'Rest Timer')
    .map((r) => {
      const start = parseDate(r.Date);
      const [, h = '0', m = '0'] = /(?:(\d+)h)?\s*(?:(\d+)m)?/.exec(r.Duration ?? '') ?? [];
      const weight = num(r.Weight);
      return {
        key: r.Date,
        title: r['Workout Name'] || 'Workout',
        start,
        end: new Date(start.getTime() + (Number(h) * 60 + Number(m) || 60) * 60_000),
        exercise: r['Exercise Name'],
        kind: r['Set Order'] === 'W' ? 'warmup' : r['Set Order'] === 'D' ? 'drop' : r['Set Order'] === 'F' ? 'failure' : 'normal',
        weightKg: weight == null ? null : fromDisplay(weight, unit),
        reps: num(r.Reps),
        seconds: num(r.Seconds),
        rpe: num(r.RPE),
      };
    });
}

/** Hevy: title, start_time, end_time, exercise_title, set_type, weight_kg | weight_lbs, reps, duration_seconds, rpe. */
function fromHevy(rows: Record<string, string>[]): FlatSet[] {
  return rows
    .filter((r) => r.exercise_title)
    .map((r) => {
      const lbs = num(r.weight_lbs);
      return {
        key: r.start_time,
        title: r.title || 'Workout',
        start: parseDate(r.start_time),
        end: parseDate(r.end_time || r.start_time),
        exercise: r.exercise_title,
        kind: r.set_type === 'warmup' ? 'warmup' : r.set_type === 'dropset' ? 'drop' : r.set_type === 'failure' ? 'failure' : 'normal',
        weightKg: lbs != null ? fromDisplay(lbs, 'lb') : num(r.weight_kg),
        reps: num(r.reps),
        seconds: num(r.duration_seconds),
        rpe: num(r.rpe),
      };
    });
}

/** Imports a Strong or Hevy CSV export, matching exercise names to the library or creating them. */
export async function importCsv() {
  const text = await pick('text/*');
  if (text == null) return null;
  const { data, meta } = Papa.parse<Record<string, string>>(text.trim(), { header: true, skipEmptyLines: true });
  const fields = meta.fields ?? [];
  const settings = await getSettings();
  const flat = fields.includes('exercise_title')
    ? fromHevy(data)
    : fields.includes('Exercise Name')
      ? fromStrong(data, settings.unit)
      : null;
  if (!flat) throw new Error('This doesn’t look like a Strong or Hevy export.');

  let catalog = buildCatalog(await db.select().from(customExercises));
  const resolved = new Map<string, string>();
  for (const name of new Set(flat.map((s) => s.exercise))) {
    const exact = findByName(catalog.all, name);
    const id = exact?.id ?? (await createCustomExercise({ name }));
    if (!exact) catalog = buildCatalog(await db.select().from(customExercises));
    resolved.set(name, id);
  }

  const grouped = new Map<string, ImportedWorkout>();
  for (const s of flat) {
    const w = grouped.get(s.key) ?? { name: s.title, notes: '', startedAt: s.start, endedAt: s.end, exercises: [] };
    const exerciseId = resolved.get(s.exercise)!;
    let exercise = w.exercises.at(-1);
    if (exercise?.exerciseId !== exerciseId) {
      exercise = { exerciseId, notes: '', superset: null, restSeconds: null, sets: [] };
      w.exercises.push(exercise);
    }
    exercise.sets.push({ kind: s.kind, weight: s.weightKg, reps: s.reps == null ? null : Math.round(s.reps), seconds: s.seconds == null ? null : Math.round(s.seconds), rpe: s.rpe, done: true });
    grouped.set(s.key, w);
  }
  return insertWorkouts([...grouped.values()]);
}