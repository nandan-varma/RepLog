import { useChat } from '@ai-sdk/react';
import { DefaultChatTransport, lastAssistantMessageIsCompleteWithToolCalls, type UIMessage } from 'ai';
import { eq } from 'drizzle-orm';
import { fetch as expoFetch } from 'expo/fetch';
import { Stack, useLocalSearchParams } from 'expo-router';
import { Spinner } from 'heroui-native';
import { type ComponentRef, useEffect, useRef, useState } from 'react';
import { Keyboard, KeyboardAvoidingView, Pressable, ScrollView, Text, TextInput, View } from 'react-native';
import Animated from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import type { AgentToolName } from 'replog-shared';

import { Glyph, type GlyphName } from '@/components/glyph';
import { Tap } from '@/components/ui';
import { db } from '@/db';
import { kv } from '@/db/schema';
import { runTool, TOOL_LABELS, WRITE_TOOLS } from '@/lib/agent';
import { useCatalog } from '@/lib/catalog';
import { haptic } from '@/lib/haptics';
import { enter, enterAt } from '@/lib/motion';
import { getSettings } from '@/lib/settings';

const API_URL = process.env.EXPO_PUBLIC_API_URL;

const SUGGESTIONS: { glyph: GlyphName; text: string }[] = [
  { glyph: 'book', text: 'Build me a 3-day plan for my goal' },
  { glyph: 'chart', text: 'How is my training going?' },
  { glyph: 'dumbbell', text: 'Log bench press 3×8 at 60' },
  { glyph: 'target', text: 'Which muscles am I neglecting?' },
];

async function loadChat(): Promise<UIMessage[]> {
  const [row] = await db.select().from(kv).where(eq(kv.key, 'coach'));
  return row ? (JSON.parse(row.value) as UIMessage[]) : [];
}

async function saveChat(messages: UIMessage[]) {
  const value = JSON.stringify(messages.slice(-60));
  await db.insert(kv).values({ key: 'coach', value }).onConflictDoUpdate({ target: kv.key, set: { value } });
}

async function context() {
  const s = await getSettings();
  return [
    `Today is ${new Date().toDateString()}.`,
    s.name ? `The user's name is ${s.name}.` : '',
    `Weights are in ${s.unit}. Default rest is ${s.restSeconds}s. Goal: ${s.goal}.`,
  ].join(' ');
}

export default function CoachScreen() {
  const [initial, setInitial] = useState<UIMessage[]>();
  useEffect(() => {
    loadChat().then(setInitial);
  }, []);
  if (!initial) return null;
  return <Chat initial={initial} />;
}

function Chat({ initial }: { initial: UIMessage[] }) {
  const catalog = useCatalog();
  const insets = useSafeAreaInsets();
  const { prompt } = useLocalSearchParams<{ prompt?: string }>();
  const [draft, setDraft] = useState('');
  const [keyboard, setKeyboard] = useState(false);
  const scroll = useRef<ComponentRef<typeof ScrollView>>(null);
  const sentPrompt = useRef<string | undefined>(undefined);

  const { messages, sendMessage, addToolOutput, status, stop, setMessages, error, clearError } = useChat({
    messages: initial,
    transport: new DefaultChatTransport({
      api: `${API_URL}/api/chat`,
      fetch: expoFetch as unknown as typeof globalThis.fetch,
      prepareSendMessagesRequest: async ({ messages: m }) => ({ body: { messages: m, context: await context() } }),
    }),
    sendAutomaticallyWhen: lastAssistantMessageIsCompleteWithToolCalls,
    async onToolCall({ toolCall }) {
      if (toolCall.dynamic) return;
      try {
        const output = await runTool(toolCall.toolName, toolCall.input, catalog);
        if (WRITE_TOOLS.has(toolCall.toolName as AgentToolName)) haptic.success();
        addToolOutput({ tool: toolCall.toolName, toolCallId: toolCall.toolCallId, output });
      } catch (e) {
        addToolOutput({ state: 'output-error', tool: toolCall.toolName, toolCallId: toolCall.toolCallId, errorText: (e as Error).message });
      }
    },
    onFinish: ({ messages: m }) => saveChat(m),
  });

  const busy = status === 'submitted' || status === 'streaming';

  const send = (text: string) => {
    const t = text.trim();
    if (!t || busy) return;
    haptic.light();
    clearError();
    setDraft('');
    sendMessage({ text: t });
  };

  useEffect(() => {
    if (!prompt || sentPrompt.current === prompt) return;
    sentPrompt.current = prompt;
    send(prompt);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- send once per prompt
  }, [prompt]);

  useEffect(() => {
    const show = Keyboard.addListener('keyboardWillShow', () => setKeyboard(true));
    const hide = Keyboard.addListener('keyboardWillHide', () => setKeyboard(false));
    return () => {
      show.remove();
      hide.remove();
    };
  }, []);

  return (
    <KeyboardAvoidingView behavior={process.env.EXPO_OS === 'ios' ? 'padding' : undefined} className="flex-1">
      <Stack.Toolbar placement="right">
        <Stack.Toolbar.Button
          icon="square.and.pencil"
          accessibilityLabel="New conversation"
          disabled={!messages.length}
          onPress={() => {
            setMessages([]);
            saveChat([]);
          }}
        />
      </Stack.Toolbar>
      <ScrollView
        ref={scroll}
        contentInsetAdjustmentBehavior="automatic"
        showsVerticalScrollIndicator={false}
        keyboardDismissMode="interactive"
        onContentSizeChange={() => scroll.current?.scrollToEnd({ animated: true })}
        contentContainerClassName="grow gap-3 px-4 pb-4 pt-2"
      >
        {messages.length === 0 ? (
          <Animated.View entering={enter} className="flex-1 justify-center gap-6 py-6">
            <View className="items-center gap-3">
              <View className="h-16 w-16 items-center justify-center rounded-[22px] bg-accent">
                <Glyph name="sparkles" size={30} tone="accent-foreground" bounce />
              </View>
              <Text className="text-center text-2xl font-bold text-foreground">Your coach</Text>
              <Text className="text-center text-base leading-6 text-muted">
                Ask anything, or tell it what to do: plan, log, edit, analyse. It only sees what it looks up.
              </Text>
            </View>
            <View className="gap-2">
              {SUGGESTIONS.map((s, i) => (
                <Animated.View key={s.text} entering={enterAt(i + 1)}>
                  <Tap onPress={() => send(s.text)} className="flex-row items-center gap-3 rounded-2xl bg-surface p-3.5">
                    <Glyph name={s.glyph} size={18} tone="accent" />
                    <Text className="min-w-0 flex-1 text-base text-foreground">{s.text}</Text>
                  </Tap>
                </Animated.View>
              ))}
            </View>
          </Animated.View>
        ) : (
          messages.map((m) => <Message key={m.id} message={m} />)
        )}
        {status === 'submitted' ? <Spinner size="sm" className="self-start" /> : null}
        {error ? (
          <Pressable onPress={clearError} className="rounded-2xl bg-danger/12 p-3">
            <Text className="text-sm text-danger">{error.message}</Text>
          </Pressable>
        ) : null}
      </ScrollView>

      <View className="flex-row items-end gap-2 px-4 pt-2" style={{ paddingBottom: keyboard ? 8 : insets.bottom + 64 }}>
        <TextInput
          value={draft}
          onChangeText={setDraft}
          placeholder="Ask or tell your coach…"
          multiline
          className="max-h-32 min-h-11 flex-1 rounded-[22px] bg-surface px-4 py-3 text-base text-foreground"
          placeholderTextColorClassName="accent-muted"
        />
        <Tap
          label={busy ? 'Stop' : 'Send'}
          onPress={() => (busy ? stop() : send(draft))}
          disabled={!busy && !draft.trim()}
          className={`h-11 w-11 items-center justify-center rounded-full ${busy || draft.trim() ? 'bg-accent' : 'bg-default'}`}
        >
          <Glyph name={busy ? 'stop' : 'send'} size={16} weight="bold" tone={busy || draft.trim() ? 'accent-foreground' : 'muted'} />
        </Tap>
      </View>
    </KeyboardAvoidingView>
  );
}

function Message({ message }: { message: UIMessage }) {
  const mine = message.role === 'user';
  return (
    <Animated.View entering={enter} className={`gap-1.5 ${mine ? 'items-end' : 'items-start'}`}>
      {message.parts.map((part, i) => {
        if (part.type === 'text' && part.text.trim()) {
          return (
            <View key={i} className={`max-w-[88%] rounded-[22px] px-4 py-2.5 ${mine ? 'rounded-br-md bg-accent' : 'rounded-bl-md bg-surface'}`}>
              <Text selectable className={`text-base leading-6 ${mine ? 'text-accent-foreground' : 'text-foreground'}`}>
                {part.text.trim()}
              </Text>
            </View>
          );
        }
        if (part.type.startsWith('tool-') && 'state' in part) {
          const name = part.type.slice(5) as AgentToolName;
          const write = WRITE_TOOLS.has(name);
          const failed = part.state === 'output-error';
          const done = part.state === 'output-available';
          return (
            <View key={i} className={`flex-row items-center gap-1.5 rounded-full px-3 py-1.5 ${write ? (failed ? 'bg-danger/12' : 'bg-accent/12') : ''}`}>
              {done || failed ? (
                <Glyph name={failed ? 'close' : write ? 'check' : 'search'} size={11} tone={failed ? 'danger' : write ? 'accent' : 'muted'} weight="bold" />
              ) : (
                <Spinner size="sm" />
              )}
              <Text className={`text-xs font-semibold ${failed ? 'text-danger' : write ? 'text-accent' : 'text-muted'}`}>
                {TOOL_LABELS[name] ?? name}
              </Text>
            </View>
          );
        }
        return null;
      })}
    </Animated.View>
  );
}