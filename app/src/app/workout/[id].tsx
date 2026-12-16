import { activateKeepAwakeAsync, deactivateKeepAwake } from 'expo-keep-awake';
import { Stack, useLocalSearchParams } from 'expo-router';
import { useEffect } from 'react';

import { Empty } from '@/components/ui';
import { LiveWorkout } from '@/components/workout/live-workout';
import { PastWorkout } from '@/components/workout/past-workout';
import { PendingToolbar, WorkoutSkeleton } from '@/components/workout/workout-skeleton';
import { useLive } from '@/db/live';
import { getActiveWorkout, getWorkout } from '@/db/queries';
import { useSettings } from '@/lib/settings';

/** Errors here show a recovery screen in place, not a blank app. */
export { RouteErrorBoundary as ErrorBoundary } from '@/components/error-screen';

export default function WorkoutScreen() {
  const params = useLocalSearchParams<{ id: string; done?: string }>();
  return <WorkoutRoute key={params.id} id={params.id} celebrate={!!params.done} />;
}

function WorkoutRoute({ id, celebrate }: { id: string; celebrate: boolean }) {
  const live = id === 'active';
  const workout = useLive(() => (live ? getActiveWorkout() : getWorkout(Number(id))), [id], ['workouts', 'workout_exercises', 'sets']);
  const settings = useSettings();

  useEffect(() => {
    if (!live || !settings.keepAwake) return;
    activateKeepAwakeAsync('workout');
    return () => {
      deactivateKeepAwake('workout');
    };
  }, [live, settings.keepAwake]);

  if (workout === undefined) {
    return (
      <>
        <PendingToolbar live={live} />
        <WorkoutSkeleton live={live} />
      </>
    );
  }
  if (workout === null) {
    return (
      <>
        <Stack.Screen options={{ title: '' }} />
        <PendingToolbar live={live} />
        <Empty glyph="dumbbell" title={live ? 'No workout running' : 'Workout not found'} body={live ? 'Start one from the Train tab.' : undefined} />
      </>
    );
  }
  return live ? <LiveWorkout key={workout.id} workout={workout} unit={settings.unit} /> : <PastWorkout workout={workout} unit={settings.unit} celebrate={celebrate} />;
}
