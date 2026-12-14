import { Link, router } from 'expo-router';
import { useToast } from 'heroui-native';
import { Alert, Text, View } from 'react-native';
import Animated from 'react-native-reanimated';

import { deleteRoutine, deleteWorkout, duplicateRoutine, repeatWorkout, routineFromWorkout, startRoutine } from '@/db/actions';
import type { Routine, WorkoutSummary } from '@/db/queries';
import { useCatalog } from '@/lib/catalog';
import { formatDuration } from '@/lib/format';
import { haptic } from '@/lib/haptics';
import { enterAt, layout } from '@/lib/motion';
import type { Unit } from '@/lib/settings';
import { formatCompact, toDisplay } from '@/lib/units';

import { Glyph } from './glyph';
import { MuscleMap } from './muscle-map';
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

/** Grid card: a body map of what the routine trains, its name and size. Long-press for actions. */
export function RoutineCard({ routine, index }: { routine: Routine; index: number }) {
  const { get } = useCatalog();
  const muscles: Record<string, number> = {};
  for (const e of routine.exercises) for (const m of get(e.exerciseId).primaryMuscles) muscles[m] = Math.min(3, (muscles[m] ?? 0) + 1);
  const setCount = routine.exercises.reduce((n, e) => n + e.sets, 0);

  const confirmDelete = () =>
    Alert.alert(`Delete “${routine.name}”?`, 'Workouts you logged with it stay in your history.', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Delete', style: 'destructive', onPress: () => deleteRoutine(routine.id) },
    ]);

  return (
    <Animated.View entering={enterAt(index)} layout={layout} className="w-1/2 p-1.5">
      <Link href={{ pathname: '/routine/[id]', params: { id: routine.id } }} asChild>
        <Link.Trigger>
          <Tap className="gap-2 rounded-3xl bg-surface p-3">
            <View className="items-center rounded-2xl bg-background/60 py-1">
              <MuscleMap muscles={muscles} height={88} />
            </View>
            <View className="min-h-[52px] justify-between">
              <Text className="text-base font-semibold text-foreground" numberOfLines={2}>
                {routine.name}
              </Text>
              <Text className="text-xs text-muted" numberOfLines={1}>
                {routine.exercises.length} exercises · {setCount} sets
              </Text>
            </View>
            <Tap
              label={`Start ${routine.name}`}
              onPress={() => begin(() => startRoutine(routine.id))}
              className="h-10 flex-row items-center justify-center gap-1.5 rounded-full bg-accent"
            >
              <Glyph name="play" size={12} tone="accent-foreground" />
              <Text className="font-semibold text-accent-foreground">Start</Text>
            </Tap>
          </Tap>
        </Link.Trigger>
        <Link.Menu>
          <Link.MenuAction title="Start workout" icon="play.fill" onPress={() => begin(() => startRoutine(routine.id))} />
          <Link.MenuAction title="Duplicate" icon="plus.square.on.square" onPress={() => duplicateRoutine(routine.id)} />
          <Link.MenuAction title="Delete" icon="trash" destructive onPress={confirmDelete} />
        </Link.Menu>
      </Link>
    </Animated.View>
  );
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
        <Link.Trigger>
          <Tap className="flex-row gap-3 rounded-3xl bg-surface p-3">
            <View className="h-14 w-12 items-center justify-center rounded-2xl bg-accent/12">
              <Text className="text-[10px] font-bold uppercase text-accent">{weekday.format(d)}</Text>
              <Text className="text-xl font-bold text-foreground">{d.getDate()}</Text>
              <Text className="text-[10px] uppercase text-muted">{monthShort.format(d)}</Text>
            </View>
            <View className="min-w-0 flex-1 justify-center gap-0.5">
              <Text className="text-base font-semibold text-foreground" numberOfLines={1}>
                {workout.name}
              </Text>
              <Text className="text-xs text-muted" numberOfLines={1} style={{ fontVariant: ['tabular-nums'] }}>
                {formatDuration(workout.endedAt!.getTime() - d.getTime())} · {workout.sets} sets · {formatCompact(toDisplay(workout.volume, unit))} {unit}
              </Text>
              <Text className="text-sm text-foreground/80" numberOfLines={1}>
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