import { router } from 'expo-router';
import { NativeTabs } from 'expo-router/native-tabs';
import { Pressable, Text, View } from 'react-native';

import type { Workout } from '@/db/queries';
import { useNow } from '@/hooks/use-now';
import { formatClock } from '@/lib/format';

import { Icon } from './icon';

/** Floats above the tab bar while a workout is running. */
export function WorkoutMiniBar({ workout }: { workout: Workout }) {
  const placement = NativeTabs.BottomAccessory.usePlacement();
  const now = useNow();
  const elapsed = formatClock((now - workout.startedAt.getTime()) / 1000);
  const resting = workout.restEndsAt && workout.restEndsAt.getTime() > now;

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel="Open workout"
      onPress={() => router.push('/workout')}
      className="flex-1 flex-row items-center gap-3 px-4"
    >
      <Icon ios="figure.strengthtraining.traditional" android="fitness_center" color={undefined} />
      {placement === 'inline' ? (
        <Text className="font-semibold text-foreground" style={{ fontVariant: ['tabular-nums'] }}>
          {elapsed}
        </Text>
      ) : (
        <View className="flex-1">
          <Text className="font-semibold text-foreground" numberOfLines={1}>
            {workout.name}
          </Text>
          <Text className="text-xs text-muted" style={{ fontVariant: ['tabular-nums'] }}>
            {resting ? `Resting · ${formatClock((workout.restEndsAt!.getTime() - now) / 1000)}` : elapsed}
          </Text>
        </View>
      )}
    </Pressable>
  );
}