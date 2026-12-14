import { type SFSymbol, SymbolView } from 'expo-symbols';
import { useThemeColor } from 'heroui-native';
import type { ComponentProps } from 'react';

type AndroidSymbol = Extract<ComponentProps<typeof SymbolView>['name'], { android?: unknown }>['android'];

interface IconProps {
  /** SF Symbol (iOS) */
  ios: SFSymbol;
  /** Material Symbol (Android, web) */
  android: AndroidSymbol;
  size?: number;
  color?: string;
}

export function Icon({ ios, android, size = 20, color }: IconProps) {
  const foreground = useThemeColor('foreground');
  return <SymbolView name={{ ios, android, web: android }} size={size} tintColor={color ?? foreground} />;
}