import { useChat } from '@ai-sdk/react';
import { DefaultChatTransport, lastAssistantMessageIsCompleteWithToolCalls, type UIMessage } from 'ai';
import { fetch as expoFetch } from 'expo/fetch';
import { useLocalSearchParams } from 'expo-router';
import { type ComponentRef, useEffect, useRef, useState } from 'react';
import { Alert, Pressable, ScrollView, Text, TextInput, View } from 'react-native';
import { KeyboardAvoidingView } from 'react-native-keyboard-controller';
import Animated, { FadeIn, FadeOut } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { type AgentToolName, agentTools } from 'replog-shared';

import { Glass } from '@/components/glass';
import { Glyph } from '@/components/glyph';
import { Markdown } from '@/components/markdown';
import { Line, SkeletonScreen } from '@/components/skeleton';
import { IconButton, TopBar, TopFade } from '@/components/top-bar';
import { Tap } from '@/components/ui';
import { useLive } from '@/db/live';
import { runTool, TOOL_LABELS, WRITE_TOOLS } from '@/lib/agent';
import { useCatalog } from '@/lib/catalog';
import { ensureCoachNotice } from '@/lib/coach-notice';
import { getChat, listChats, newChatId, saveChat } from '@/lib/chats';
import { haptic } from '@/lib/haptics';
import { enter, enterAt } from '@/lib/motion';
import { getSettings } from '@/lib/settings';

const API_URL = process.env.EXPO_PUBLIC_API_URL;

/** iOS 26 tab bar accessory metrics, so the composer is the third matching pill in the stack. */
const PILL = { inset: 21.33, height: 46.67, gap: 7.67 };

/** Recent window sent to the server: bounded by count and size, never splitting a message (a tool call and its result live in one message). */
const MAX_SENT_MESSAGES = 30;
const MAX_SENT_BYTES = 96 * 1024;

function boundHistory(all: UIMessage[]): UIMessage[] {
  // Tools that no longer exist (older chats) would be rejected by the server.
  const known = all
    .map((m) => ({ ...m, parts: m.parts.filter((p) => !p.type.startsWith('tool-') || p.type.slice(5) in agentTools) }))
    .filter((m) => m.parts.length > 0);
  const kept: UIMessage[] = [];
  let bytes = 0;
  for (let i = known.length - 1; i >= 0 && kept.length < MAX_SENT_MESSAGES; i--) {
    bytes += JSON.stringify(known[i]).length;
    if (kept.length > 0 && bytes > MAX_SENT_BYTES) break; // the latest message is always sent
    kept.unshift(known[i]);
  }
  while (kept.length > 1 && kept[0].role !== 'user') kept.shift();
  return kept;
}

/** The server answers with { error } and a friendly sentence; the transport surfaces that body as the message. */
function errorText(e: Error): string {
  try {
    const { error } = JSON.parse(e.message) as { error?: unknown };
    if (typeof error === 'string' && error) return error;
  } catch {
    // not a server error body
  }
  return 'Could not reach the coach. Check your connection and try again.';
}

/** Short, tappable starters; each is something the coach can act on with its tools. */
const SUGGESTIONS = ['What should I train today?', 'How was my week?', 'Plan a 3-day split', 'Which muscles am I skipping?'];

async function context() {
  const s = await getSettings();
  return [
    `Today is ${new Date().toDateString()}.`,
    s.name ? `The user's name is ${s.name}.` : '',
    `Weights are in ${s.unit}. Default rest is ${s.restSeconds}s. Goal: ${s.goal}. Weekly goal: ${s.weeklyGoal} workouts.`,
  ].join(' ');
}

export default function CoachScreen() {
  const params = useLocalSearchParams<{ prompt?: string; chat?: string }>();
  const [chatId, setChatId] = useState<string>();
  const [initial, setInitial] = useState<UIMessage[]>();

  // Open the chat asked for, else pick up the latest conversation, else start fresh.
  useEffect(() => {
    let live = true;
    (async () => {
      const chat = params.chat ? await getChat(params.chat) : params.prompt ? null : (await listChats())[0];
      if (!live) return;
      setChatId(chat?.id ?? newChatId());
      setInitial(chat?.messages ?? []);
    })();
    return () => {
      live = false;
    };
  }, [params.chat, params.prompt]);

  if (!chatId || !initial) return <CoachSkeleton />;
  return (
    <Conversation
      key={chatId}
      id={chatId}
      initial={initial}
      prompt={params.prompt}
      onNew={() => {
        setInitial([]);
        setChatId(newChatId());
      }}
    />
  );
}

/** Opening the latest conversation is one local read; if it is slow, hint at a reply rather than a blank page. */
function CoachSkeleton() {
  return (
    <SkeletonScreen className="gap-3">
      <View className="min-h-11 justify-center" />
      <Line size="body" width="85%" />
      <Line size="body" width="70%" />
      <Line size="body" width="40%" />
    </SkeletonScreen>
  );
}

function Conversation({ id, initial, prompt, onNew }: { id: string; initial: UIMessage[]; prompt?: string; onNew: () => void }) {
  const catalog = useCatalog();
  const insets = useSafeAreaInsets();
  const [draft, setDraft] = useState(prompt ?? '');
  const [viewport, setViewport] = useState(0);
  const scroll = useRef<ComponentRef<typeof ScrollView>>(null);
  const shownPrompt = useRef<string | undefined>(prompt);
  const chats = useLive(listChats, []);

  const { messages, sendMessage, addToolOutput, status, stop, error, clearError } = useChat({
    id,
    messages: initial,
    transport: new DefaultChatTransport({
      api: `${API_URL}/api/chat`,
      fetch: expoFetch as unknown as typeof globalThis.fetch,
      prepareSendMessagesRequest: async ({ messages: m }) => ({ body: { messages: boundHistory(m), context: await context() } }),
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
    onFinish: ({ messages: m }) => saveChat(id, m),
  });

  const busy = status === 'submitted' || status === 'streaming';
  const canSend = !!draft.trim();

  const send = async (text: string) => {
    const t = text.trim();
    if (!t || busy) return;
    if (!(await ensureCoachNotice())) return;
    haptic.light();
    clearError();
    setDraft('');
    sendMessage({ text: t });
  };

  // A deep link only fills the composer; the user decides whether to send it.
  useEffect(() => {
    if (!prompt || shownPrompt.current === prompt) return;
    shownPrompt.current = prompt;
    setDraft(prompt);
  }, [prompt]);

  const empty = messages.length === 0;
  const last = messages.at(-1);
  // Dots until the first word of the answer lands (lookups can take a moment before any text).
  const replying = last?.role === 'assistant' && last.parts.some((p) => p.type === 'text' && /\s/.test(p.text));

  return (
    // Offsetting by the bottom inset (tab bar + workout bar) lands the composer exactly on the keyboard.
    <KeyboardAvoidingView behavior="padding" keyboardVerticalOffset={-insets.bottom} style={{ flex: 1, paddingTop: insets.top }}>
      <View className="px-4">
        <TopBar
          actions={
            <>
              {chats?.length ? <IconButton glyph="clock" label="Past chats" href="/chats" /> : null}
              <IconButton glyph="edit" label="New chat" tone="accent" onPress={onNew} />
            </>
          }
        >

        </TopBar>
      </View>

      {empty ? (
        // Nothing to scroll yet: a calm, centred prompt instead of a page of text.
        <Animated.View entering={enter} className="flex-1 items-center justify-center gap-3 px-8">
          <View className="h-14 w-14 items-center justify-center rounded-3xl bg-accent/15">
            <Glyph name="sparkles" size={26} tone="accent" bounce />
          </View>
          <Text className="text-center text-title3 font-bold text-foreground">What do you need?</Text>
          <Text className="text-center text-subhead text-muted">Plans, logging, edits and answers from your data.</Text>
        </Animated.View>
      ) : (
        <ScrollView
          ref={scroll}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
          keyboardDismissMode="interactive"
          onLayout={(e) => {
            const height = e.nativeEvent.layout.height;
            // The keyboard opening shrinks the view; keep the latest message in sight while you type.
            if (height < viewport) scroll.current?.scrollToEnd({ animated: true });
            setViewport(height);
          }}
          onContentSizeChange={(_, height) => height > viewport && scroll.current?.scrollToEnd({ animated: true })}
          contentContainerClassName="gap-3 px-4 pb-3 pt-2"
        >
          {messages.map((m, i) => (
            <Message key={m.id} message={m} streaming={status === 'streaming' && i === messages.length - 1} />
          ))}
          {busy && !replying ? <Thinking /> : null}
          {error ? (
            <Pressable onPress={clearError} className="rounded-2xl bg-danger/12 p-3">
              <Text className="text-subhead text-danger">{errorText(error)}</Text>
            </Pressable>
          ) : null}
        </ScrollView>
      )}

      <View style={{ marginBottom: insets.bottom, paddingBottom: PILL.gap }} className="gap-2.5 pt-1">
        {empty ? (
          <ScrollView horizontal keyboardShouldPersistTaps="handled" showsHorizontalScrollIndicator={false} contentContainerClassName="gap-2 px-5">
            {SUGGESTIONS.map((s, i) => (
              <Animated.View key={s} entering={enterAt(i + 1)}>
                <Tap onPress={() => void send(s)} className="h-9 justify-center rounded-full border border-accent/40 bg-accent/10 px-3.5">
                  <Text className="text-subhead font-medium text-accent">{s}</Text>
                </Tap>
              </Animated.View>
            ))}
          </ScrollView>
        ) : null}

        {/* One island with the native workout bar's exact inset, height and spacing (measured on device). */}
        <Glass className="flex-row items-end rounded-3xl py-1 pl-4 pr-1" style={{ marginHorizontal: PILL.inset, minHeight: PILL.height }}>
          <TextInput
            value={draft}
            onChangeText={setDraft}
            placeholder="Message your coach"
            multiline
            maxLength={4000}
            accessibilityLabel="Message"
            className="min-w-0 flex-1 text-foreground"
            style={{ fontSize: 17, lineHeight: 22, paddingTop: 8, paddingBottom: 8, maxHeight: 120 }}
            placeholderTextColorClassName="accent-muted"
          />
          <View style={{ width: PILL.height - 8, height: PILL.height - 8 }}>
            <Tap
              label={busy ? 'Stop' : 'Send'}
              onPress={() => (busy ? stop() : void send(draft))}
              disabled={!busy && !canSend}
              className={`h-full w-full items-center justify-center rounded-full ${busy || canSend ? 'bg-accent' : 'bg-default'}`}
            >
              <Glyph name={busy ? 'stop' : 'send'} size={15} weight="bold" tone={busy || canSend ? 'accent-foreground' : 'muted'} />
            </Tap>
          </View>
        </Glass>
      </View>
      <TopFade />
    </KeyboardAvoidingView>
  );
}

/** Three dots that breathe while the coach works; replaces per-lookup status lines. */
function Thinking() {
  return (
    <Animated.View entering={FadeIn.duration(150)} exiting={FadeOut.duration(120)} className="flex-row gap-1 self-start rounded-full bg-surface px-3.5 py-3">
      {[0, 1, 2].map((i) => (
        <Dot key={i} delay={i * 160} />
      ))}
    </Animated.View>
  );
}

function Dot({ delay }: { delay: number }) {
  return (
    <Animated.View
      className="h-1.5 w-1.5 rounded-full bg-muted"
      style={{
        animationName: { '0%': { opacity: 0.3 }, '50%': { opacity: 1 }, '100%': { opacity: 0.3 } },
        animationDuration: '900ms',
        animationDelay: `${delay}ms`,
        animationIterationCount: 'infinite',
      }}
    />
  );
}

/** Store policy for AI apps: any reply can be reported from inside the app. Sends only the reply and a reason. */
function reportReply(reply: string) {
  void haptic.tap();
  const send = (reason: 'inaccurate' | 'harmful' | 'other') =>
    void expoFetch(`${API_URL}/api/report`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ reply: reply.trim(), reason }),
    })
      .then((res) => {
        if (!res.ok) throw new Error(String(res.status));
        void haptic.success();
        Alert.alert('Thanks for reporting', 'We’ll review this reply.');
      })
      .catch(() => Alert.alert('Couldn’t send report', 'Check your connection and try again.'));
  Alert.alert('Report this reply?', 'Only this reply and the reason are sent to us for review.', [
    { text: 'Inaccurate or unsafe advice', onPress: () => send('inaccurate') },
    { text: 'Offensive or harmful', onPress: () => send('harmful') },
    { text: 'Something else', onPress: () => send('other') },
    { text: 'Cancel', style: 'cancel' },
  ]);
}

function Message({ message, streaming }: { message: UIMessage; streaming: boolean }) {
  const mine = message.role === 'user';
  return (
    <Animated.View entering={enter} className={`gap-1.5 ${mine ? 'items-end' : 'items-start'}`}>
      {message.parts.map((part, i) => {
        if (part.type === 'text' && part.text.trim()) {
          // Your messages are bubbles; the coach's replies read as plain full-width text, like a document.
          return mine ? (
            <View key={i} className="max-w-[85%] rounded-3xl rounded-br-md border border-accent/35 bg-accent/12 px-4 py-2.5">
              <Text selectable className="text-body text-foreground">
                {part.text.trim()}
              </Text>
            </View>
          ) : (
            <Pressable
              key={i}
              className="w-full pr-4"
              disabled={streaming}
              onLongPress={() => reportReply(part.text)}
              accessibilityHint={streaming ? undefined : 'Long press to report this reply'}
              accessibilityActions={streaming ? undefined : [{ name: 'longpress', label: 'Report reply' }]}
              onAccessibilityAction={(e) => !streaming && e.nativeEvent.actionName === 'longpress' && reportReply(part.text)}>
              <Markdown text={part.text} streaming={streaming} />
            </Pressable>
          );
        }
        // Lookups are noise once done; only changes the coach made (or failures) stay visible.
        if (part.type.startsWith('tool-') && 'state' in part) {
          const name = part.type.slice(5) as AgentToolName;
          const failed = part.state === 'output-error';
          if (!WRITE_TOOLS.has(name) && !failed) return null;
          if (part.state !== 'output-available' && !failed) return null;
          return (
            <View key={i} className={`flex-row items-center gap-1.5 rounded-full px-3 py-1.5 ${failed ? 'bg-danger/12' : 'bg-accent/12'}`}>
              <Glyph name={failed ? 'close' : 'check'} size={11} tone={failed ? 'danger' : 'accent'} weight="bold" />
              <Text className={`text-footnote font-semibold ${failed ? 'text-danger' : 'text-accent'}`}>{TOOL_LABELS[name] ?? name}</Text>
            </View>
          );
        }
        return null;
      })}
    </Animated.View>
  );
}