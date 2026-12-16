import { desc, eq, isNotNull, sql } from 'drizzle-orm';
import type { Exercise } from 'replog-shared';

import { db } from '@/db';
import { getRoutineLastDone, getSetsSince, getWorkoutDates } from '@/db/queries';
import { sets, workoutExercises, workouts } from '@/db/schema';
import { addDays } from '@/lib/format';
import { startOfWeek, streakWeeks, weekday } from '@/lib/weeks';

const HOUR = 3_600_000;
/** A muscle trained within this window is still recovering. */
export const RECOVERY_HOURS = 48;

export interface Today {
  /** Monday-first: did you train that day this week? */
  week: boolean[];
  workoutsThisWeek: number;
  streakWeeks: number;
  last: Awaited<ReturnType<typeof getLastWorkout>>;
  /** Muscle → hours since it was last trained, for muscles worked in the last few days. */
  recovering: { muscle: string; hours: number }[];
  /** Muscles you train that are rested and ready, most neglected first. */
  ready: string[];
  /** Routine id → when it was last done. */
  lastDone: Map<number, Date>;
}

async function getLastWorkout() {
  const latest = db.select({ id: workouts.id })
    .from(workouts)
    .where(isNotNull(workouts.endedAt))
    .orderBy(desc(workouts.startedAt), desc(workouts.id))
    .limit(1);
  // Select the most recent ID before joining so older workouts never reach the aggregate.
  const [last] = await db.select({
    id: workouts.id,
    name: workouts.name,
    startedAt: workouts.startedAt,
    endedAt: workouts.endedAt,
    volume: sql<number>`coalesce(sum(case when ${sets.kind} != 'warmup' then ${sets.weight} * ${sets.reps} end), 0)`,
  })
    .from(workouts)
    .leftJoin(workoutExercises, eq(workoutExercises.workoutId, workouts.id))
    .leftJoin(sets, eq(sets.workoutExerciseId, workoutExercises.id))
    .where(eq(workouts.id, latest))
    .groupBy(workouts.id);

  // The query already excludes unfinished workouts; the guard also narrows the schema's nullable timestamp.
  return last?.endedAt ? { ...last, endedAt: last.endedAt } : undefined;
}

/** `now` is passed in so callers can re-run this when the hour (and so the day or recovery window) changes. */
export async function getToday(get: (id: string) => Exercise, now: number): Promise<Today> {
  const date = new Date(now);
  const weekStart = startOfWeek(date).getTime();
  const [dates, last, recentSets, lastDone] = await Promise.all([
    getWorkoutDates(),
    getLastWorkout(),
    getSetsSince(addDays(date, -21)),
    getRoutineLastDone(),
  ]);

  const week = Array.from({ length: 7 }, () => false);
  let workoutsThisWeek = 0;
  for (const start of dates) {
    if (start.getTime() < weekStart) break; // Dates are newest first.
    week[weekday(start)] = true;
    workoutsThisWeek++;
  }

  const lastTrained = new Map<string, number>();
  for (const s of recentSets) {
    if (s.kind === 'warmup') continue;
    for (const muscle of get(s.exerciseId).primaryMuscles) {
      lastTrained.set(muscle, Math.max(lastTrained.get(muscle) ?? 0, s.date.getTime()));
    }
  }
  const recovering = [...lastTrained]
    .map(([muscle, t]) => ({ muscle, hours: (now - t) / HOUR }))
    .filter((m) => m.hours < RECOVERY_HOURS)
    .sort((a, b) => a.hours - b.hours);
  const ready = [...lastTrained]
    .filter(([, t]) => (now - t) / HOUR >= RECOVERY_HOURS)
    .sort((a, b) => a[1] - b[1])
    .map(([muscle]) => muscle);

  return {
    week,
    workoutsThisWeek,
    streakWeeks: streakWeeks(dates, date),
    last,
    recovering,
    ready,
    lastDone,
  };
}
