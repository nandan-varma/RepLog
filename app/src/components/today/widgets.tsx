import { router } from 'expo-router';
import { Text, View } from 'react-native';
import Animated from 'react-native-reanimated';

import { MuscleMap } from '@/components/muscle-map';
import { Ring } from '@/components/ring';
import { Line } from '@/components/skeleton';
import { Stat } from '@/components/ui';
import { muscleLabel } from '@/data/exercise-names';
import { useBodyWeightSummary } from '@/lib/body-weight';
import { capitalize, formatAgo, formatDuration } from '@/lib/format';
import { enterAt } from '@/lib/motion';
import { useSettings } from '@/lib/settings';
import type { Today } from '@/lib/today';
import { formatCompact, formatNumber, toDisplay } from '@/lib/units';
import { weekday } from '@/lib/weeks';

import { Caption, Card } from './card';

export function Widgets({ today, date }: { today: Today; date: Date }) {
  const { weeklyGoal, unit, health } = useSettings();
  const weight = useBodyWeightSummary(health, unit, date.getTime());
  const todayIndex = weekday(date);
  const latest = weight?.latest;
  const weightValue = latest ? formatNumber(toDisplay(latest.kg, unit)) : null;
  const streakUnit = today.streakWeeks === 1 ? 'week' : 'weeks';
  const last = today.last;

  return (
    <Animated.View entering={enterAt(1)} className="gap-3">
      <View className="flex-row gap-3">
        <Card
          className="flex-[1.7] gap-3"
          onPress={() => router.push('/history')}
          label={`This week: ${today.workoutsThisWeek} of ${weeklyGoal} workouts`}
        >
          <Caption glyph="calendar">This week</Caption>
          <View className="flex-row items-center gap-3">
            <Ring progress={today.workoutsThisWeek / weeklyGoal} size={48} stroke={6}>
              <Text className="text-footnote font-bold text-accent" style={{ fontVariant: ['tabular-nums'] }}>
                {today.workoutsThisWeek}/{weeklyGoal}
              </Text>
            </Ring>
            <View className="min-w-0 flex-1 flex-row justify-between">
              {['M', 'T', 'W', 'T', 'F', 'S', 'S'].map((d, i) => (
                <View key={i} className="items-center gap-1">
                  <View className={`h-2 w-2 rounded-full ${today.week[i] ? 'bg-accent' : i === todayIndex ? 'border border-accent' : 'bg-default'}`} />
                  <Text className={`text-caption2 font-semibold ${i === todayIndex ? 'text-accent' : 'text-muted'}`}>{d}</Text>
                </View>
              ))}
            </View>
          </View>
        </Card>
        <Card
          className="flex-1 justify-between gap-1"
          onPress={() => router.navigate('/progress')}
          label={today.streakWeeks ? `Streak: ${today.streakWeeks} ${streakUnit}` : 'Streak: train this week to start one'}
        >
          {today.streakWeeks ? (
            <Stat glyph="flame" label="Streak" value={String(today.streakWeeks)} unit={streakUnit} />
          ) : (
            <>
              <Caption glyph="flame">Streak</Caption>
              <Text className="text-footnote text-muted">Train this week to start one.</Text>
            </>
          )}
        </Card>
      </View>

      {today.recovering.length || today.ready.length ? (
        <Card className="flex-row items-center gap-4">
          <MuscleMap muscles={Object.fromEntries(today.recovering.map((m) => [m.muscle, m.hours < 24 ? 3 : 2]))} height={72} />
          <View className="min-w-0 flex-1 gap-1.5">
            <Caption glyph="heart">Recovery</Caption>
            {today.recovering.length ? (
              <Text className="text-subhead text-muted" numberOfLines={2}>
                <Text className="font-semibold text-foreground">Recovering </Text>
                {today.recovering.map((m) => muscleLabel(m.muscle)).join(', ')}
              </Text>
            ) : null}
            <Text className="text-subhead text-muted" numberOfLines={2}>
              <Text className="font-semibold text-success">Ready </Text>
              {today.ready.length ? today.ready.slice(0, 4).map(muscleLabel).join(', ') : 'Everything else'}
            </Text>
          </View>
        </Card>
      ) : null}

      <View className="flex-row gap-3">
        {health ? (
          <Card
            className="flex-1 gap-1.5"
            onPress={() => router.push('/weigh')}
            label={weightValue === null ? 'Log body weight' : `Body weight: ${weightValue} ${unit}. Log a weigh-in`}
          >
            {latest && weightValue !== null ? (
              <>
                <Stat glyph="scale" label="Body weight" value={weightValue} unit={unit} />
                <Text className="text-footnote text-muted">{weight?.changeLabel ?? formatAgo(latest.date)}</Text>
              </>
            ) : (
              <>
                <Caption glyph="scale">Body weight</Caption>
                {weight === undefined ? (
                  <Line size="title2" width="65%" />
                ) : (
                  <Text className="text-subhead font-semibold text-accent">Log weight</Text>
                )}
              </>
            )}
          </Card>
        ) : null}
        {last ? (
          <Card
            className="flex-1 gap-1.5"
            onPress={() => router.push({ pathname: '/workout/[id]', params: { id: last.id } })}
            label={`Last workout: ${last.name}`}
          >
            <Caption glyph="dumbbell">Last workout</Caption>
            <Text className="text-body font-semibold text-foreground">{last.name}</Text>
            <Text className="text-footnote text-muted">
              {capitalize(formatAgo(last.startedAt))} · {formatDuration(last.endedAt.getTime() - last.startedAt.getTime())}
              {last.volume ? <Text className="text-accent">{` · ${formatCompact(toDisplay(last.volume, unit))} ${unit}`}</Text> : null}
            </Text>
          </Card>
        ) : (
          <Card className="flex-1 gap-1.5">
            <Caption glyph="dumbbell">Last workout</Caption>
            <Text className="text-footnote text-muted">Your first workout shows up here.</Text>
          </Card>
        )}
      </View>
    </Animated.View>
  );
}
