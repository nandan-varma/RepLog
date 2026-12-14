import { relations } from 'drizzle-orm';
import { index, integer, real, sqliteTable, text } from 'drizzle-orm/sqlite-core';

const id = () => integer('id').primaryKey({ autoIncrement: true });
const timestamp = (name: string) => integer(name, { mode: 'timestamp_ms' });

export const workouts = sqliteTable('workouts', {
  id: id(),
  name: text('name').notNull(),
  startedAt: timestamp('started_at').notNull(),
  endedAt: timestamp('ended_at'),
  /** When the current rest period ends; null when no rest timer is running. */
  restEndsAt: timestamp('rest_ends_at'),
});

export const workoutExercises = sqliteTable('workout_exercises', {
  id: id(),
  workoutId: integer('workout_id')
    .notNull()
    .references(() => workouts.id, { onDelete: 'cascade' }),
  exerciseId: text('exercise_id').notNull(),
  position: integer('position').notNull(),
}, (t) => [index('workout_exercises_workout_idx').on(t.workoutId), index('workout_exercises_exercise_idx').on(t.exerciseId)]);

export const SET_KINDS = ['normal', 'warmup', 'drop', 'failure'] as const;
export type SetKind = (typeof SET_KINDS)[number];

export const sets = sqliteTable('sets', {
  id: id(),
  workoutExerciseId: integer('workout_exercise_id')
    .notNull()
    .references(() => workoutExercises.id, { onDelete: 'cascade' }),
  position: integer('position').notNull(),
  kind: text('kind', { enum: SET_KINDS }).notNull().default('normal'),
  /** Always kilograms; converted for display. */
  weight: real('weight'),
  reps: integer('reps'),
  done: integer('done', { mode: 'boolean' }).notNull().default(false),
}, (t) => [index('sets_workout_exercise_idx').on(t.workoutExerciseId)]);

export const routines = sqliteTable('routines', {
  id: id(),
  name: text('name').notNull(),
  createdAt: timestamp('created_at').notNull(),
});

export const routineExercises = sqliteTable('routine_exercises', {
  id: id(),
  routineId: integer('routine_id')
    .notNull()
    .references(() => routines.id, { onDelete: 'cascade' }),
  exerciseId: text('exercise_id').notNull(),
  position: integer('position').notNull(),
  setCount: integer('set_count').notNull(),
}, (t) => [index('routine_exercises_routine_idx').on(t.routineId)]);

export const customExercises = sqliteTable('custom_exercises', {
  id: text('id').primaryKey(),
  name: text('name').notNull(),
});

export const settings = sqliteTable('settings', {
  key: text('key').primaryKey(),
  value: text('value').notNull(),
});

export const workoutsRelations = relations(workouts, ({ many }) => ({ exercises: many(workoutExercises) }));
export const workoutExercisesRelations = relations(workoutExercises, ({ one, many }) => ({
  workout: one(workouts, { fields: [workoutExercises.workoutId], references: [workouts.id] }),
  sets: many(sets),
}));
export const setsRelations = relations(sets, ({ one }) => ({
  workoutExercise: one(workoutExercises, { fields: [sets.workoutExerciseId], references: [workoutExercises.id] }),
}));
export const routinesRelations = relations(routines, ({ many }) => ({ exercises: many(routineExercises) }));
export const routineExercisesRelations = relations(routineExercises, ({ one }) => ({
  routine: one(routines, { fields: [routineExercises.routineId], references: [routines.id] }),
}));