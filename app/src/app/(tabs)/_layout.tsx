import { NativeTabs } from 'expo-router/native-tabs';
import { useThemeColor } from 'heroui-native';

import { WorkoutMiniBar } from '@/components/workout-mini-bar';
import { useLive } from '@/db/live';
import { getActiveWorkout } from '@/db/queries';

// Without this the first tab is whichever group sorts first, (coach), so finishing onboarding opened Coach.
export const unstable_settings = { anchor: '(train)' };

export default function TabsLayout() {
  const workout = useLive(getActiveWorkout, []);
  const accent = useThemeColor('accent');

  return (
    <NativeTabs tintColor={accent} minimizeBehavior="onScrollDown">
      {workout ? (
        <NativeTabs.BottomAccessory>
          <WorkoutMiniBar workout={workout} />
        </NativeTabs.BottomAccessory>
      ) : null}
      <NativeTabs.Trigger name="(train)">
        <NativeTabs.Trigger.Label>Train</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon sf={{ default: 'dumbbell', selected: 'dumbbell.fill' }} md="fitness_center" />
      </NativeTabs.Trigger>
      <NativeTabs.Trigger name="(progress)">
        <NativeTabs.Trigger.Label>Progress</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon sf={{ default: 'chart.bar', selected: 'chart.bar.fill' }} md="insights" />
      </NativeTabs.Trigger>
      <NativeTabs.Trigger name="(exercises)">
        <NativeTabs.Trigger.Label>Exercises</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon sf="figure.strengthtraining.traditional" md="exercise" />
      </NativeTabs.Trigger>
      <NativeTabs.Trigger name="(coach)">
        <NativeTabs.Trigger.Label>Coach</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon sf="sparkles" md="auto_awesome" />
      </NativeTabs.Trigger>
    </NativeTabs>
  );
}