import { relations, sql } from 'drizzle-orm';
import { index, integer, real, sqliteTable, text, uniqueIndex } from 'drizzle-orm/sqlite-core';

const id = () => integer('id').primaryKey({ autoIncrement: true });
const time = (name: string) => integer(name, { mode: 'timestamp_ms' });

export const workouts = sqliteTable(
  'workouts',
  {
    id: id(),
    name: text('name').notNull(),
    notes: text('notes').notNull().default(''),
    startedAt: time('started_at').notNull(),
    endedAt: time('ended_at'),
    routineId: integer('routine_id'),
    /** Running rest timer: when it ends and how long it was set for (for the progress ring). */
    restEndsAt: time('rest_ends_at'),
    restSeconds: integer('rest_seconds'),
  },
  // Every row with no end time indexes the same constant, so a second active workout violates uniqueness.
  (t) => [uniqueIndex('workouts_one_active').on(sql`(1)`).where(sql`${t.endedAt} is null`)],
);

export const workoutExercises = sqliteTable(
  'workout_exercises',
  {
    id: id(),
    workoutId: integer('workout_id')
      .notNull()
      .references(() => workouts.id, { onDelete: 'cascade' }),
    exerciseId: text('exercise_id').notNull(),
    position: integer('position').notNull(),
    notes: text('notes').notNull().default(''),
    /** Exercises sharing a superset id are done back to back; rest starts after the last one. */
    superset: integer('superset'),
    /** Overrides the default rest for this exercise. */
    restSeconds: integer('rest_seconds'),
  },
  (t) => [index('we_workout').on(t.workoutId), index('we_exercise').on(t.exerciseId)],
);

export const SET_KINDS = ['normal', 'warmup', 'drop', 'failure'] as const;
export type SetKind = (typeof SET_KINDS)[number];

export const sets = sqliteTable(
  'sets',
  {
    id: id(),
    workoutExerciseId: integer('workout_exercise_id')
      .notNull()
      .references(() => workoutExercises.id, { onDelete: 'cascade' }),
    position: integer('position').notNull(),
    kind: text('kind', { enum: SET_KINDS }).notNull().default('normal'),
    /** Kilograms; converted for display. */
    weight: real('weight'),
    reps: integer('reps'),
    /** Logged duration, for timed exercises (see lib/measure). */
    seconds: integer('seconds'),
    rpe: real('rpe'),
    /** Rep goal from the routine, shown as a placeholder. */
    targetReps: integer('target_reps'),
    /** Duration goal from the routine, shown as a placeholder. */
    targetSeconds: integer('target_seconds'),
    done: integer('done', { mode: 'boolean' }).notNull().default(false),
    completedAt: time('completed_at'),
  },
  (t) => [index('sets_we').on(t.workoutExerciseId)],
);

export const routines = sqliteTable('routines', {
  id: id(),
  name: text('name').notNull(),
  notes: text('notes').notNull().default(''),
  /** Groups routines that belong to one program. */
  folder: text('folder'),
  position: integer('position').notNull().default(0),
  createdAt: time('created_at').notNull(),
});

export const routineExercises = sqliteTable(
  'routine_exercises',
  {
    id: id(),
    routineId: integer('routine_id')
      .notNull()
      .references(() => routines.id, { onDelete: 'cascade' }),
    exerciseId: text('exercise_id').notNull(),
    position: integer('position').notNull(),
    sets: integer('sets').notNull(),
    reps: integer('reps'),
    /** Per-set target for timed exercises, where reps is unused. */
    seconds: integer('seconds'),
    restSeconds: integer('rest_seconds'),
    superset: integer('superset'),
  },
  (t) => [index('re_routine').on(t.routineId)],
);

export const MEASURES = ['reps', 'time'] as const;
export type Measure = (typeof MEASURES)[number];

export const customExercises = sqliteTable('custom_exercises', {
  id: text('id').primaryKey(),
  name: text('name').notNull(),
  muscle: text('muscle'),
  equipment: text('equipment'),
  /** What a set records: repetitions, or a duration (planks, carries). */
  measure: text('measure', { enum: MEASURES }).notNull().default('reps'),
});

export const kv = sqliteTable('kv', {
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