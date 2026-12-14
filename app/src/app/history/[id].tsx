import { router, Stack, useLocalSearchParams } from 'expo-router';
import { Button, Card, useToast } from 'heroui-native';
import { Alert, ScrollView, Text, View } from 'react-native';

import { HeaderButton } from '@/components/header-button';
import { createRoutineFromWorkout, deleteWorkout, startWorkout } from '@/db/actions';
import { getActiveWorkout, getWorkout } from '@/db/queries';
import { useLive } from '@/db/use-live';
import { useSettings } from '@/hooks/use-settings';
import { useCatalog } from '@/lib/catalog';
import { formatDay, formatDuration } from '@/lib/format';
import { formatNumber, formatSet, toDisplay } from '@/lib/units';

export default function WorkoutDetailScreen() {
  const params = useLocalSearchParams<{ id: string; finished?: string }>();
  const id = Number(params.id);
  const workout = useLive(() => getWorkout(id), [id]);
  const { get } = useCatalog();
  const { unit } = useSettings();
  const { toast } = useToast();

  if (!workout) return null;

  const done = workout.exercises.flatMap((e) => e.sets);
  const volume = done.reduce((sum, s) => (s.kind === 'warmup' ? sum : sum + (s.weight ?? 0) * (s.reps ?? 0)), 0);
  const duration = (workout.endedAt ?? new Date()).getTime() - workout.startedAt.getTime();

  const repeat = async () => {
    if (await getActiveWorkout()) {
      Alert.alert('Workout in progress', 'Finish or discard your current workout first.');
      return;
    }
    await startWorkout(
      workout.name,
      workout.exercises.map((e) => ({ exerciseId: e.exerciseId, setCount: e.sets.length })),
    );
    router.push('/workout');
  };

  const saveRoutine = async () => {
    await createRoutineFromWorkout(workout.id, workout.name);
    toast.show({ variant: 'success', label: 'Saved as routine', description: 'Find it on the Train tab.' });
  };

  const remove = () =>
    Alert.alert('Delete workout?', 'This can’t be undone.', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: async () => {
          await deleteWorkout(workout.id);
          router.back();
        },
      },
    ]);

  return (
    <ScrollView contentInsetAdjustmentBehavior="automatic" contentContainerClassName="gap-4 p-4 pb-16">
      <Stack.Screen
        options={{
          title: workout.name,
          headerRight: () => <HeaderButton label="Delete workout" ios="trash" android="delete" onPress={remove} />,
        }}
      />

      {params.finished ? (
        <Card className="bg-success/15">
          <Card.Title>Workout complete</Card.Title>
          <Card.Description>Nice work. It’s saved to your history.</Card.Description>
        </Card>
      ) : null}

      <Text className="text-muted">{formatDay(workout.startedAt)}</Text>
      <View className="flex-row justify-between">
        <Stat label="Duration" value={formatDuration(duration)} />
        <Stat label="Sets" value={String(done.length)} />
        <Stat label={`Volume (${unit})`} value={formatNumber(Math.round(toDisplay(volume, unit)))} />
      </View>

      {workout.exercises.map((exercise) => (
        <Card key={exercise.id} className="gap-2">
          <Card.Title
            className="text-accent"
            onPress={() => router.push({ pathname: '/exercise/[id]', params: { id: exercise.exerciseId } })}
          >
            {get(exercise.exerciseId).name}
          </Card.Title>
          {exercise.sets.map((set, i) => (
            <View key={set.id} className="flex-row justify-between">
              <Text className="text-muted">{set.kind === 'warmup' ? 'Warm-up' : `Set ${i + 1}`}</Text>
              <Text className="font-medium text-foreground">{formatSet(set.weight, set.reps, unit)}</Text>
            </View>
          ))}
        </Card>
      ))}

      <View className="gap-2">
        <Button size="lg" onPress={repeat}>
          <Button.Label>Repeat workout</Button.Label>
        </Button>
        <Button variant="secondary" size="lg" onPress={saveRoutine}>
          <Button.Label>Save as routine</Button.Label>
        </Button>
      </View>
    </ScrollView>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <View>
      <Text className="text-xs font-medium uppercase text-muted">{label}</Text>
      <Text className="text-xl font-bold text-foreground">{value}</Text>
    </View>
  );
}