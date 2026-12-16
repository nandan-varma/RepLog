import type { UIMessage } from 'ai';
import { type ComponentRef, useRef } from 'react';
import { ScrollView, Text, View } from 'react-native';
import Animated, { useReducedMotion } from 'react-native-reanimated';

import { Message } from '@/components/coach/message';
import { Glyph } from '@/components/glyph';
import { Tap } from '@/components/ui';
import { enter } from '@/lib/motion';

interface TranscriptProps {
  messages: UIMessage[];
  busy: boolean;
  streaming: boolean;
  error?: Error;
  onRetry: () => void;
  onDismissError: () => void;
}

export function Transcript({ messages, busy, streaming, error, onRetry, onDismissError }: TranscriptProps) {
  const scroll = useRef<ComponentRef<typeof ScrollView>>(null);
  const viewport = useRef(0);
  const reduceMotion = useReducedMotion();
  const last = messages.at(-1);
  const assistant = last?.role === 'assistant' ? last : undefined;
  const replying = assistant?.parts.some((part) => part.type === 'text' && /\S\s/.test(part.text));

  if (!last && !error) {
    return (
      <Animated.View entering={reduceMotion ? undefined : enter} className="flex-1 items-center justify-center gap-3 px-8">
        <View className="h-14 w-14 items-center justify-center rounded-3xl border border-accent bg-accent/12">
          <Glyph name="sparkles" size={26} tone="accent" />
        </View>
        <Text className="text-center text-title3 font-bold text-foreground">What do you need?</Text>
        <Text className="text-center text-subhead text-muted">Plans, logging, edits and answers from your data.</Text>
      </Animated.View>
    );
  }

  return (
    <ScrollView
      ref={scroll}
      keyboardShouldPersistTaps="handled"
      showsVerticalScrollIndicator={false}
      keyboardDismissMode="interactive"
      onLayout={(event) => {
        const height = event.nativeEvent.layout.height;
        // When the keyboard shrinks the viewport, keep the latest message visible.
        if (height < viewport.current) scroll.current?.scrollToEnd({ animated: !reduceMotion });
        viewport.current = height;
      }}
      onContentSizeChange={(_, height) => {
        if (height > viewport.current) scroll.current?.scrollToEnd({ animated: !reduceMotion });
      }}
      contentContainerClassName="gap-3 px-4 pb-3 pt-2"
    >
      {messages.map((message) => (
        <Message key={message.id} message={message} streaming={streaming && message === assistant} />
      ))}
      {busy && !replying ? <Thinking reduced={reduceMotion} /> : null}
      {error ? (
        <View className="gap-2 rounded-2xl border border-danger/40 bg-danger/12 px-3 py-2">
          <Text selectable accessibilityLiveRegion="polite" className="text-subhead text-danger">
            {errorText(error)}
          </Text>
          <View className="flex-row flex-wrap gap-2">
            {messages.some((message) => message.role === 'user') ? (
              <Tap label="Retry the last message" onPress={onRetry} className="min-h-11 justify-center rounded-full border border-accent bg-accent/12 px-4">
                <Text className="text-subhead font-semibold text-accent">Retry</Text>
              </Tap>
            ) : null}
            <Tap label="Dismiss send error" onPress={onDismissError} className="min-h-11 justify-center px-3">
              <Text className="text-subhead text-muted">Dismiss</Text>
            </Tap>
          </View>
        </View>
      ) : null}
    </ScrollView>
  );
}

/** The transport surfaces the server's friendly { error } response as the error message. */
function errorText(error: Error) {
  try {
    const body = JSON.parse(error.message) as { error?: unknown } | null;
    if (typeof body?.error === 'string' && body.error) return body.error;
  } catch {
    // Network errors do not have a JSON response body.
  }
  return 'Could not reach the coach. Check your connection and try again.';
}

function Thinking({ reduced }: { reduced: boolean }) {
  return (
    <Animated.View
      accessible
      accessibilityLabel="Coach is thinking"
      entering={reduced ? undefined : enter}
      className="flex-row gap-1 self-start rounded-full bg-surface px-3.5 py-3"
    >
      {[0, 1, 2].map((index) => (
        <Animated.View
          key={index}
          className="h-1.5 w-1.5 rounded-full bg-muted"
          style={reduced ? undefined : {
            animationName: { '0%': { opacity: 0.3 }, '50%': { opacity: 1 }, '100%': { opacity: 0.3 } },
            animationDuration: '900ms',
            animationDelay: `${index * 160}ms`,
            animationIterationCount: 'infinite',
          }}
        />
      ))}
    </Animated.View>
  );
}