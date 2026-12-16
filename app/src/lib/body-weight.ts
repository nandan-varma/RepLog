import { useLive } from '@/db/live';

import { getBodyWeights } from './health';
import { useSettings, type Unit } from './settings';
import { formatNumber, toDisplay } from './units';
import { useWeightVersion } from './weight-events';

const FOUR_WEEKS = 28 * 86_400_000;

export function useBodyWeightSummary(enabled: boolean, unit: Unit, now: number) {
  const { demo } = useSettings();
  // The weigh-in screen publishes this after a successful HealthKit or demo save.
  const version = useWeightVersion();
  const result = useLive(
    async () => enabled ? { demo, weights: await getBodyWeights(60) } : null,
    [enabled, demo, version],
    demo && enabled ? ['kv'] : [],
  );
  if (!enabled || !result || result.demo !== demo) return undefined;

  const { weights } = result;
  const latest = weights.at(0);
  const baseline = weights.find((w) => w.date.getTime() <= now - FOUR_WEEKS);
  const change = latest && baseline ? latest.kg - baseline.kg : null;
  const changeLabel = change === null
    ? null
    : `${change > 0 ? '+' : change < 0 ? '−' : '±'}${formatNumber(Math.abs(toDisplay(change, unit)))} ${unit} in 4 weeks`;

  return { weights, latest, changeLabel };
}
