import { router } from 'expo-router';
import { Text, View } from 'react-native';
import Animated from 'react-native-reanimated';

import { Ticker } from '@/components/ticker';
import { ActionButton, ActionPill, Stat, Tap } from '@/components/ui';
import type { Routine, Workout } from '@/db/queries';
import { useNow } from '@/hooks/use-now';
import { useCatalog } from '@/lib/catalog';
import { formatAgo, formatClock } from '@/lib/format';
import { enter, layout } from '@/lib/motion';
import { useSettings } from '@/lib/settings';

import { Caption } from './card';

const estimateMinutes = (routine: Routine, restSeconds: number) =>
  Math.max(10, Math.round((routine.exercises.reduce((n, e) => n + e.sets, 0) * (restSeconds + 45)) / 60 / 5) * 5);

export function ActiveCard({ workout }: { workout: Workout }) {
  const now = useNow();
  const all = workout.exercises.flatMap((e) => e.sets);
  const done = all.filter((s) => s.done).length;
  return (
    <Animated.View entering={enter} layout={layout}>
      <Tap onPress={() => router.push('/workout/active')} label={`Resume ${workout.name}`} className="gap-3 rounded-3xl border border-accent/50 bg-surface p-4">
        <View className="flex-row items-center justify-between gap-3">
          <View className="min-w-0 flex-1 gap-1">
            <Caption glyph="bolt">In progress</Caption>
            <Text className="text-title3 font-bold text-foreground" numberOfLines={1}>
              {workout.name}
            </Text>
          </View>
          <Ticker value={formatClock((now - workout.startedAt.getTime()) / 1000)} className="text-title1 font-bold text-accent" />
        </View>
        <View className="flex-row items-center gap-3">
          <View className="h-1.5 flex-1 overflow-hidden rounded-full bg-default">
            <View className="h-full rounded-full bg-accent" style={{ width: `${all.length ? (done / all.length) * 100 : 0}%` }} />
          </View>
          <Text className="text-footnote font-semibold text-accent" style={{ fontVariant: ['tabular-nums'] }}>
            {done}/{all.length} sets
          </Text>
        </View>
        <ActionPill glyph="play" label="Resume" />
      </Tap>
    </Animated.View>
  );
}

export function UpNext({ routine, lastDone, onStart }: { routine: Routine; lastDone?: Date; onStart: () => void }) {
  const { get } = useCatalog();
  const { restSeconds } = useSettings();
  const sets = routine.exercises.reduce((n, e) => n + e.sets, 0);
  return (
    <Animated.View entering={enter} layout={layout}>
      <View className="gap-3 rounded-3xl border border-accent/50 bg-surface p-4">
        <View className="flex-row items-center justify-between gap-3">
          <View className="min-w-0 flex-1 gap-1">
            <Caption glyph="play">{routine.folder ? `Up next · ${routine.folder}` : 'Up next'}</Caption>
            <Text className="text-title3 font-bold text-foreground" numberOfLines={1}>
              {routine.name}
            </Text>
          </View>
          <Stat label="Estimated" value={`~${estimateMinutes(routine, restSeconds)}`} unit="min" />
        </View>
        <Text className="text-subhead text-foreground/80" numberOfLines={2}>
          {routine.exercises.map((e) => get(e.exerciseId).name).join(' · ')}
        </Text>
        <Text className="text-footnote text-muted">
          {routine.exercises.length} exercises · {sets} sets{lastDone ? ` · last done ${formatAgo(lastDone)}` : ''}
        </Text>
        <ActionButton glyph="play" label="Start workout" onPress={onStart} />
      </View>
    </Animated.View>
  );
}
