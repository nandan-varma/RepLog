import { openBrowserAsync } from 'expo-web-browser';
import { ListGroup } from 'heroui-native';
import { Text } from 'react-native';
import Animated from 'react-native-reanimated';

import { GlyphTile, Screen, Section } from '@/components/ui';
import { enterAt } from '@/lib/motion';

/** Errors here show a recovery screen in place, not a blank app. */
export { RouteErrorBoundary as ErrorBoundary } from '@/components/error-screen';

const LICENSE = { label: 'CC BY-SA 4.0', url: 'https://creativecommons.org/licenses/by-sa/4.0/' };

const CREDITS = [
  { title: 'Workout Guide', by: 'Bryl Lim', note: 'Exercise illustrations, derived from Everkinetic. CC BY-SA 4.0.', url: 'https://github.com/bryllim/workout-guide' },
  { title: 'Everkinetic', by: 'Everkinetic', note: 'Exercise illustrations. CC BY-SA 4.0.', url: 'https://github.com/everkinetic/data' },
  { title: 'free-exercise-db', by: 'yuhonas', note: 'Exercise names, muscles and instructions. Unlicense (public domain).', url: 'https://github.com/yuhonas/free-exercise-db' },
] as const;

export default function Credits() {
  return (
    <Screen>
      <Animated.View entering={enterAt(0)}>
        <Section title="Illustrations and data">
          <ListGroup>
            {CREDITS.map((c) => (
              <ListGroup.Item key={c.title} accessibilityRole="link" accessibilityLabel={c.title} onPress={() => openBrowserAsync(c.url)}>
                <ListGroup.ItemPrefix>
                  <GlyphTile name="link" />
                </ListGroup.ItemPrefix>
                <ListGroup.ItemContent>
                  <ListGroup.ItemTitle>{c.title}</ListGroup.ItemTitle>
                  <ListGroup.ItemDescription>{`${c.by}. ${c.note}`}</ListGroup.ItemDescription>
                </ListGroup.ItemContent>
                <ListGroup.ItemSuffix />
              </ListGroup.Item>
            ))}
          </ListGroup>
        </Section>
      </Animated.View>
      <Animated.View entering={enterAt(1)}>
        <Section title="Licence">
          <ListGroup>
            <ListGroup.Item accessibilityRole="link" accessibilityLabel={LICENSE.label} onPress={() => openBrowserAsync(LICENSE.url)}>
              <ListGroup.ItemPrefix>
                <GlyphTile name="book" />
              </ListGroup.ItemPrefix>
              <ListGroup.ItemContent>
                <ListGroup.ItemTitle>{LICENSE.label}</ListGroup.ItemTitle>
                <ListGroup.ItemDescription>Illustrations licensed CC BY-SA 4.0, recoloured and converted from the originals.</ListGroup.ItemDescription>
              </ListGroup.ItemContent>
              <ListGroup.ItemSuffix />
            </ListGroup.Item>
          </ListGroup>
          <Text className="px-1 text-footnote text-muted">The adapted artwork in this app stays under the same licence.</Text>
        </Section>
      </Animated.View>
    </Screen>
  );
}
