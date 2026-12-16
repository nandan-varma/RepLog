import type { UIMessage } from 'ai';
import { fetch as expoFetch } from 'expo/fetch';
import { useToast } from 'heroui-native';
import { memo } from 'react';
import { Alert, Pressable, Text, View } from 'react-native';
import Animated, { useReducedMotion } from 'react-native-reanimated';
import type { AgentToolName } from 'replog-shared';

import { Glyph } from '@/components/glyph';
import { Markdown } from '@/components/markdown';
import { TOOL_LABELS, WRITE_TOOLS } from '@/lib/agent';
import { API_URL } from '@/lib/env';
import { haptic } from '@/lib/haptics';
import { enter } from '@/lib/motion';

/** Store policy for AI apps: any reply can be reported from inside the app. Sends only the reply and a reason. */
function reportReply(reply: string, toast: ReturnType<typeof useToast>['toast']) {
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
        toast.show({ variant: 'success', label: 'Reply reported' });
      })
      .catch(() => {
        void haptic.error();
        toast.show({ variant: 'danger', label: 'Couldn’t send report', description: 'Check your connection and try again.' });
      });
  Alert.alert('Report this reply?', 'Only this reply and the reason are sent to us for review.', [
    { text: 'Inaccurate or unsafe advice', onPress: () => send('inaccurate') },
    { text: 'Offensive or harmful', onPress: () => send('harmful') },
    { text: 'Something else', onPress: () => send('other') },
    { text: 'Cancel', style: 'cancel' },
  ]);
}

export const Message = memo(function Message({ message, streaming }: { message: UIMessage; streaming: boolean }) {
  const { toast } = useToast();
  const reduceMotion = useReducedMotion();
  const mine = message.role === 'user';
  return (
    <Animated.View entering={reduceMotion ? undefined : enter} className={`gap-1.5 ${mine ? 'items-end' : 'items-start'}`}>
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
              accessible
              className="min-h-11 w-full pr-4"
              disabled={streaming}
              onLongPress={streaming ? undefined : () => reportReply(part.text, toast)}
              accessibilityLabel={part.text}
              accessibilityRole="text"
              accessibilityHint={streaming ? undefined : 'Long press to report this reply'}
              accessibilityActions={streaming ? undefined : [{ name: 'report', label: 'Report reply' }]}
              onAccessibilityAction={(event) => {
                if (!streaming && event.nativeEvent.actionName === 'report') reportReply(part.text, toast);
              }}
            >
              <Markdown text={part.text} streaming={streaming && part.state !== 'done'} />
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
            <View key={i} className={`flex-row items-center gap-1.5 rounded-full border px-3 py-1.5 ${failed ? 'border-danger/40 bg-danger/12' : 'border-accent/35 bg-accent/12'}`}>
              <Glyph name={failed ? 'close' : 'check'} size={11} tone={failed ? 'danger' : 'accent'} weight="bold" />
              <Text className={`text-footnote font-semibold ${failed ? 'text-danger' : 'text-accent'}`}>{TOOL_LABELS[name] ?? name}</Text>
            </View>
          );
        }
        return null;
      })}
    </Animated.View>
  );
});
