import type { Unit } from '@/db/queries';

const LB_PER_KG = 2.20462262;

const round1 = (n: number) => Math.round(n * 10) / 10;

/** Kilograms (storage) → the user's unit, rounded to 0.1. */
export const toDisplay = (kg: number, unit: Unit) => round1(unit === 'lb' ? kg * LB_PER_KG : kg);

/** The user's unit → kilograms (storage). */
export const fromDisplay = (value: number, unit: Unit) => (unit === 'lb' ? value / LB_PER_KG : value);

/** Epley estimated one-rep max. */
export const estimateOneRepMax = (weight: number, reps: number) => (reps <= 1 ? weight : weight * (1 + reps / 30));

const numberFormat = new Intl.NumberFormat(undefined, { maximumFractionDigits: 1 });
export const formatNumber = (n: number) => numberFormat.format(n);

export const formatWeight = (kg: number | null, unit: Unit) =>
  kg == null ? '–' : `${formatNumber(toDisplay(kg, unit))} ${unit}`;

export const formatSet = (kg: number | null, reps: number | null, unit: Unit) =>
  kg == null ? `${reps ?? '–'} reps` : `${formatNumber(toDisplay(kg, unit))} × ${reps ?? '–'}`;