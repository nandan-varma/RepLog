import { and, eq, sql } from 'drizzle-orm';

import { cancelRestAlert, scheduleRestAlert } from '@/lib/rest-alert';

import { db } from './index';
import { getActiveWorkout, getLastSets, getSettings, getWorkout, type Settings } from './queries';
import { customExercises, routineExercises, routines, type SetKind, sets, settings, workoutExercises, workouts } from './schema';

const DEFAULT_SET_COUNT = 3;

export interface PlanItem {
  exerciseId: string;
  setCount?: number;
}

/** Starts a workout, or returns the one already in progress. */
export async function startWorkout(name: string, plan: PlanItem[] = []): Promise<number> {
  const active = await getActiveWorkout();
  if (active) return active.id;
  const [workout] = await db.insert(workouts).values({ name, startedAt: new Date() }).returning({ id: workouts.id });
  await addExercises(workout.id, plan);
  return workout.id;
}

/** Adds exercises with sets pre-filled from the last time each was done, so logging is one tap per set. */
export async function addExercises(workoutId: number, plan: PlanItem[]) {
  const [{ max }] = await db
    .select({ max: sql<number | null>`max(${workoutExercises.position})` })
    .from(workoutExercises)
    .where(eq(workoutExercises.workoutId, workoutId));
  let position = (max ?? -1) + 1;

  for (const { exerciseId, setCount } of plan) {
    const last = await getLastSets(exerciseId);
    const count = setCount ?? Math.max(last.length, DEFAULT_SET_COUNT);
    const [exercise] = await db
      .insert(workoutExercises)
      .values({ workoutId, exerciseId, position: position++ })
      .returning({ id: workoutExercises.id });
    await db.insert(sets).values(
      Array.from({ length: count }, (_, i) => {
        const previous = last[i] ?? last.at(-1);
        return {
          workoutExerciseId: exercise.id,
          position: i,
          kind: last[i]?.kind ?? 'normal',
          weight: previous?.weight ?? null,
          reps: previous?.reps ?? null,
        };
      }),
    );
  }
}

export const removeExercise = (workoutExerciseId: number) =>
  db.delete(workoutExercises).where(eq(workoutExercises.id, workoutExerciseId));

/** Appends a set that copies the previous one. */
export async function addSet(workoutExerciseId: number) {
  const existing = await db.select().from(sets).where(eq(sets.workoutExerciseId, workoutExerciseId));
  const last = existing.sort((a, b) => a.position - b.position).at(-1);
  await db.insert(sets).values({
    workoutExerciseId,
    position: (last?.position ?? -1) + 1,
    weight: last?.weight ?? null,
    reps: last?.reps ?? null,
  });
}

export const updateSet = (id: number, patch: { weight?: number | null; reps?: number | null; kind?: SetKind }) =>
  db.update(sets).set(patch).where(eq(sets.id, id));

export const removeSet = (id: number) => db.delete(sets).where(eq(sets.id, id));

export async function completeSet(id: number, workoutId: number, done: boolean) {
  await db.update(sets).set({ done }).where(eq(sets.id, id));
  if (done) await startRest(workoutId);
}

export async function startRest(workoutId: number) {
  const { restSeconds } = await getSettings();
  if (restSeconds <= 0) return;
  await setRestEnd(workoutId, new Date(Date.now() + restSeconds * 1000));
}

/** Moves the rest timer's end; a time in the past stops it. */
export async function setRestEnd(workoutId: number, endsAt: Date | null) {
  const running = endsAt && endsAt.getTime() > Date.now() ? endsAt : null;
  await db.update(workouts).set({ restEndsAt: running }).where(eq(workouts.id, workoutId));
  if (running) await scheduleRestAlert(running);
  else await cancelRestAlert();
}

export const renameWorkout = (id: number, name: string) => db.update(workouts).set({ name }).where(eq(workouts.id, id));

/**
 * Drops unchecked sets and empty exercises, then closes the workout.
 * Returns false (and deletes the workout) when nothing was logged.
 */
export async function finishWorkout(id: number): Promise<boolean> {
  const workout = await getWorkout(id);
  if (!workout) throw new Error(`Workout ${id} not found`);
  await cancelRestAlert();

  await db.delete(sets).where(
    and(
      eq(sets.done, false),
      sql`${sets.workoutExerciseId} in (select id from workout_exercises where workout_id = ${id})`,
    ),
  );
  await db
    .delete(workoutExercises)
    .where(
      and(
        eq(workoutExercises.workoutId, id),
        sql`not exists (select 1 from sets where sets.workout_exercise_id = ${workoutExercises.id})`,
      ),
    );

  const logged = workout.exercises.some((e) => e.sets.some((s) => s.done));
  if (!logged) {
    await deleteWorkout(id);
    return false;
  }
  await db.update(workouts).set({ endedAt: new Date(), restEndsAt: null }).where(eq(workouts.id, id));
  return true;
}

export async function deleteWorkout(id: number) {
  await db.delete(workouts).where(eq(workouts.id, id));
}

export async function discardWorkout(id: number) {
  await cancelRestAlert();
  await deleteWorkout(id);
}

export async function createRoutine(name: string, items: Required<PlanItem>[]) {
  const [routine] = await db.insert(routines).values({ name, createdAt: new Date() }).returning({ id: routines.id });
  if (items.length) {
    await db
      .insert(routineExercises)
      .values(items.map((item, position) => ({ ...item, routineId: routine.id, position })));
  }
  return routine.id;
}

export async function createRoutineFromWorkout(workoutId: number, name: string) {
  const workout = await getWorkout(workoutId);
  if (!workout) throw new Error(`Workout ${workoutId} not found`);
  return createRoutine(
    name,
    workout.exercises.map((e) => ({ exerciseId: e.exerciseId, setCount: Math.max(e.sets.length, 1) })),
  );
}

export const renameRoutine = (id: number, name: string) => db.update(routines).set({ name }).where(eq(routines.id, id));
export const deleteRoutine = (id: number) => db.delete(routines).where(eq(routines.id, id));

export async function createCustomExercise(name: string) {
  const id = `custom:${Date.now().toString(36)}`;
  await db.insert(customExercises).values({ id, name: name.trim() });
  return id;
}

export async function setSetting<K extends keyof Settings>(key: K, value: Settings[K]) {
  await db
    .insert(settings)
    .values({ key, value: String(value) })
    .onConflictDoUpdate({ target: settings.key, set: { value: String(value) } });
}