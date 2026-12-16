import { useChat } from '@ai-sdk/react';
import { DefaultChatTransport, lastAssistantMessageIsCompleteWithToolCalls, type UIMessage } from 'ai';
import { fetch as expoFetch } from 'expo/fetch';
import { useToast } from 'heroui-native';
import { useRef, useState } from 'react';
import { Alert, View } from 'react-native';
import { KeyboardAvoidingView } from 'react-native-keyboard-controller';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { type AgentToolName, agentTools } from 'replog-shared';

import { Composer } from '@/components/coach/composer';
import { Transcript } from '@/components/coach/transcript';
import { IconButton, TopBar, TopFade } from '@/components/top-bar';
import { useLive } from '@/db/live';
import { runTool, WRITE_TOOLS } from '@/lib/agent';
import { useCatalog } from '@/lib/catalog';
import { listChats, saveChat } from '@/lib/chats';
import { ensureCoachNotice } from '@/lib/coach-notice';
import { API_URL } from '@/lib/env';
import { haptic } from '@/lib/haptics';
import { getSettings } from '@/lib/settings';

interface ConversationProps {
  id: string;
  initial: UIMessage[];
  prompt?: string;
  onNew: () => void;
}

export function Conversation({ id, initial, prompt, onNew }: ConversationProps) {
  const catalog = useCatalog();
  const insets = useSafeAreaInsets();
  const { toast } = useToast();
  const [draft, setDraft] = useState(prompt ?? '');
  const draftRevision = useRef(0);
  const pendingAction = useRef(false);
  const openingNew = useRef(false);
  const failedDraft = useRef<{ text: string; revision: number } | undefined>(undefined);
  const saved = useRef<{ messages: UIMessage[]; result: Promise<boolean> } | undefined>(undefined);
  const chats = useLive(listChats, [], ['kv']);

  function queueSave(snapshot: UIMessage[]) {
    const result = (saved.current?.result ?? Promise.resolve())
      .then(() => saveChat(id, snapshot))
      .then(
        () => true,
        () => {
          void haptic.error();
          toast.show({ variant: 'danger', label: 'Couldn’t save chat' });
          return false;
        },
      );
    saved.current = { messages: snapshot, result };
    return result;
  }

  const { messages, sendMessage, regenerate, setMessages, addToolOutput, status, stop, error, clearError } = useChat({
    id,
    messages: initial,
    transport,
    sendAutomaticallyWhen: lastAssistantMessageIsCompleteWithToolCalls,
    async onToolCall({ toolCall }) {
      if (toolCall.dynamic) return;
      try {
        const output = await runTool(toolCall.toolName, toolCall.input, catalog);
        if (WRITE_TOOLS.has(toolCall.toolName as AgentToolName)) void haptic.success();
        void addToolOutput({ tool: toolCall.toolName, toolCallId: toolCall.toolCallId, output });
      } catch (cause) {
        void addToolOutput({
          state: 'output-error',
          tool: toolCall.toolName,
          toolCallId: toolCall.toolCallId,
          errorText: (cause as Error).message,
        });
      }
    },
    onError: () => {
      void haptic.error();
      const failed = failedDraft.current;
      if (failed && draftRevision.current === failed.revision) setDraft(failed.text);
    },
    onFinish: ({ messages: all }) => {
      void queueSave(all);
    },
  });

  const busy = status === 'submitted' || status === 'streaming';

  function updateDraft(text: string) {
    draftRevision.current += 1;
    setDraft(text);
  }

  async function send(text: string, fromDraft = false) {
    const trimmed = text.trim();
    if (!trimmed || busy || pendingAction.current || openingNew.current) return;
    pendingAction.current = true;
    const revision = draftRevision.current;
    try {
      if (!(await ensureCoachNotice())) return;
      void haptic.light();
      clearError();
      failedDraft.current = fromDraft ? { text, revision } : undefined;
      if (fromDraft && draftRevision.current === revision) setDraft('');
      await sendMessage({ text: trimmed });
    } catch {
      if (fromDraft && draftRevision.current === revision) setDraft(text);
      void haptic.error();
      toast.show({ variant: 'danger', label: 'Couldn’t send message' });
    } finally {
      pendingAction.current = false;
    }
  }

  async function retry() {
    const lastUser = messages.findLastIndex((message) => message.role === 'user');
    if (lastUser < 0 || busy || pendingAction.current || openingNew.current) return;
    pendingAction.current = true;
    void haptic.tap();
    const failed = failedDraft.current;
    if (failed && draftRevision.current === failed.revision) setDraft('');
    try {
      const reply = messages.slice(lastUser + 1);
      const appliedWrite = reply.some((message) => message.parts.some(
        (part) => part.type.startsWith('tool-') && 'state' in part && part.state === 'output-available'
          && WRITE_TOOLS.has(part.type.slice(5) as AgentToolName),
      ));
      if (appliedWrite) {
        // Continue from completed tool results to avoid asking the model to repeat applied writes.
        setMessages([
          ...messages.slice(0, lastUser + 1),
          ...reply.map((message) => ({
            ...message,
            parts: message.parts.filter((part) => !part.type.startsWith('tool-') ||
              ('state' in part && (part.state === 'output-available' || part.state === 'output-error'))),
          })).filter((message) => message.parts.length > 0),
        ]);
        await sendMessage();
      } else {
        await regenerate({ messageId: messages[lastUser].id });
      }
    } catch {
      if (failed && draftRevision.current === failed.revision) setDraft(failed.text);
      void haptic.error();
      toast.show({ variant: 'danger', label: 'Couldn’t retry message' });
    } finally {
      pendingAction.current = false;
    }
  }

  function newChat() {
    if (openingNew.current || (pendingAction.current && !busy)) return;
    void haptic.tap();
    async function openNew() {
      if (openingNew.current) return;
      openingNew.current = true;
      try {
        if (busy) await stop();
        const latest = saved.current;
        if (latest && !(await latest.result) && !(await queueSave(latest.messages))) return;
        if (messages.length) toast.show({ variant: 'success', label: 'Saved to Chats' });
        onNew();
      } catch {
        void haptic.error();
        toast.show({ variant: 'danger', label: 'Couldn’t start a new chat' });
      } finally {
        openingNew.current = false;
      }
    }

    if (draft.trim()) {
      Alert.alert(
        'Discard this draft?',
        messages.length ? 'This conversation is saved in Chats.' : 'Unsent text isn’t saved in Chats.',
        [
          { text: 'Keep editing', style: 'cancel' },
          { text: 'Start new chat', style: 'destructive', onPress: () => void openNew() },
        ],
      );
    } else {
      void openNew();
    }
  }

  return (
    <KeyboardAvoidingView behavior="padding" keyboardVerticalOffset={-insets.bottom} style={{ flex: 1, paddingTop: insets.top }}>
      <View className="px-4">
        <TopBar
          actions={
            <>
              {chats?.length ? <IconButton glyph="clock" label="Past chats" href="/chats" /> : null}
              <IconButton glyph="edit" label="New chat" tone="accent" onPress={newChat} />
            </>
          }
        />
      </View>
      <Transcript
        messages={messages}
        busy={busy}
        streaming={status === 'streaming'}
        error={error}
        onRetry={() => void retry()}
        onDismissError={() => {
          void haptic.tap();
          clearError();
        }}
      />
      <Composer
        draft={draft}
        onChangeDraft={updateDraft}
        showSuggestions={!messages.length && !busy}
        bottomInset={insets.bottom}
        busy={busy}
        onSend={() => void send(draft, true)}
        onSuggestion={(text) => void send(text)}
        onStop={() => {
          void haptic.tap();
          void stop();
        }}
      />
      <TopFade />
    </KeyboardAvoidingView>
  );
}

/** Bound the request by count and size without splitting a tool call from its result. */
const MAX_SENT_MESSAGES = 30;
const MAX_SENT_BYTES = 96 * 1024;

function boundHistory(all: UIMessage[]): UIMessage[] {
  const known = all
    .map((message) => ({
      ...message,
      parts: message.parts.filter((part) => !part.type.startsWith('tool-') || part.type.slice(5) in agentTools),
    }))
    .filter((message) => message.parts.length > 0);
  const kept: UIMessage[] = [];
  let bytes = 0;
  for (let i = known.length - 1; i >= 0 && kept.length < MAX_SENT_MESSAGES; i--) {
    bytes += JSON.stringify(known[i]).length;
    if (kept.length > 0 && bytes > MAX_SENT_BYTES) break;
    kept.unshift(known[i]);
  }
  while (kept.length > 1 && kept[0].role !== 'user') kept.shift();
  return kept;
}

async function context() {
  const settings = await getSettings();
  return [
    `Today is ${new Date().toDateString()}.`,
    settings.name ? `The user's name is ${settings.name}.` : '',
    `Weights are in ${settings.unit}. Default rest is ${settings.restSeconds}s. Goal: ${settings.goal}. Weekly goal: ${settings.weeklyGoal} workouts.`,
  ].join(' ');
}

const transport = new DefaultChatTransport({
  api: `${API_URL}/api/chat`,
  fetch: expoFetch as unknown as typeof globalThis.fetch,
  prepareSendMessagesRequest: async ({ messages }) => ({ body: { messages: boundHistory(messages), context: await context() } }),
});
