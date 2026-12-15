import { Link, router } from 'expo-router';
import { useToast } from 'heroui-native';
import { Alert, Text, View } from 'react-native';
import Animated from 'react-native-reanimated';

import { deleteWorkout, repeatWorkout, routineFromWorkout } from '@/db/actions';
import type { WorkoutSummary } from '@/db/queries';
import { useCatalog } from '@/lib/catalog';
import { formatDuration } from '@/lib/format';
import { haptic } from '@/lib/haptics';
import { enterAt, layout } from '@/lib/motion';
import type { Unit } from '@/lib/settings';
import { formatCompact, toDisplay } from '@/lib/units';

import { Tap } from './ui';

const fail = (e: Error) => {
  haptic.error();
  Alert.alert(e.message);
};

export async function begin(start: () => Promise<number>) {
  try {
    await start();
    haptic.medium();
    router.push('/workout/active');
  } catch (e) {
    fail(e as Error);
  }
}

const weekday = new Intl.DateTimeFormat(undefined, { weekday: 'short' });
const monthShort = new Intl.DateTimeFormat(undefined, { month: 'short' });

/** History row: a date tile, the workout name and its numbers; long-press for actions. */
export function WorkoutCard({ workout, unit, index = 0 }: { workout: WorkoutSummary; unit: Unit; index?: number }) {
  const { get } = useCatalog();
  const { toast } = useToast();
  const names = (workout.exerciseIds?.split(',') ?? []).map((id) => get(id).name);
  const d = workout.startedAt;

  const remove = () =>
    Alert.alert('Delete workout?', 'This can’t be undone.', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Delete', style: 'destructive', onPress: () => deleteWorkout(workout.id) },
    ]);

  return (
    <Animated.View entering={enterAt(index)} layout={layout}>
      <Link href={{ pathname: '/workout/[id]', params: { id: workout.id } }} asChild>
        <Link.Trigger withAppleZoom>
          <Tap className="flex-row gap-3 rounded-3xl bg-surface p-3">
            <View className="h-14 w-12 items-center justify-center rounded-2xl bg-accent/12">
              <Text className="text-caption2 font-bold uppercase text-accent">{weekday.format(d)}</Text>
              <Text className="text-title3 font-bold text-foreground">{d.getDate()}</Text>
              <Text className="text-caption2 uppercase text-muted">{monthShort.format(d)}</Text>
            </View>
            <View className="min-w-0 flex-1 justify-center gap-0.5">
              <Text className="text-body font-semibold text-foreground" numberOfLines={1}>
                {workout.name}
              </Text>
              <Text className="text-footnote text-muted" numberOfLines={1} style={{ fontVariant: ['tabular-nums'] }}>
                {formatDuration(workout.endedAt!.getTime() - d.getTime())} · {workout.sets} sets · {formatCompact(toDisplay(workout.volume, unit))} {unit}
              </Text>
              <Text className="text-subhead text-foreground/80" numberOfLines={1}>
                {names.join(' · ')}
              </Text>
            </View>
          </Tap>
        </Link.Trigger>
        <Link.Menu>
          <Link.MenuAction title="Repeat" icon="arrow.clockwise" onPress={() => begin(() => repeatWorkout(workout.id))} />
          <Link.MenuAction
            title="Save as routine"
            icon="plus.square.on.square"
            onPress={() => routineFromWorkout(workout.id).then(() => toast.show({ variant: 'success', label: 'Saved as routine' }), fail)}
          />
          <Link.MenuAction title="Delete" icon="trash" destructive onPress={remove} />
        </Link.Menu>
      </Link>
    </Animated.View>
  );
}