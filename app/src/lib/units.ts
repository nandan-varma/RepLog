import { formatSeconds } from './measure.ts';
import type { Unit } from './settings';

const LB_PER_KG = 2.20462262;
const round = (n: number, step = 0.1) => Math.round(n / step) * step;

/** Kilograms (storage) → display unit, rounded to 0.1. */
export const toDisplay = (kg: number, unit: Unit) => Math.round((unit === 'lb' ? kg * LB_PER_KG : kg) * 10) / 10;
/** Display unit → kilograms. */
export const fromDisplay = (value: number, unit: Unit) => (unit === 'lb' ? value / LB_PER_KG : value);

/** Epley estimated one-rep max. */
export const oneRepMax = (weight: number, reps: number) => (reps <= 1 ? weight : weight * (1 + reps / 30));

const number = new Intl.NumberFormat(undefined, { maximumFractionDigits: 1 });
export const formatNumber = (n: number) => number.format(n);
/** 19_465 → "19.5k", 1_164_985 → "1.2M". Hand-rolled: Hermes ignores Intl's compact notation. */
export function formatCompact(n: number) {
  const abs = Math.abs(n);
  if (abs >= 1e6) return `${number.format(Math.round(n / 1e5) / 10)}M`;
  if (abs >= 1e4) return `${number.format(Math.round(n / 100) / 10)}k`;
  return number.format(Math.round(n));
}

export const formatWeight = (kg: number | null | undefined, unit: Unit) =>
  kg == null ? '–' : `${formatNumber(toDisplay(kg, unit))} ${unit}`;

/** Timed sets pass `seconds` and read "45s" or "20 kg × 45s"; reps are ignored then. */
export function formatSet(kg: number | null, reps: number | null, unit: Unit, seconds?: number | null) {
  const loaded = kg != null && kg !== 0;
  if (seconds != null) return loaded ? `${formatNumber(toDisplay(kg, unit))} ${unit} × ${formatSeconds(seconds)}` : formatSeconds(seconds);
  return loaded ? `${formatNumber(toDisplay(kg, unit))} × ${reps ?? '–'}` : `${reps ?? '–'} reps`;
}

/** kg → display unit to the hundredth: exact enough for 1.25 kg and 2.5 lb plates (toDisplay's 0.1 would round 1.25 to 1.3). */
const exact = (kg: number, unit: Unit) => Math.round((unit === 'lb' ? kg * LB_PER_KG : kg) * 100) / 100;

/** Plates per side to load `totalKg` on a bar, working in the display unit so plates are exact. */
export function platesPerSide(totalKg: number, barKg: number, platesKg: number[], unit: Unit) {
  const total = exact(totalKg, unit);
  const bar = exact(barKg, unit);
  // Zero or negative plates would never reduce the remainder.
  const available = platesKg.map((p) => exact(p, unit)).filter((p) => p > 0).sort((a, b) => b - a);
  let side = round((total - bar) / 2, 0.05);
  const plates: number[] = [];
  if (side < 0) return { plates, remainder: 0, bar };
  for (const plate of available) {
    while (side + 1e-6 >= plate) {
      plates.push(plate);
      side = round(side - plate, 0.05);
    }
  }
  return { plates, remainder: side, bar };
}

/** Warm-up ramp to a working weight: empty bar, then 40/60/80%, rounded to the increment. */
export function warmupSets(workKg: number, barKg: number, incrementKg: number) {
  if (workKg <= barKg) return [];
  const steps = [
    { pct: 0, reps: 10 },
    { pct: 0.4, reps: 5 },
    { pct: 0.6, reps: 3 },
    { pct: 0.8, reps: 2 },
  ];
  const seen = new Set<number>();
  return steps
    .map(({ pct, reps }) => ({ weight: pct ? Math.max(barKg, round(workKg * pct, incrementKg)) : barKg, reps }))
    .filter(({ weight }) => weight < workKg && !seen.has(weight) && seen.add(weight));
}