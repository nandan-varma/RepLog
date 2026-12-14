import { and, asc, desc, eq, isNotNull, isNull, type SQL, sql } from 'drizzle-orm';

import { db } from './index';
import { customExercises, routines, sets, settings, workoutExercises, workouts } from './schema';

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

/** null when none exists, so callers can tell "loading" (undefined) from "missing". */
export const getActiveWorkout = async () => (await findWorkout(isNull(workouts.endedAt))) ?? null;

export const getWorkout = async (id: number) => (await findWorkout(eq(workouts.id, id))) ?? null;

export type Workout = NonNullable<Awaited<ReturnType<typeof getWorkout>>>;
export type WorkoutExercise = Workout['exercises'][number];
export type WorkoutSet = WorkoutExercise['sets'][number];

export const listWorkouts = () =>
  db
    .select({
      id: workouts.id,
      name: workouts.name,
      startedAt: workouts.startedAt,
      endedAt: workouts.endedAt,
      setCount: sql<number>`count(${sets.id})`,
      volume: sql<number>`coalesce(sum(case when ${sets.kind} != 'warmup' then ${sets.weight} * ${sets.reps} end), 0)`,
      exerciseIds: sql<string | null>`group_concat(distinct ${workoutExercises.exerciseId})`,
    })
    .from(workouts)
    .leftJoin(workoutExercises, eq(workoutExercises.workoutId, workouts.id))
    .leftJoin(sets, eq(sets.workoutExerciseId, workoutExercises.id))
    .where(isNotNull(workouts.endedAt))
    .groupBy(workouts.id)
    .orderBy(desc(workouts.startedAt));

export type WorkoutSummary = Awaited<ReturnType<typeof listWorkouts>>[number];

/** Every completed set of an exercise, newest workout first. */
export const getExerciseSets = (exerciseId: string) =>
  db
    .select({
      workoutId: workouts.id,
      startedAt: workouts.startedAt,
      weight: sets.weight,
      reps: sets.reps,
      kind: sets.kind,
    })
    .from(sets)
    .innerJoin(workoutExercises, eq(sets.workoutExerciseId, workoutExercises.id))
    .innerJoin(workouts, eq(workoutExercises.workoutId, workouts.id))
    .where(and(eq(workoutExercises.exerciseId, exerciseId), isNotNull(workouts.endedAt), eq(sets.done, true)))
    .orderBy(desc(workouts.startedAt), asc(sets.position));

export type ExerciseSet = Awaited<ReturnType<typeof getExerciseSets>>[number];

/** Completed sets from the most recent finished workout that included the exercise. */
export async function getLastSets(exerciseId: string) {
  const [latest] = await db
    .select({ id: workoutExercises.id })
    .from(workoutExercises)
    .innerJoin(workouts, eq(workoutExercises.workoutId, workouts.id))
    .where(and(eq(workoutExercises.exerciseId, exerciseId), isNotNull(workouts.endedAt)))
    .orderBy(desc(workouts.startedAt))
    .limit(1);
  if (!latest) return [];
  return db
    .select({ weight: sets.weight, reps: sets.reps, kind: sets.kind })
    .from(sets)
    .where(and(eq(sets.workoutExerciseId, latest.id), eq(sets.done, true)))
    .orderBy(asc(sets.position));
}

export const listRoutines = () =>
  db.query.routines.findMany({
    orderBy: [asc(routines.createdAt)],
    with: { exercises: { orderBy: (t, { asc: up }) => [up(t.position)] } },
  });

export type Routine = Awaited<ReturnType<typeof listRoutines>>[number];

export const listCustomExercises = () => db.select().from(customExercises).orderBy(asc(customExercises.name));

export type Unit = 'kg' | 'lb';
export interface Settings {
  unit: Unit;
  restSeconds: number;
}
export const DEFAULT_SETTINGS: Settings = { unit: 'kg', restSeconds: 90 };

export async function getSettings(): Promise<Settings> {
  const rows = await db.select().from(settings);
  const map = Object.fromEntries(rows.map((r) => [r.key, r.value]));
  return {
    unit: map.unit === 'lb' ? 'lb' : DEFAULT_SETTINGS.unit,
    restSeconds: map.restSeconds ? Number(map.restSeconds) : DEFAULT_SETTINGS.restSeconds,
  };
}