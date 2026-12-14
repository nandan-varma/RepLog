import { Image as ExpoImage } from 'expo-image';
import { useEffect } from 'react';
import { View } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useSharedValue, withDelay, withRepeat, withSequence, withTiming } from 'react-native-reanimated';
import type { Exercise } from 'replog-shared';
import { withUniwind } from 'uniwind';

import { imageUrl } from '@/lib/catalog';

import { Glyph } from './glyph';

export const Image = withUniwind(ExpoImage);

/** Square exercise image, or a glyph for custom exercises. Fixed size, so rows never shift. */
export function ExerciseThumb({ exercise, size = 48 }: { exercise: Exercise; size?: number }) {
  const style = { width: size, height: size, borderRadius: size * 0.28 };
  if (!exercise.images[0]) {
    return (
      <View className="items-center justify-center bg-default" style={style}>
        <Glyph name="figure" size={size * 0.45} tone="muted" />
      </View>
    );
  }
  return (
    <Image
      source={imageUrl(exercise.images[0])}
      style={style}
      className="bg-default"
      contentFit="cover"
      transition={150}
      recyclingKey={exercise.id}
      cachePolicy="memory-disk"
    />
  );
}

/** The dataset's start and end photos, cross-fading on a loop to show the movement. */
export function ExerciseDemo({ exercise, height = 240 }: { exercise: Exercise; height?: number }) {
  const opacity = useSharedValue(0);
  const twoFrames = exercise.images.length > 1;
  useEffect(() => {
    if (!twoFrames) return;
    const fade = { duration: 450, easing: Easing.inOut(Easing.cubic) };
    opacity.set(withRepeat(withSequence(withDelay(700, withTiming(1, fade)), withDelay(700, withTiming(0, fade))), -1));
  }, [opacity, twoFrames]);
  const top = useAnimatedStyle(() => ({ opacity: opacity.get() }));
  if (!exercise.images.length) return null;
  return (
    <View className="overflow-hidden rounded-3xl bg-default" style={{ height }}>
      <Image source={imageUrl(exercise.images[0])} className="absolute inset-0" contentFit="cover" cachePolicy="memory-disk" />
      {twoFrames ? (
        <Animated.View style={[{ position: 'absolute', inset: 0 }, top]}>
          <Image source={imageUrl(exercise.images[1])} className="flex-1" contentFit="cover" cachePolicy="memory-disk" />
        </Animated.View>
      ) : null}
    </View>
  );
}