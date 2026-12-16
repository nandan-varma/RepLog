import type { UIMessage } from 'ai';
import { useLocalSearchParams, useNavigation } from 'expo-router';
import type { NavigationProp } from 'expo-router/react-navigation';
import { useEffect, useState } from 'react';
import { View } from 'react-native';

import { Conversation } from '@/components/coach/conversation';
import { Line, SkeletonScreen } from '@/components/skeleton';
import { getChat, listChats, newChatId } from '@/lib/chats';

type CoachParams = { prompt?: string; chat?: string };

export default function CoachScreen() {
  const { chat, prompt } = useLocalSearchParams<CoachParams>();
  const navigation = useNavigation<NavigationProp<{ coach: CoachParams }>>();
  return (
    <OpenChat
      key={JSON.stringify([chat, prompt])}
      chatId={chat}
      prompt={prompt}
      // Give the new session its own route param so the previous chat can be reopened.
      onNew={() => navigation.setParams({ chat: newChatId(), prompt: undefined })}
    />
  );
}

function OpenChat({ chatId, prompt, onNew }: { chatId?: string; prompt?: string; onNew: () => void }) {
  const [session, setSession] = useState<{ id: string; messages: UIMessage[] }>();
  const [error, setError] = useState<Error>();

  // SQLite seeds the session once. Live updates here would race the SDK's in-memory transcript.
  useEffect(() => {
    let active = true;
    async function load() {
      const chat = chatId ? await getChat(chatId) : prompt ? null : (await listChats())[0];
      if (active) setSession({ id: chat?.id ?? chatId ?? newChatId(), messages: chat?.messages ?? [] });
    }

    load().catch((cause) => {
      if (active) setError(cause instanceof Error ? cause : new Error('Could not open chat'));
    });
    return () => {
      active = false;
    };
  }, [chatId, prompt]);

  if (error) throw error;
  if (!session) return <CoachSkeleton />;

  return <Conversation id={session.id} initial={session.messages} prompt={prompt} onNew={onNew} />;
}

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
