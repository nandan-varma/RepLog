import { router } from 'expo-router';
import { Alert } from 'react-native';
import { type AgentToolInput, type AgentToolName, agentTools } from 'replog-shared';

import { PROGRAMS } from '@/data/programs';
import {
  addExercises,
  createCustomExercise,
  createRoutine,
  deleteRoutine,
  deleteWorkout,
  discardWorkout,
  finishWorkout,
  installProgram,
  logSets,
  startRoutine,
  startWorkout,
  updateRoutine,
  updateWorkout,
} from '@/db/actions';
import { getActiveWorkout, getExerciseSets, getWorkout, listRoutines, listWorkouts } from '@/db/queries';
import type { Catalog } from '@/lib/catalog';
import { formatDay, formatDuration } from '@/lib/format';
import { getSettings, updateSettings } from '@/lib/settings';
import { computeStats } from '@/lib/stats';
import { formatSeconds } from '@/lib/measure';
import { formatSet, fromDisplay, oneRepMax, toDisplay } from '@/lib/units';

const confirm = (title: string, message?: string, action = 'Yes') =>
  new Promise<boolean>((resolve) =>
    Alert.alert(title, message, [
      { text: 'Cancel', style: 'cancel', onPress: () => resolve(false) },
      { text: action, style: 'destructive', onPress: () => resolve(true) },
    ]),
  );

/** Tools that change data, shown prominently in the chat. */
export const WRITE_TOOLS = new Set<AgentToolName>([
  'install_program', 'create_routine', 'update_routine', 'delete_routine', 'start_workout', 'add_exercises', 'log_sets',
  'finish_workout', 'discard_workout', 'edit_workout', 'delete_workout', 'update_settings', 'create_exercise',
]);

export const TOOL_LABELS: Record<AgentToolName, string> = {
  get_overview: 'Checked your training',
  search_exercises: 'Searched exercises',
  get_exercise_history: 'Looked at exercise history',
  list_workouts: 'Read recent workouts',
  get_stats: 'Checked your stats',
  list_programs: 'Browsed programs',
  install_program: 'Added program',
  create_routine: 'Created routine',
  update_routine: 'Updated routine',
  delete_routine: 'Deleted routine',
  start_workout: 'Started workout',
  add_exercises: 'Added exercises',
  log_sets: 'Logged sets',
  finish_workout: 'Finished workout',
  discard_workout: 'Discarded workout',
  edit_workout: 'Edited workout',
  delete_workout: 'Deleted workout',
  update_settings: 'Updated settings',
  create_exercise: 'Created exercise',
  open_screen: 'Opened screen',
};

/** Runs one coach tool against the local database. Returns compact JSON for the model. */
export async function runTool(name: string, rawInput: unknown, catalog: Catalog): Promise<unknown> {
  if (!(name in agentTools)) throw new Error(`Unknown tool ${name}`);
  const tool = name as AgentToolName;
  const args = <N extends AgentToolName>(n: N) => agentTools[n].inputSchema.parse(rawInput) as AgentToolInput<N>;
  const s = await getSettings();
  const kg = (v: number | null) => (v == null ? null : fromDisplay(v, s.unit));
  const exerciseId = (id: string) => {
    if (catalog.get(id).name === 'Unknown exercise') throw new Error(`No exercise with id ${id}; use search_exercises.`);
    return id;
  };
  type Plan = { exerciseId: string; sets: number; reps?: number; seconds?: number; restSeconds?: number }[];
  const plan = (items: Plan) =>
    items.map((e) => ({ ...e, exerciseId: exerciseId(e.exerciseId) }));
  const describe = async (id: number) => {
    const w = await getWorkout(id);
    if (!w) return null;
    return {
      id: w.id,
      name: w.name,
      date: w.startedAt.toISOString(),
      duration: w.endedAt ? formatDuration(w.endedAt.getTime() - w.startedAt.getTime()) : 'in progress',
      notes: w.notes || undefined,
      exercises: w.exercises.map((e) => ({
        exerciseId: e.exerciseId,
        name: catalog.get(e.exerciseId).name,
        sets: e.sets.map((x) => `${x.kind === 'warmup' ? 'W ' : ''}${formatSet(x.weight, x.reps, s.unit, x.seconds)}${x.done ? '' : ' (planned)'}`),
      })),
    };
  };
  const active = async () => {
    const w = await getActiveWorkout();
    if (!w) throw new Error('No workout is in progress.');
    return w;
  };

  switch (tool) {
    case 'get_overview': {
      const [w, routines, recent] = await Promise.all([getActiveWorkout(), listRoutines(), listWorkouts(10)]);
      return {
        profile: { name: s.name || undefined, unit: s.unit, restSeconds: s.restSeconds, goal: s.goal },
        activeWorkout: w ? await describe(w.id) : null,
        routines: routines.map((r) => ({
          id: r.id,
          name: r.name,
          program: r.folder ?? undefined,
          exercises: r.exercises.map((e) => `${catalog.get(e.exerciseId).name} ${e.sets}×${e.seconds != null ? formatSeconds(e.seconds) : (e.reps ?? '?')}`),
        })),
        recentWorkouts: recent.map((r) => ({ id: r.id, name: r.name, date: formatDay(r.startedAt), sets: r.sets })),
      };
    }
    case 'search_exercises': {
      const { query, muscle, equipment, limit } = args('search_exercises');
      return catalog.search(query, { muscle, equipment }).slice(0, limit).map((e) => ({ id: e.id, name: e.name, muscle: e.primaryMuscles[0], equipment: e.equipment }));
    }
    case 'get_exercise_history': {
      const id = exerciseId(args('get_exercise_history').exerciseId);
      const rows = await getExerciseSets(id);
      const sessions = new Map<number, string[]>();
      let best = 0;
      for (const r of rows) {
        sessions.set(r.workoutId, [...(sessions.get(r.workoutId) ?? []), formatSet(r.weight, r.reps, s.unit, r.seconds)]);
        if (r.kind !== 'warmup' && r.weight && r.reps) best = Math.max(best, oneRepMax(r.weight, r.reps));
      }
      return {
        name: catalog.get(id).name,
        estimatedOneRepMax: best ? `${toDisplay(best, s.unit)} ${s.unit}` : null,
        sessions: [...sessions].slice(0, 10).map(([wid, sets]) => ({ date: formatDay(rows.find((r) => r.workoutId === wid)!.date), sets })),
      };
    }
    case 'list_workouts': {
      const list = await listWorkouts(args('list_workouts').limit);
      return Promise.all(list.map((w) => describe(w.id)));
    }
    case 'get_stats': {
      const st = await computeStats(catalog.get);
      return {
        workoutsThisWeek: st.thisWeek,
        weekStreak: st.streakWeeks,
        totalWorkouts: st.totalWorkouts,
        weeklyVolume: st.weeklyVolume.map((w) => `${w.label}: ${Math.round(toDisplay(w.volume, s.unit))} ${s.unit}`),
        setsPerMuscleLast30Days: Object.fromEntries(st.muscles.map((m) => [m.muscle, m.sets])),
      };
    }
    case 'list_programs':
      return PROGRAMS.map((p) => ({ id: p.id, name: p.name, summary: p.summary, schedule: p.schedule, daysPerWeek: p.daysPerWeek, progression: p.progression, days: p.days.map((d) => d.name) }));
    case 'install_program':
      await installProgram(args('install_program').programId);
      return 'Installed. Its routines are on the Train tab.';
    case 'create_routine': {
      const { name: n, folder, exercises } = args('create_routine');
      return { routineId: await createRoutine({ name: n, folder, exercises: plan(exercises) }) };
    }
    case 'update_routine': {
      const { routineId, name: n, exercises } = args('update_routine');
      if (exercises) {
        const routine = (await listRoutines()).find((r) => r.id === routineId);
        if (!routine) throw new Error('Routine not found.');
        if (!(await confirm(`Replace the exercises in “${routine.name}”?`, 'Its current exercises will be overwritten.', 'Replace'))) return 'The user declined.';
      }
      await updateRoutine(routineId, { name: n, exercises: exercises ? plan(exercises) : undefined });
      return 'Updated.';
    }
    case 'delete_routine': {
      const { routineId } = args('delete_routine');
      const routine = (await listRoutines()).find((r) => r.id === routineId);
      if (!routine) throw new Error('Routine not found.');
      if (!(await confirm(`Delete “${routine.name}”?`))) return 'The user declined.';
      await deleteRoutine(routineId);
      return 'Deleted.';
    }
    case 'start_workout': {
      const { routineId, name: n, exercises } = args('start_workout');
      const id = routineId ? await startRoutine(routineId) : await startWorkout(n ?? 'Workout', exercises ? plan(exercises) : []);
      return { workoutId: id };
    }
    case 'add_exercises':
      await addExercises((await active()).id, plan(args('add_exercises').exercises));
      return 'Added.';
    case 'log_sets': {
      const { exerciseId: id, sets } = args('log_sets');
      const w = (await getActiveWorkout()) ?? (await getWorkout(await startWorkout('Workout')));
      await logSets(w!.id, exerciseId(id), sets.map((x) => ({ ...x, weight: kg(x.weight) })));
      return 'Logged in the current workout.';
    }
    case 'finish_workout': {
      const w = await active();
      const all = w.exercises.flatMap((e) => e.sets);
      const open = all.filter((x) => !x.done).length;
      // Finishing drops every unchecked set (and the whole workout if nothing was checked), so ask first.
      if (open > 0 && !(await confirm('Finish the workout?', `${open} unchecked ${open === 1 ? 'set' : 'sets'} will be removed.`, 'Finish'))) return 'The user declined.';
      const result = await finishWorkout(w.id);
      if (result.removed) return 'Nothing was logged, so the empty workout was removed.';
      return result.healthError ? `Finished and saved. Apple Health sync failed: ${result.healthError}` : 'Finished and saved.';
    }
    case 'discard_workout': {
      const w = await active();
      if (!(await confirm('Discard the current workout?'))) return 'The user declined.';
      await discardWorkout(w.id);
      return 'Discarded.';
    }
    case 'edit_workout': {
      const { workoutId, name: n, notes, date } = args('edit_workout');
      const w = await getWorkout(workoutId);
      if (!w) throw new Error('Workout not found.');
      const startedAt = date ? new Date(date) : undefined;
      const shift = startedAt ? startedAt.getTime() - w.startedAt.getTime() : 0;
      await updateWorkout(workoutId, {
        name: n,
        notes,
        startedAt,
        endedAt: startedAt && w.endedAt ? new Date(w.endedAt.getTime() + shift) : undefined,
      });
      return 'Updated.';
    }
    case 'delete_workout': {
      const { workoutId } = args('delete_workout');
      const w = await getWorkout(workoutId);
      if (!w) throw new Error('Workout not found.');
      if (!(await confirm(`Delete “${w.name}” from ${formatDay(w.startedAt)}?`))) return 'The user declined.';
      await deleteWorkout(workoutId);
      return 'Deleted.';
    }
    case 'update_settings':
      await updateSettings(Object.fromEntries(Object.entries(args('update_settings')).filter(([, v]) => v !== undefined)));
      return 'Saved.';
    case 'create_exercise':
      return { exerciseId: await createCustomExercise(args('create_exercise')) };
    case 'open_screen': {
      const { screen, id } = args('open_screen');
      const routes = {
        train: '/',
        progress: '/progress',
        exercises: '/exercises',
        workout: '/workout/active',
        settings: '/settings',
        programs: '/programs',
        history: '/history',
      } as const;
      if (screen === 'exercise' && id) router.push({ pathname: '/exercise/[id]', params: { id } });
      else if (screen === 'routine' && id) router.push({ pathname: '/routine/[id]', params: { id } });
      else router.push(routes[screen as keyof typeof routes] ?? '/');
      return 'Opened.';
    }
  }
}