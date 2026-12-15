import { Skeleton } from 'heroui-native';
import { type ReactNode, useEffect, useState } from 'react';
import { type DimensionValue, View, type ViewStyle } from 'react-native';
import { useReducedMotion } from 'react-native-reanimated';

import { Screen } from './ui';

/** Local queries usually answer in a few ms; a skeleton that flashes for one frame is worse than none. */
const DELAY = 150;

/** True once the calling component has been mounted for `ms`. Mount it only while loading. */
export function useDelayed(ms = DELAY) {
  const [elapsed, setElapsed] = useState(false);
  useEffect(() => {
    const timer = setTimeout(() => setElapsed(true), ms);
    return () => clearTimeout(timer);
  }, [ms]);
  return elapsed;
}

/** Renders `children` only if the loading branch lasts longer than the delay. Use as the loading return of a screen. */
export function Pending({ children }: { children: ReactNode }) {
  return useDelayed() ? children : null;
}

/** Line heights of the app's type scale (global.css), so a text line's skeleton takes the same space as real text. */
const LEADING = { title1: 34, title2: 28, title3: 25, body: 22, subhead: 20, footnote: 18, caption2: 13 } as const;

/**
 * One loading bone: HeroUI's calm pulse (opacity only, no gradient sweep), a static block under Reduce Motion.
 * Give it the real element's size and radius.
 */
export function Bone({ className = 'rounded-lg', style }: { className?: string; style?: ViewStyle }) {
  const reduced = useReducedMotion();
  return <Skeleton variant={reduced ? 'none' : 'pulse'} className={className} style={style} />;
}

/** A line of text in the given type-scale style: reserves the full line height, draws a slimmer bar inside it. */
export function Line({ size = 'body', width = '100%' }: { size?: keyof typeof LEADING; width?: DimensionValue }) {
  const leading = LEADING[size];
  return (
    <View style={{ height: leading, width, justifyContent: 'center' }}>
      <Bone className="rounded-md" style={{ height: Math.round(leading * 0.62) }} />
    </View>
  );
}

/** The standard rounded card, for skeleton content to sit in. */
export function Panel({ className = '', children }: { className?: string; children?: ReactNode }) {
  return <View className={`rounded-3xl bg-surface ${className}`}>{children}</View>;
}

/** A stat tile as drawn by `Stat`: caption line over a title2 number. */
export function StatBone({ className = '' }: { className?: string }) {
  return (
    <View className={`min-w-0 gap-0.5 ${className}`}>
      <Line size="footnote" width="55%" />
      <Line size="title2" width="70%" />
    </View>
  );
}

/** A history row as drawn by `WorkoutCard`: date tile, name line, numbers line. */
export function WorkoutRowBone() {
  return (
    <Panel className="flex-row gap-3 p-3">
      <Bone className="h-14 w-12 rounded-2xl" />
      <View className="flex-1 justify-center">
        <Line size="body" width="55%" />
        <Line size="footnote" width="80%" />
      </View>
    </Panel>
  );
}

/**
 * A screen-sized skeleton: same scroll container, insets and padding as `Screen`, so nothing moves when the
 * content arrives. Appears only after the delay and is announced as "Loading". `className` styles the wrapper
 * around `children` (gap and any padding tweak to line up with the real screen).
 */
export function SkeletonScreen({ children, className = 'gap-6' }: { children: ReactNode; className?: string }) {
  return (
    <Pending>
      <Screen scrollEnabled={false} accessible accessibilityRole="progressbar" accessibilityLabel="Loading">
        <View className={className}>{children}</View>
      </Screen>
    </Pending>
  );
}
