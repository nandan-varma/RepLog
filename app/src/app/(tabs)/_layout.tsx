import { NativeTabs } from 'expo-router/native-tabs';
import { useThemeColor } from 'heroui-native';

import { WorkoutMiniBar } from '@/components/workout-mini-bar';
import { getActiveWorkout } from '@/db/queries';
import { useLive } from '@/db/use-live';

export default function TabsLayout() {
  const workout = useLive(getActiveWorkout, []);
  const accent = useThemeColor('accent');

  return (
    <NativeTabs tintColor={accent}>
      {workout ? (
        <NativeTabs.BottomAccessory>
          <WorkoutMiniBar workout={workout} />
        </NativeTabs.BottomAccessory>
      ) : null}
      <NativeTabs.Trigger name="(train)">
        <NativeTabs.Trigger.Label>Train</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon sf="dumbbell.fill" md="fitness_center" />
      </NativeTabs.Trigger>
      <NativeTabs.Trigger name="(history)">
        <NativeTabs.Trigger.Label>History</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon sf="calendar" md="calendar_month" />
      </NativeTabs.Trigger>
      <NativeTabs.Trigger name="(exercises)">
        <NativeTabs.Trigger.Label>Exercises</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon sf="list.bullet" md="list" />
      </NativeTabs.Trigger>
      <NativeTabs.Trigger name="(coach)">
        <NativeTabs.Trigger.Label>Coach</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon sf="sparkles" md="auto_awesome" />
      </NativeTabs.Trigger>
    </NativeTabs>
  );
}