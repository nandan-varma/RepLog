import type { Exercise } from 'replog-shared';

import { getSetsSince, listWorkouts } from '@/db/queries';
import { startOfDay } from '@/lib/format';

const DAY = 86_400_000;
const WEEKS = 17;

const startOfWeek = (d: Date) => {
  const day = startOfDay(d);
  return new Date(day.getTime() - ((day.getDay() + 6) % 7) * DAY); // Monday
};

export interface Stats {
  /** Day start (ms) → training volume that day, for the heatmap. */
  days: Map<number, number>;
  heatmapStart: Date;
  weeklyVolume: { label: string; volume: number }[];
  thisWeek: number;
  streakWeeks: number;
  totalWorkouts: number;
  muscles: { muscle: string; sets: number }[];
}

export async function computeStats(get: (id: string) => Exercise): Promise<Stats> {
  const heatmapStart = new Date(startOfWeek(new Date()).getTime() - (WEEKS - 1) * 7 * DAY);
  const [all, recentSets] = await Promise.all([listWorkouts(), getSetsSince(heatmapStart)]);

  const days = new Map<number, number>();
  for (const w of all) {
    if (w.startedAt < heatmapStart) break;
    const key = startOfDay(w.startedAt).getTime();
    days.set(key, (days.get(key) ?? 0) + Math.max(w.volume, 1));
  }

  const weekStart = startOfWeek(new Date()).getTime();
  const weeklyVolume = Array.from({ length: 12 }, (_, i) => {
    const start = weekStart - (11 - i) * 7 * DAY;
    const volume = all
      .filter((w) => w.startedAt.getTime() >= start && w.startedAt.getTime() < start + 7 * DAY)
      .reduce((sum, w) => sum + w.volume, 0);
    const d = new Date(start);
    return { label: `${d.getMonth() + 1}/${d.getDate()}`, volume };
  });

  const weeksWithWorkout = new Set(all.map((w) => startOfWeek(w.startedAt).getTime()));
  let streakWeeks = 0;
  // This week counts once you've trained; otherwise the streak runs through last week.
  for (let t = weeksWithWorkout.has(weekStart) ? weekStart : weekStart - 7 * DAY; weeksWithWorkout.has(t); t -= 7 * DAY) {
    streakWeeks++;
  }

  const monthAgo = Date.now() - 30 * DAY;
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
    streakWeeks,
    totalWorkouts: all.length,
    muscles: [...muscleSets].map(([muscle, sets]) => ({ muscle, sets })).sort((a, b) => b.sets - a.sets),
  };
}