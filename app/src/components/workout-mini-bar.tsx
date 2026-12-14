import { router } from 'expo-router';
import { NativeTabs } from 'expo-router/native-tabs';
import { Pressable, Text, View } from 'react-native';

import type { Workout } from '@/db/queries';
import { useNow } from '@/hooks/use-now';
import { formatClock } from '@/lib/format';

import { Glyph } from './glyph';

/** Floats above the tab bar while a workout runs. */
export function WorkoutMiniBar({ workout }: { workout: Workout }) {
  const placement = NativeTabs.BottomAccessory.usePlacement();
  const now = useNow();
  const resting = workout.restEndsAt && workout.restEndsAt.getTime() > now;
  const time = resting ? formatClock((workout.restEndsAt!.getTime() - now) / 1000) : formatClock((now - workout.startedAt.getTime()) / 1000);
  const done = workout.exercises.reduce((n, e) => n + e.sets.filter((s) => s.done).length, 0);
  const total = workout.exercises.reduce((n, e) => n + e.sets.length, 0);

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel="Open workout"
      onPress={() => router.push('/workout/active')}
      className="flex-1 flex-row items-center gap-3 px-4"
    >
      <Glyph name={resting ? 'timer' : 'dumbbell'} size={18} tone="accent" />
      {placement === 'inline' ? (
        <Text className="font-semibold text-foreground" style={{ fontVariant: ['tabular-nums'] }}>
          {time}
        </Text>
      ) : (
        <>
          <View className="min-w-0 flex-1">
            <Text className="font-semibold text-foreground" numberOfLines={1}>
              {workout.name}
            </Text>
            <Text className="text-xs text-muted" numberOfLines={1}>
              {done}/{total} sets{resting ? ' · resting' : ''}
            </Text>
          </View>
          <Text className="text-lg font-bold text-foreground" style={{ fontVariant: ['tabular-nums'] }}>
            {time}
          </Text>
        </>
      )}
    </Pressable>
  );
}