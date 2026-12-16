import { useThemeColor } from 'heroui-native';
import { Text, useWindowDimensions, View } from 'react-native';
import { BarChart, LineChart } from 'react-native-gifted-charts';
import { useReducedMotion } from 'react-native-reanimated';
import { useResolveClassNames } from 'uniwind';

/** Content width for full-bleed cards: screen minus the screen and card padding. */
const useChartWidth = (inset: number) => useWindowDimensions().width - inset;

interface TrendProps {
  values: number[];
  height?: number;
  format?: (n: number) => string;
}

/** A smooth area trend with min and max labelled; no axes or grid. */
export function TrendChart({ values, height = 140, format = String }: TrendProps) {
  const [accent, muted] = useThemeColor(['accent', 'muted']);
  const reduceMotion = useReducedMotion();
  const width = useChartWidth(72);
  const max = Math.max(...values);
  const min = Math.min(...values);
  const spacing = values.length > 1 ? width / (values.length - 1) : width;

  return (
    <View className="gap-1">
      <View className="flex-row justify-between">
        <Text className="text-footnote text-muted">Low <Text className="text-accent">{format(min)}</Text></Text>
        <Text className="text-footnote font-semibold text-accent">Best {format(max)}</Text>
      </View>
      <LineChart
        data={values.map((value) => ({ value }))}
        height={height}
        width={width}
        initialSpacing={0}
        endSpacing={0}
        spacing={spacing}
        adjustToWidth
        curved
        areaChart
        isAnimated={!reduceMotion}
        animationDuration={500}
        color={accent}
        thickness={3}
        startFillColor={accent}
        endFillColor={accent}
        startOpacity={0.25}
        endOpacity={0}
        hideDataPoints
        hideRules
        hideYAxisText
        yAxisThickness={0}
        xAxisThickness={0}
        yAxisLabelWidth={0}
        mostNegativeValue={0}
        yAxisOffset={min * 0.95}
        maxValue={(max - min * 0.95) * 1.1 || 1}
        dataPointsColor={muted}
      />
    </View>
  );
}

interface BarsProps {
  data: { label: string; value: number }[];
  height?: number;
}

/** Rounded vertical bars, the latest highlighted. */
export function Bars({ data, height = 120 }: BarsProps) {
  const [accent, base, muted] = useThemeColor(['accent', 'default', 'muted']);
  const reduceMotion = useReducedMotion();
  const axisLabelStyle = useResolveClassNames('text-caption2');
  const width = useChartWidth(72);
  const barWidth = Math.max(8, width / data.length - 8);
  return (
    <BarChart
      data={data.map((d, i) => ({
        value: d.value,
        frontColor: i === data.length - 1 ? accent : d.value ? `${accent}66` : base,
        label: i % 3 === data.length % 3 ? d.label : '',
      }))}
      height={height}
      width={width}
      barWidth={barWidth}
      spacing={(width - barWidth * data.length) / Math.max(data.length - 1, 1)}
      initialSpacing={0}
      endSpacing={0}
      barBorderRadius={6}
      isAnimated={!reduceMotion}
      animationDuration={400}
      hideRules
      hideYAxisText
      yAxisThickness={0}
      xAxisThickness={0}
      yAxisLabelWidth={0}
      xAxisLabelTextStyle={{ ...axisLabelStyle, color: muted }}
      disableScroll
    />
  );
}
