import { Text, View } from 'react-native';
import Animated, { Easing, FadeIn, LayoutAnimationConfig } from 'react-native-reanimated';

/** Each new word eases in: a quick fade with a hair of upward drift. */
const wordIn = FadeIn.duration(260).easing(Easing.out(Easing.cubic));

type Style = { bold?: boolean; italic?: boolean; code?: boolean };
type Word = { text: string; style: Style };
type Block = { kind: 'p' | 'h' | 'li' | 'ol'; marker?: string; words: Word[] };

/** Splits inline markdown (**bold**, *italic*, `code`) into styled words. */
function inline(text: string): Word[] {
  const words: Word[] = [];
  const re = /(\*\*[^*]+\*\*|`[^`]+`|\*[^*\s][^*]*\*|_[^_\s][^_]*_)/g;
  let last = 0;
  const push = (chunk: string, style: Style) => {
    for (const w of chunk.split(/(\s+)/)) if (w.trim()) words.push({ text: w, style });
  };
  for (const m of text.matchAll(re)) {
    push(text.slice(last, m.index), {});
    const t = m[0];
    if (t.startsWith('**')) push(t.slice(2, -2), { bold: true });
    else if (t.startsWith('`')) push(t.slice(1, -1), { code: true });
    else push(t.slice(1, -1), { italic: true });
    last = (m.index ?? 0) + t.length;
  }
  push(text.slice(last), {});
  return words;
}

export function parse(markdown: string): Block[] {
  const blocks: Block[] = [];
  for (const raw of markdown.split('\n')) {
    const line = raw.trim();
    if (!line) continue;
    const heading = line.match(/^#{1,6}\s+(.*)/);
    const bullet = line.match(/^[-*•]\s+(.*)/);
    const ordered = line.match(/^(\d+)[.)]\s+(.*)/);
    if (heading) blocks.push({ kind: 'h', words: inline(heading[1]) });
    else if (bullet) blocks.push({ kind: 'li', marker: '•', words: inline(bullet[1]) });
    else if (ordered) blocks.push({ kind: 'ol', marker: `${ordered[1]}.`, words: inline(ordered[2]) });
    else blocks.push({ kind: 'p', words: inline(line) });
  }
  return blocks;
}

const wordClass = (s: Style, heading: boolean) =>
  [
    heading || s.bold ? 'font-semibold' : '',
    s.italic ? 'italic' : '',
    s.code ? 'rounded bg-default px-1 font-mono text-subhead' : '',
  ].join(' ');

interface MarkdownProps {
  text: string;
  /** While streaming, a trailing half-word is held back so only whole words appear. */
  streaming?: boolean;
  className?: string;
}

/**
 * Chat-sized markdown. Words are laid out individually so each new one can fade in as it streams;
 * words already on screen keep their keys and never re-animate.
 */
export function Markdown({ text, streaming, className = 'text-body text-foreground' }: MarkdownProps) {
  const shown = streaming && !/\s$/.test(text) ? text.replace(/\S+$/, '') : text;
  const blocks = parse(shown);
  return (
    <LayoutAnimationConfig skipEntering={!streaming}>
      <View className="gap-2" accessible accessibilityLabel={text}>
        {blocks.map((b, i) => (
          <View key={i} className="flex-row gap-2">
            {b.marker ? (
              <Text className={`${className} min-w-3 text-muted`} style={{ fontVariant: ['tabular-nums'] }}>
                {b.marker}
              </Text>
            ) : null}
            <View className="min-w-0 flex-1 flex-row flex-wrap" style={{ columnGap: 4.5 }}>
              {b.words.map((w, j) => (
                <Animated.Text key={j} entering={wordIn} className={`${className} ${wordClass(w.style, b.kind === 'h')}`}>
                  {w.text}
                </Animated.Text>
              ))}
            </View>
          </View>
        ))}
      </View>
    </LayoutAnimationConfig>
  );
}