import { type ComponentProps, type ReactNode } from 'react';
import { Pressable, Text } from 'react-native';

export function FilterChip({ label, selected, children, ...props }: Omit<ComponentProps<typeof Pressable>, 'children'> & {
  label: string;
  selected: boolean;
  children?: ReactNode;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ selected }}
      className={`min-h-11 flex-row items-center gap-2 rounded-full border px-3 py-1 ${selected ? 'border-accent bg-accent/12' : 'border-transparent bg-default'}`}
      {...props}
    >
      {children}
      <Text className={`text-subhead font-medium ${selected ? 'text-accent' : 'text-foreground'}`}>{label}</Text>
    </Pressable>
  );
}
