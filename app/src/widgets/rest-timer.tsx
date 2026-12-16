import { HStack, Image, ProgressView, Spacer, Text, VStack } from '@expo/ui/swift-ui';
import { font, foregroundStyle, monospacedDigit, padding, tint } from '@expo/ui/swift-ui/modifiers';
import { createLiveActivity, type LiveActivityEnvironment } from 'expo-widgets';

export interface RestTimerProps {
  /** 'workout' counts up from the workout start; 'rest' counts down to the end of the rest timer. */
  mode: 'workout' | 'rest';
  /** Epoch ms: when the workout (or the rest) started. */
  start: number;
  /** Epoch ms: the end of the rest, or the far end of the workout clock's interval. */
  end: number;
  /** Rest: what is up next. Workout: the next set, or the workout name. */
  next: string;
  accent: string;
}

/** Lock Screen and Dynamic Island Live Activity: the active workout, switching to a rest countdown between sets. Runs in the widget extension: no imports from the app. */
const RestTimer = (props: RestTimerProps, environment: LiveActivityEnvironment) => {
  'widget';
  const rest = props.mode === 'rest';
  const interval = { lower: new Date(props.start), upper: new Date(props.end) };
  const color = environment.isLuminanceReduced ? '#FFFFFF' : props.accent;
  const title = rest ? 'Rest' : 'Workout';
  const icon = rest ? 'timer' : 'dumbbell.fill';
  const clock = (size: number) => (
    <Text timerInterval={interval} countsDown={rest} modifiers={[font({ weight: 'bold', size }), monospacedDigit(), foregroundStyle(color)]} />
  );

  return {
    banner: (
      <VStack spacing={rest ? 10 : 8} modifiers={[padding({ all: 16 })]}>
        <HStack>
          <Image systemName={icon} color={color} />
          <Text modifiers={[font({ weight: 'semibold', size: 15 })]}>{title}</Text>
          <Spacer />
          {clock(28)}
        </HStack>
        {rest ? <ProgressView timerInterval={interval} countsDown modifiers={[tint(color)]} /> : null}
        <Text modifiers={[font({ size: 14 }), foregroundStyle('secondary')]}>{rest ? `Next: ${props.next}` : props.next}</Text>
      </VStack>
    ),
    compactLeading: <Image systemName={icon} color={color} />,
    compactTrailing: clock(15),
    minimal: <Image systemName={icon} color={color} />,
    expandedLeading: (
      <HStack modifiers={[padding({ leading: 8 })]}>
        <Image systemName={icon} color={color} />
        <Text modifiers={[font({ weight: 'semibold' })]}>{title}</Text>
      </HStack>
    ),
    expandedTrailing: clock(24),
    expandedBottom: (
      <VStack spacing={6} modifiers={[padding({ horizontal: 12, bottom: 8 })]}>
        {rest ? <ProgressView timerInterval={interval} countsDown modifiers={[tint(color)]} /> : null}
        <Text modifiers={[font({ size: 13 }), foregroundStyle('secondary')]}>{rest ? `Next: ${props.next}` : props.next}</Text>
      </VStack>
    ),
  };
};

export default createLiveActivity('RestTimer', RestTimer);
