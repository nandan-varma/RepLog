import { PressableFeedback, Tabs } from 'heroui-native';
import type { ReactNode } from 'react';
import { ScrollView, type ScrollViewProps, Text, View } from 'react-native';
import Animated from 'react-native-reanimated';

import { Glass } from './glass';
import { Glyph, type GlyphName } from './glyph';
import { enter } from '@/lib/motion';

/** The standard scrolling screen: native large-title insets, no stray scroll bars. */
export function Screen({ children, contentContainerClassName, ...props }: ScrollViewProps & { contentContainerClassName?: string }) {
  return (
    <ScrollView
      contentInsetAdjustmentBehavior="automatic"
      showsVerticalScrollIndicator={false}
      keyboardDismissMode="interactive"
      keyboardShouldPersistTaps="handled"
      // Native insets already clear the tab bar; this is just breathing room after the last card.
      contentContainerClassName={`gap-6 px-4 pb-6 pt-2 ${contentContainerClassName ?? ''}`}
      {...props}
    >
      {children}
    </ScrollView>
  );
}

/** A titled block of a screen with an optional trailing action. */
export function Section({
  title,
  action,
  children,
  className,
}: {
  title?: string;
  action?: { label: string; onPress: () => void };
  children: ReactNode;
  className?: string;
}) {
  return (
    <View className={`gap-3 ${className ?? ''}`}>
      {title ? (
        <View className="flex-row items-baseline justify-between gap-3 px-1">
          <Text className="shrink text-title3 font-bold text-foreground" numberOfLines={1}>
            {title}
          </Text>
          {action ? (
            <Tap onPress={action.onPress} className="rounded-full px-1 py-0.5">
              <Text className="text-body font-medium text-accent">{action.label}</Text>
            </Tap>
          ) : null}
        </View>
      ) : null}
      {children}
    </View>
  );
}

/** A pressable with HeroUI's springy scale feedback. */
export function Tap({
  children,
  onPress,
  onLongPress,
  className,
  disabled,
  label,
}: {
  children: ReactNode;
  onPress?: () => void;
  onLongPress?: () => void;
  className?: string;
  disabled?: boolean;
  label?: string;
}) {
  return (
    <PressableFeedback
      onPress={onPress}
      onLongPress={onLongPress}
      isDisabled={disabled}
      // Only announce a button when it does something; display-only cards stay plain.
      accessibilityRole={onPress || onLongPress ? 'button' : undefined}
      accessibilityLabel={label}
      accessibilityState={disabled ? { disabled: true } : undefined}
      className={className}
    >
      {children}
    </PressableFeedback>
  );
}

/** The primary action inside a card: accent-bordered glass with an accent label. Not pressable itself, so it can sit inside a larger tap target. */
export function ActionPill({ glyph, label, disabled, size = 'md' }: { glyph?: GlyphName; label: string; disabled?: boolean; size?: 'md' | 'lg' }) {
  return (
    <Glass tone="accent" className={`${size === 'lg' ? 'h-13' : 'h-11'} flex-row items-center justify-center gap-2 rounded-full px-5 ${disabled ? 'opacity-40' : ''}`}>
      {glyph ? <Glyph name={glyph} size={13} tone="accent" /> : null}
      <Text className="text-body font-semibold text-accent">{label}</Text>
    </Glass>
  );
}

/** A standalone primary button in the same accent-bordered glass. Use this instead of a solid accent button. */
export function ActionButton({ onPress, ...pill }: Parameters<typeof ActionPill>[0] & { onPress: () => void }) {
  return (
    <Tap onPress={onPress} disabled={pill.disabled} label={pill.label} className="rounded-full">
      <ActionPill {...pill} />
    </Tap>
  );
}

/** The one stat component: a big accent number with a small caption; tabular digits so values don't jiggle as they tick. */
export function Stat({ label, value, unit, glyph, className }: { label: string; value: string; unit?: string; glyph?: GlyphName; className?: string }) {
  return (
    <View className={`min-w-0 gap-0.5 ${className ?? ''}`}>
      <View className="flex-row items-center gap-1">
        {glyph ? <Glyph name={glyph} size={12} tone="accent" weight="semibold" /> : null}
        <Text className="text-footnote font-semibold uppercase tracking-wide text-muted" numberOfLines={1}>
          {label}
        </Text>
      </View>
      {/* The unit rides small after the value, so labels stay one short word and never crowd the edge. */}
      <Text className="text-title2 font-bold text-accent" style={{ fontVariant: ['tabular-nums'] }} numberOfLines={1} adjustsFontSizeToFit>
        {value}
        {unit ? <Text className="text-subhead font-semibold text-muted"> {unit}</Text> : null}
      </Text>
    </View>
  );
}

export function Empty({ glyph, title, body, children }: { glyph: GlyphName; title: string; body?: string; children?: ReactNode }) {
  return (
    <Animated.View entering={enter} className="items-center gap-3 px-8 py-12">
      <View className="h-16 w-16 items-center justify-center rounded-full bg-accent/12">
        <Glyph name={glyph} size={28} tone="accent" />
      </View>
      <Text className="text-center text-body font-semibold text-foreground">{title}</Text>
      {body ? <Text className="text-center text-body leading-6 text-muted">{body}</Text> : null}
      {children}
    </Animated.View>
  );
}

/** Rounded square with a glyph, used to lead list rows. */
export function GlyphTile({ name, tone = 'accent' }: { name: GlyphName; tone?: 'accent' | 'muted' | 'danger' | 'success' }) {
  const bg = { accent: 'bg-accent/12', muted: 'bg-default', danger: 'bg-danger/12', success: 'bg-success/12' }[tone];
  return (
    <View className={`h-9 w-9 items-center justify-center rounded-xl ${bg}`}>
      <Glyph name={name} size={18} tone={tone === 'muted' ? 'foreground' : tone} />
    </View>
  );
}
/** A native-feeling segmented control. */
export function Segmented({ value, onChange, options }: { value: string; onChange: (v: string) => void; options: [string, string][] }) {
  return (
    <Tabs value={value} onValueChange={onChange}>
      <Tabs.List>
        <Tabs.Indicator />
        {options.map(([v, label]) => (
          <Tabs.Trigger key={v} value={v} className="flex-1">
            <Tabs.Label>{label}</Tabs.Label>
          </Tabs.Trigger>
        ))}
      </Tabs.List>
    </Tabs>
  );
}