import { router } from 'expo-router';
import { NativeTabs } from 'expo-router/native-tabs';
import { Pressable, Text, View } from 'react-native';

import type { Workout } from '@/db/queries';
import { useNow } from '@/hooks/use-now';
import { formatClock } from '@/lib/format';
import { haptic } from '@/lib/haptics';

import { Glyph } from './glyph';
import { Ticker } from './ticker';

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
      onPress={() => {
        haptic.tap();
        router.push('/workout/active');
      }}
      className="flex-1 flex-row items-center gap-3 px-4"
    >
      <Glyph name={resting ? 'timer' : 'dumbbell'} size={18} tone="accent" />
      {placement === 'inline' ? (
        // Collapsed beside the minimized tab bar: still say what's running, not just a clock.
        <>
          <Text className="min-w-0 flex-1 text-subhead font-semibold text-foreground" numberOfLines={1}>
            {workout.name}
          </Text>
          <Ticker value={time} className="text-subhead font-semibold text-accent" />
        </>
      ) : (
        <>
          <View className="min-w-0 flex-1">
            <Text className="text-body font-semibold text-foreground" numberOfLines={1}>
              {workout.name}
            </Text>
            <Text className="text-footnote text-muted" numberOfLines={1}>
              <Text className="tabular-nums text-accent">{done}/{total}</Text> sets{resting ? ' · resting' : ''}
            </Text>
          </View>
          <Ticker value={time} className="text-body font-bold text-accent" />
        </>
      )}
    </Pressable>
  );
}
