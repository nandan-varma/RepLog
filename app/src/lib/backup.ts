import { getDocumentAsync } from 'expo-document-picker';
import { File, Paths } from 'expo-file-system';
import { shareAsync } from 'expo-sharing';
import { eq, sql } from 'drizzle-orm';
import Papa from 'papaparse';

import { newCustomExerciseId, writeRoutine } from '@/db/actions';
import { db } from '@/db';
import { listRoutines } from '@/db/queries';
import { customExercises, sets, workoutExercises, workouts } from '@/db/schema';
import {
  type Backup,
  groupWorkouts,
  type ImportedRoutine,
  type ImportedWorkout,
  importedWorkoutKey,
  parseBackup,
  parseCsvSets,
  planRoutines,
  readCsv,
  workoutKey,
} from '@/lib/backup-data';
import { buildCatalog, findByName } from '@/lib/catalog';
import { getSettings, restoreSettings, type Unit, updateSettings } from '@/lib/settings';
import { toDisplay } from '@/lib/units';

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

export interface ImportResult {
  workouts: number;
  /** Workouts already on this phone (same start time, name and set count). */
  duplicateWorkouts: number;
  routines: number;
  duplicateRoutines: number;
  /** CSV only: whether the file had notes, and they were kept. */
  notes?: 'kept' | 'none';
}

/** Start/name/set-count keys of every workout already stored. */
async function existingWorkoutKeys() {
  const rows = await db
    .select({ startedAt: workouts.startedAt, name: workouts.name, count: sql<number>`count(${sets.id})` })
    .from(workouts)
    .leftJoin(workoutExercises, eq(workoutExercises.workoutId, workouts.id))
    .leftJoin(sets, eq(sets.workoutExerciseId, workoutExercises.id))
    .groupBy(workouts.id);
  return new Set(rows.map((r) => workoutKey(r.startedAt, r.name, r.count)));
}

/**
 * Writes validated data in ONE transaction: any failure rolls the whole import back, so a backup is
 * never half-applied. Workouts are skipped when start time, name and set count all match a stored one.
 */
async function writeImport(data: {
  customExercises: (typeof customExercises.$inferInsert)[];
  routines: ImportedRoutine[];
  workouts: ImportedWorkout[];
}): Promise<Omit<ImportResult, 'notes'>> {
  const knownWorkouts = await existingWorkoutKeys();
  const existingRoutines = await listRoutines();
  const { toCreate, skipped } = planRoutines(existingRoutines, data.routines);
  const fresh = data.workouts.filter((w) => {
    const key = importedWorkoutKey(w);
    if (knownWorkouts.has(key)) return false;
    knownWorkouts.add(key);
    return true;
  });

  db.transaction((tx) => {
    if (data.customExercises.length) tx.insert(customExercises).values(data.customExercises).run();
    for (const r of toCreate) writeRoutine(tx, r);
    for (const w of fresh) {
      const { id } = tx
        .insert(workouts)
        .values({ name: w.name, notes: w.notes, startedAt: w.startedAt, endedAt: w.endedAt })
        .returning({ id: workouts.id })
        .get();
      for (const [position, e] of w.exercises.entries()) {
        const { id: workoutExerciseId } = tx
          .insert(workoutExercises)
          .values({ workoutId: id, exerciseId: e.exerciseId, position, notes: e.notes, superset: e.superset, restSeconds: e.restSeconds })
          .returning({ id: workoutExercises.id })
          .get();
        if (e.sets.length) {
          tx.insert(sets).values(e.sets.map((s, i) => ({ ...s, workoutExerciseId, position: i, completedAt: s.done ? w.endedAt : null }))).run();
        }
      }
    }
  });
  return { workouts: fresh.length, duplicateWorkouts: data.workouts.length - fresh.length, routines: toCreate.length, duplicateRoutines: skipped };
}

export async function importJson(): Promise<ImportResult | null> {
  const text = await pick('application/json');
  if (text == null) return null;
  // Everything is validated (including settings) before the first write.
  const backup: Backup = parseBackup(text);
  const current = await getSettings();
  const restored = backup.settings ? restoreSettings(current, backup.settings) : null;
  const known = new Set((await db.select({ id: customExercises.id }).from(customExercises)).map((c) => c.id));
  const result = await writeImport({
    customExercises: backup.customExercises.filter((c) => !known.has(c.id)),
    routines: backup.routines,
    workouts: backup.workouts,
  });
  if (restored) await updateSettings(restored);
  return result;
}

/**
 * Imports a Strong or Hevy CSV export, matching exercise names to the library or creating them.
 * Strong files carry no unit, so `chooseUnit` is asked (and may return null to cancel); Hevy names its unit in the column.
 */
export async function importCsv(chooseUnit: () => Promise<Unit | null>): Promise<ImportResult | null> {
  const text = await pick('text/*');
  if (text == null) return null;
  const { source, rows } = readCsv(text);
  let unit: Unit = 'kg';
  if (source === 'strong') {
    const chosen = await chooseUnit();
    if (!chosen) return null;
    unit = chosen;
  }
  const flat = parseCsvSets(source, rows, unit);

  const catalog = buildCatalog(await db.select().from(customExercises));
  const resolved = new Map<string, string>();
  const created: (typeof customExercises.$inferInsert)[] = [];
  for (const name of new Set(flat.map((s) => s.exercise))) {
    const exact = findByName(catalog.all, name);
    if (exact) {
      resolved.set(name, exact.id);
      continue;
    }
    const mine = flat.filter((s) => s.exercise === name);
    const timed = mine.every((s) => s.seconds != null && s.reps == null);
    const id = newCustomExerciseId(created.length + 1);
    created.push({ id, name: name.trim(), muscle: null, equipment: null, measure: timed ? 'time' : 'reps' });
    resolved.set(name, id);
  }

  const { workouts: list, hasNotes } = groupWorkouts(flat, (name) => resolved.get(name)!);
  const result = await writeImport({ customExercises: created, routines: [], workouts: list });
  return { ...result, notes: hasNotes ? 'kept' : 'none' };
}
