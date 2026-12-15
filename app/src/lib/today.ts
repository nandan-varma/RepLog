import type { Exercise } from 'replog-shared';

import { getRoutineLastDone, getSetsSince, listWorkouts, type WorkoutSummary } from '@/db/queries';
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
  last: WorkoutSummary | undefined;
  /** Muscle → hours since it was last trained, for muscles worked in the last few days. */
  recovering: { muscle: string; hours: number }[];
  /** Muscles you train that are rested and ready, most neglected first. */
  ready: string[];
  /** Routine id → when it was last done. */
  lastDone: Map<number, Date>;
}

/** `now` is passed in so callers can re-run this when the hour (and so the day or recovery window) changes. */
export async function getToday(get: (id: string) => Exercise, now: number): Promise<Today> {
  const start = startOfWeek(new Date(now));
  const weekStart = start.getTime();
  const [all, sets, lastDone] = await Promise.all([listWorkouts(400), getSetsSince(addDays(new Date(now), -21)), getRoutineLastDone()]);

  const week = Array.from({ length: 7 }, () => false);
  for (const w of all) if (w.startedAt.getTime() >= weekStart) week[weekday(w.startedAt)] = true;

  const lastTrained = new Map<string, number>();
  for (const s of sets) {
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
    workoutsThisWeek: all.filter((w) => w.startedAt.getTime() >= weekStart).length,
    streakWeeks: streakWeeks(all.map((w) => w.startedAt), new Date(now)),
    last: all[0],
    recovering,
    ready,
    lastDone,
  };
}