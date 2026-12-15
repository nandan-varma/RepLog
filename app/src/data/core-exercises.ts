// Lifts people log all the time that have no line-art demo. The exercise browser lists these next to the illustrated
// exercises; everything else without a demo stays reachable through search or the "All exercises" chip.
// Pure module (imported by node tests): relative imports need `.ts`.
export const CORE_UNILLUSTRATED: readonly string[] = [
  'Power_Clean',
  'Stiff-Legged_Barbell_Deadlift',
  'Sit-Up',
  'Sled_Push',
  'Front_Box_Jump',
  'Power_Snatch',
  'Clean_and_Jerk',
  'Dumbbell_Incline_Row',
];
