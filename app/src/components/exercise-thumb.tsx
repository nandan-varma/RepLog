import { useThemeColor } from 'heroui-native';
import { memo, useEffect } from 'react';
import { View } from 'react-native';
import Animated, { Easing, type SharedValue, useAnimatedStyle, useReducedMotion, useSharedValue, withDelay, withRepeat, withSequence, withTiming } from 'react-native-reanimated';
import Svg, { Path } from 'react-native-svg';
import type { Exercise } from 'replog-shared';

import { Glyph } from './glyph';

interface ArtShape {
  w: number;
  h: number;
  d: string;
  /** 1 when the path needs the even-odd fill rule. */
  eo?: number;
  /** Extra same-colour stroke (viewBox units) that evens out line weight between the frames of one exercise. */
  s?: number;
}
// Metro bundles this module, but only evaluates it when a rendered exercise needs art.
let art: Record<string, ArtShape> | undefined;
function getArt(): Record<string, ArtShape> {
  return (art ??= require('../data/exercise-art.json'));
}

/**
 * Demo tempo in ms: hold the start pose, move to the end (the lift), pause there, then return (the lower) and loop.
 * Reps are slower up than down on purpose; this is a demonstration, not a rep counter.
 */
export const TEMPO = { hold: 600, up: 2000, pause: 400, down: 1000 } as const;

/** Frame keys that resolve to bundled art, start to end. Unknown keys are dropped, so stale data degrades to the glyph. */
const framesOf = (exercise: Exercise) => exercise.art?.frames.filter((key) => key in getArt()) ?? [];

/** One line-art frame, drawn in a single colour. Sized by its box, so rows never shift. */
const ArtFrame = memo(function ArtFrame({ frame, color, width, height, boost = 0 }: { frame: string; color: string; width: number | string; height: number | string; boost?: number }) {
  const shape = getArt()[frame];
  const stroke = (shape.s ?? 0) + boost;
  return (
    <Svg width={width} height={height} viewBox={`0 0 ${shape.w} ${shape.h}`} pointerEvents="none">
      <Path d={shape.d} fill={color} fillRule={shape.eo ? 'evenodd' : 'nonzero'} stroke={stroke ? color : undefined} strokeWidth={stroke || undefined} strokeLinejoin="round" />
    </Svg>
  );
});

/** Square exercise illustration (its first frame), or a glyph when there is no art. Fixed size, so rows never shift. */
export const ExerciseThumb = memo(function ExerciseThumb({ exercise, size = 48 }: { exercise: Exercise; size?: number }) {
  const color = useThemeColor('foreground');
  const style = { width: size, height: size, borderRadius: size * 0.28 };
  const [first] = framesOf(exercise);
  if (!first) {
    return (
      <View className="items-center justify-center bg-default" style={style}>
        <Glyph name="figure" size={size * 0.45} tone="muted" />
      </View>
    );
  }
  const inner = Math.round(size * 0.8);
  // The art's own line weight, no extra ink: in a dense list heavier strokes read as blobs.
  return (
    <View className="items-center justify-center bg-default" style={style}>
      <ArtFrame frame={first} color={color} width={inner} height={inner} />
    </View>
  );
});

/** Crossfade weight of frame `index` at progress `p` (0 = first frame, n - 1 = last). */
function Layer({ frame, index, progress, color }: { frame: string; index: number; progress: SharedValue<number>; color: string }) {
  const style = useAnimatedStyle(() => ({ opacity: Math.max(0, 1 - Math.abs(progress.get() - index)) }));
  return (
    <Animated.View style={[{ position: 'absolute', top: 0, right: 0, bottom: 0, left: 0 }, style]}>
      <ArtFrame frame={frame} color={color} width="100%" height="100%" />
    </Animated.View>
  );
}

/** The exercise's frames, crossfading through the movement on a loop (TEMPO). Static with Reduce Motion or a single still. */
export function ExerciseDemo({ exercise, height = 240 }: { exercise: Exercise; height?: number }) {
  const color = useThemeColor('foreground');
  const reduceMotion = useReducedMotion();
  const frames = framesOf(exercise);
  const last = frames.length - 1;
  const progress = useSharedValue(0);
  const animate = last > 0 && !reduceMotion;
  useEffect(() => {
    if (!animate) {
      progress.set(0);
      return;
    }
    const ease = Easing.inOut(Easing.sin);
    progress.set(
      withRepeat(
        withSequence(
          withDelay(TEMPO.hold, withTiming(last, { duration: TEMPO.up, easing: ease })),
          withDelay(TEMPO.pause, withTiming(0, { duration: TEMPO.down, easing: ease })),
        ),
        -1,
      ),
    );
  }, [animate, last, progress]);
  if (!frames.length) return null;
  return (
    <View className="overflow-hidden rounded-3xl bg-default p-5" style={{ height }}>
      <View style={{ flex: 1 }}>
        {frames.map((frame, i) => (
          <Layer key={frame} frame={frame} index={i} progress={progress} color={color} />
        ))}
      </View>
    </View>
  );
}
