import { Button, Chip, Spinner } from 'heroui-native';
import { type ComponentRef, useRef, useState } from 'react';
import { KeyboardAvoidingView, ScrollView, Text, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Icon } from '@/components/icon';
import { useSettings } from '@/hooks/use-settings';
import { askCoach } from '@/lib/api';
import { useCatalog } from '@/lib/catalog';
import { buildCoachContext } from '@/lib/coach-context';

interface Message {
  role: 'user' | 'coach' | 'error';
  text: string;
}

const SUGGESTIONS = ['How was my last week?', 'How do I break a bench plateau?', 'What should I train today?'];

export default function CoachScreen() {
  const [messages, setMessages] = useState<Message[]>([]);
  const [draft, setDraft] = useState('');
  const [busy, setBusy] = useState(false);
  const scroll = useRef<ComponentRef<typeof ScrollView>>(null);
  const { get } = useCatalog();
  const { unit } = useSettings();
  const insets = useSafeAreaInsets();

  const send = async (text: string) => {
    const message = text.trim();
    if (!message || busy) return;
    setDraft('');
    setBusy(true);
    setMessages((m) => [...m, { role: 'user', text: message }]);
    try {
      const context = await buildCoachContext((id) => get(id).name, unit);
      const reply = await askCoach(message, context);
      setMessages((m) => [...m, { role: 'coach', text: reply }]);
    } catch (error) {
      setMessages((m) => [...m, { role: 'error', text: (error as Error).message }]);
    } finally {
      setBusy(false);
    }
  };

  return (
    <KeyboardAvoidingView behavior={process.env.EXPO_OS === 'ios' ? 'padding' : undefined} className="flex-1">
      <ScrollView
        ref={scroll}
        contentInsetAdjustmentBehavior="automatic"
        keyboardDismissMode="interactive"
        onContentSizeChange={() => scroll.current?.scrollToEnd({ animated: true })}
        contentContainerClassName="grow gap-3 p-4"
      >
        {messages.length === 0 ? (
          <View className="flex-1 justify-center gap-4 py-10">
            <View className="items-center gap-2">
              <Icon ios="sparkles" android="auto_awesome" size={36} />
              <Text className="text-center text-base text-muted">
                Ask about your training. The coach sees a summary of your recent workouts, nothing else.
              </Text>
            </View>
            <View className="flex-row flex-wrap justify-center gap-2">
              {SUGGESTIONS.map((s) => (
                <Chip key={s} variant="secondary" color="default" onPress={() => send(s)}>
                  <Chip.Label>{s}</Chip.Label>
                </Chip>
              ))}
            </View>
          </View>
        ) : (
          messages.map((m, i) => (
            <View
              key={i}
              className={`max-w-[85%] rounded-2xl px-4 py-3 ${
                m.role === 'user' ? 'self-end bg-accent' : m.role === 'error' ? 'self-start bg-danger/15' : 'self-start bg-surface'
              }`}
            >
              <Text
                selectable
                className={`text-base leading-6 ${
                  m.role === 'user' ? 'text-accent-foreground' : m.role === 'error' ? 'text-danger' : 'text-foreground'
                }`}
              >
                {m.text}
              </Text>
            </View>
          ))
        )}
        {busy ? <Spinner className="self-start" /> : null}
      </ScrollView>

      <View className="flex-row items-end gap-2 px-4 pt-2" style={{ paddingBottom: insets.bottom + 56 }}>
        <TextInput
          value={draft}
          onChangeText={setDraft}
          placeholder="Ask the coach"
          multiline
          className="max-h-32 flex-1 rounded-2xl bg-surface px-4 py-3 text-base text-foreground"
          placeholderTextColorClassName="accent-muted"
        />
        <Button isIconOnly isDisabled={!draft.trim() || busy} onPress={() => send(draft)} accessibilityLabel="Send">
          <Icon ios="arrow.up" android="arrow_upward" color="white" />
        </Button>
      </View>
    </KeyboardAvoidingView>
  );
}