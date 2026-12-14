import { getWorkout, listWorkouts } from '@/db/queries';
import type { Unit } from '@/db/queries';
import { formatDay } from '@/lib/format';
import { formatSet } from '@/lib/units';

/** A compact text summary of recent training for the AI coach. */
export async function buildCoachContext(nameOf: (id: string) => string, unit: Unit) {
  const recent = (await listWorkouts()).slice(0, 8);
  if (!recent.length) return 'No workouts logged yet.';
  const lines = await Promise.all(
    recent.map(async ({ id }) => {
      const workout = await getWorkout(id);
      if (!workout) return '';
      const exercises = workout.exercises.map(
        (e) => `${nameOf(e.exerciseId)}: ${e.sets.map((s) => formatSet(s.weight, s.reps, unit)).join(', ')}`,
      );
      return `${formatDay(workout.startedAt)} (${workout.name}) - ${exercises.join('; ')}`;
    }),
  );
  return `Weights in ${unit}.\n${lines.join('\n')}`;
}