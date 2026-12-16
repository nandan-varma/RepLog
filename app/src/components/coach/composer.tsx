import { ScrollView, Text, TextInput, View } from 'react-native';
import Animated, { useReducedMotion } from 'react-native-reanimated';

import { Glass } from '@/components/glass';
import { Glyph } from '@/components/glyph';
import { Tap } from '@/components/ui';
import { enterAt } from '@/lib/motion';

/** The same inset, height and spacing as the native tab bar accessory. */
const PILL = { inset: 21.33, height: 46.67, gap: 7.67 };
const SUGGESTIONS = ['What should I train today?', 'How was my week?', 'Plan a 3-day split', 'Which muscles am I skipping?'];

interface ComposerProps {
  draft: string;
  onChangeDraft: (text: string) => void;
  showSuggestions: boolean;
  bottomInset: number;
  busy: boolean;
  onSend: () => void;
  onSuggestion: (text: string) => void;
  onStop: () => void;
}

export function Composer({ draft, onChangeDraft, showSuggestions, bottomInset, busy, onSend, onSuggestion, onStop }: ComposerProps) {
  const reduceMotion = useReducedMotion();
  const enabled = busy || !!draft.trim();

  return (
    <View style={{ marginBottom: bottomInset, paddingBottom: PILL.gap }} className="gap-2.5 pt-1">
      {showSuggestions ? (
        <ScrollView horizontal keyboardShouldPersistTaps="handled" showsHorizontalScrollIndicator={false} contentContainerClassName="gap-2 px-5">
          {SUGGESTIONS.map((suggestion, index) => (
            <Animated.View key={suggestion} entering={reduceMotion ? undefined : enterAt(index + 1)}>
              <Tap
                label={suggestion}
                onPress={() => onSuggestion(suggestion)}
                className="min-h-11 justify-center rounded-full border border-accent bg-accent/12 px-3.5 text-accent"
              >
                <Text className="text-subhead font-medium text-accent">{suggestion}</Text>
              </Tap>
            </Animated.View>
          ))}
        </ScrollView>
      ) : null}

      <Glass className="flex-row items-end rounded-3xl pl-4 pr-0.5" style={{ marginHorizontal: PILL.inset, minHeight: PILL.height }}>
        <TextInput
          value={draft}
          onChangeText={onChangeDraft}
          placeholder="Message your coach"
          multiline
          maxLength={4000}
          accessibilityLabel="Message"
          className="mb-1 min-w-0 flex-1 text-body text-foreground"
          style={{ paddingVertical: 8, maxHeight: 120 }}
          placeholderTextColorClassName="accent-muted"
        />
        <Tap
          label={busy ? 'Stop reply' : 'Send message'}
          onPress={busy ? onStop : onSend}
          disabled={!enabled}
          className="h-11 w-11 items-center justify-center"
        >
          <View
            className={`h-9 w-9 items-center justify-center rounded-full ${enabled ? 'border border-accent bg-accent/12 text-accent' : 'bg-default'}`}
          >
            <Glyph name={busy ? 'stop' : 'send'} size={15} weight="bold" tone={enabled ? 'accent' : 'muted'} />
          </View>
        </Tap>
      </Glass>
    </View>
  );
}