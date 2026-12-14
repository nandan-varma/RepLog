import { getDocumentAsync } from 'expo-document-picker';
import { File, Paths } from 'expo-file-system';
import { shareAsync } from 'expo-sharing';
import { z } from 'zod';

import { createRoutine } from '@/db/actions';
import { db } from '@/db/index';
import { listCustomExercises, listRoutines } from '@/db/queries';
import { customExercises, SET_KINDS, sets, workoutExercises, workouts } from '@/db/schema';

const backupSchema = z.object({
  app: z.literal('replog'),
  version: z.literal(2),
  workouts: z.array(
    z.object({
      name: z.string(),
      startedAt: z.coerce.date(),
      endedAt: z.coerce.date().nullable(),
      exercises: z.array(
        z.object({
          exerciseId: z.string(),
          sets: z.array(
            z.object({
              kind: z.enum(SET_KINDS),
              weight: z.number().nullable(),
              reps: z.number().int().nullable(),
              done: z.boolean(),
            }),
          ),
        }),
      ),
    }),
  ),
  routines: z.array(
    z.object({
      name: z.string(),
      exercises: z.array(z.object({ exerciseId: z.string(), setCount: z.number().int() })),
    }),
  ),
  customExercises: z.array(z.object({ id: z.string(), name: z.string() })),
});

type Backup = z.infer<typeof backupSchema>;

/** Writes every workout, routine and custom exercise to a JSON file and opens the share sheet. */
export async function exportBackup() {
  const [allWorkouts, routines, custom] = await Promise.all([
    db.query.workouts.findMany({
      orderBy: (t, { asc }) => [asc(t.startedAt)],
      with: { exercises: { orderBy: (t, { asc }) => [asc(t.position)], with: { sets: { orderBy: (t, { asc }) => [asc(t.position)] } } } },
    }),
    listRoutines(),
    listCustomExercises(),
  ]);
  const backup: Backup = {
    app: 'replog',
    version: 2,
    workouts: allWorkouts
      .filter((w) => w.endedAt)
      .map((w) => ({
        name: w.name,
        startedAt: w.startedAt,
        endedAt: w.endedAt,
        exercises: w.exercises.map((e) => ({
          exerciseId: e.exerciseId,
          sets: e.sets.map(({ kind, weight, reps, done }) => ({ kind, weight, reps, done })),
        })),
      })),
    routines: routines.map((r) => ({
      name: r.name,
      exercises: r.exercises.map(({ exerciseId, setCount }) => ({ exerciseId, setCount })),
    })),
    customExercises: custom,
  };
  const file = new File(Paths.cache, `replog-${new Date().toISOString().slice(0, 10)}.json`);
  file.write(JSON.stringify({ ...backup, exportedAt: new Date().toISOString() }, null, 2));
  await shareAsync(file.uri, { mimeType: 'application/json', UTI: 'public.json', dialogTitle: 'Export RepLog data' });
}

/**
 * Merges a backup into this device. Workouts that already exist (same start time) are skipped,
 * so importing the same file twice is harmless. Returns the number of workouts added, or null if cancelled.
 */
export async function importBackup(): Promise<number | null> {
  const picked = await getDocumentAsync({ type: 'application/json', copyToCacheDirectory: true });
  if (picked.canceled) return null;
  const backup = backupSchema.parse(JSON.parse(await new File(picked.assets[0].uri).text()));

  const existing = new Set((await db.select({ startedAt: workouts.startedAt }).from(workouts)).map((w) => w.startedAt.getTime()));
  const knownCustom = new Set((await listCustomExercises()).map((c) => c.id));
  const knownRoutines = new Set((await listRoutines()).map((r) => r.name));

  const newCustom = backup.customExercises.filter((c) => !knownCustom.has(c.id));
  if (newCustom.length) await db.insert(customExercises).values(newCustom);

  let added = 0;
  for (const workout of backup.workouts) {
    if (existing.has(workout.startedAt.getTime())) continue;
    const [{ id }] = await db
      .insert(workouts)
      .values({ name: workout.name, startedAt: workout.startedAt, endedAt: workout.endedAt ?? workout.startedAt })
      .returning({ id: workouts.id });
    for (const [position, exercise] of workout.exercises.entries()) {
      const [{ id: workoutExerciseId }] = await db
        .insert(workoutExercises)
        .values({ workoutId: id, exerciseId: exercise.exerciseId, position })
        .returning({ id: workoutExercises.id });
      if (exercise.sets.length) {
        await db.insert(sets).values(exercise.sets.map((s, i) => ({ ...s, workoutExerciseId, position: i })));
      }
    }
    added++;
  }

  for (const routine of backup.routines) {
    if (!knownRoutines.has(routine.name)) await createRoutine(routine.name, routine.exercises);
  }
  return added;
}