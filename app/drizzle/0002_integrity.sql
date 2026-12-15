ALTER TABLE `custom_exercises` ADD `measure` text DEFAULT 'reps' NOT NULL;--> statement-breakpoint
-- Older builds could leave several workouts running. Keep the newest as the active one and close the rest
-- at their last checked-off set (or their start), so the unique index below can be created.
UPDATE `workouts` SET
  `ended_at` = coalesce(
    (SELECT max(`sets`.`completed_at`) FROM `sets`
       JOIN `workout_exercises` ON `workout_exercises`.`id` = `sets`.`workout_exercise_id`
       WHERE `workout_exercises`.`workout_id` = `workouts`.`id`),
    `started_at`),
  `rest_ends_at` = NULL,
  `rest_seconds` = NULL
WHERE `ended_at` IS NULL
  AND `id` != (SELECT `id` FROM `workouts` WHERE `ended_at` IS NULL ORDER BY `started_at` DESC, `id` DESC LIMIT 1);--> statement-breakpoint
CREATE UNIQUE INDEX `workouts_one_active` ON `workouts` ((1)) WHERE "workouts"."ended_at" is null;
