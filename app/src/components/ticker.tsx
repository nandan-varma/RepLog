import { Text, View, type StyleProp, type TextStyle } from 'react-native';
import Animated, {
  type EntryAnimationsValues,
  LayoutAnimationConfig,
  withSpring,
  withTiming,
} from 'react-native-reanimated';

/** A slight overshoot: the digit lands with a small bounce, then settles. */
const LAND = { damping: 15, stiffness: 260, mass: 0.7 };

function rollIn(values: EntryAnimationsValues) {
  'worklet';
  return {
    initialValues: { opacity: 0, transform: [{ translateY: values.targetHeight * 0.75 }] },
    animations: { opacity: withTiming(1, { duration: 120 }), transform: [{ translateY: withSpring(0, LAND) }] },
  };
}


interface TickerProps {
  value: string;
  className?: string;
  style?: StyleProp<TextStyle>;
}

/**
 * A clock or counter whose changed characters roll up from below. The old character simply goes: exiting
 * views are re-parented by Reanimated and would escape the clipped slot. Each character keeps its own clipped
 * slot (keyed from the right, so 9:59 → 10:00 doesn't shuffle) and digits are tabular, so nothing shifts.
 * VoiceOver reads the whole value once.
 */
export function Ticker({ value, className, style }: TickerProps) {
  const chars = value.split('');
  return (
    <LayoutAnimationConfig skipEntering>
      <View className="flex-row" accessible accessibilityRole="text" accessibilityLabel={value}>
        {chars.map((ch, i) => (
          <View key={chars.length - i} className="overflow-hidden">
            {/* An invisible copy holds the slot's size while the animated copies overlap inside it. */}
            <Text className={className} style={[{ fontVariant: ['tabular-nums'], opacity: 0 }, style]}>
              {ch}
            </Text>
            <Animated.Text
              key={ch}
              entering={rollIn}
              className={`absolute inset-0 ${className ?? ''}`}
              style={[{ fontVariant: ['tabular-nums'] }, style]}
            >
              {ch}
            </Animated.Text>
          </View>
        ))}
      </View>
    </LayoutAnimationConfig>
  );
}