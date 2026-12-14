import { Image } from 'expo-image';
import { Stack, useLocalSearchParams } from 'expo-router';
import { Button, Card, Chip, Spinner, useThemeColor } from 'heroui-native';
import { useState } from 'react';
import { ScrollView, Text, View } from 'react-native';

import { Sparkline } from '@/components/sparkline';
import { type ExerciseSet, getExerciseSets } from '@/db/queries';
import { useLive } from '@/db/use-live';
import { useSettings } from '@/hooks/use-settings';
import { askFormTip } from '@/lib/api';
import { exerciseImageUrl, useCatalog } from '@/lib/catalog';
import { formatDay } from '@/lib/format';
import { estimateOneRepMax, formatSet, formatWeight } from '@/lib/units';

interface Session {
  workoutId: number;
  date: Date;
  sets: ExerciseSet[];
  best: number;
}

function toSessions(rows: ExerciseSet[]): Session[] {
  const sessions = new Map<number, Session>();
  for (const row of rows) {
    const session = sessions.get(row.workoutId) ?? { workoutId: row.workoutId, date: row.startedAt, sets: [], best: 0 };
    session.sets.push(row);
    if (row.kind !== 'warmup' && row.weight && row.reps) {
      session.best = Math.max(session.best, estimateOneRepMax(row.weight, row.reps));
    }
    sessions.set(row.workoutId, session);
  }
  return [...sessions.values()];
}

export default function ExerciseScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const exercise = useCatalog().get(id);
  const rows = useLive(() => getExerciseSets(id), [id]);
  const { unit } = useSettings();
  const accent = useThemeColor('accent');
  const [tip, setTip] = useState<string | Error | 'loading'>();

  const sessions = toSessions(rows ?? []);
  const working = (rows ?? []).filter((r) => r.kind !== 'warmup' && r.weight != null);
  const heaviest = working.reduce((max, r) => Math.max(max, r.weight!), 0);
  const bestOneRepMax = sessions.reduce((max, s) => Math.max(max, s.best), 0);
  const chart = sessions
    .filter((s) => s.best > 0)
    .reverse()
    .map((s) => s.best);

  const loadTip = () => {
    setTip('loading');
    askFormTip(exercise.name).then(setTip, (error: Error) => setTip(error));
  };

  const meta = [...exercise.primaryMuscles, exercise.equipment, exercise.level].filter((m): m is string => !!m);

  return (
    <ScrollView contentInsetAdjustmentBehavior="automatic" contentContainerClassName="gap-5 p-4 pb-16">
      <Stack.Screen options={{ title: exercise.name }} />

      {exercise.images.length ? (
        <ScrollView horizontal pagingEnabled showsHorizontalScrollIndicator={false} className="-mx-4" contentContainerClassName="gap-3 px-4">
          {exercise.images.map((path) => (
            <Image
              key={path}
              source={exerciseImageUrl(path)}
              style={{ width: 300, height: 220, borderRadius: 20 }}
              contentFit="cover"
              transition={200}
            />
          ))}
        </ScrollView>
      ) : null}

      {meta.length ? (
        <View className="flex-row flex-wrap gap-2">
          {meta.map((m) => (
            <Chip key={m} size="sm" variant="secondary" color="default">
              <Chip.Label className="capitalize">{m}</Chip.Label>
            </Chip>
          ))}
        </View>
      ) : null}

      <View className="flex-row gap-3">
        <StatCard label="Est. 1RM" value={bestOneRepMax ? formatWeight(bestOneRepMax, unit) : '–'} />
        <StatCard label="Heaviest" value={heaviest ? formatWeight(heaviest, unit) : '–'} />
        <StatCard label="Sessions" value={String(sessions.length)} />
      </View>

      {chart.length >= 2 ? (
        <Card className="gap-2">
          <Card.Title>Estimated 1RM</Card.Title>
          <Sparkline values={chart} color={accent} />
        </Card>
      ) : null}

      <Card className="gap-2">
        <Card.Title>Form tip</Card.Title>
        {tip === undefined ? (
          <Button variant="secondary" onPress={loadTip}>
            <Button.Label>Ask the coach</Button.Label>
          </Button>
        ) : tip === 'loading' ? (
          <Spinner />
        ) : tip instanceof Error ? (
          <Text className="text-danger">{tip.message}</Text>
        ) : (
          <Text className="text-base text-foreground">{tip}</Text>
        )}
      </Card>

      {sessions.length ? (
        <View className="gap-2">
          <Text className="text-xl font-bold text-foreground">History</Text>
          {sessions.map((s) => (
            <Card key={s.workoutId} className="gap-1">
              <Card.Description>{formatDay(s.date)}</Card.Description>
              <Text className="text-base text-foreground">{s.sets.map((r) => formatSet(r.weight, r.reps, unit)).join('  ·  ')}</Text>
            </Card>
          ))}
        </View>
      ) : null}

      {exercise.instructions.length ? (
        <View className="gap-2">
          <Text className="text-xl font-bold text-foreground">How to</Text>
          {exercise.instructions.map((step, i) => (
            <View key={i} className="flex-row gap-3">
              <Text className="w-5 font-semibold text-accent">{i + 1}</Text>
              <Text className="flex-1 text-base leading-6 text-foreground">{step}</Text>
            </View>
          ))}
        </View>
      ) : null}
    </ScrollView>
  );
}

function StatCard({ label, value }: { label: string; value: string }) {
  return (
    <Card className="flex-1 gap-1 p-3">
      <Text className="text-xs font-medium uppercase text-muted">{label}</Text>
      <Text className="text-lg font-bold text-foreground" numberOfLines={1} adjustsFontSizeToFit>
        {value}
      </Text>
    </Card>
  );
}