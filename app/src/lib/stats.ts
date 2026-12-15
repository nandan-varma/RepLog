import type { Exercise } from 'replog-shared';

import { getLifetimeTotals, getSetsSince, getWorkoutDates, listWorkoutsSince } from '@/db/queries';
import { addDays, startOfDay } from '@/lib/format';
import { startOfWeek, streakWeeks } from '@/lib/weeks';

const WEEKS = 17;

export interface Stats {
  /** Day start (ms) → training volume that day, for the heatmap. */
  days: Map<number, number>;
  heatmapStart: Date;
  weeklyVolume: { label: string; volume: number }[];
  thisWeek: number;
  streakWeeks: number;
  totalWorkouts: number;
  totalHours: number;
  totalVolume: number;
  muscles: { muscle: string; sets: number }[];
}

export async function computeStats(get: (id: string) => Exercise): Promise<Stats> {
  const thisMonday = startOfWeek(new Date());
  const heatmapStart = addDays(thisMonday, -(WEEKS - 1) * 7);
  // The heatmap window covers the weekly chart and this week; lifetime figures and streaks come from SQL over all history.
  const [all, recentSets, totals, dates] = await Promise.all([
    listWorkoutsSince(heatmapStart),
    getSetsSince(heatmapStart),
    getLifetimeTotals(),
    getWorkoutDates(),
  ]);

  const days = new Map<number, number>();
  for (const w of all) {
    const key = startOfDay(w.startedAt).getTime();
    days.set(key, (days.get(key) ?? 0) + Math.max(w.volume, 1));
  }

  const weekStart = thisMonday.getTime();
  const weeklyVolume = Array.from({ length: 12 }, (_, i) => {
    const start = addDays(thisMonday, -(11 - i) * 7);
    const end = addDays(start, 7).getTime();
    const volume = all
      .filter((w) => w.startedAt.getTime() >= start.getTime() && w.startedAt.getTime() < end)
      .reduce((sum, w) => sum + w.volume, 0);
    return { label: `${start.getMonth() + 1}/${start.getDate()}`, volume };
  });

  const monthAgo = addDays(new Date(), -30).getTime();
  const muscleSets = new Map<string, number>();
  for (const s of recentSets) {
    if (s.kind === 'warmup' || s.date.getTime() < monthAgo) continue;
    const muscle = get(s.exerciseId).primaryMuscles[0];
    if (muscle) muscleSets.set(muscle, (muscleSets.get(muscle) ?? 0) + 1);
  }

  return {
    days,
    heatmapStart,
    weeklyVolume,
    thisWeek: all.filter((w) => w.startedAt.getTime() >= weekStart).length,
    streakWeeks: streakWeeks(dates, new Date()),
    totalWorkouts: totals.workouts,
    totalHours: totals.hours,
    totalVolume: totals.volume,
    muscles: [...muscleSets].map(([muscle, sets]) => ({ muscle, sets })).sort((a, b) => b.sets - a.sets),
  };
}