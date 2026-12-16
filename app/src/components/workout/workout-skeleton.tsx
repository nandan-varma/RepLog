import { View } from 'react-native';

import { HeaderActions } from '@/components/header-actions';
import { Bone, Line, Panel, SkeletonScreen, StatBone } from '@/components/skeleton';
import { dismiss } from '@/lib/navigation';

/**
 * The header while the workout loads or is missing: same buttons in the same places as the loaded screen, so
 * the modal can always be dismissed and nothing jumps when the real toolbar takes over. Actions that need the
 * workout are disabled.
 */
export function PendingToolbar({ live }: { live: boolean }) {
  return (
    <HeaderActions
      left={live ? [{ label: 'Minimize', icon: 'chevron.down', onPress: dismiss }] : undefined}
      right={[
        { label: 'More', items: [], disabled: true },
        live ? { label: 'Finish', style: 'prominent', disabled: true } : { label: 'Done', style: 'done', onPress: dismiss },
      ]}
    />
  );
}

/** Mirrors the page: name and notes, stats (in a summary card once finished), then exercise blocks. */
export function WorkoutSkeleton({ live }: { live: boolean }) {
  const header = (
    <View className="gap-1">
      <Line size="title1" width="55%" />
      <Line size="body" width="35%" />
    </View>
  );
  return (
    <SkeletonScreen className="gap-4 pt-1">
      {live ? (
        <>
          {header}
          <View className="flex-row gap-4">
            <StatBone className="flex-1" />
            <StatBone className="flex-1" />
          </View>
          <Bone className="h-1.5 rounded-full" />
        </>
      ) : (
        <>
          <Panel className="gap-4 p-5">
            {header}
            <View className="flex-row gap-4">
              <StatBone className="flex-1" />
              <StatBone className="flex-1" />
              <StatBone className="flex-1" />
            </View>
          </Panel>
          <Panel className="h-13 rounded-2xl" />
        </>
      )}
      {[0, 1].map((i) => (
        <Panel key={i} className="gap-2 p-3">
          <View className="h-11 flex-row items-center gap-3">
            <Bone className="h-11 w-11 rounded-xl" />
            <View className="flex-1">
              <Line size="body" width="50%" />
              <Line size="footnote" width="30%" />
            </View>
          </View>
          {[0, 1, 2].map((s) => (
            <View key={s} className="h-12 justify-center">
              <Bone className="h-8 rounded-xl" />
            </View>
          ))}
        </Panel>
      ))}
    </SkeletonScreen>
  );
}
