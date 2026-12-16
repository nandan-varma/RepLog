import { and, asc, eq, inArray, isNull, sql } from 'drizzle-orm';

import { PROGRAMS } from '@/data/programs';
import { bundledExercises, exerciseName, isCustom } from '@/lib/catalog';
import { saveWorkoutToHealth } from '@/lib/health';
import { isTimed } from '@/lib/measure';
import { cancelReminders, syncRestAlerts } from '@/lib/rest';
import { ACCENTS, getSettings } from '@/lib/settings';
import { formatSet, oneRepMax, warmupSets } from '@/lib/units';

import { db } from './index';
import { bestOneRepMax, getLastSession, getRoutine, getWorkout } from './queries';
import { customExercises, kv, type Measure, routineExercises, routines, type SetKind, sets, workoutExercises, workouts } from './schema';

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

/** A transaction handle. expo-sqlite transactions are synchronous: use .run()/.get()/.all(), never await inside. */
export type Tx = Parameters<Parameters<typeof db.transaction>[0]>[0];

/** Bundled exercises are timed by category; custom ones by the `measure` they were created with. */
async function timedExercise(id: string) {
  if (isCustom(id)) {
    const [row] = await db.select({ measure: customExercises.measure }).from(customExercises).where(eq(customExercises.id, id));
    return row?.measure === 'time';
  }
  const exercise = bundledExercises.find((e) => e.id === id);
  return !!exercise && isTimed(exercise);
}

function assertSets(count: number | undefined, what: string) {
  if (count !== undefined && (!Number.isInteger(count) || count < 1)) throw new Error(`${what} needs at least 1 set.`);
}

// ─── Workouts ────────────────────────────────────────────────────────────────

interface PlannedExercise {
  exerciseId: string;
  superset: number | null;
  restSeconds: number | null;
  sets: Omit<typeof sets.$inferInsert, 'workoutExerciseId'>[];
}

/**
 * Resolves a plan into rows, with sets pre-filled from last time. When a routine sets a rep target and
 * every working set last time hit it, the weight goes up by one increment: simple progressive overload.
 * All reads happen here so the write can run in one synchronous transaction.
 */
async function prepare(plan: PlanItem[]): Promise<PlannedExercise[]> {
  const { increment } = await getSettings();
  const planned: PlannedExercise[] = [];
  for (const item of plan) {
    assertSets(item.sets, 'Each exercise');
    const last = (await getLastSession(item.exerciseId)).filter((s) => s.kind !== 'warmup');
    const timed = await timedExercise(item.exerciseId);
    const target = timed ? null : (item.reps ?? null);
    const targetSeconds = timed ? (item.seconds ?? null) : null;
    const progressed = target != null && last.length > 0 && last.every((s) => (s.reps ?? 0) >= target);
    const count = item.sets ?? Math.max(last.length, DEFAULT_SETS);
    planned.push({
      exerciseId: item.exerciseId,
      superset: item.superset ?? null,
      restSeconds: item.restSeconds ?? null,
      sets: Array.from({ length: count }, (_, i) => {
        const previous = last[i] ?? last.at(-1);
        const weight = previous?.weight ?? null;
        return {
          position: i,
          weight: weight && progressed ? weight + increment : weight,
          reps: timed ? null : (target ?? previous?.reps ?? null),
          targetReps: target,
          seconds: timed ? (targetSeconds ?? previous?.seconds ?? null) : null,
          targetSeconds,
        };
      }),
    });
  }
  return planned;
}

function insertPlanned(tx: Tx, workoutId: number, planned: PlannedExercise[]) {
  const { max } = tx
    .select({ max: sql<number | null>`max(${workoutExercises.position})` })
    .from(workoutExercises)
    .where(eq(workoutExercises.workoutId, workoutId))
    .get()!;
  let position = (max ?? -1) + 1;
  for (const { sets: rows, ...exercise } of planned) {
    const { id } = tx
      .insert(workoutExercises)
      .values({ workoutId, position: position++, ...exercise })
      .returning({ id: workoutExercises.id })
      .get();
    if (rows.length) tx.insert(sets).values(rows.map((r) => ({ ...r, workoutExerciseId: id }))).run();
  }
}

/**
 * Starts a workout and its planned exercises in one transaction. Throws if one is already running, so
 * nothing is silently replaced (a unique index on active workouts enforces it in the database too).
 */
export async function startWorkout(name: string, plan: PlanItem[] = [], routineId?: number) {
  const planned = await prepare(plan);
  const startedAt = new Date();
  const id = db.transaction((tx) => {
    if (tx.select({ id: workouts.id }).from(workouts).where(isNull(workouts.endedAt)).limit(1).get()) {
      throw new Error('Finish or discard the current workout first.');
    }
    const { id } = tx.insert(workouts).values({ name, startedAt, routineId }).returning({ id: workouts.id }).get();
    insertPlanned(tx, id, planned);
    return id;
  });
  try {
    const { liveActivity, accent } = await getSettings();
    if (liveActivity) {
      await syncRestAlerts({ endsAt: null, next: (await nextUp(id)) ?? name, liveActivity, accent: ACCENTS[accent].dark, workout: { name, startedAt } });
    }
  } catch (error) {
    console.warn('Could not start the workout Live Activity', error);
  }
  return id;
}

export async function startRoutine(routineId: number) {
  const routine = await getRoutine(routineId);
  if (!routine) throw new Error(`Routine ${routineId} not found`);
  if (!routine.exercises.length) throw new Error('This routine has no exercises yet. Add one before starting it.');
  return startWorkout(routine.name, routine.exercises, routine.id);
}

export async function repeatWorkout(workoutId: number) {
  const workout = await getWorkout(workoutId);
  if (!workout) throw new Error(`Workout ${workoutId} not found`);
  if (!workout.exercises.length) throw new Error('This workout has no exercises to repeat.');
  return startWorkout(
    workout.name,
    workout.exercises.map((e) => ({ exerciseId: e.exerciseId, sets: e.sets.length, superset: e.superset, restSeconds: e.restSeconds })),
  );
}

/** Adds exercises to a workout (see `prepare` for how sets are pre-filled). */
export async function addExercises(workoutId: number, plan: PlanItem[]) {
  const planned = await prepare(plan);
  db.transaction((tx) => insertPlanned(tx, workoutId, planned));
}

export const updateWorkout = async (
  id: number,
  patch: Partial<{ name: string; notes: string; startedAt: Date; endedAt: Date }>,
) => {
  await db.update(workouts).set(patch).where(eq(workouts.id, id));
};

/**
 * `removed`: nothing was checked off, so the empty workout was deleted instead of finished.
 * `healthError`: saving to Apple Health failed; the workout itself is saved and finished regardless.
 */
export type FinishResult = { removed: true } | { removed?: false; healthError?: string };

/** Cleanup of the rest timer's notification and Live Activity must never block or undo local changes. */
async function clearRestAlerts() {
  try {
    await syncRestAlerts({ endsAt: null, liveActivity: false });
  } catch (error) {
    console.warn('Could not clear the rest timer alerts', error);
  }
}

/**
 * Finishes a workout. Local completion is authoritative: unchecked sets and empty exercises are dropped
 * and the end time is stored in one transaction. Apple Health and notification cleanup happen afterwards
 * and never throw; a Health failure comes back as `healthError`.
 *
 * Never throws for Health or notification problems; check `removed` and `healthError` on the result.
 */
export async function finishWorkout(id: number): Promise<FinishResult> {
  const endedAt = new Date();
  const finished = db.transaction((tx) => {
    tx.delete(sets)
      .where(
        and(eq(sets.done, false), sql`${sets.workoutExerciseId} in (select id from workout_exercises where workout_id = ${id})`),
      )
      .run();
    tx.delete(workoutExercises)
      .where(
        and(
          eq(workoutExercises.workoutId, id),
          sql`not exists (select 1 from sets where sets.workout_exercise_id = ${workoutExercises.id})`,
        ),
      )
      .run();
    const remaining = tx.select({ id: workoutExercises.id }).from(workoutExercises).where(eq(workoutExercises.workoutId, id)).limit(1).get();
    if (!remaining) {
      tx.delete(workouts).where(eq(workouts.id, id)).run();
      return null;
    }
    const workout = tx.update(workouts).set({ endedAt, restEndsAt: null, restSeconds: null }).where(eq(workouts.id, id)).returning().get();
    if (!workout) throw new Error(`Workout ${id} not found`);
    return workout;
  });
  await clearRestAlerts();
  if (!finished) return { removed: true };

  try {
    if ((await getSettings()).health) await saveWorkoutToHealth(finished.startedAt, endedAt);
  } catch (error) {
    console.warn('Could not save the workout to Apple Health', error);
    return { healthError: error instanceof Error ? error.message : String(error) };
  }
  return {};
}

export async function discardWorkout(id: number) {
  await db.delete(workouts).where(eq(workouts.id, id));
  await clearRestAlerts();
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
  const [w] = await db.select({ name: workouts.name, startedAt: workouts.startedAt, endedAt: workouts.endedAt }).from(workouts).where(eq(workouts.id, workoutId));
  const workout = w && !w.endedAt ? { name: w.name, startedAt: w.startedAt } : null;
  await syncRestAlerts({ endsAt, next: await nextUp(workoutId), liveActivity, accent: ACCENTS[accent].dark, workout });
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
  await syncRestAlerts({
    endsAt,
    next: await nextUp(workoutId),
    liveActivity,
    accent: ACCENTS[accent].dark,
    workout: !w.endedAt ? { name: w.name, startedAt: w.startedAt } : null,
  });
}

// ─── Exercises in a workout ─────────────────────────────────────────────────

export const removeExercise = async (id: number) => {
  await db.delete(workoutExercises).where(eq(workoutExercises.id, id));
};

/** Swaps the exercise, but never between a reps exercise and a timed one once sets hold reps or seconds. */
export async function replaceExercise(id: number, exerciseId: string) {
  const [current] = await db.select().from(workoutExercises).where(eq(workoutExercises.id, id));
  if (!current) throw new Error(`Exercise ${id} not found in the workout`);
  if ((await timedExercise(current.exerciseId)) !== (await timedExercise(exerciseId))) {
    const logged = await db
      .select({ id: sets.id })
      .from(sets)
      .where(and(eq(sets.workoutExerciseId, id), sql`(${sets.reps} is not null or ${sets.seconds} is not null)`))
      .limit(1);
    if (logged.length) throw new Error("Can't swap a reps exercise for a timed one (or back) after sets have reps or seconds. Remove the sets or add the exercise instead.");
  }
  await db.update(workoutExercises).set({ exerciseId }).where(eq(workoutExercises.id, id));
}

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
  const [workout] = await db.select({ endedAt: workouts.endedAt }).from(workouts).where(eq(workouts.id, exercise.workoutId));
  const editingHistory = !!workout?.endedAt;

  const pr =
    set.kind !== 'warmup' && !!set.weight && !!set.reps && !(await timedExercise(exercise.exerciseId))
      ? (async () => {
          const best = await bestOneRepMax(exercise.exerciseId, exercise.workoutId, set.id);
          return best > 0 && oneRepMax(set.weight!, set.reps!) > best + 0.01;
        })()
      : Promise.resolve(false);

  let lastInGroup = !editingHistory;
  if (!editingHistory && exercise.superset != null) {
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

function assertItems(items: RoutineInput['exercises']) {
  for (const item of items) assertSets(item.sets, 'Each exercise in a routine');
}

function writeItems(tx: Tx, routineId: number, items: RoutineInput['exercises']) {
  tx.delete(routineExercises).where(eq(routineExercises.routineId, routineId)).run();
  if (!items.length) return;
  tx.insert(routineExercises)
    .values(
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
    )
    .run();
}

/** Inserts a routine and its exercises inside a caller's transaction. */
export function writeRoutine(tx: Tx, input: RoutineInput) {
  assertItems(input.exercises);
  const { max } = tx.select({ max: sql<number | null>`max(${routines.position})` }).from(routines).get()!;
  const { id } = tx
    .insert(routines)
    .values({ name: input.name, notes: input.notes ?? '', folder: input.folder ?? null, position: (max ?? -1) + 1, createdAt: new Date() })
    .returning({ id: routines.id })
    .get();
  writeItems(tx, id, input.exercises);
  return id;
}

export async function createRoutine(input: RoutineInput) {
  return db.transaction((tx) => writeRoutine(tx, input));
}

/** Updates fields and replaces the exercise list atomically: a failure leaves the old routine intact. */
export async function updateRoutine(id: number, patch: Partial<RoutineInput>) {
  const { exercises, ...fields } = patch;
  if (exercises) assertItems(exercises);
  db.transaction((tx) => {
    if (Object.keys(fields).length) tx.update(routines).set(fields).where(eq(routines.id, id)).run();
    if (exercises) writeItems(tx, id, exercises);
  });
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
  // Bundled programs only use bundled exercises, so timedness is a catalog lookup.
  const inputs: RoutineInput[] = [];
  for (const day of program.days) {
    const exercises: RoutineInput['exercises'] = [];
    for (const [exerciseId, setCount, n, options] of day.exercises) {
      exercises.push({
        exerciseId,
        sets: setCount,
        // n is reps, or seconds for timed exercises.
        ...((await timedExercise(exerciseId)) ? { seconds: n } : { reps: n }),
        restSeconds: options?.rest,
        superset: options?.superset,
      });
    }
    inputs.push({ name: day.name, folder: program.name, notes: day.notes, exercises });
  }
  db.transaction((tx) => {
    // Checked inside the write so concurrent installs (double tap, onboarding retry, the coach) can't duplicate the plan.
    if (tx.select({ id: routines.id }).from(routines).where(eq(routines.folder, program.name)).limit(1).get()) return;
    for (const input of inputs) writeRoutine(tx, input);
  });
}

export async function addRoutineExercises(routineId: number, exerciseIds: string[]) {
  const [{ max }] = await db
    .select({ max: sql<number | null>`max(${routineExercises.position})` })
    .from(routineExercises)
    .where(eq(routineExercises.routineId, routineId));
  if (!exerciseIds.length) return;
  const rows = [];
  for (const [i, exerciseId] of exerciseIds.entries()) {
    rows.push({
      routineId,
      exerciseId,
      position: (max ?? -1) + 1 + i,
      sets: DEFAULT_SETS,
      ...((await timedExercise(exerciseId)) ? { seconds: DEFAULT_SECONDS } : { reps: 10 }),
    });
  }
  await db.insert(routineExercises).values(rows);
}

export const updateRoutineExercise = async (id: number, patch: Partial<{ sets: number; reps: number | null; seconds: number | null; restSeconds: number | null; exerciseId: string }>) => {
  assertSets(patch.sets, 'Each exercise in a routine');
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
  /** What a set records; defaults to reps. */
  measure?: Measure;
}

/** `n` keeps ids unique when several are made in the same millisecond (imports). */
export const newCustomExerciseId = (n = 0) => `custom:${Date.now().toString(36)}${n ? `-${n}` : ''}`;

export async function createCustomExercise(input: CustomExerciseInput) {
  const id = newCustomExerciseId();
  await db
    .insert(customExercises)
    .values({ id, name: input.name.trim(), muscle: input.muscle ?? null, equipment: input.equipment ?? null, measure: input.measure ?? 'reps' });
  return id;
}

export const updateCustomExercise = async (id: string, input: CustomExerciseInput) => {
  await db.update(customExercises).set({ ...input, name: input.name.trim() }).where(eq(customExercises.id, id));
};

export const deleteCustomExercise = async (id: string) => {
  await db.delete(customExercises).where(eq(customExercises.id, id));
};

// ─── Everything ──────────────────────────────────────────────────────────────

/**
 * Deletes everything stored on the device. Notifications are cancelled first (a failure stops the erase
 * before anything is deleted), then all tables are cleared in one transaction. Apple Health records are
 * separate and are not touched.
 */
export async function eraseAllData() {
  await syncRestAlerts({ endsAt: null, liveActivity: false });
  await cancelReminders();
  db.transaction((tx) => {
    // Cascades remove exercises and sets.
    tx.delete(workouts).run();
    tx.delete(routines).run();
    tx.delete(customExercises).run();
    tx.delete(kv).run();
  });
}
