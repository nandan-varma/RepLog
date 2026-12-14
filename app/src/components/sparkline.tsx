import { View } from 'react-native';
import Svg, { Circle, Polyline } from 'react-native-svg';

interface SparklineProps {
  values: number[];
  color: string;
  height?: number;
}

/** A minimal trend line; values are plotted left (oldest) to right (newest). */
export function Sparkline({ values, color, height = 140 }: SparklineProps) {
  const width = 300;
  const pad = 8;
  const min = Math.min(...values);
  const range = Math.max(...values) - min || 1;
  const points = values.map((v, i) => ({
    x: pad + (i / Math.max(values.length - 1, 1)) * (width - pad * 2),
    y: pad + (1 - (v - min) / range) * (height - pad * 2),
  }));
  const last = points.at(-1)!;

  return (
    <View style={{ height }}>
      <Svg width="100%" height={height} viewBox={`0 0 ${width} ${height}`} preserveAspectRatio="none">
        <Polyline
          points={points.map((p) => `${p.x},${p.y}`).join(' ')}
          fill="none"
          stroke={color}
          strokeWidth={3}
          strokeLinejoin="round"
          strokeLinecap="round"
        />
        <Circle cx={last.x} cy={last.y} r={5} fill={color} />
      </Svg>
    </View>
  );
}