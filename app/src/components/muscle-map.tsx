import { useThemeColor } from 'heroui-native';
import { View } from 'react-native';
import Body, { type ExtendedBodyPart, type Slug } from 'react-native-body-highlighter';

/** Dataset muscle names → body-map regions. */
const SLUGS: Record<string, Slug[]> = {
  abdominals: ['abs', 'obliques'],
  abductors: ['gluteal'],
  adductors: ['adductors'],
  biceps: ['biceps'],
  calves: ['calves'],
  chest: ['chest'],
  forearms: ['forearm'],
  glutes: ['gluteal'],
  hamstrings: ['hamstring'],
  lats: ['upper-back'],
  'lower back': ['lower-back'],
  'middle back': ['upper-back'],
  neck: ['neck'],
  quadriceps: ['quadriceps'],
  shoulders: ['deltoids'],
  traps: ['trapezius'],
  triceps: ['triceps'],
};

const SLUG_TO_MUSCLE: Partial<Record<Slug, string>> = {
  abs: 'abdominals', obliques: 'abdominals', adductors: 'adductors', biceps: 'biceps', calves: 'calves',
  chest: 'chest', forearm: 'forearms', gluteal: 'glutes', hamstring: 'hamstrings', 'upper-back': 'lats',
  'lower-back': 'lower back', neck: 'neck', quadriceps: 'quadriceps', deltoids: 'shoulders',
  trapezius: 'traps', triceps: 'triceps',
};

interface MuscleMapProps {
  /** Muscle name → intensity 1 (light) to 3 (strong). */
  muscles: Record<string, number>;
  /** Height of each figure in points. */
  height?: number;
  onSelect?: (muscle: string) => void;
}

/** Front and back figures with the given muscles highlighted in the accent colour. */
export function MuscleMap({ muscles, height = 180, onSelect }: MuscleMapProps) {
  const [accent, base, border] = useThemeColor(['accent', 'default', 'border']);
  const data: ExtendedBodyPart[] = Object.entries(muscles).flatMap(([muscle, intensity]) =>
    (SLUGS[muscle] ?? []).map((slug) => ({ slug, intensity })),
  );
  // The SVG is drawn at 200×400 per figure at scale 1.
  const scale = height / 400;
  const colors = [`${accent}55`, `${accent}AA`, accent];
  const press = onSelect ? (part: ExtendedBodyPart) => part.slug && SLUG_TO_MUSCLE[part.slug] && onSelect(SLUG_TO_MUSCLE[part.slug]!) : undefined;

  return (
    <View
      className="flex-row items-center justify-center"
      style={{ height }}
      // A picture unless it's a picker: VoiceOver shouldn't read the SVG's "male-body-front".
      accessibilityElementsHidden={!onSelect}
      importantForAccessibility={onSelect ? 'auto' : 'no-hide-descendants'}
    >
      {(['front', 'back'] as const).map((side) => (
        <Body
          key={side}
          side={side}
          data={data}
          scale={scale}
          colors={colors}
          defaultFill={base}
          defaultStroke={border}
          border="none"
          onBodyPartPress={press}
        />
      ))}
    </View>
  );
}

/** Primary muscles strong, secondary light. */
export const exerciseMuscles = (primary: string[], secondary: string[]) => ({
  ...Object.fromEntries(secondary.map((m) => [m, 1])),
  ...Object.fromEntries(primary.map((m) => [m, 3])),
});