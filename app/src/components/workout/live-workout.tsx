import { router, Stack } from 'expo-router';
import { useToast } from 'heroui-native';
import { Alert, ScrollView, View } from 'react-native';
import Animated from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Glyph } from '@/components/glyph';
import { HeaderActions } from '@/components/header-actions';
import { RestBar } from '@/components/rest-bar';
import { SetKeyboardToolbar } from '@/components/set-keyboard';
import { Ticker } from '@/components/ticker';
import { Empty, Stat } from '@/components/ui';
import { discardWorkout, finishWorkout } from '@/db/actions';
import type { Workout, WorkoutSet } from '@/db/queries';
import { useNow } from '@/hooks/use-now';
import { useCatalog } from '@/lib/catalog';
import { formatClock } from '@/lib/format';
import { haptic } from '@/lib/haptics';
import { enterAt } from '@/lib/motion';
import { dismiss } from '@/lib/navigation';
import type { Unit } from '@/lib/settings';
import { formatCompact, formatSet, toDisplay } from '@/lib/units';

import { AddExercises, Exercises, NameAndNotes, volumeOf } from './workout-content';

function WorkoutClock({ startedAt }: { startedAt: number }) {
  const now = useNow();
  return <Ticker value={formatClock((now - startedAt) / 1000)} className="text-body font-semibold text-accent" />;
}

export function LiveWorkout({ workout, unit }: { workout: Workout; unit: Unit }) {
  const { bottom } = useSafeAreaInsets();
  const { toast } = useToast();
  const { get } = useCatalog();
  const all = workout.exercises.flatMap((e) => e.sets);
  const done = all.filter((s) => s.done).length;

  const finish = () => {
    const open = all.length - done;
    Alert.alert(
      done ? 'Finish workout?' : 'Nothing logged yet',
      done ? (open ? `${open} unchecked ${open === 1 ? 'set' : 'sets'} will be dropped.` : 'Nice work.') : 'Check off at least one set, or discard the workout.',
      done
        ? [
            { text: 'Keep going', style: 'cancel' },
            {
              text: 'Finish',
              onPress: async () => {
                const result = await finishWorkout(workout.id);
                if (result.removed) {
                  toast.show({ variant: 'warning', label: 'Nothing was logged, so the workout was removed.' });
                  dismiss();
                  return;
                }
                if (result.healthError) {
                  haptic.error();
                  toast.show({ variant: 'warning', label: `Saved. Couldn’t save to Apple Health: ${result.healthError}` });
                } else haptic.success();
                router.replace({ pathname: '/workout/[id]', params: { id: workout.id, done: '1' } });
              },
            },
          ]
        : [{ text: 'OK' }],
    );
  };

  const discard = () =>
    Alert.alert('Discard workout?', 'Everything in this workout will be deleted.', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Discard',
        style: 'destructive',
        onPress: async () => {
          await discardWorkout(workout.id);
          dismiss();
        },
      },
    ]);

  const onPr = (exerciseId: string, set: WorkoutSet) =>
    toast.show({
      variant: 'success',
      label: `New record · ${get(exerciseId).name}`,
      description: formatSet(set.weight, set.reps, unit, set.seconds),
      icon: <Glyph name="trophy" tone="warning" />,
    });

  return (
    <View className="flex-1" style={{ paddingBottom: bottom }}>
      <Stack.Screen
        options={{
          title: 'Workout',
          headerTitle: () => <WorkoutClock startedAt={workout.startedAt.getTime()} />,
        }}
      />
      <HeaderActions
        left={[{ label: 'Minimize', icon: 'chevron.down', onPress: dismiss }]}
        right={[
          {
            label: 'More',
            items: [
              { label: 'Reorder exercises', icon: 'arrow.up.arrow.down', onPress: () => router.push({ pathname: '/reorder', params: { workout: String(workout.id) } }) },
              { label: 'Discard workout', icon: 'trash', destructive: true, onPress: discard },
            ],
          },
          { label: 'Finish', style: 'prominent', onPress: finish },
        ]}
      />

      <ScrollView
        automaticallyAdjustKeyboardInsets
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="interactive"
        showsVerticalScrollIndicator={false}
        contentContainerClassName="gap-4 px-4 pb-4 pt-3"
      >
        <Animated.View entering={enterAt(0)}>
          <NameAndNotes key={workout.id} workout={workout} />
        </Animated.View>
        <Animated.View entering={enterAt(1)} className="gap-4">
          <View className="flex-row gap-4">
            <Stat className="flex-1" glyph="check" label="Sets" value={`${done}/${all.length}`} />
            <Stat className="flex-1" glyph="dumbbell" label="Volume" value={formatCompact(toDisplay(volumeOf(workout, true), unit))} unit={unit} />
          </View>
          <View className="h-1.5 overflow-hidden rounded-full bg-default">
            {done > 0 ? (
              <View className="h-full rounded-full border border-accent bg-accent/12" style={{ width: `${(done / all.length) * 100}%` }} />
            ) : null}
          </View>
        </Animated.View>

        {workout.exercises.length ? (
          <Exercises workout={workout} unit={unit} live onPr={onPr} />
        ) : (
          <Empty glyph="dumbbell" title="Add your first exercise" body="Search exercises, or create your own." />
        )}

        <AddExercises workoutId={workout.id} />
      </ScrollView>

      {workout.restEndsAt ? <RestBar workoutId={workout.id} endsAt={workout.restEndsAt} total={workout.restSeconds ?? 90} /> : null}
      <SetKeyboardToolbar />
    </View>
  );
}
