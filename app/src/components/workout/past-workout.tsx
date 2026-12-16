import { Stack } from 'expo-router';
import { isAvailableAsync, shareAsync } from 'expo-sharing';
import { useToast } from 'heroui-native';
import { type ComponentRef, useRef } from 'react';
import { Alert, ScrollView, Text, View } from 'react-native';
import Animated from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { captureRef } from 'react-native-view-shot';

import { begin } from '@/components/cards';
import { DateField } from '@/components/date-field';
import { Glyph } from '@/components/glyph';
import { HeaderActions } from '@/components/header-actions';
import { Stat } from '@/components/ui';
import { deleteWorkout, repeatWorkout, routineFromWorkout, updateWorkout } from '@/db/actions';
import type { Workout } from '@/db/queries';
import { formatDay, formatDuration } from '@/lib/format';
import { haptic } from '@/lib/haptics';
import { enterAt, pop } from '@/lib/motion';
import { dismiss } from '@/lib/navigation';
import type { Unit } from '@/lib/settings';
import { formatCompact, toDisplay } from '@/lib/units';

import { AddExercises, Exercises, NameAndNotes, volumeOf } from './workout-content';

export function PastWorkout({ workout, unit, celebrate }: { workout: Workout; unit: Unit; celebrate: boolean }) {
  const { bottom } = useSafeAreaInsets();
  const { toast } = useToast();
  const summary = useRef<ComponentRef<typeof View>>(null);
  const sharing = useRef(false);
  const duration = (workout.endedAt ?? new Date()).getTime() - workout.startedAt.getTime();
  const sets = workout.exercises.flatMap((e) => e.sets).length;

  const saveAsRoutine = async () => {
    try {
      await routineFromWorkout(workout.id);
      haptic.success();
      toast.show({ variant: 'success', label: 'Saved as routine' });
    } catch {
      haptic.error();
      toast.show({ variant: 'danger', label: 'Couldn’t save as routine' });
    }
  };

  const share = async () => {
    if (sharing.current) return;
    sharing.current = true;
    haptic.tap();
    let preparing: string | undefined;
    try {
      if (!(await isAvailableAsync())) {
        haptic.error();
        toast.show({ variant: 'warning', label: 'Sharing isn’t available on this device' });
        return;
      }
      if (!summary.current) throw new Error('Workout summary is unavailable');
      preparing = toast.show({ label: 'Preparing workout summary…' });
      // view-shot's types predate RN 0.88's element type; the runtime accepts the element.
      const uri = await captureRef(summary.current as unknown as number, { format: 'png', quality: 1 });
      toast.hide(preparing);
      preparing = undefined;
      await shareAsync(uri, { mimeType: 'image/png', UTI: 'public.png' });
    } catch {
      haptic.error();
      toast.show({ variant: 'danger', label: 'Couldn’t share workout summary' });
    } finally {
      if (preparing) toast.hide(preparing);
      sharing.current = false;
    }
  };

  const remove = () =>
    Alert.alert('Delete workout?', 'This can’t be undone.', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: async () => {
          await deleteWorkout(workout.id);
          dismiss();
        },
      },
    ]);

  const moveTo = (date: Date) => {
    const shift = date.getTime() - workout.startedAt.getTime();
    updateWorkout(workout.id, { startedAt: date, endedAt: new Date((workout.endedAt ?? workout.startedAt).getTime() + shift) });
  };

  return (
    <View className="flex-1" style={{ paddingBottom: bottom }}>
      <Stack.Screen options={{ title: formatDay(workout.startedAt) }} />
      <HeaderActions
        right={[
          {
            label: 'More',
            items: [
              { label: 'Repeat workout', icon: 'arrow.clockwise', onPress: () => begin(() => repeatWorkout(workout.id)) },
              {
                label: 'Save as routine',
                icon: 'plus.square.on.square',
                onPress: saveAsRoutine,
              },
              { label: 'Share summary', icon: 'square.and.arrow.up', onPress: share },
              { label: 'Delete workout', icon: 'trash', destructive: true, onPress: remove },
            ],
          },
          { label: 'Done', style: 'done', onPress: dismiss },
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
          <View ref={summary} collapsable={false} className="gap-4 rounded-3xl bg-surface p-5">
            {celebrate ? (
              <Animated.View entering={pop} className="flex-row items-center gap-3">
                <View className="h-12 w-12 items-center justify-center rounded-2xl bg-warning/15">
                  <Glyph name="trophy" size={24} tone="warning" bounce />
                </View>
                <View className="min-w-0 flex-1">
                  <Text className="text-title3 font-bold text-foreground">Workout complete</Text>
                  <Text className="text-subhead text-muted">Saved to your history{workout.notes ? '' : '.'}</Text>
                </View>
              </Animated.View>
            ) : null}
            <NameAndNotes key={workout.id} workout={workout} />
            <View className="flex-row gap-4">
              <Stat className="flex-1" glyph="clock" label="Time" value={formatDuration(duration)} />
              <Stat className="flex-1" glyph="check" label="Sets" value={String(sets)} />
              <Stat className="flex-1" glyph="dumbbell" label="Volume" value={formatCompact(toDisplay(volumeOf(workout, false), unit))} unit={unit} />
            </View>
          </View>
        </Animated.View>

        <Animated.View entering={enterAt(1)} className="flex-row items-center justify-between rounded-2xl bg-surface px-4 py-2">
          <Text className="text-body font-medium text-foreground">Started</Text>
          <DateField value={workout.startedAt} mode="datetime" maximumDate={new Date()} onChange={moveTo} />
        </Animated.View>

        <Exercises workout={workout} unit={unit} live={false} />

        <AddExercises workoutId={workout.id} />
      </ScrollView>
    </View>
  );
}
