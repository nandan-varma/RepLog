import { and, asc, eq, inArray, sql } from 'drizzle-orm';

import { PROGRAMS } from '@/data/programs';
import { bundledExercises, exerciseName } from '@/lib/catalog';
import { saveWorkoutToHealth } from '@/lib/health';
import { isTimed } from '@/lib/measure';
import { syncRestAlerts } from '@/lib/rest';
import { ACCENTS, getSettings } from '@/lib/settings';
import { formatSet, oneRepMax, warmupSets } from '@/lib/units';

import { db } from './index';
import { bestOneRepMax, getActiveWorkout, getLastSession, getRoutine, getWorkout } from './queries';
import { customExercises, kv, routineExercises, routines, type SetKind, sets, workoutExercises, workouts } from './schema';

export interface PlanItem {
  exerciseId: string;
  sets?: number;
  reps?: number | null;
  /** Per-set duration target; for timed exercises, where reps is unused. */
  seconds?: number | null;
  restSeconds?: number | null;
  superset?: number | null;
}

const DEFAULT_SETS = 3;
const DEFAULT_SECONDS = 30;

/** Custom exercises are never timed, so only the bundled catalog needs checking. */
const timedExercise = (id: string) => {
  const exercise = bundledExercises.find((e) => e.id === id);
  return !!exercise && isTimed(exercise);
};

// ─── Workouts ────────────────────────────────────────────────────────────────

/** Starts a workout. Throws if one is already running, so nothing is silently replaced. */
export async function startWorkout(name: string, plan: PlanItem[] = [], routineId?: number) {
  if (await getActiveWorkout()) throw new Error('Finish or discard the current workout first.');
  const [workout] = await db
    .insert(workouts)
    .values({ name, startedAt: new Date(), routineId })
    .returning({ id: workouts.id });
  await addExercises(workout.id, plan);
  return workout.id;
}

export async function startRoutine(routineId: number) {
  const routine = await getRoutine(routineId);
  if (!routine) throw new Error(`Routine ${routineId} not found`);
  return startWorkout(routine.name, routine.exercises, routine.id);
}

export async function repeatWorkout(workoutId: number) {
  const workout = await getWorkout(workoutId);
  if (!workout) throw new Error(`Workout ${workoutId} not found`);
  return startWorkout(
    workout.name,
    workout.exercises.map((e) => ({ exerciseId: e.exerciseId, sets: e.sets.length, superset: e.superset, restSeconds: e.restSeconds })),
  );
}

/**
 * Adds exercises with sets pre-filled from last time. When a routine sets a rep target and every
 * working set last time hit it, the weight goes up by one increment: simple progressive overload.
 */
export async function addExercises(workoutId: number, plan: PlanItem[]) {
  const { increment } = await getSettings();
  const [{ max }] = await db
    .select({ max: sql<number | null>`max(${workoutExercises.position})` })
    .from(workoutExercises)
    .where(eq(workoutExercises.workoutId, workoutId));
  let position = (max ?? -1) + 1;

  for (const item of plan) {
    const last = (await getLastSession(item.exerciseId)).filter((s) => s.kind !== 'warmup');
    const timed = timedExercise(item.exerciseId);
    const target = timed ? null : (item.reps ?? null);
    const targetSeconds = timed ? (item.seconds ?? null) : null;
    const progressed = target != null && last.length > 0 && last.every((s) => (s.reps ?? 0) >= target);
    const count = item.sets ?? Math.max(last.length, DEFAULT_SETS);

    const [exercise] = await db
      .insert(workoutExercises)
      .values({
        workoutId,
        exerciseId: item.exerciseId,
        position: position++,
        superset: item.superset ?? null,
        restSeconds: item.restSeconds ?? null,
      })
      .returning({ id: workoutExercises.id });

    await db.insert(sets).values(
      Array.from({ length: count }, (_, i) => {
        const previous = last[i] ?? last.at(-1);
        const weight = previous?.weight ?? null;
        return {
          workoutExerciseId: exercise.id,
          position: i,
          weight: weight && progressed ? weight + increment : weight,
          reps: timed ? null : (target ?? previous?.reps ?? null),
          targetReps: target,
          seconds: timed ? (targetSeconds ?? previous?.seconds ?? null) : null,
          targetSeconds,
        };
      }),
    );
  }
}

export const updateWorkout = async (
  id: number,
  patch: Partial<{ name: string; notes: string; startedAt: Date; endedAt: Date }>,
) => {
  await db.update(workouts).set(patch).where(eq(workouts.id, id));
};

/** Drops unchecked sets and empty exercises, closes the workout and saves it to Apple Health. */
export async function finishWorkout(id: number): Promise<boolean> {
  await setRest(id, null);
  await db.delete(sets).where(
    and(eq(sets.done, false), sql`${sets.workoutExerciseId} in (select id from workout_exercises where workout_id = ${id})`),
  );
  await db
    .delete(workoutExercises)
    .where(
      and(
        eq(workoutExercises.workoutId, id),
        sql`not exists (select 1 from sets where sets.workout_exercise_id = ${workoutExercises.id})`,
      ),
    );
  const workout = await getWorkout(id);
  if (!workout?.exercises.length) {
    await db.delete(workouts).where(eq(workouts.id, id));
    return false;
  }
  const endedAt = new Date();
  await db.update(workouts).set({ endedAt }).where(eq(workouts.id, id));
  if ((await getSettings()).health) await saveWorkoutToHealth(workout.startedAt, endedAt);
  return true;
}

export async function discardWorkout(id: number) {
  await setRest(id, null);
  await db.delete(workouts).where(eq(workouts.id, id));
}

export const deleteWorkout = async (id: number) => {
  await db.delete(workouts).where(eq(workouts.id, id));
};

// ─── Rest timer ──────────────────────────────────────────────────────────────

async function nextUp(workoutId: number) {
  const workout = await getWorkout(workoutId);
  const { unit } = await getSettings();
  for (const exercise of workout?.exercises ?? []) {
    const set = exercise.sets.find((s) => !s.done);
    if (set) return `${await exerciseName(exercise.exerciseId)} · ${formatSet(set.weight, set.reps, unit, set.seconds)}`;
  }
  return undefined;
}

/** Starts (seconds), or stops (null) the rest timer. */
export async function setRest(workoutId: number, seconds: number | null) {
  const endsAt = seconds ? new Date(Date.now() + seconds * 1000) : null;
  await db.update(workouts).set({ restEndsAt: endsAt, restSeconds: seconds }).where(eq(workouts.id, workoutId));
  const { liveActivity, accent } = await getSettings();
  await syncRestAlerts({ endsAt, next: endsAt ? await nextUp(workoutId) : undefined, liveActivity, accent: ACCENTS[accent].dark });
}

/** Moves the end of a running rest by `delta` seconds; stops it if that is already past. */
export async function adjustRest(workoutId: number, delta: number) {
  const [w] = await db.select().from(workouts).where(eq(workouts.id, workoutId));
  if (!w?.restEndsAt) return;
  const remaining = Math.round((w.restEndsAt.getTime() - Date.now()) / 1000) + delta;
  if (remaining <= 0) return setRest(workoutId, null);
  const endsAt = new Date(Date.now() + remaining * 1000);
  await db
    .update(workouts)
    .set({ restEndsAt: endsAt, restSeconds: Math.max(w.restSeconds ?? 0, remaining) })
    .where(eq(workouts.id, workoutId));
  const { liveActivity, accent } = await getSettings();
  await syncRestAlerts({ endsAt, next: await nextUp(workoutId), liveActivity, accent: ACCENTS[accent].dark });
}

// ─── Exercises in a workout ─────────────────────────────────────────────────

export const removeExercise = async (id: number) => {
  await db.delete(workoutExercises).where(eq(workoutExercises.id, id));
};

export const replaceExercise = async (id: number, exerciseId: string) => {
  await db.update(workoutExercises).set({ exerciseId }).where(eq(workoutExercises.id, id));
};

export const updateExercise = async (id: number, patch: Partial<{ notes: string; restSeconds: number | null }>) => {
  await db.update(workoutExercises).set(patch).where(eq(workoutExercises.id, id));
};

export async function reorderExercises(orderedIds: number[]) {
  for (const [position, id] of orderedIds.entries()) {
    await db.update(workoutExercises).set({ position }).where(eq(workoutExercises.id, id));
  }
}

/** Links an exercise with the next one as a superset, or unlinks it. */
export async function toggleSuperset(id: number) {
  const [current] = await db.select().from(workoutExercises).where(eq(workoutExercises.id, id));
  const siblings = await db
    .select()
    .from(workoutExercises)
    .where(eq(workoutExercises.workoutId, current.workoutId))
    .orderBy(asc(workoutExercises.position));

  if (current.superset != null) {
    await db.update(workoutExercises).set({ superset: null }).where(eq(workoutExercises.id, id));
    const rest = siblings.filter((s) => s.superset === current.superset && s.id !== id);
    if (rest.length === 1) await db.update(workoutExercises).set({ superset: null }).where(eq(workoutExercises.id, rest[0].id));
    return;
  }
  const next = siblings[siblings.findIndex((s) => s.id === id) + 1];
  if (!next) throw new Error('Add another exercise below to make a superset.');
  const group = next.superset ?? id;
  await db.update(workoutExercises).set({ superset: group }).where(inArray(workoutExercises.id, [id, next.id]));
}

// ─── Sets ────────────────────────────────────────────────────────────────────

export async function addSet(workoutExerciseId: number) {
  const [last] = await db
    .select()
    .from(sets)
    .where(eq(sets.workoutExerciseId, workoutExerciseId))
    .orderBy(sql`${sets.position} desc`)
    .limit(1);
  await db.insert(sets).values({
    workoutExerciseId,
    position: (last?.position ?? -1) + 1,
    weight: last?.weight ?? null,
    reps: last?.reps ?? null,
    targetReps: last?.targetReps ?? null,
    seconds: last?.seconds ?? null,
    targetSeconds: last?.targetSeconds ?? null,
  });
}

export const updateSet = async (
  id: number,
  patch: Partial<{ weight: number | null; reps: number | null; seconds: number | null; rpe: number | null; kind: SetKind }>,
) => {
  await db.update(sets).set(patch).where(eq(sets.id, id));
};

/** Deletes a set and returns it so the caller can offer undo. */
export async function removeSet(id: number) {
  const [row] = await db.delete(sets).where(eq(sets.id, id)).returning();
  return row;
}

export const restoreSet = async (row: typeof sets.$inferSelect) => {
  await db.insert(sets).values(row);
};

/** Inserts a warm-up ramp before the first working set. */
export async function addWarmups(workoutExerciseId: number) {
  const { barWeight, increment } = await getSettings();
  const existing = await db.select().from(sets).where(eq(sets.workoutExerciseId, workoutExerciseId)).orderBy(asc(sets.position));
  const work = existing.find((s) => s.kind !== 'warmup' && s.weight);
  if (!work?.weight) throw new Error('Enter a working weight first.');
  const ramp = warmupSets(work.weight, barWeight, increment);
  if (!ramp.length) return;
  for (const s of existing) await db.update(sets).set({ position: s.position + ramp.length }).where(eq(sets.id, s.id));
  await db.insert(sets).values(ramp.map((r, i) => ({ workoutExerciseId, position: i, kind: 'warmup' as const, ...r })));
}

/**
 * Checks a set off. Returns whether it is a new personal record and starts the rest timer,
 * except mid-superset, where you move straight to the partner exercise.
 */
export async function completeSet(setId: number, done: boolean) {
  const [set] = await db
    .update(sets)
    .set({ done, completedAt: done ? new Date() : null })
    .where(eq(sets.id, setId))
    .returning();
  const [exercise] = await db.select().from(workoutExercises).where(eq(workoutExercises.id, set.workoutExerciseId));
  if (!done) return { pr: false };

  const pr =
    set.kind !== 'warmup' && !timedExercise(exercise.exerciseId) && !!set.weight && !!set.reps
      ? (async () => {
          const best = await bestOneRepMax(exercise.exerciseId, exercise.workoutId, set.id);
          return best > 0 && oneRepMax(set.weight!, set.reps!) > best + 0.01;
        })()
      : Promise.resolve(false);

  let lastInGroup = true;
  if (exercise.superset != null) {
    const group = await db
      .select({ id: workoutExercises.id })
      .from(workoutExercises)
      .where(and(eq(workoutExercises.workoutId, exercise.workoutId), eq(workoutExercises.superset, exercise.superset)))
      .orderBy(asc(workoutExercises.position));
    lastInGroup = group.at(-1)?.id === exercise.id;
  }
  if (lastInGroup) {
    const seconds = exercise.restSeconds ?? (await getSettings()).restSeconds;
    if (seconds > 0) await setRest(exercise.workoutId, seconds);
  }
  return { pr: await pr };
}

/** Records already-completed sets (from the coach), adding the exercise if it isn't in the workout yet. */
export async function logSets(workoutId: number, exerciseId: string, done: { weight: number | null; reps?: number | null; seconds?: number | null; rpe?: number | null }[]) {
  let [exercise] = await db
    .select()
    .from(workoutExercises)
    .where(and(eq(workoutExercises.workoutId, workoutId), eq(workoutExercises.exerciseId, exerciseId)))
    .orderBy(sql`${workoutExercises.position} desc`)
    .limit(1);
  if (!exercise) {
    const [{ max }] = await db
      .select({ max: sql<number | null>`max(${workoutExercises.position})` })
      .from(workoutExercises)
      .where(eq(workoutExercises.workoutId, workoutId));
    [exercise] = await db.insert(workoutExercises).values({ workoutId, exerciseId, position: (max ?? -1) + 1 }).returning();
  }
  const existing = await db.select().from(sets).where(eq(sets.workoutExerciseId, exercise.id)).orderBy(asc(sets.position));
  // Fill unchecked pre-filled sets first, then append.
  const open = existing.filter((s) => !s.done);
  let position = (existing.at(-1)?.position ?? -1) + 1;
  for (const entry of done) {
    const values = { weight: entry.weight, reps: entry.reps ?? null, seconds: entry.seconds ?? null, rpe: entry.rpe ?? null, done: true, completedAt: new Date() };
    const slot = open.shift();
    if (slot) await db.update(sets).set(values).where(eq(sets.id, slot.id));
    else await db.insert(sets).values({ ...values, workoutExerciseId: exercise.id, position: position++ });
  }
}

// ─── Routines & programs ─────────────────────────────────────────────────────

export interface RoutineInput {
  name: string;
  notes?: string;
  folder?: string | null;
  exercises: (PlanItem & { sets: number })[];
}

async function writeItems(routineId: number, items: RoutineInput['exercises']) {
  await db.delete(routineExercises).where(eq(routineExercises.routineId, routineId));
  if (!items.length) return;
  await db.insert(routineExercises).values(
    items.map((e, position) => ({
      routineId,
      position,
      exerciseId: e.exerciseId,
      sets: e.sets,
      reps: e.reps ?? null,
      seconds: e.seconds ?? null,
      restSeconds: e.restSeconds ?? null,
      superset: e.superset ?? null,
    })),
  );
}

export async function createRoutine(input: RoutineInput) {
  const [{ max }] = await db.select({ max: sql<number | null>`max(${routines.position})` }).from(routines);
  const [routine] = await db
    .insert(routines)
    .values({ name: input.name, notes: input.notes ?? '', folder: input.folder ?? null, position: (max ?? -1) + 1, createdAt: new Date() })
    .returning({ id: routines.id });
  await writeItems(routine.id, input.exercises);
  return routine.id;
}

export async function updateRoutine(id: number, patch: Partial<RoutineInput>) {
  const { exercises, ...fields } = patch;
  if (Object.keys(fields).length) await db.update(routines).set(fields).where(eq(routines.id, id));
  if (exercises) await writeItems(id, exercises);
}

export const deleteRoutine = async (id: number) => {
  await db.delete(routines).where(eq(routines.id, id));
};

export async function duplicateRoutine(id: number) {
  const routine = await getRoutine(id);
  if (!routine) throw new Error(`Routine ${id} not found`);
  return createRoutine({ name: `${routine.name} copy`, notes: routine.notes, folder: routine.folder, exercises: routine.exercises });
}

export async function routineFromWorkout(workoutId: number) {
  const workout = await getWorkout(workoutId);
  if (!workout) throw new Error(`Workout ${workoutId} not found`);
  return createRoutine({
    name: workout.name,
    exercises: workout.exercises.map((e) => ({
      exerciseId: e.exerciseId,
      sets: e.sets.filter((s) => s.kind !== 'warmup').length || 1,
      reps: e.sets.find((s) => s.kind !== 'warmup')?.reps ?? null,
      seconds: e.sets.find((s) => s.kind !== 'warmup')?.seconds ?? null,
      restSeconds: e.restSeconds,
      superset: e.superset,
    })),
  });
}

export async function installProgram(programId: string) {
  const program = PROGRAMS.find((p) => p.id === programId);
  if (!program) throw new Error(`Unknown program ${programId}`);
  for (const day of program.days) {
    await createRoutine({
      name: day.name,
      folder: program.name,
      notes: day.notes,
      exercises: day.exercises.map(([exerciseId, setCount, n, options]) => ({
        exerciseId,
        sets: setCount,
        // n is reps, or seconds for timed exercises.
        ...(timedExercise(exerciseId) ? { seconds: n } : { reps: n }),
        restSeconds: options?.rest,
        superset: options?.superset,
      })),
    });
  }
}

export async function addRoutineExercises(routineId: number, exerciseIds: string[]) {
  const [{ max }] = await db
    .select({ max: sql<number | null>`max(${routineExercises.position})` })
    .from(routineExercises)
    .where(eq(routineExercises.routineId, routineId));
  if (!exerciseIds.length) return;
  await db.insert(routineExercises).values(
    exerciseIds.map((exerciseId, i) => ({
      routineId,
      exerciseId,
      position: (max ?? -1) + 1 + i,
      sets: DEFAULT_SETS,
      ...(timedExercise(exerciseId) ? { seconds: DEFAULT_SECONDS } : { reps: 10 }),
    })),
  );
}

export const updateRoutineExercise = async (id: number, patch: Partial<{ sets: number; reps: number | null; seconds: number | null; restSeconds: number | null; exerciseId: string }>) => {
  await db.update(routineExercises).set(patch).where(eq(routineExercises.id, id));
};

export const removeRoutineExercise = async (id: number) => {
  await db.delete(routineExercises).where(eq(routineExercises.id, id));
};

export async function reorderRoutineExercises(orderedIds: number[]) {
  for (const [position, id] of orderedIds.entries()) {
    await db.update(routineExercises).set({ position }).where(eq(routineExercises.id, id));
  }
}

// ─── Custom exercises ────────────────────────────────────────────────────────

export interface CustomExerciseInput {
  name: string;
  muscle?: string | null;
  equipment?: string | null;
}

export async function createCustomExercise(input: CustomExerciseInput) {
  const id = `custom:${Date.now().toString(36)}`;
  await db.insert(customExercises).values({ id, name: input.name.trim(), muscle: input.muscle ?? null, equipment: input.equipment ?? null });
  return id;
}

export const updateCustomExercise = async (id: string, input: CustomExerciseInput) => {
  await db.update(customExercises).set({ ...input, name: input.name.trim() }).where(eq(customExercises.id, id));
};

export const deleteCustomExercise = async (id: string) => {
  await db.delete(customExercises).where(eq(customExercises.id, id));
};

// ─── Everything ──────────────────────────────────────────────────────────────

export async function eraseAllData() {
  await syncRestAlerts({ endsAt: null, liveActivity: false });
  await db.delete(workouts);
  await db.delete(routines);
  await db.delete(customExercises);
  await db.delete(kv);
}