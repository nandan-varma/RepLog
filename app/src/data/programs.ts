/** Classic, freely published training programs, expressed as routines of [exerciseId, sets, reps]. */
export interface Program {
  id: string;
  name: string;
  summary: string;
  schedule: string;
  goal: 'strength' | 'muscle' | 'fitness';
  level: 'new' | 'some' | 'experienced';
  equipment: 'gym' | 'dumbbells' | 'none';
  days: { name: string; exercises: [exerciseId: string, sets: number, reps: number][] }[];
}

const SQUAT = 'Barbell_Squat';
const BENCH = 'Barbell_Bench_Press_-_Medium_Grip';
const ROW = 'Bent_Over_Barbell_Row';
const PRESS = 'Standing_Military_Press';
const DEADLIFT = 'Barbell_Deadlift';

export const PROGRAMS: Program[] = [
  {
    id: 'stronglifts',
    name: 'StrongLifts 5×5',
    summary: 'Five big barbell lifts, two alternating workouts. Add weight every session.',
    schedule: '3 days a week, alternate A and B',
    goal: 'strength',
    level: 'new',
    equipment: 'gym',
    days: [
      { name: 'Workout A', exercises: [[SQUAT, 5, 5], [BENCH, 5, 5], [ROW, 5, 5]] },
      { name: 'Workout B', exercises: [[SQUAT, 5, 5], [PRESS, 5, 5], [DEADLIFT, 1, 5]] },
    ],
  },
  {
    id: 'starting-strength',
    name: 'Starting Strength',
    summary: 'The classic novice linear progression built on three sets of five.',
    schedule: '3 days a week, alternate A and B',
    goal: 'strength',
    level: 'new',
    equipment: 'gym',
    days: [
      { name: 'Day A', exercises: [[SQUAT, 3, 5], [PRESS, 3, 5], [DEADLIFT, 1, 5]] },
      { name: 'Day B', exercises: [[SQUAT, 3, 5], [BENCH, 3, 5], ['Power_Clean', 5, 3]] },
    ],
  },
  {
    id: 'full-body',
    name: 'Full Body 3×',
    summary: 'Balanced whole-body sessions for strength and general fitness.',
    schedule: '3 days a week',
    goal: 'fitness',
    level: 'new',
    equipment: 'gym',
    days: [
      { name: 'Full Body A', exercises: [[SQUAT, 3, 8], [BENCH, 3, 8], ['Seated_Cable_Rows', 3, 10], ['Dumbbell_Lunges', 2, 10], ['Plank', 3, 30]] },
      { name: 'Full Body B', exercises: [['Romanian_Deadlift', 3, 8], ['Dumbbell_Shoulder_Press', 3, 10], ['Wide-Grip_Lat_Pulldown', 3, 10], ['Leg_Press', 3, 12], ['Hanging_Leg_Raise', 3, 10]] },
    ],
  },
  {
    id: 'upper-lower',
    name: 'Upper / Lower',
    summary: 'Four days split by upper and lower body. A great step up from full body.',
    schedule: '4 days a week',
    goal: 'muscle',
    level: 'some',
    equipment: 'gym',
    days: [
      { name: 'Upper', exercises: [[BENCH, 4, 6], [ROW, 4, 8], ['Dumbbell_Shoulder_Press', 3, 10], ['Wide-Grip_Lat_Pulldown', 3, 10], ['Barbell_Curl', 3, 10], ['Triceps_Pushdown', 3, 12]] },
      { name: 'Lower', exercises: [[SQUAT, 4, 6], ['Romanian_Deadlift', 3, 8], ['Leg_Press', 3, 10], ['Lying_Leg_Curls', 3, 12], ['Standing_Calf_Raises', 4, 15]] },
    ],
  },
  {
    id: 'ppl',
    name: 'Push Pull Legs',
    summary: 'The popular hypertrophy split. Run it three or six days a week.',
    schedule: '3–6 days a week',
    goal: 'muscle',
    level: 'some',
    equipment: 'gym',
    days: [
      { name: 'Push', exercises: [[BENCH, 4, 8], ['Incline_Dumbbell_Press', 3, 10], ['Dumbbell_Shoulder_Press', 3, 10], ['Side_Lateral_Raise', 3, 15], ['Triceps_Pushdown', 3, 12]] },
      { name: 'Pull', exercises: [[DEADLIFT, 3, 5], ['Pullups', 3, 8], [ROW, 3, 10], ['Face_Pull', 3, 15], ['Barbell_Curl', 3, 10], ['Hammer_Curls', 2, 12]] },
      { name: 'Legs', exercises: [[SQUAT, 4, 8], ['Romanian_Deadlift', 3, 10], ['Leg_Press', 3, 12], ['Lying_Leg_Curls', 3, 12], ['Standing_Calf_Raises', 4, 15]] },
    ],
  },
  {
    id: 'dumbbell',
    name: 'Dumbbells Only',
    summary: 'Two full-body workouts for a home gym with a pair of dumbbells.',
    schedule: '3 days a week',
    goal: 'fitness',
    level: 'new',
    equipment: 'dumbbells',
    days: [
      { name: 'Dumbbell A', exercises: [['Goblet_Squat', 3, 10], ['Dumbbell_Bench_Press', 3, 10], ['One-Arm_Dumbbell_Row', 3, 10], ['Dumbbell_Bicep_Curl', 2, 12], ['Plank', 3, 30]] },
      { name: 'Dumbbell B', exercises: [['Stiff-Legged_Dumbbell_Deadlift', 3, 10], ['Dumbbell_Shoulder_Press', 3, 10], ['Dumbbell_Lunges', 3, 10], ['Hammer_Curls', 2, 12], ['Hanging_Leg_Raise', 3, 10]] },
    ],
  },
  {
    id: 'bodyweight',
    name: 'Bodyweight Basics',
    summary: 'No equipment beyond a bar to hang from. Train anywhere.',
    schedule: '3 days a week',
    goal: 'fitness',
    level: 'new',
    equipment: 'none',
    days: [
      { name: 'Bodyweight', exercises: [['Pushups', 3, 12], ['Pullups', 3, 6], ['Bodyweight_Squat', 3, 20], ['Bodyweight_Walking_Lunge', 3, 12], ['Dips_-_Triceps_Version', 3, 10], ['Plank', 3, 45]] },
    ],
  },
];

