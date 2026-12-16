import { router, useLocalSearchParams } from 'expo-router';
import { Text, View } from 'react-native';
import Animated from 'react-native-reanimated';

import { begin } from '@/components/cards';
import { TrendChart } from '@/components/charts';
import { ExerciseDemo } from '@/components/exercise-thumb';
import { HeaderActions } from '@/components/header-actions';
import { Glyph } from '@/components/glyph';
import { exerciseMuscles, MuscleMap } from '@/components/muscle-map';
import { Line, Pending, Panel } from '@/components/skeleton';
import { ActionButton, Empty, Screen, Section, Stat } from '@/components/ui';
import { startWorkout } from '@/db/actions';
import { useLive } from '@/db/live';
import { type ExerciseSet, getActiveWorkout, getExerciseSets } from '@/db/queries';
import { equipmentLabel, muscleLabel } from '@/data/exercise-names';
import { isCustom, useCatalog } from '@/lib/catalog';
import { capitalize, formatDay } from '@/lib/format';
import { isTimed, formatSeconds } from '@/lib/measure';
import { enter, enterAt } from '@/lib/motion';
import { useSettings } from '@/lib/settings';
import { formatNumber, formatSet, formatWeight, oneRepMax, toDisplay } from '@/lib/units';
import { dismiss } from '@/lib/navigation';

/** Errors here show a recovery screen in place, not a blank app. */
export { RouteErrorBoundary as ErrorBoundary } from '@/components/error-screen';

interface Session {
  workoutId: number;
  date: Date;
  sets: ExerciseSet[];
  best: number;
}

/** For timed exercises "best" is the longest hold, and the 1RM, rep and weight records don't apply. */
function analyse(rows: ExerciseSet[], timed: boolean) {
  const sessions = new Map<number, Session>();
  let heaviest = 0;
  let bestSet: ExerciseSet | undefined;
  let mostReps = 0;
  for (const r of rows) {
    const s = sessions.get(r.workoutId) ?? { workoutId: r.workoutId, date: r.date, sets: [], best: 0 };
    s.sets.push(r);
    if (timed) {
      if (r.kind !== 'warmup' && r.seconds) {
        s.best = Math.max(s.best, r.seconds);
        if (!bestSet || r.seconds > (bestSet.seconds ?? 0)) bestSet = r;
      }
    } else if (r.kind !== 'warmup' && r.reps) {
      const w = r.weight ?? 0;
      s.best = Math.max(s.best, oneRepMax(w, r.reps));
      heaviest = Math.max(heaviest, w);
      mostReps = Math.max(mostReps, r.reps);
      if (!bestSet || w * r.reps > (bestSet.weight ?? 0) * (bestSet.reps ?? 0)) bestSet = r;
    }
    sessions.set(r.workoutId, s);
  }
  const list = [...sessions.values()];
  const best = Math.max(0, ...list.map((s) => s.best));
  return { list, best, heaviest, bestSet, mostReps };
}

export default function ExerciseScreen() {
  const { id, overModal } = useLocalSearchParams<{ id: string; overModal?: string }>();
  const catalog = useCatalog();
  const exercise = catalog.get(id);
  const rows = useLive(() => getExerciseSets(id), [id], ['sets', 'workout_exercises', 'workouts']);
  const active = useLive(getActiveWorkout, [], ['sets', 'workout_exercises', 'workouts']);
  const { unit } = useSettings();
  const timed = isTimed(exercise);
  const stats = analyse(rows ?? [], timed);
  const trend = timed ? [] : stats.list.filter((s) => s.best > 0).reverse().map((s) => toDisplay(s.best, unit));
  const meta = [equipmentLabel(exercise.equipment), exercise.level && capitalize(exercise.level), exercise.mechanic && capitalize(exercise.mechanic)].filter((m): m is string => !!m);

  const ask = () =>
    router.push({ pathname: '/coach', params: { prompt: `Give me form cues and a progression tip for ${exercise.name}.` } });

  const missing = rows?.length === 0 && !catalog.all.some((entry) => entry.id === id);

  if (missing) {
    return (
      <Screen>
        <Empty glyph="dumbbell" title="Exercise not found" body="It may have been removed from the catalog.">
          <View className="self-stretch"><ActionButton label="Go back" onPress={dismiss} /></View>
        </Empty>
      </Screen>
    );
  }

  return (
    <>
      <HeaderActions
        left={overModal ? [{ label: 'Close', icon: 'xmark', onPress: dismiss }] : undefined}
        right={[
          ...(isCustom(id) ? [{ label: 'Edit', icon: 'pencil' as const, disabled: rows === undefined, onPress: () => router.push({ pathname: '/exercise/edit', params: { id } }) }] : []),
          { label: 'Ask coach', icon: 'sparkles', disabled: rows === undefined, onPress: ask },
        ]}
      />
      <Screen contentContainerClassName="gap-6">
        <Animated.View entering={enter} className="gap-3">
          <ExerciseDemo exercise={exercise} />
          <Text className="text-title1 font-bold tracking-tight text-foreground">{exercise.name}</Text>
          {meta.length ? (
            <View className="flex-row flex-wrap gap-1.5">
              {meta.map((m) => (
                <View key={m} className="rounded-full bg-surface px-3 py-1.5">
                  <Text className="text-subhead font-medium text-foreground">{m}</Text>
                </View>
              ))}
            </View>
          ) : null}
        </Animated.View>

        {exercise.primaryMuscles.length ? (
          <View className="flex-row items-center rounded-3xl bg-surface p-3">
            <View className="w-[55%]">
              <MuscleMap muscles={exerciseMuscles(exercise.primaryMuscles, exercise.secondaryMuscles)} height={150} />
            </View>
            <View className="min-w-0 flex-1 gap-3">
              <View>
                <Text className="text-footnote font-semibold uppercase tracking-wide text-accent">Primary</Text>
                <Text className="text-body font-medium text-foreground">{exercise.primaryMuscles.map(muscleLabel).join(', ')}</Text>
              </View>
              {exercise.secondaryMuscles.length ? (
                <View>
                  <Text className="text-footnote font-semibold uppercase tracking-wide text-muted">Also works</Text>
                  <Text className="text-subhead text-foreground/80">{exercise.secondaryMuscles.map(muscleLabel).join(', ')}</Text>
                </View>
              ) : null}
            </View>
          </View>
        ) : null}

        {rows === undefined ? (
          <Pending>
            <RecordsSkeleton />
          </Pending>
        ) : null}

        {rows?.length === 0 ? (
          <View className="rounded-3xl bg-surface">
            <Empty glyph="trophy" title="No records yet" body="Log a set of this exercise to see records.">
              <View className="self-stretch">
                <ActionButton
                  label={active ? 'Open workout' : 'Start workout'}
                  disabled={active === undefined}
                  onPress={() => active ? router.navigate('/workout/active') : begin(() => startWorkout('Workout', [{ exerciseId: id }]))}
                />
              </View>
            </Empty>
          </View>
        ) : null}

        {stats.list.length ? (
          <Section title="Records">
            <View className="flex-row flex-wrap gap-3">
              {timed ? (
                <Tile glyph="trophy" label="Longest" value={stats.best ? formatSeconds(stats.best) : '–'} />
              ) : (
                <>
                  <Tile glyph="trophy" label="Est. 1RM" value={formatWeight(stats.best, unit)} />
                  <Tile glyph="dumbbell" label="Heaviest" value={formatWeight(stats.heaviest, unit)} />
                </>
              )}
              <Tile glyph="bolt" label="Best set" value={stats.bestSet ? formatSet(stats.bestSet.weight, stats.bestSet.reps, unit, timed ? stats.bestSet.seconds : null) : '–'} />
              <Tile glyph="calendar" label="Sessions" value={String(stats.list.length)} />
            </View>
          </Section>
        ) : null}

        {trend.length >= 2 ? (
          <Section title="Estimated 1RM">
            <View className="rounded-3xl bg-surface p-4">
              <TrendChart values={trend} format={(n) => `${formatNumber(n)} ${unit}`} />
            </View>
          </Section>
        ) : null}

        {stats.list.length ? (
          <Section title="History">
            {stats.list.slice(0, 12).map((s, i) => (
              <Animated.View key={s.workoutId} entering={enterAt(i)} className="flex-row gap-3 rounded-2xl bg-surface p-3">
                <View className="w-20">
                  <Text className="text-subhead font-semibold text-foreground">{formatDay(s.date)}</Text>
                  {s.best === stats.best && s.best > 0 ? (
                    <View className="mt-1 flex-row items-center gap-1">
                      <Glyph name="trophy" size={11} tone="warning" />
                      <Text className="text-caption2 font-bold text-warning">RECORD</Text>
                    </View>
                  ) : null}
                </View>
                <Text className="min-w-0 flex-1 text-subhead text-foreground" style={{ fontVariant: ['tabular-nums'] }}>
                  {s.sets.map((r) => formatSet(r.weight, r.reps, unit, timed ? r.seconds : null)).join('   ')}
                </Text>
              </Animated.View>
            ))}
          </Section>
        ) : null}

        {exercise.instructions.length ? (
          <Section title="How to">
            <View className="gap-3 rounded-3xl bg-surface p-4">
              {exercise.instructions.map((step, i) => (
                <View key={i} className="flex-row gap-3">
                  <View className="h-6 w-6 items-center justify-center rounded-full bg-accent/15">
                    <Text className="text-footnote font-bold text-accent">{i + 1}</Text>
                  </View>
                  <Text className="min-w-0 flex-1 text-subhead text-foreground">{step}</Text>
                </View>
              ))}
            </View>
          </Section>
        ) : null}
      </Screen>
    </>
  );
}

/** The data-dependent part of the page while this exercise's sets load; the name, art and muscles come from the catalog instantly. */
function RecordsSkeleton() {
  return (
    <View className="gap-3">
      <View className="px-1">
        <Line size="title3" width="30%" />
      </View>
      <View className="flex-row flex-wrap gap-3">
        {[0, 1, 2, 3].map((i) => (
          <Panel key={i} className="h-20 min-w-[45%] flex-1" />
        ))}
      </View>
    </View>
  );
}

function Tile({ glyph, label, value }: { glyph: 'trophy' | 'dumbbell' | 'bolt' | 'calendar'; label: string; value: string }) {
  return (
    <View className="min-w-[45%] flex-1 rounded-3xl bg-surface p-4">
      <Stat glyph={glyph} label={label} value={value} />
    </View>
  );
}