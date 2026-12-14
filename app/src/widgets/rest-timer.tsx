import { HStack, Image, ProgressView, Spacer, Text, VStack } from '@expo/ui/swift-ui';
import { font, foregroundStyle, monospacedDigit, padding, tint } from '@expo/ui/swift-ui/modifiers';
import { createLiveActivity, type LiveActivityEnvironment } from 'expo-widgets';

export interface RestTimerProps {
  /** Epoch ms when the rest started and ends. */
  start: number;
  end: number;
  next: string;
  accent: string;
}

/** Lock Screen and Dynamic Island rest timer. Runs in the widget extension: no imports from the app. */
const RestTimer = (props: RestTimerProps, environment: LiveActivityEnvironment) => {
  'widget';
  const interval = { lower: new Date(props.start), upper: new Date(props.end) };
  const color = environment.isLuminanceReduced ? '#FFFFFF' : props.accent;
  const clock = (size: number) => (
    <Text timerInterval={interval} countsDown modifiers={[font({ weight: 'bold', size }), monospacedDigit(), foregroundStyle(color)]} />
  );

  return {
    banner: (
      <VStack spacing={10} modifiers={[padding({ all: 16 })]}>
        <HStack>
          <Image systemName="timer" color={color} />
          <Text modifiers={[font({ weight: 'semibold', size: 15 })]}>Rest</Text>
          <Spacer />
          {clock(28)}
        </HStack>
        <ProgressView timerInterval={interval} countsDown modifiers={[tint(color)]} />
        <Text modifiers={[font({ size: 14 }), foregroundStyle('secondary')]}>Next: {props.next}</Text>
      </VStack>
    ),
    compactLeading: <Image systemName="timer" color={color} />,
    compactTrailing: clock(15),
    minimal: <Image systemName="timer" color={color} />,
    expandedLeading: (
      <HStack modifiers={[padding({ leading: 8 })]}>
        <Image systemName="timer" color={color} />
        <Text modifiers={[font({ weight: 'semibold' })]}>Rest</Text>
      </HStack>
    ),
    expandedTrailing: clock(24),
    expandedBottom: (
      <VStack spacing={6} modifiers={[padding({ horizontal: 12, bottom: 8 })]}>
        <ProgressView timerInterval={interval} countsDown modifiers={[tint(color)]} />
        <Text modifiers={[font({ size: 13 }), foregroundStyle('secondary')]}>Next: {props.next}</Text>
      </VStack>
    ),
  };
};

export default createLiveActivity('RestTimer', RestTimer);