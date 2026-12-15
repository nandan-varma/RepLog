import { formatClock } from './format.ts';

/** Held or carried for time, so the set logs seconds instead of reps. */
const TIMED = new Set([
  'Plank',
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

export const isTimed = (exercise: { id: string; category: string }) =>
  exercise.category === 'stretching' || exercise.category === 'cardio' || TIMED.has(exercise.id);

/** 45 → "45s", 90 → "1:30", 120 → "2:00" */
export const formatSeconds = (seconds: number) => (seconds < 60 ? `${seconds}s` : formatClock(seconds));
