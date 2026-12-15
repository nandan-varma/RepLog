// Pure calendar maths, imported with explicit extensions so `node --test` can load it without the app bundler.
import { addDays, startOfDay } from './format.ts';

/** Monday-first weekday index. */
export const weekday = (d: Date) => (d.getDay() + 6) % 7;

/** Local midnight on the Monday of `d`'s week. */
export const startOfWeek = (d: Date) => addDays(startOfDay(d), -weekday(d));

/** Consecutive weeks with a workout, counting this week once you've trained, otherwise running through last week. */
export function streakWeeks(workoutStarts: Date[], now: Date) {
  const weeks = new Set(workoutStarts.map((d) => startOfWeek(d).getTime()));
  const thisWeek = startOfWeek(now);
  let streak = 0;
  for (let t = weeks.has(thisWeek.getTime()) ? thisWeek : addDays(thisWeek, -7); weeks.has(t.getTime()); t = addDays(t, -7)) streak++;
  return streak;
}
