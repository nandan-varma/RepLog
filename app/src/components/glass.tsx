import { BlurView } from 'expo-blur';
import type { ReactNode } from 'react';
import { type StyleProp, View, type ViewStyle } from 'react-native';

/**
 * The system chrome material, the same frosted look as the native tab bar and its accessory, so custom
 * controls sitting beside them (composer, round buttons) read as one family. Android gets the solid surface.
 */
export function Glass({
  children,
  className,
  style,
  tone = 'default',
}: {
  children?: ReactNode;
  className?: string;
  style?: StyleProp<ViewStyle>;
  /** `accent` swaps the hairline for an accent border: the call to action without a slab of colour. */
  tone?: 'default' | 'accent';
}) {
  return (
    <View className={`overflow-hidden border ${tone === 'accent' ? 'border-accent/70' : 'border-border/50'} ${process.env.EXPO_OS === 'ios' ? '' : 'bg-surface'} ${className ?? ''}`} style={[{ borderCurve: 'continuous' }, style]}>
      {process.env.EXPO_OS === 'ios' ? (
        <>
          <BlurView tint="systemChromeMaterial" intensity={100} style={{ position: 'absolute', inset: 0 }} />
          {/* Lifts the material to the native bars' brightness (measured against the tab bar accessory). */}
          <View className="absolute inset-0 bg-foreground/[0.06]" />
        </>
      ) : null}
      {children}
    </View>
  );
}