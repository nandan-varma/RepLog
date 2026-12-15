import { activateKeepAwakeAsync, deactivateKeepAwake } from 'expo-keep-awake';
import { router, Stack, useLocalSearchParams } from 'expo-router';
import { shareAsync } from 'expo-sharing';
import { Button, useToast } from 'heroui-native';
import { type ComponentRef, useEffect, useRef, useState } from 'react';
import { Alert, ScrollView, Text, TextInput, View } from 'react-native';
import Animated from 'react-native-reanimated';
import { captureRef } from 'react-native-view-shot';

import { begin } from '@/components/cards';
import { DateField } from '@/components/date-field';
import { ExerciseBlock } from '@/components/exercise-block';
import { Glyph } from '@/components/glyph';
import { RestBar } from '@/components/rest-bar';
import { Ticker } from '@/components/ticker';
import { SetKeyboardToolbar } from '@/components/set-keyboard';
import { Empty, Stat } from '@/components/ui';
import { deleteWorkout, discardWorkout, finishWorkout, repeatWorkout, routineFromWorkout, updateWorkout } from '@/db/actions';
import { useLive } from '@/db/live';
import { getActiveWorkout, getWorkout, type Workout, type WorkoutSet } from '@/db/queries';
import { useNow } from '@/hooks/use-now';
import { useCatalog } from '@/lib/catalog';
import { formatClock, formatDay, formatDuration } from '@/lib/format';
import { haptic } from '@/lib/haptics';
import { enter, pop } from '@/lib/motion';
import { type Unit, useSettings } from '@/lib/settings';
import { formatCompact, formatSet, toDisplay } from '@/lib/units';

const volumeOf = (w: Workout, onlyDone: boolean) =>
  w.exercises
    .flatMap((e) => e.sets)
    .filter((s) => s.kind !== 'warmup' && (!onlyDone || s.done))
    .reduce((sum, s) => sum + (s.weight ?? 0) * (s.reps ?? 0), 0);

export default function WorkoutScreen() {
  const params = useLocalSearchParams<{ id: string; done?: string }>();
  const live = params.id === 'active';
  const workout = useLive(() => (live ? getActiveWorkout() : getWorkout(Number(params.id))), [params.id]);
  const settings = useSettings();

  useEffect(() => {
    if (!live || !settings.keepAwake) return;
    activateKeepAwakeAsync('workout');
    return () => {
      deactivateKeepAwake('workout');
    };
  }, [live, settings.keepAwake]);

  if (workout === undefined) return null;
  if (workout === null) {
    return (
      <>
        <Stack.Screen options={{ title: '' }} />
        <Empty glyph="dumbbell" title={live ? 'No workout running' : 'Workout not found'} body={live ? 'Start one from the Train tab.' : undefined} />
      </>
    );
  }
  return live ? <LiveWorkout workout={workout} unit={settings.unit} /> : <PastWorkout workout={workout} unit={settings.unit} celebrate={!!params.done} />;
}

function Exercises({ workout, unit, live, onPr }: { workout: Workout; unit: Unit; live: boolean; onPr?: (exerciseId: string, set: WorkoutSet) => void }) {
  const groups = workout.exercises.map((e) => e.superset);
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
          />
        );
      })}
    </>
  );
}

function NameAndNotes({ workout }: { workout: Workout }) {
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
        placeholder="Add a note"
        multiline
        className="text-body text-muted"
        placeholderTextColorClassName="accent-muted"
      />
    </View>
  );
}

function LiveWorkout({ workout, unit }: { workout: Workout; unit: Unit }) {
  const now = useNow();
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
                await finishWorkout(workout.id);
                haptic.success();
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
          router.back();
        },
      },
    ]);

  const onPr = (exerciseId: string, set: WorkoutSet) =>
    toast.show({
      variant: 'success',
      label: `New record · ${get(exerciseId).name}`,
      description: formatSet(set.weight, set.reps, unit),
      icon: <Glyph name="trophy" tone="warning" />,
    });

  return (
    <View className="flex-1">
      <Stack.Screen
        options={{
          title: 'Workout',
          headerTitle: () => <Ticker value={formatClock((now - workout.startedAt.getTime()) / 1000)} className="text-body font-semibold text-foreground" />,
        }}
      />
      <Stack.Toolbar placement="left">
        <Stack.Toolbar.Button icon="chevron.down" accessibilityLabel="Minimize" onPress={() => router.back()} />
      </Stack.Toolbar>
      <Stack.Toolbar placement="right">
        <Stack.Toolbar.Menu icon="ellipsis" accessibilityLabel="More">
          <Stack.Toolbar.MenuAction icon="arrow.up.arrow.down" onPress={() => router.push({ pathname: '/reorder', params: { workout: String(workout.id) } })}>
            Reorder exercises
          </Stack.Toolbar.MenuAction>
          <Stack.Toolbar.MenuAction icon="trash" destructive onPress={discard}>
            Discard workout
          </Stack.Toolbar.MenuAction>
        </Stack.Toolbar.Menu>
        <Stack.Toolbar.Button variant="prominent" onPress={finish}>
          Finish
        </Stack.Toolbar.Button>
      </Stack.Toolbar>

      <ScrollView
        automaticallyAdjustKeyboardInsets
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="interactive"
        showsVerticalScrollIndicator={false}
        contentContainerClassName="gap-4 px-4 pb-44 pt-3"
      >
        <NameAndNotes workout={workout} />
        <View className="flex-row gap-4">
          <Stat className="flex-1" glyph="check" label="Sets" value={`${done}/${all.length}`} />
          <Stat className="flex-1" glyph="dumbbell" label={`Volume ${unit}`} value={formatCompact(toDisplay(volumeOf(workout, true), unit))} />
        </View>
        <View className="h-1.5 overflow-hidden rounded-full bg-default">
          <Animated.View className="h-full rounded-full bg-accent" style={{ width: `${all.length ? (done / all.length) * 100 : 0}%` }} />
        </View>

        {workout.exercises.length ? (
          <Exercises workout={workout} unit={unit} live onPr={onPr} />
        ) : (
          <Empty glyph="dumbbell" title="Add your first exercise" body="Search 870+ exercises with photos, or create your own." />
        )}

        <Button size="lg" variant={workout.exercises.length ? 'secondary' : 'primary'} onPress={() => router.push({ pathname: '/picker', params: { mode: 'add', target: String(workout.id) } })}>
          <Glyph name="add" size={16} tone={workout.exercises.length ? 'accent' : 'accent-foreground'} weight="bold" />
          <Button.Label>Add exercises</Button.Label>
        </Button>
      </ScrollView>

      {workout.restEndsAt ? <RestBar workoutId={workout.id} endsAt={workout.restEndsAt} total={workout.restSeconds ?? 90} /> : null}
      <SetKeyboardToolbar />
    </View>
  );
}

function PastWorkout({ workout, unit, celebrate }: { workout: Workout; unit: Unit; celebrate: boolean }) {
  const { toast } = useToast();
  const summary = useRef<ComponentRef<typeof View>>(null);
  const duration = (workout.endedAt ?? new Date()).getTime() - workout.startedAt.getTime();
  const sets = workout.exercises.flatMap((e) => e.sets).length;

  const share = async () => {
    if (!summary.current) return;
    // view-shot's types predate RN 0.88's element type; the runtime accepts the element.
    const uri = await captureRef(summary.current as unknown as number, { format: 'png', quality: 1 });
    await shareAsync(uri, { mimeType: 'image/png', UTI: 'public.png' });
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

  const moveTo = (date: Date) => {
    const shift = date.getTime() - workout.startedAt.getTime();
    updateWorkout(workout.id, { startedAt: date, endedAt: new Date((workout.endedAt ?? workout.startedAt).getTime() + shift) });
  };

  return (
    <View className="flex-1">
      <Stack.Screen options={{ title: formatDay(workout.startedAt) }} />
      <Stack.Toolbar placement="right">
        <Stack.Toolbar.Menu icon="ellipsis" accessibilityLabel="More">
          <Stack.Toolbar.MenuAction icon="arrow.clockwise" onPress={() => begin(() => repeatWorkout(workout.id))}>
            Repeat workout
          </Stack.Toolbar.MenuAction>
          <Stack.Toolbar.MenuAction
            icon="plus.square.on.square"
            onPress={() => routineFromWorkout(workout.id).then(() => toast.show({ variant: 'success', label: 'Saved as routine' }))}
          >
            Save as routine
          </Stack.Toolbar.MenuAction>
          <Stack.Toolbar.MenuAction icon="square.and.arrow.up" onPress={share}>
            Share summary
          </Stack.Toolbar.MenuAction>
          <Stack.Toolbar.MenuAction icon="trash" destructive onPress={remove}>
            Delete workout
          </Stack.Toolbar.MenuAction>
        </Stack.Toolbar.Menu>
        <Stack.Toolbar.Button variant="done" onPress={() => router.back()}>
          Done
        </Stack.Toolbar.Button>
      </Stack.Toolbar>

      <ScrollView
        automaticallyAdjustKeyboardInsets
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="interactive"
        showsVerticalScrollIndicator={false}
        contentContainerClassName="gap-4 px-4 pb-24 pt-3"
      >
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
          <NameAndNotes workout={workout} />
          <View className="flex-row gap-4">
            <Stat className="flex-1" glyph="clock" label="Time" value={formatDuration(duration)} />
            <Stat className="flex-1" glyph="check" label="Sets" value={String(sets)} />
            <Stat className="flex-1" glyph="dumbbell" label={unit} value={formatCompact(toDisplay(volumeOf(workout, false), unit))} />
          </View>
        </View>

        <Animated.View entering={enter} className="flex-row items-center justify-between rounded-2xl bg-surface px-4 py-2">
          <Text className="text-body font-medium text-foreground">Started</Text>
          <DateField value={workout.startedAt} mode="datetime" maximumDate={new Date()} onChange={moveTo} />
        </Animated.View>

        <Exercises workout={workout} unit={unit} live={false} />

        <Button size="lg" variant="secondary" onPress={() => router.push({ pathname: '/picker', params: { mode: 'add', target: String(workout.id) } })}>
          <Glyph name="add" size={16} tone="accent" weight="bold" />
          <Button.Label>Add exercises</Button.Label>
        </Button>
      </ScrollView>
    </View>
  );
}