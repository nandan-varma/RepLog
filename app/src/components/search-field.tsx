import { Pressable, TextInput, View } from 'react-native';

import { Glyph } from './glyph';

export function SearchField({ value, onChangeText }: { value: string; onChangeText: (value: string) => void }) {
  return (
    <View className="min-h-11 min-w-0 flex-1 flex-row items-center gap-2 rounded-full bg-surface pl-4 pr-1">
      <Glyph name="search" size={15} tone="muted" />
      <TextInput
        value={value}
        onChangeText={onChangeText}
        placeholder="Search exercises"
        returnKeyType="search"
        autoCorrect={false}
        accessibilityLabel="Search exercises"
        className="min-h-11 min-w-0 flex-1 py-0 text-callout text-foreground"
        placeholderTextColorClassName="accent-muted"
      />
      {value ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Clear search"
          className="h-11 w-11 items-center justify-center rounded-full active:bg-default"
          onPress={() => onChangeText('')}
        >
          <Glyph name="close" size={13} tone="muted" weight="bold" />
        </Pressable>
      ) : null}
    </View>
  );
}
