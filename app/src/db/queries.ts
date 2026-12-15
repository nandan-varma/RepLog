import { and, asc, desc, eq, gte, isNotNull, isNull, type SQL, sql } from 'drizzle-orm';

import { db } from './index';
import { routines, sets, workoutExercises, workouts } from './schema';

const findWorkout = (where: SQL) =>
  db.query.workouts.findFirst({
    where,
    with: {
      exercises: {
        orderBy: [asc(workoutExercises.position)],
        with: { sets: { orderBy: [asc(sets.position)] } },
      },
    },
  });

/** null when missing, so callers can tell loading (undefined) from absent. */
export const getActiveWorkout = async () => (await findWorkout(isNull(workouts.endedAt))) ?? null;
export const getWorkout = async (id: number) => (await findWorkout(eq(workouts.id, id))) ?? null;

export type Workout = NonNullable<Awaited<ReturnType<typeof getWorkout>>>;
export type WorkoutExercise = Workout['exercises'][number];
export type WorkoutSet = WorkoutExercise['sets'][number];

const summaries = () =>
  db
    .select({
      id: workouts.id,
      name: workouts.name,
      routineId: workouts.routineId,
      startedAt: workouts.startedAt,
      endedAt: workouts.endedAt,
      sets: sql<number>`count(${sets.id})`,
      volume: sql<number>`coalesce(sum(case when ${sets.kind} != 'warmup' then ${sets.weight} * ${sets.reps} end), 0)`,
      exerciseIds: sql<string | null>`group_concat(distinct ${workoutExercises.exerciseId})`,
    })
    .from(workouts)
    .leftJoin(workoutExercises, eq(workoutExercises.workoutId, workouts.id))
    .leftJoin(sets, eq(sets.workoutExerciseId, workoutExercises.id));

/** Finished workouts, newest first. Page with `offset`; totals come from `getLifetimeTotals`, never from a page. */
export const listWorkouts = (limit = 1000, offset = 0) =>
  summaries()
    .where(isNotNull(workouts.endedAt))
    .groupBy(workouts.id)
    .orderBy(desc(workouts.startedAt), desc(workouts.id))
    .limit(limit)
    .offset(offset);

/** Every finished workout that started on or after `since`, newest first, uncapped. */
export const listWorkoutsSince = (since: Date) =>
  summaries()
    .where(and(isNotNull(workouts.endedAt), gte(workouts.startedAt, since)))
    .groupBy(workouts.id)
    .orderBy(desc(workouts.startedAt), desc(workouts.id));

export type WorkoutSummary = Awaited<ReturnType<typeof listWorkouts>>[number];

/** Start times of every finished workout, newest first (cheap: no joins), for streaks. */
export const getWorkoutDates = async () =>
  (await db.select({ at: workouts.startedAt }).from(workouts).where(isNotNull(workouts.endedAt)).orderBy(desc(workouts.startedAt))).map(
    (r) => r.at,
  );

/** Lifetime workout count, hours and volume (kg, working sets), aggregated in SQL over all history. */
export async function getLifetimeTotals() {
  const [totals] = await db
    .select({
      workouts: sql<number>`count(*)`,
      ms: sql<number>`coalesce(sum(${workouts.endedAt} - ${workouts.startedAt}), 0)`,
    })
    .from(workouts)
    .where(isNotNull(workouts.endedAt));
  const [volume] = await db
    .select({ kg: sql<number>`coalesce(sum(case when ${sets.kind} != 'warmup' then ${sets.weight} * ${sets.reps} end), 0)` })
    .from(sets)
    .innerJoin(workoutExercises, eq(sets.workoutExerciseId, workoutExercises.id))
    .innerJoin(workouts, eq(workoutExercises.workoutId, workouts.id))
    .where(isNotNull(workouts.endedAt));
  return { workouts: totals.workouts, hours: totals.ms / 3_600_000, volume: volume.kg };
}

/** Completed sets of one exercise, newest first. */
export const getExerciseSets = (exerciseId: string) =>
  db
    .select({
      setId: sets.id,
      workoutId: workouts.id,
      date: workouts.startedAt,
      weight: sets.weight,
      reps: sets.reps,
      seconds: sets.seconds,
      rpe: sets.rpe,
      kind: sets.kind,
    })
    .from(sets)
    .innerJoin(workoutExercises, eq(sets.workoutExerciseId, workoutExercises.id))
    .innerJoin(workouts, eq(workoutExercises.workoutId, workouts.id))
    .where(and(eq(workoutExercises.exerciseId, exerciseId), isNotNull(workouts.endedAt), eq(sets.done, true)))
    .orderBy(desc(workouts.startedAt), asc(sets.position));

export type ExerciseSet = Awaited<ReturnType<typeof getExerciseSets>>[number];

/** Completed sets from the latest finished workout with this exercise. */
export async function getLastSession(exerciseId: string) {
  const [latest] = await db
    .select({ id: workoutExercises.id })
    .from(workoutExercises)
    .innerJoin(workouts, eq(workoutExercises.workoutId, workouts.id))
    .where(and(eq(workoutExercises.exerciseId, exerciseId), isNotNull(workouts.endedAt)))
    .orderBy(desc(workouts.startedAt))
    .limit(1);
  if (!latest) return [];
  return db
    .select({ weight: sets.weight, reps: sets.reps, seconds: sets.seconds, kind: sets.kind, targetReps: sets.targetReps })
    .from(sets)
    .where(and(eq(sets.workoutExerciseId, latest.id), eq(sets.done, true)))
    .orderBy(asc(sets.position));
}

export const listRoutines = () =>
  db.query.routines.findMany({
    orderBy: [asc(routines.position), asc(routines.createdAt)],
    with: { exercises: { orderBy: (t, o) => [o.asc(t.position)] } },
  });

export type Routine = Awaited<ReturnType<typeof listRoutines>>[number];

export const getRoutine = async (id: number) =>
  (await db.query.routines.findFirst({
    where: eq(routines.id, id),
    with: { exercises: { orderBy: (t, o) => [o.asc(t.position)] } },
  })) ?? null;

/** Every completed working set since `since`, for stats. */
export const getSetsSince = (since: Date) =>
  db
    .select({
      workoutId: workouts.id,
      date: workouts.startedAt,
      exerciseId: workoutExercises.exerciseId,
      weight: sets.weight,
      reps: sets.reps,
      kind: sets.kind,
    })
    .from(sets)
    .innerJoin(workoutExercises, eq(sets.workoutExerciseId, workoutExercises.id))
    .innerJoin(workouts, eq(workoutExercises.workoutId, workouts.id))
    .where(and(isNotNull(workouts.endedAt), eq(sets.done, true), gte(workouts.startedAt, since)));

/** Best estimated 1RM for an exercise across finished workouts and the given one, excluding one set. */
export async function bestOneRepMax(exerciseId: string, workoutId: number, excludeSetId: number) {
  const [row] = await db
    .select({
      best: sql<number | null>`max(case when ${sets.reps} <= 1 then ${sets.weight} else ${sets.weight} * (1 + ${sets.reps} / 30.0) end)`,
    })
    .from(sets)
    .innerJoin(workoutExercises, eq(sets.workoutExerciseId, workoutExercises.id))
    .innerJoin(workouts, eq(workoutExercises.workoutId, workouts.id))
    .where(
      and(
        eq(workoutExercises.exerciseId, exerciseId),
        eq(sets.done, true),
        sql`${sets.kind} != 'warmup'`,
        sql`${sets.id} != ${excludeSetId}`,
        sql`(${workouts.endedAt} is not null or ${workouts.id} = ${workoutId})`,
      ),
    );
  return row?.best ?? 0;
}

/** Exercises used most recently, for the picker. */
export async function getRecentExerciseIds(limit = 8) {
  const rows = await db
    .select({ exerciseId: workoutExercises.exerciseId, last: sql<number>`max(${workouts.startedAt})` })
    .from(workoutExercises)
    .innerJoin(workouts, eq(workoutExercises.workoutId, workouts.id))
    .groupBy(workoutExercises.exerciseId)
    .orderBy(sql`2 desc`)
    .limit(limit);
  return rows.map((r) => r.exerciseId);
}

/** Routine id → when it was last finished, across all history. */
export async function getRoutineLastDone() {
  const rows = await db
    .select({ id: workouts.routineId, last: sql<number>`max(${workouts.startedAt})` })
    .from(workouts)
    .where(and(isNotNull(workouts.endedAt), isNotNull(workouts.routineId)))
    .groupBy(workouts.routineId);
  return new Map(rows.map((r) => [r.id!, new Date(r.last)]));
}

/** The routine behind the most recent finished workout, to suggest what's next. */
export async function getLastRoutineId() {
  const [row] = await db
    .select({ id: workouts.routineId })
    .from(workouts)
    .where(isNotNull(workouts.endedAt))
    .orderBy(desc(workouts.startedAt))
    .limit(1);
  return row?.id ?? null;
}
