import { LegendList } from '@legendapp/list/react-native';
import { useState } from 'react';
import { Text, View } from 'react-native';
import Animated from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { begin, WorkoutCard } from '@/components/cards';
import { Line, SkeletonScreen, WorkoutRowBone } from '@/components/skeleton';
import { ActionButton, Empty, Screen } from '@/components/ui';
import { startWorkout } from '@/db/actions';
import { useLive } from '@/db/live';
import { getActiveWorkout, listWorkouts, type WorkoutSummary } from '@/db/queries';
import { enter } from '@/lib/motion';
import { useSettings } from '@/lib/settings';

/** Errors here show a recovery screen in place, not a blank app. */
export { RouteErrorBoundary as ErrorBoundary } from '@/components/error-screen';

const PAGE = 50;

const month = new Intl.DateTimeFormat(undefined, { month: 'long', year: 'numeric' });

type Row = { type: 'month'; key: string; label: string } | { type: 'workout'; key: string; workout: WorkoutSummary };

export default function History() {
  // Grows by a page at a time; refetching the whole prefix keeps live updates simple and correct.
  const [limit, setLimit] = useState(PAGE);
  const workouts = useLive(() => listWorkouts(limit), [limit], ['workouts', 'workout_exercises', 'sets']);
  const { bottom } = useSafeAreaInsets();
  const { unit } = useSettings();
  if (!workouts) return <HistorySkeleton />;
  if (!workouts.length) {
    return (
      <Screen>
        <Empty glyph="calendar" title="No workouts yet" body="Finished workouts show up here.">
          <View className="self-stretch">
            <ActionButton glyph="play" label="Start workout" onPress={() => begin(async () => (await getActiveWorkout())?.id ?? startWorkout('Workout'))} />
          </View>
        </Empty>
      </Screen>
    );
  }

  const rows: Row[] = [];
  let current = '';
  for (const w of workouts) {
    const label = month.format(w.startedAt);
    if (label !== current) rows.push({ type: 'month', key: label, label: (current = label) });
    rows.push({ type: 'workout', key: String(w.id), workout: w });
  }

  return (
    <Animated.View entering={enter} className="flex-1 px-4">
      <LegendList
        data={rows}
        keyExtractor={(r) => r.key}
        getItemType={(r) => r.type}
        estimatedItemSize={92}
        onEndReached={() => workouts.length >= limit && setLimit(limit + PAGE)}
        onEndReachedThreshold={1.5}
        recycleItems
        contentInsetAdjustmentBehavior="automatic"
        showsVerticalScrollIndicator={false}
        contentContainerStyle={process.env.EXPO_OS === 'ios' ? undefined : { paddingBottom: bottom }}
        renderItem={({ item }) =>
          item.type === 'month' ? (
            <Text className="px-1 pb-2 pt-5 text-subhead font-semibold uppercase tracking-wide text-muted">{item.label}</Text>
          ) : (
            <View className="pb-2">
              <WorkoutCard workout={item.workout} unit={unit} />
            </View>
          )
        }
      />
    </Animated.View>
  );
}
/** A month label and a few rows, laid out like the list (its rows are 8 apart). */
function HistorySkeleton() {
  return (
    <SkeletonScreen className="gap-2">
      <View className="px-1 pb-0 pt-3">
        <Line size="subhead" width="35%" />
      </View>
      {[0, 1, 2, 3, 4, 5].map((i) => (
        <WorkoutRowBone key={i} />
      ))}
    </SkeletonScreen>
  );
}
