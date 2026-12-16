import { useThemeColor } from 'heroui-native';
import { Text, View } from 'react-native';
import Animated, { cubicBezier, useReducedMotion } from 'react-native-reanimated';

type Style = 'plain' | 'bold' | 'italic' | 'code';
type Run = { text: string; style: Style };
type Block = { kind: 'p' | 'h' | 'li' | 'ol'; marker?: string; runs: Run[] };

/** Keeps inline formatting in runs so settled paragraphs can wrap as a single native text block. */
function inline(text: string): Run[] {
  const runs: Run[] = [];
  const re = /(\*\*[^*]+\*\*|`[^`]+`|\*[^*\s][^*]*\*|_[^_\s][^_]*_)/g;
  let last = 0;
  for (const match of text.matchAll(re)) {
    if (match.index > last) runs.push({ text: text.slice(last, match.index), style: 'plain' });
    const token = match[0];
    if (token.startsWith('**')) runs.push({ text: token.slice(2, -2), style: 'bold' });
    else if (token.startsWith('`')) runs.push({ text: token.slice(1, -1), style: 'code' });
    else runs.push({ text: token.slice(1, -1), style: 'italic' });
    last = match.index + token.length;
  }
  if (last < text.length) runs.push({ text: text.slice(last), style: 'plain' });
  return runs;
}

export function parse(markdown: string): Block[] {
  const blocks: Block[] = [];
  for (const raw of markdown.split('\n')) {
    const line = raw.trim();
    if (!line) continue;
    const heading = line.match(/^#{1,6}\s+(.*)/);
    const bullet = line.match(/^[-*•]\s+(.*)/);
    const ordered = line.match(/^(\d+)[.)]\s+(.*)/);
    if (heading) blocks.push({ kind: 'h', runs: inline(heading[1]) });
    else if (bullet) blocks.push({ kind: 'li', marker: '•', runs: inline(bullet[1]) });
    else if (ordered) blocks.push({ kind: 'ol', marker: `${ordered[1]}.`, runs: inline(ordered[2]) });
    else blocks.push({ kind: 'p', runs: inline(line) });
  }
  return blocks;
}

const inlineClass: Record<Style, string> = {
  plain: '',
  bold: 'font-semibold',
  italic: 'italic',
  code: 'font-mono text-subhead',
};

interface MarkdownProps {
  text: string;
  streaming?: boolean;
  className?: string;
}

/** Only the incoming reply needs word-level views; history renders ordinary native text. */
export function Markdown({ text, streaming, className = 'text-body text-foreground' }: MarkdownProps) {
  const reduced = useReducedMotion();
  const animate = streaming && !reduced;
  const shown = animate && !/\s$/.test(text) ? text.replace(/\S+$/, '') : text;

  return (
    <View className="gap-2">
      {parse(shown).map(({ marker, kind, runs }, index) => {
        const blockClass = `${className} ${kind === 'h' ? 'font-semibold' : ''}`;
        return (
          <View key={index} className="flex-row gap-2">
            {marker ? <Text className={`${className} min-w-3 text-muted tabular-nums`}>{marker}</Text> : null}
            {animate ? (
              <StreamingWords runs={runs} className={blockClass} />
            ) : (
              <Text className={`min-w-0 flex-1 ${blockClass}`}>
                {runs.map(({ text: run, style }, runIndex) =>
                  style === 'plain' ? run : <Text key={runIndex} className={inlineClass[style]}>{run}</Text>,
                )}
              </Text>
            )}
          </View>
        );
      })}
    </View>
  );
}

const wordEase = cubicBezier(0.23, 1, 0.32, 1);
// The native filter cannot blur text on iOS; a fading soft text shadow gives the same hint there.
const wordAnimation = process.env.EXPO_OS === 'ios'
  ? { from: { opacity: 0, textShadowRadius: 2 }, to: { opacity: 1, textShadowRadius: 0 } }
  : { from: { opacity: 0, filter: [{ blur: 1 }] }, to: { opacity: 1, filter: [{ blur: 0 }] } };

function StreamingWords({ runs, className }: { runs: Run[]; className: string }) {
  const foreground = useThemeColor('foreground');
  const words = runs.flatMap(({ text, style }) => (text.match(/\S+/g) ?? []).map((word) => ({ word, style })));

  return (
    <View className="min-w-0 flex-1 flex-row flex-wrap gap-x-1">
      {words.map(({ word, style }, index) => (
        <Animated.Text
          key={index}
          className={`${className} ${inlineClass[style]}`}
          style={{
            textShadowColor: foreground,
            animationName: wordAnimation,
            animationDuration: 220,
            animationTimingFunction: wordEase,
          }}
        >
          {word}
        </Animated.Text>
      ))}
    </View>
  );
}