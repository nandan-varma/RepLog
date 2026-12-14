import { useKeepAwake } from 'expo-keep-awake';
import { router, Stack } from 'expo-router';
import { Button } from 'heroui-native';
import { Alert, ScrollView, Text, View } from 'react-native';

import { ExerciseCard } from '@/components/exercise-card';
import { HeaderButton } from '@/components/header-button';
import { RestBar } from '@/components/rest-bar';
import { discardWorkout, finishWorkout } from '@/db/actions';
import { getActiveWorkout, type Workout } from '@/db/queries';
import { useLive } from '@/db/use-live';
import { useNow } from '@/hooks/use-now';
import { useSettings } from '@/hooks/use-settings';
import { formatClock } from '@/lib/format';
import { formatNumber, toDisplay } from '@/lib/units';

export default function WorkoutScreen() {
  useKeepAwake();
  const workout = useLive(getActiveWorkout, []);
  const { unit } = useSettings();

  if (workout === undefined) return null;
  if (workout === null) {
    return (
      <View className="flex-1 items-center justify-center p-8">
        <Text className="text-center text-muted">No workout in progress.</Text>
      </View>
    );
  }

  const finish = () => {
    const unchecked = workout.exercises.reduce((n, e) => n + e.sets.filter((s) => !s.done).length, 0);
    Alert.alert(
      'Finish workout?',
      unchecked ? `${unchecked} unchecked ${unchecked === 1 ? 'set' : 'sets'} will be removed.` : undefined,
      [
        { text: 'Keep going', style: 'cancel' },
        {
          text: 'Finish',
          onPress: async () => {
            const saved = await finishWorkout(workout.id);
            router.back();
            if (saved) router.push({ pathname: '/history/[id]', params: { id: workout.id, finished: '1' } });
          },
        },
      ],
    );
  };

  const discard = () =>
    Alert.alert('Discard workout?', 'Everything logged in this workout will be deleted.', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Discard',
        style: 'destructive',
        onPress: async () => {
          await discardWorkout(workout.id);
          router.back();
        },
      },
    ]);

  return (
    <View className="flex-1">
      <Stack.Screen
        options={{
          title: workout.name,
          headerLeft: () => (
            <HeaderButton label="Minimize" ios="chevron.down" android="keyboard_arrow_down" onPress={() => router.back()} />
          ),
          headerRight: () => (
            <Button size="sm" onPress={finish}>
              <Button.Label>Finish</Button.Label>
            </Button>
          ),
        }}
      />
      <ScrollView
        automaticallyAdjustKeyboardInsets
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="interactive"
        contentContainerClassName="gap-4 p-4 pb-40"
      >
        <Summary workout={workout} unit={unit} />
        {workout.exercises.map((exercise) => (
          <ExerciseCard key={exercise.id} exercise={exercise} workoutId={workout.id} unit={unit} />
        ))}
        <Button variant="secondary" size="lg" onPress={() => router.push('/add-exercise')}>
          <Button.Label>Add exercises</Button.Label>
        </Button>
        <Button variant="ghost" onPress={discard}>
          <Button.Label className="text-danger">Discard workout</Button.Label>
        </Button>
      </ScrollView>
      {workout.restEndsAt ? <RestBar workoutId={workout.id} endsAt={workout.restEndsAt} /> : null}
    </View>
  );
}

function Summary({ workout, unit }: { workout: Workout; unit: 'kg' | 'lb' }) {
  const now = useNow();
  const done = workout.exercises.flatMap((e) => e.sets.filter((s) => s.done));
  const volume = done.reduce((sum, s) => (s.kind === 'warmup' ? sum : sum + (s.weight ?? 0) * (s.reps ?? 0)), 0);

  return (
    <View className="flex-row justify-between px-1">
      <Stat label="Time" value={formatClock((now - workout.startedAt.getTime()) / 1000)} />
      <Stat label="Sets" value={String(done.length)} />
      <Stat label={`Volume (${unit})`} value={formatNumber(Math.round(toDisplay(volume, unit)))} />
    </View>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <View>
      <Text className="text-xs font-medium uppercase text-muted">{label}</Text>
      <Text className="text-2xl font-bold text-foreground" style={{ fontVariant: ['tabular-nums'] }}>
        {value}
      </Text>
    </View>
  );
}