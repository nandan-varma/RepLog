import { Pressable } from 'react-native';

import { Icon } from './icon';

type IconProps = Parameters<typeof Icon>[0];

/** A tappable icon for navigation headers. */
export function HeaderButton({ label, onPress, ...icon }: IconProps & { label: string; onPress: () => void }) {
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label} hitSlop={8} onPress={onPress} className="p-1.5">
      <Icon size={22} {...icon} />
    </Pressable>
  );
}