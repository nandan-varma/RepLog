import { z } from 'zod';

export type ExerciseCategory =
  | 'strength'
  | 'cardio'
  | 'stretching'
  | 'plyometrics'
  | 'powerlifting'
  | 'strongman'
  | 'olympic weightlifting';

export type ExerciseLevel = 'beginner' | 'intermediate' | 'expert';
export type ExerciseForce = 'pull' | 'push' | 'static';
export type ExerciseMechanic = 'compound' | 'isolation';

export const MUSCLE_OPTIONS = [
  'abdominals',
  'abductors',
  'adductors',
  'biceps',
  'calves',
  'chest',
  'forearms',
  'glutes',
  'hamstrings',
  'lats',
  'lower back',
  'middle back',
  'neck',
  'quadriceps',
  'shoulders',
  'traps',
  'triceps',
];

export interface Exercise {
  id: string;
  name: string;
  category: ExerciseCategory;
  level: ExerciseLevel;
  force: ExerciseForce | null;
  mechanic: ExerciseMechanic | null;
  equipment: string | null;
  primaryMuscles: string[];
  secondaryMuscles: string[];
  instructions: string[];
  images: string[];
}

export const tipRequestSchema = z.object({
  exerciseName: z.string(),
  kind: z.enum(['form', 'substitute']),
});
export type TipRequest = z.infer<typeof tipRequestSchema>;

export const coachRequestSchema = z.object({
  message: z.string(),
  context: z.string(),
});
export type CoachRequest = z.infer<typeof coachRequestSchema>;

export const textReplySchema = z.object({ text: z.string() });
export type TextReply = z.infer<typeof textReplySchema>;