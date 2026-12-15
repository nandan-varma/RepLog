import { type SFSymbol, SymbolView } from 'expo-symbols';
import { useThemeColor } from 'heroui-native';
import type { ComponentProps } from 'react';

type Android = Extract<ComponentProps<typeof SymbolView>['name'], { android?: unknown }>['android'];

/** Every icon in the app, as [SF Symbol, Material Symbol], so iconography stays consistent. */
const GLYPHS = {
  add: ['plus', 'add'],
  check: ['checkmark', 'check'],
  close: ['xmark', 'close'],
  chevronUp: ['chevron.up', 'keyboard_arrow_up'],
  chevronDown: ['chevron.down', 'keyboard_arrow_down'],
  chevronRight: ['chevron.right', 'chevron_right'],
  more: ['ellipsis', 'more_horiz'],
  settings: ['gearshape', 'settings'],
  search: ['magnifyingglass', 'search'],
  trash: ['trash', 'delete'],
  edit: ['pencil', 'edit'],
  share: ['square.and.arrow.up', 'ios_share'],
  copy: ['plus.square.on.square', 'content_copy'],
  repeat: ['arrow.clockwise', 'replay'],
  play: ['play.fill', 'play_arrow'],
  timer: ['timer', 'timer'],
  clock: ['clock', 'schedule'],
  flame: ['flame.fill', 'local_fire_department'],
  trophy: ['trophy.fill', 'trophy'],
  bolt: ['bolt.fill', 'bolt'],
  sparkles: ['sparkles', 'auto_awesome'],
  send: ['arrow.up', 'arrow_upward'],
  stop: ['stop.fill', 'stop'],
  dumbbell: ['dumbbell.fill', 'fitness_center'],
  figure: ['figure.strengthtraining.traditional', 'exercise'],
  run: ['figure.run', 'directions_run'],
  heart: ['heart.fill', 'favorite'],
  scale: ['scalemass.fill', 'monitor_weight'],
  chart: ['chart.line.uptrend.xyaxis', 'trending_up'],
  calendar: ['calendar', 'calendar_month'],
  list: ['list.bullet', 'list'],
  book: ['book.closed.fill', 'menu_book'],
  link: ['link', 'link'],
  unlink: ['link.badge.plus', 'link_off'],
  reorder: ['arrow.up.arrow.down', 'swap_vert'],
  swap: ['arrow.triangle.2.circlepath', 'sync_alt'],
  note: ['note.text', 'sticky_note_2'],
  bell: ['bell.fill', 'notifications'],
  moon: ['moon.fill', 'dark_mode'],
  paint: ['paintpalette.fill', 'palette'],
  lock: ['lock.fill', 'lock'],
  download: ['square.and.arrow.down', 'download'],
  info: ['info.circle', 'info'],
  target: ['target', 'my_location'],
  up: ['arrow.up.right', 'north_east'],
  plates: ['circle.grid.2x1.fill', 'view_column'],
  warmup: ['thermometer.medium', 'device_thermostat'],
  handle: ['line.3.horizontal', 'drag_handle'],
  person: ['person.fill', 'person'],
  hand: ['hand.wave.fill', 'waving_hand'],
} satisfies Record<string, [SFSymbol, Android]>;

export type GlyphName = keyof typeof GLYPHS;

type Tone = 'foreground' | 'muted' | 'accent' | 'accent-foreground' | 'success' | 'danger' | 'warning';

interface GlyphProps {
  name: GlyphName;
  size?: number;
  tone?: Tone;
  color?: string;
  /** Bounce once whenever this value changes (iOS). */
  bounce?: unknown;
  weight?: 'regular' | 'medium' | 'semibold' | 'bold';
}

export function Glyph({ name, size = 20, tone = 'foreground', color, bounce, weight = 'medium' }: GlyphProps) {
  const themed = useThemeColor(tone);
  const [ios, android] = GLYPHS[name];
  return (
    <SymbolView
      key={bounce === undefined ? undefined : String(bounce)}
      name={{ ios, android, web: android }}
      size={size}
      weight={weight}
      tintColor={color ?? themed}
      animationSpec={bounce === undefined ? undefined : { effect: { type: 'bounce', wholeSymbol: true } }}
      // Decorative: the control around it carries the label, so VoiceOver shouldn't read symbol names.
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
    />
  );
}