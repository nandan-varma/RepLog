import { useThemeColor } from 'heroui-native';
import { type ReactNode, useEffect } from 'react';
import { View } from 'react-native';
import Animated, { useAnimatedProps, useReducedMotion, useSharedValue, withDelay, withSpring } from 'react-native-reanimated';
import Svg, { Circle } from 'react-native-svg';

import { SPRING } from '@/lib/motion';

const AnimatedCircle = Animated.createAnimatedComponent(Circle);

/** A progress ring with content in the middle. It sweeps from empty on first show, then springs between values. */
export function Ring({ progress, size = 64, stroke = 7, children }: { progress: number; size?: number; stroke?: number; children?: ReactNode }) {
  const [accent, track] = useThemeColor(['accent', 'default']);
  const reduceMotion = useReducedMotion();
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const p = Math.min(1, Math.max(0, progress));
  const shown = useSharedValue(reduceMotion ? p : 0);

  useEffect(() => {
    // A short delay lets the screen's own entrance land before the ring fills.
    shown.set(reduceMotion ? p : withDelay(120, withSpring(p, SPRING)));
  }, [p, reduceMotion, shown]);

  const arc = useAnimatedProps(() => ({ strokeDashoffset: c * (1 - shown.get()), strokeOpacity: shown.get() > 0.001 ? 1 : 0 }));

  return (
    <View style={{ width: size, height: size }} className="items-center justify-center">
      <Svg width={size} height={size} style={{ position: 'absolute', transform: [{ rotate: '-90deg' }] }}>
        <Circle cx={size / 2} cy={size / 2} r={r} stroke={track} strokeWidth={stroke} fill="none" />
        <AnimatedCircle cx={size / 2} cy={size / 2} r={r} stroke={accent} strokeWidth={stroke} fill="none" strokeLinecap="round" strokeDasharray={c} animatedProps={arc} />
      </Svg>
      {children}
    </View>
  );
}
