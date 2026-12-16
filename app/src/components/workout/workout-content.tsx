import { router } from 'expo-router';
import { useState } from 'react';
import { TextInput, View } from 'react-native';
import Animated from 'react-native-reanimated';

import { ExerciseBlock } from '@/components/exercise-block';
import { ActionButton } from '@/components/ui';
import { updateWorkout } from '@/db/actions';
import type { Workout, WorkoutSet } from '@/db/queries';
import { haptic } from '@/lib/haptics';
import { enterAt } from '@/lib/motion';
import type { Unit } from '@/lib/settings';

/** Entrance slots taken by the header content before the first exercise block. */
const FIRST_BLOCK = 2;

export const volumeOf = (w: Workout, onlyDone: boolean) =>
  w.exercises
    .flatMap((e) => e.sets)
    .filter((s) => s.kind !== 'warmup' && (!onlyDone || s.done))
    .reduce((sum, s) => sum + (s.weight ?? 0) * (s.reps ?? 0), 0);

export function Exercises({ workout, unit, live, onPr }: { workout: Workout; unit: Unit; live: boolean; onPr?: (exerciseId: string, set: WorkoutSet) => void }) {
  const groups = workout.exercises.map((e) => e.superset);
  // Blocks present on first render cascade in after the header; ones added later enter on their own.
  const [initial] = useState(workout.exercises.length);
  return (
    <>
      {workout.exercises.map((exercise, i) => {
        const g = exercise.superset;
        const inSuperset = g == null ? null : groups[i - 1] !== g ? 'first' : groups[i + 1] !== g ? 'last' : 'middle';
        return (
          <ExerciseBlock
            key={exercise.id}
            exercise={exercise}
            live={live}
            unit={unit}
            inSuperset={inSuperset}
            isLast={i === workout.exercises.length - 1}
            onPr={onPr}
            index={i < initial ? i + FIRST_BLOCK : 0}
          />
        );
      })}
    </>
  );
}

export function NameAndNotes({ workout }: { workout: Workout }) {
  const [name, setName] = useState(workout.name);
  const [notes, setNotes] = useState(workout.notes);
  return (
    <View className="gap-1">
      <TextInput
        value={name}
        onChangeText={setName}
        onEndEditing={() => name.trim() && updateWorkout(workout.id, { name: name.trim() })}
        className="text-title1 font-bold text-foreground"
        accessibilityLabel="Workout name"
        returnKeyType="done"
      />
      <TextInput
        value={notes}
        onChangeText={setNotes}
        onEndEditing={() => updateWorkout(workout.id, { notes: notes.trim() })}
        accessibilityLabel="Workout notes"
        placeholder="Add a note"
        multiline
        className="text-body text-muted"
        placeholderTextColorClassName="accent-muted"
      />
    </View>
  );
}

export function AddExercises({ workoutId }: { workoutId: number }) {
  return (
    <Animated.View entering={enterAt(FIRST_BLOCK + 2)}>
      <ActionButton
        glyph="add"
        label="Add exercises"
        size="lg"
        onPress={() => {
          haptic.tap();
          router.push({ pathname: '/picker', params: { mode: 'add', target: String(workoutId) } });
        }}
      />
    </Animated.View>
  );
}
