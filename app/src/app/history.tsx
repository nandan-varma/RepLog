import { useState } from 'react';
import { LegendList } from '@legendapp/list/react-native';
import { Text, View } from 'react-native';

import { WorkoutCard } from '@/components/cards';
import { Line, SkeletonScreen, WorkoutRowBone } from '@/components/skeleton';
import { Empty } from '@/components/ui';
import { useLive } from '@/db/live';
import { listWorkouts, type WorkoutSummary } from '@/db/queries';
import { useSettings } from '@/lib/settings';

const PAGE = 50;

const month = new Intl.DateTimeFormat(undefined, { month: 'long', year: 'numeric' });

type Row = { type: 'month'; key: string; label: string } | { type: 'workout'; key: string; workout: WorkoutSummary };

export default function History() {
  // Grows by a page at a time; refetching the whole prefix keeps live updates simple and correct.
  const [limit, setLimit] = useState(PAGE);
  const workouts = useLive(() => listWorkouts(limit), [limit]);
  const { unit } = useSettings();
  if (!workouts) return <HistorySkeleton />;

  const rows: Row[] = [];
  let current = '';
  for (const w of workouts) {
    const label = month.format(w.startedAt);
    if (label !== current) rows.push({ type: 'month', key: label, label: (current = label) });
    rows.push({ type: 'workout', key: String(w.id), workout: w });
  }

  return (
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
      contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: 80 }}
      ListEmptyComponent={<Empty glyph="calendar" title="No workouts yet" body="Finished workouts show up here." />}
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
