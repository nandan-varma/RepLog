import { openBrowserAsync } from 'expo-web-browser';
import { ListGroup } from 'heroui-native';
import { Text } from 'react-native';

import { GlyphTile, Screen, Section } from '@/components/ui';

const LICENSE = { label: 'CC BY-SA 4.0', url: 'https://creativecommons.org/licenses/by-sa/4.0/' };

const CREDITS = [
  { title: 'Workout Guide', by: 'Bryl Lim', note: 'Exercise illustrations, derived from Everkinetic. CC BY-SA 4.0.', url: 'https://github.com/bryllim/workout-guide' },
  { title: 'Everkinetic', by: 'Everkinetic', note: 'Exercise illustrations. CC BY-SA 4.0.', url: 'https://github.com/everkinetic/data' },
  { title: 'free-exercise-db', by: 'yuhonas', note: 'Exercise names, muscles and instructions. Unlicense (public domain).', url: 'https://github.com/yuhonas/free-exercise-db' },
] as const;

export default function Credits() {
  return (
    <Screen>
      <Section title="Illustrations and data">
        <ListGroup>
          {CREDITS.map((c) => (
            <ListGroup.Item key={c.title} onPress={() => openBrowserAsync(c.url)}>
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
      <Section title="Licence">
        <ListGroup>
          <ListGroup.Item onPress={() => openBrowserAsync(LICENSE.url)}>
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
    </Screen>
  );
}
