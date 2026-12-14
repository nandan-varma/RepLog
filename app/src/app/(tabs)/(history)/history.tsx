import { LegendList } from '@legendapp/list/react-native';
import { router } from 'expo-router';
import { Card } from 'heroui-native';
import { Pressable, Text, View } from 'react-native';

import { Icon } from '@/components/icon';
import { listWorkouts, type WorkoutSummary } from '@/db/queries';
import { useLive } from '@/db/use-live';
import { useSettings } from '@/hooks/use-settings';
import { useCatalog } from '@/lib/catalog';
import { formatDay, formatDuration } from '@/lib/format';
import { formatNumber, toDisplay } from '@/lib/units';

export default function HistoryScreen() {
  const workouts = useLive(listWorkouts, []);

  return (
    <LegendList
      data={workouts ?? []}
      keyExtractor={(w) => String(w.id)}
      estimatedItemSize={140}
      contentInsetAdjustmentBehavior="automatic"
      contentContainerStyle={{ padding: 16, paddingBottom: 120, gap: 12 }}
      ListEmptyComponent={
        workouts ? (
          <View className="items-center gap-3 p-10">
            <Icon ios="calendar" android="calendar_month" size={40} />
            <Text className="text-center text-muted">Finished workouts show up here.</Text>
          </View>
        ) : null
      }
      renderItem={({ item }) => <WorkoutRow workout={item} />}
    />
  );
}

function WorkoutRow({ workout }: { workout: WorkoutSummary }) {
  const { get } = useCatalog();
  const { unit } = useSettings();
  const names = (workout.exerciseIds?.split(',') ?? []).map((id) => get(id).name);

  return (
    <Pressable onPress={() => router.push({ pathname: '/history/[id]', params: { id: workout.id } })}>
      <Card className="gap-1">
        <Card.Description>
          {formatDay(workout.startedAt)} · {formatDuration(workout.endedAt!.getTime() - workout.startedAt.getTime())}
        </Card.Description>
        <Card.Title>{workout.name}</Card.Title>
        <Text className="text-sm text-muted">
          {workout.setCount} sets · {formatNumber(Math.round(toDisplay(workout.volume, unit)))} {unit}
        </Text>
        <Text className="mt-1 text-sm text-foreground" numberOfLines={2}>
          {names.join(', ')}
        </Text>
      </Card>
    </Pressable>
  );
}