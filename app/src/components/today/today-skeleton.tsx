import { View } from 'react-native';

import { Bone, Line, Panel, SkeletonScreen } from '@/components/skeleton';

/** Mirrors the page: top row, hero card, widgets, routine list, action pills. */
export function TodaySkeleton() {
  return (
    <SkeletonScreen className="-mt-1 gap-6">
      <View className="min-h-11 justify-center">
        <Line size="title1" width="60%" />
      </View>
      <Panel className="gap-3 border border-transparent p-4">
        <View className="gap-1">
          <Line size="caption2" width="35%" />
          <Line size="title3" width="60%" />
        </View>
        <Line size="subhead" />
        <Line size="footnote" width="50%" />
        <Bone className="h-11 rounded-full" />
      </Panel>
      <View className="gap-3">
        <View className="flex-row gap-3">
          <Panel className="h-[104px] flex-[1.7]" />
          <Panel className="h-[104px] flex-1" />
        </View>
        <Panel className="h-[104px]" />
      </View>
      <View className="gap-3">
        <View className="px-1">
          <Line size="title3" width="35%" />
        </View>
        <Panel className="gap-3 p-3">
          {[0, 1, 2].map((i) => (
            <View key={i} className="flex-row items-center gap-3">
              <Bone className="h-11 w-11 rounded-full" />
              <View className="flex-1">
                <Line size="body" width="55%" />
                <Line size="footnote" width="75%" />
              </View>
            </View>
          ))}
        </Panel>
      </View>
      <View className="flex-row gap-2">
        <Panel className="h-12 flex-1 rounded-full" />
        <Panel className="h-12 flex-1 rounded-full" />
      </View>
    </SkeletonScreen>
  );
}
