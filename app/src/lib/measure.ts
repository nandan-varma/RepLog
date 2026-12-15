import { formatClock } from './format.ts';

/** Held or carried for time, so the set logs seconds instead of reps. */
const TIMED = new Set([
  'Plank',
  'Dead_Hang',
  'Hollow_Body_Hold',
  'Side_Bridge',
  'Isometric_Wipers',
  'Isometric_Neck_Exercise_-_Front_And_Back',
  'Isometric_Neck_Exercise_-_Sides',
  'Isometric_Chest_Squeezes',
  'One_Handed_Hang',
  'Farmers_Walk',
  'Yoke_Walk',
  'Rickshaw_Carry',
  'Sled_Push',
  'Sled_Drag_-_Harness',
  'Bear_Crawl_Sled_Drags',
]);

/** `measure` is a custom exercise's own choice; bundled exercises are classified by category and the list above. */
export const isTimed = (exercise: { id: string; category: string; measure?: 'reps' | 'time' }) =>
  exercise.measure === 'time' || exercise.category === 'stretching' || exercise.category === 'cardio' || TIMED.has(exercise.id);

/**
 * What a set was actually logged in: a set with only seconds is timed and one with only reps is not, whatever the
 * exercise is classified as today, so a stored value is never hidden. An empty set follows the exercise.
 */
export const setIsTimed = (set: { reps: number | null; seconds: number | null }, exerciseTimed: boolean) =>
  set.seconds != null && set.reps == null ? true : set.reps != null && set.seconds == null ? false : exerciseTimed;

/** 45 → "45s", 90 → "1:30", 120 → "2:00" */
export const formatSeconds = (seconds: number) => (seconds < 60 ? `${seconds}s` : formatClock(seconds));
