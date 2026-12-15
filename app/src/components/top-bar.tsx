import { type Href, Link } from 'expo-router';
import { LinearGradient } from 'expo-linear-gradient';
import { useThemeColor } from 'heroui-native';
import type { ReactNode } from 'react';
import { View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Glass } from './glass';
import { Glyph, type GlyphName } from './glyph';
import { Tap } from './ui';

/**
 * Tab screens have no title (the tab bar names them). This one slim row carries what's useful instead:
 * context on the left, round actions on the right.
 */
export function TopBar({ children, actions }: { children?: ReactNode; actions?: ReactNode }) {
  return (
    <View className="min-h-11 flex-row items-center gap-3">
      <View className="min-w-0 flex-1">{children}</View>
      {actions ? <View className="flex-row items-center gap-2">{actions}</View> : null}
    </View>
  );
}

type IconButtonProps = { glyph: GlyphName; label: string; tone?: 'foreground' | 'accent' } & ({ href: Href; onPress?: never } | { onPress: () => void; href?: never });

/** Round action button. With `href` it navigates with iOS's zoom transition, so the screen grows out of the button. */
export function IconButton({ glyph, label, onPress, href, tone = 'foreground' }: IconButtonProps) {
  const button = (
    <Tap label={label} onPress={onPress}>
      <Glass className="h-11 w-11 items-center justify-center rounded-full">
        <Glyph name={glyph} size={18} tone={tone} weight="semibold" />
      </Glass>
    </Tap>
  );
  if (!href) return button;
  return (
    <Link href={href} asChild>
      <Link.Trigger withAppleZoom>{button}</Link.Trigger>
    </Link>
  );
}

/** Content scrolls under the status bar; this fade keeps the clock legible without a header bar. */
export function TopFade() {
  const background = useThemeColor('background');
  const { top } = useSafeAreaInsets();
  return (
    <LinearGradient
      pointerEvents="none"
      colors={[background, `${background}00`]}
      locations={[0.6, 1]}
      style={{ position: 'absolute', top: 0, left: 0, right: 0, height: top + 16 }}
    />
  );
}