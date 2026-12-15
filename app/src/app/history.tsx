import { LegendList } from '@legendapp/list/react-native';
import { Text, View } from 'react-native';

import { WorkoutCard } from '@/components/cards';
import { Empty } from '@/components/ui';
import { useLive } from '@/db/live';
import { listWorkouts, type WorkoutSummary } from '@/db/queries';
import { useSettings } from '@/lib/settings';

const month = new Intl.DateTimeFormat(undefined, { month: 'long', year: 'numeric' });

type Row = { type: 'month'; key: string; label: string } | { type: 'workout'; key: string; workout: WorkoutSummary };

export default function History() {
  const workouts = useLive(() => listWorkouts(), []);
  const { unit } = useSettings();
  if (!workouts) return null;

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