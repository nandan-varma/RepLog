import { useEffect, useState } from 'react';
import { Text, View } from 'react-native';
import Animated, { useReducedMotion } from 'react-native-reanimated';

import { addDays } from '@/lib/format';
import { enterAt } from '@/lib/motion';

const LABELS = ['M', '', 'W', '', 'F', '', ''];
const month = new Intl.DateTimeFormat(undefined, { month: 'short' });
const levels = ['bg-default', 'bg-accent/40', 'bg-accent/70', 'bg-accent'];
let didShowHeatmap = false;

interface HeatmapProps {
  start: Date;
  weeks: number;
  days: Map<number, number>;
  /** Local day start from the screen's clock. */
  today: number;
}

/** GitHub-style training calendar; sized from the screen width so it never shifts layout. */
export function Heatmap({ start, weeks, days, today }: HeatmapProps) {
  // The grid measures itself, so it fills exactly the space beside the day labels on any screen.
  const [width, setWidth] = useState(0);
  const [entranceStart] = useState(() => didShowHeatmap ? null : start.getTime());
  const reduceMotion = useReducedMotion();
  const gap = 3;
  const cell = Math.max(0, (width - gap * (weeks - 1)) / weeks);
  const max = Math.max(1, ...days.values());
  const shouldAnimate = !reduceMotion && entranceStart === start.getTime();
  useEffect(() => {
    if (cell > 0) didShowHeatmap = true;
  }, [cell]);

  return (
    <View className="flex-row gap-2">
      <View style={{ gap, marginTop: 16 }}>
        {LABELS.map((l, i) => (
          <View key={i} className="w-4 items-center justify-center" style={{ height: cell }}>
            {l ? <Text className="text-caption2 text-muted">{l}</Text> : null}
          </View>
        ))}
      </View>
      <View className="min-w-0 flex-1 flex-row" style={{ gap }} onLayout={(e) => setWidth(e.nativeEvent.layout.width)}>
        {cell > 0 && Array.from({ length: weeks }, (_, w) => {
          const first = addDays(start, w * 7);
          const showMonth = w === 0 || first.getDate() <= 7;
          return (
            <Animated.View key={first.getTime()} entering={shouldAnimate ? enterAt(w) : undefined} style={{ gap, width: cell }}>
              {/* Absolute, so a month name can overhang the next column without widening this one. */}
              <View className="h-3">
                {showMonth ? (
                  <Text className="absolute left-0 top-0 text-caption2 text-muted" style={{ width: 40 }} numberOfLines={1}>
                    {month.format(first)}
                  </Text>
                ) : null}
              </View>
              {Array.from({ length: 7 }, (_, d) => {
                const t = addDays(first, d).getTime();
                const v = days.get(t) ?? 0;
                const level = v ? Math.ceil((v / max) * 3) : 0;
                return (
                  <View
                    key={t}
                    className={`rounded-sm ${t > today ? 'opacity-0' : levels[level]}`}
                    style={{ width: cell, height: cell }}
                  />
                );
              })}
            </Animated.View>
          );
        })}
      </View>
    </View>
  );
}
