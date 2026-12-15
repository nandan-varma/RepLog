import type { Exercise } from 'replog-shared';

import { getRoutineLastDone, getSetsSince, listWorkouts, type WorkoutSummary } from '@/db/queries';
import { addDays, startOfDay } from '@/lib/format';

const HOUR = 3_600_000;
/** A muscle trained within this window is still recovering. */
export const RECOVERY_HOURS = 48;

/** Monday-first weekday index. */
const weekday = (d: Date) => (d.getDay() + 6) % 7;

export const startOfWeek = (d: Date) => addDays(startOfDay(d), -weekday(d));

export interface Today {
  /** Monday-first: did you train that day this week? */
  week: boolean[];
  workoutsThisWeek: number;
  streakWeeks: number;
  volumeThisWeek: number;
  volumeLastWeek: number;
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
  const lastWeekStart = addDays(start, -7).getTime();
  const [all, sets, lastDone] = await Promise.all([listWorkouts(400), getSetsSince(addDays(new Date(now), -21)), getRoutineLastDone()]);

  const week = Array.from({ length: 7 }, () => false);
  for (const w of all) if (w.startedAt.getTime() >= weekStart) week[weekday(w.startedAt)] = true;

  const weeks = new Set(all.map((w) => startOfWeek(w.startedAt).getTime()));
  let streakWeeks = 0;
  for (let t = weeks.has(weekStart) ? start : addDays(start, -7); weeks.has(t.getTime()); t = addDays(t, -7)) streakWeeks++;

  const volumeIn = (from: number, to: number) =>
    all.filter((w) => w.startedAt.getTime() >= from && w.startedAt.getTime() < to).reduce((sum, w) => sum + w.volume, 0);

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
    streakWeeks,
    volumeThisWeek: volumeIn(weekStart, Infinity),
    volumeLastWeek: volumeIn(lastWeekStart, weekStart),
    last: all[0],
    recovering,
    ready,
    lastDone,
  };
}