import { router } from 'expo-router';
import { useToast } from 'heroui-native';
import { Alert, Text, View } from 'react-native';
import Animated, { useReducedMotion } from 'react-native-reanimated';

import { Glyph } from '@/components/glyph';
import { Line, Panel, SkeletonScreen } from '@/components/skeleton';
import { Empty, Tap } from '@/components/ui';
import { useLive } from '@/db/live';
import { deleteChat, listChats } from '@/lib/chats';
import { capitalize, formatAgo } from '@/lib/format';
import { haptic } from '@/lib/haptics';
import { enterAt, layout } from '@/lib/motion';
import { dismiss } from '@/lib/navigation';

/** Errors here show a recovery screen in place, not a blank app. */
export { RouteErrorBoundary as ErrorBoundary } from '@/components/error-screen';

/** Past coach conversations: tap to reopen, trash to delete. */
export default function Chats() {
  const chats = useLive(listChats, [], ['kv']);
  const reduceMotion = useReducedMotion();
  const { toast } = useToast();
  if (!chats) return <ChatsSkeleton />;

  const remove = (id: string, title: string) =>
    Alert.alert('Delete chat?', title, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: () => {
          void deleteChat(id).then(
            () => {
              void haptic.success();
              toast.show({ variant: 'success', label: 'Chat deleted' });
            },
            () => {
              void haptic.error();
              toast.show({ variant: 'danger', label: 'Couldn’t delete chat' });
            },
          );
        },
      },
    ]);

  return (
    <Animated.ScrollView contentInsetAdjustmentBehavior="automatic" showsVerticalScrollIndicator={false} contentContainerClassName="px-4 pb-8 pt-2">
      {chats.length ? (
        <View className="overflow-hidden rounded-3xl bg-surface">
          {chats.map((c, i) => (
            <Animated.View key={c.id} entering={reduceMotion ? undefined : enterAt(i)} layout={reduceMotion ? undefined : layout}>
              {i ? <View className="ml-4 h-px bg-border" /> : null}
              <View className="flex-row items-center">
                <Tap
                  label={c.title}
                  onPress={() => {
                    void haptic.tap();
                    dismiss();
                    router.navigate({ pathname: '/coach', params: { chat: c.id } });
                  }}
                  className="min-h-11 min-w-0 flex-1 justify-center gap-0.5 py-3 pl-4 pr-2"
                >
                  <Text className="text-body font-medium text-foreground" numberOfLines={1}>
                    {c.title}
                  </Text>
                  <Text className="text-footnote text-muted">{capitalize(formatAgo(new Date(c.updatedAt)))}</Text>
                </Tap>
                <Tap
                  label={`Delete chat: ${c.title}`}
                  onPress={() => {
                    void haptic.tap();
                    remove(c.id, c.title);
                  }}
                  className="h-11 w-11 items-center justify-center"
                >
                  <Glyph name="trash" size={15} tone="muted" />
                </Tap>
              </View>
            </Animated.View>
          ))}
        </View>
      ) : (
        <Empty glyph="sparkles" title="No chats yet" />
      )}
    </Animated.ScrollView>
  );
}
function ChatsSkeleton() {
  return (
    <SkeletonScreen>
      <Panel className="overflow-hidden">
        {[0, 1, 2, 3].map((i) => (
          <View key={i} className="gap-0.5 py-3 pl-4 pr-2">
            <Line size="body" width="70%" />
            <Line size="footnote" width="30%" />
          </View>
        ))}
      </Panel>
    </SkeletonScreen>
  );
}
