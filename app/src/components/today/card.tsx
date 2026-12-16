import type { ReactNode } from 'react';
import { Text, View } from 'react-native';

import { Glyph, type GlyphName } from '@/components/glyph';
import { Tap } from '@/components/ui';

type CardProps = { children: ReactNode; className?: string } &
  ({ onPress: () => void; label: string } | { onPress?: never; label?: never });

export function Card({ children, onPress, className, label }: CardProps) {
  const cardClass = `rounded-3xl bg-surface p-4 ${className ?? ''}`;
  return onPress ? (
    <Tap onPress={onPress} label={label} className={cardClass}>{children}</Tap>
  ) : (
    <View className={cardClass}>{children}</View>
  );
}

/** A card's small label: glyph and words in the accent, quiet enough to let the number lead. */
export function Caption({ children, glyph }: { children: string; glyph: GlyphName }) {
  return (
    <View className="flex-row items-center gap-1.5">
      <Glyph name={glyph} size={12} tone="accent" weight="semibold" />
      <Text className="text-caption2 font-semibold uppercase tracking-wide text-accent">
        {children}
      </Text>
    </View>
  );
}
