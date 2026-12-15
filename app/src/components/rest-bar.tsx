import { Button, useThemeColor } from 'heroui-native';
import { useEffect } from 'react';
import { Text, View } from 'react-native';
import Animated, { Easing, FadeInDown, FadeOutDown, ReduceMotion, useAnimatedProps, useSharedValue, withTiming } from 'react-native-reanimated';
import Svg, { Circle } from 'react-native-svg';

import { adjustRest, setRest } from '@/db/actions';
import { useNow } from '@/hooks/use-now';
import { formatClock } from '@/lib/format';
import { haptic } from '@/lib/haptics';
import { SPRING } from '@/lib/motion';

import { Ticker } from './ticker';

const AnimatedCircle = Animated.createAnimatedComponent(Circle);
const R = 18;
const C = 2 * Math.PI * R;

/** Floating rest timer: a draining ring, the countdown and quick adjustments. */
export function RestBar({ workoutId, endsAt, total }: { workoutId: number; endsAt: Date; total: number }) {
  const now = useNow(250);
  const [accent, track] = useThemeColor(['accent', 'default']);
  const remainingMs = endsAt.getTime() - now;
  const finished = remainingMs <= 0;
  const progress = useSharedValue(Math.min(1, Math.max(0, remainingMs / (total * 1000))));

  useEffect(() => {
    const left = endsAt.getTime() - Date.now();
    progress.set(Math.min(1, Math.max(0, left / (total * 1000))));
    // The ring is a clock, not decoration: it must drain even with Reduce Motion on.
    progress.set(withTiming(0, { duration: Math.max(0, left), easing: Easing.linear, reduceMotion: ReduceMotion.Never }));
  }, [endsAt, total, progress]);

  useEffect(() => {
    if (!finished) return;
    haptic.success();
    setRest(workoutId, null);
  }, [finished, workoutId]);

  const ring = useAnimatedProps(() => ({ strokeDashoffset: C * (1 - progress.get()) }));

  if (finished) return null;

  return (
    <Animated.View
      entering={FadeInDown.springify().damping(SPRING.damping).stiffness(SPRING.stiffness)}
      exiting={FadeOutDown.duration(160)}
      pointerEvents="box-none"
      className="absolute inset-x-4 bottom-8"
    >
      <View className="flex-row items-center gap-3 rounded-full bg-overlay py-2 pl-2 pr-2 shadow-xl">
        <Svg width={44} height={44} viewBox="0 0 44 44" style={{ transform: [{ rotate: '-90deg' }] }}>
          <Circle cx={22} cy={22} r={R} stroke={track} strokeWidth={4} fill="none" />
          <AnimatedCircle cx={22} cy={22} r={R} stroke={accent} strokeWidth={4} fill="none" strokeLinecap="round" strokeDasharray={C} animatedProps={ring} />
        </Svg>
        <View className="min-w-0 flex-1">
          <Text className="text-caption2 font-semibold uppercase tracking-wide text-muted">Rest</Text>
          <Ticker value={formatClock(Math.ceil(remainingMs / 1000))} className="text-title2 font-bold text-foreground" />
        </View>
        <Button size="sm" variant="secondary" accessibilityLabel="15 seconds less" onPress={() => { haptic.tap(); adjustRest(workoutId, -15); }}>
          <Button.Label>−15</Button.Label>
        </Button>
        <Button size="sm" variant="secondary" accessibilityLabel="15 seconds more" onPress={() => { haptic.tap(); adjustRest(workoutId, 15); }}>
          <Button.Label>+15</Button.Label>
        </Button>
        <Button size="sm" onPress={() => { haptic.light(); setRest(workoutId, null); }}>
          <Button.Label>Skip</Button.Label>
        </Button>
      </View>
    </Animated.View>
  );
}