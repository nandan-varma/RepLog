// Display names, search aliases and default ordering for the bundled free-exercise-db catalog.
// Ids never change (they are stored in user data); only what people read and type does.
// Pure module: imported by node tests, so relative imports need `.ts` and no `@/` aliases.

/** [dataset id, display name, comma-separated aliases]. Array order is the popularity order. */
export const CANONICAL: [string, string, string?][] = [
  // Most-logged lifts first (StrengthLog 2025 + Fitbod usage), in rank order.
  ['Barbell_Bench_Press_-_Medium_Grip', 'Bench Press (Barbell)', 'bench, flat bench, flat bench press, barbell bench'],
  ['Barbell_Squat', 'Squat (Barbell)', 'squat, back squat, barbell back squat, high bar squat'],
  ['Barbell_Deadlift', 'Deadlift (Barbell)', 'deadlift, conventional deadlift'],
  ['Wide-Grip_Lat_Pulldown', 'Lat Pulldown', 'lat pull down, lat pulldowns, pulldown, wide grip pulldown'],
  ['Standing_Military_Press', 'Overhead Press (Barbell)', 'ohp, overhead press, military press, strict press, standing press, shoulder press barbell'],
  ['Bent_Over_Barbell_Row', 'Bent Over Row (Barbell)', 'barbell row, bb row, bent over row, bent over barbell row'],
  ['Side_Lateral_Raise', 'Lateral Raise (Dumbbell)', 'lateral raises, side raise, side lateral raise, side delt raise, lat raise'],
  ['Leg_Extensions', 'Leg Extension', 'leg extensions, quad extension'],
  ['Leg_Press', 'Leg Press', 'leg presses, sled leg press'],
  ['Barbell_Curl', 'Barbell Curl', 'bb curl, bicep curl barbell, straight bar curl'],
  ['Triceps_Pushdown', 'Triceps Pushdown (Cable)', 'tricep pushdown, triceps pressdown, pushdown, cable pushdown'],
  ['Incline_Dumbbell_Press', 'Incline Bench Press (Dumbbell)', 'incline dumbbell press, incline db press, incline press'],
  ['Dumbbell_Bicep_Curl', 'Dumbbell Curl', 'db curl, bicep curl, biceps curl, dumbbell bicep curl'],
  ['Pullups', 'Pull-up', 'pullup, pull up, pullups, pull ups'],
  ['Seated_Cable_Rows', 'Seated Cable Row', 'cable row, seated row, low row'],
  ['Triceps_Pushdown_-_Rope_Attachment', 'Triceps Pushdown (Rope)', 'tricep pushdown rope, rope pushdown, rope pressdown'],
  ['Lying_Leg_Curls', 'Lying Leg Curl', 'hamstring curl, prone leg curl, leg curl'],
  ['Bent_Over_Two-Dumbbell_Row', 'Bent Over Row (Dumbbell)', 'dumbbell row, db row, bent over dumbbell row'],
  ['Dumbbell_Shoulder_Press', 'Seated Shoulder Press (Dumbbell)', 'dumbbell shoulder press, db shoulder press, dumbbell ohp, dumbbell overhead press, shoulder press'],
  ['Romanian_Deadlift', 'Romanian Deadlift', 'rdl, romanian dl, barbell rdl'],
  ['Kettlebell_One-Legged_Deadlift', 'Single-Leg Romanian Deadlift', 'single leg rdl, sl rdl, single leg deadlift, one legged deadlift, kettlebell single leg deadlift'],
  ['Seated_Leg_Curl', 'Seated Leg Curl', 'seated hamstring curl, leg curl'],
  ['Hammer_Curls', 'Hammer Curl', 'hammer curls, db hammer curl, neutral grip curl'],
  ['Cable_Crossover', 'Chest Fly (Cable)', 'cable fly, cable flye, cable crossover, cable chest fly, crossover'],
  ['Dumbbell_Bench_Press', 'Bench Press (Dumbbell)', 'dumbbell bench, db bench, flat dumbbell press, dumbbell press'],
  ['Face_Pull', 'Face Pull', 'face pulls, rope face pull, cable face pull'],
  // Rest of the canonical list, in the research order.
  ['Barbell_Incline_Bench_Press_-_Medium_Grip', 'Incline Bench Press (Barbell)', 'incline bench, incline barbell press, incline press'],
  ['Banded_Incline_Bench_Press', 'Incline Bench Press (Banded)', 'band incline press, banded incline press, resistance band incline bench'],
  ['Decline_Barbell_Bench_Press', 'Decline Bench Press (Barbell)', 'decline bench, decline press'],
  ['Dumbbell_Flyes', 'Chest Fly (Dumbbell)', 'dumbbell fly, dumbbell flye, db fly, chest flies, pec fly'],
  ['Leverage_Chest_Press', 'Chest Press (Machine)', 'machine chest press, seated chest press, plate loaded chest press'],
  ['Butterfly', 'Pec Deck', 'pec fly machine, butterfly, machine fly, pec fly'],
  ['Pushups', 'Push-up', 'pushup, push up, pushups, press up, press-up'],
  ['Dips_-_Triceps_Version', 'Dip', 'dips, tricep dip, triceps dip, parallel bar dip'],
  ['Straight-Arm_Dumbbell_Pullover', 'Pullover (Dumbbell)', 'dumbbell pullover, db pullover, pullover'],
  ['Sumo_Deadlift', 'Sumo Deadlift', 'sumo dl, barbell sumo deadlift'],
  ['Trap_Bar_Deadlift', 'Trap Bar Deadlift', 'hex bar deadlift, hex deadlift, trap bar dl'],
  ['Dumbbell_Deadlift', 'Deadlift (Dumbbell)', 'dumbbell deadlift, db deadlift, dumbbell dl'],
  ['Smith_Machine_Deadlift', 'Deadlift (Smith Machine)', 'smith deadlift, smith machine deadlift'],
  ['Rack_Pulls', 'Rack Pull', 'rack pulls, block pull'],
  ['Dumbbell_Incline_Row', 'Chest-Supported Row', 'chest supported row, incline row, incline dumbbell row, seal row'],
  ['Machine_Chest_Supported_Row', 'Chest-Supported Row (Machine)', 'machine chest supported row, chest supported row machine, supported row, seal row machine'],
  ['T-Bar_Row_with_Handle', 'T-Bar Row', 't bar row, tbar row, landmine row'],
  ['Machine_T-Bar_Row', 'T-Bar Row (Machine)', 't bar row machine, chest supported t bar row, plate loaded t bar row'],
  ['Pendlay_Row', 'Pendlay Row', 'pendlay, dead stop row, barbell pendlay row'],
  ['Meadows_Row', 'Meadows Row', 'landmine meadows row, meadows rows'],
  ['Chin-Up', 'Chin-up', 'chinup, chin up, chin ups, chinups'],
  ['V-Bar_Pullup', 'Neutral-Grip Pull-up', 'neutral grip pullup, neutral grip pull up, hammer grip pull-up, v bar pull up'],
  ['Straight-Arm_Pulldown', 'Straight-Arm Pulldown', 'straight arm pulldown, lat prayer, cable pullover'],
  ['Inverted_Row', 'Inverted Row', 'body row, australian pull-up, bodyweight row'],
  ['Hyperextensions_Back_Extensions', 'Back Extension', 'back extensions, hyperextension, hyperextensions, 45 degree back extension'],
  ['Leverage_Iso_Row', 'Machine Row', 'iso row, plate loaded row, row machine'],
  ['Banded_Row', 'Row (Banded)', 'band row, resistance band row, banded rows'],
  ['Barbell_Shrug', 'Shrug (Barbell)', 'barbell shrugs, bb shrug, traps shrug'],
  ['Dumbbell_Shrug', 'Shrug (Dumbbell)', 'dumbbell shrugs, db shrug'],
  ['Arnold_Dumbbell_Press', 'Arnold Press', 'arnold dumbbell press, arnolds'],
  ['Cable_Seated_Lateral_Raise', 'Lateral Raise (Cable)', 'cable lateral raise, cable side raise, cable lat raise'],
  ['Machine_Lateral_Raise', 'Lateral Raise (Machine)', 'machine lateral raise, machine side raise, lateral raise machine, machine lat raise'],
  ['Front_Dumbbell_Raise', 'Front Raise (Dumbbell)', 'front raise, front raises, db front raise'],
  ['Reverse_Flyes', 'Rear Delt Fly (Dumbbell)', 'rear delt fly, rear delt flye, reverse fly, reverse flye, bent over reverse fly, rear delt raise'],
  ['Reverse_Machine_Flyes', 'Reverse Pec Deck', 'rear delt fly machine, rear delt machine, reverse fly machine, reverse pec fly'],
  ['Banded_Face_Pull', 'Face Pull (Banded)', 'band face pull, banded face pulls, resistance band face pull'],
  ['Upright_Barbell_Row', 'Upright Row', 'upright rows, barbell upright row'],
  ['Leverage_Shoulder_Press', 'Shoulder Press (Machine)', 'machine shoulder press, machine overhead press'],
  ['Landmine_Press', 'Landmine Press', 'landmine shoulder press, angled barbell press, landmine presses'],
  ['EZ-Bar_Curl', 'EZ-Bar Curl', 'ez bar curl, ez curl, curl bar curl, preacher ez'],
  ['Incline_Dumbbell_Curl', 'Incline Dumbbell Curl', 'incline curl, incline db curl'],
  ['Preacher_Curl', 'Preacher Curl', 'preacher curls, ez bar preacher curl'],
  ['Cable_Hammer_Curls_-_Rope_Attachment', 'Hammer Curl (Cable)', 'rope hammer curl, cable hammer curl, rope hammer curls, cable rope curl'],
  ['Standing_Biceps_Cable_Curl', 'Cable Curl', 'cable biceps curl, standing cable curl'],
  ['Concentration_Curls', 'Concentration Curl', 'concentration curls'],
  ['Spider_Curl', 'Spider Curl', 'spider curls'],
  ['Close-Grip_Barbell_Bench_Press', 'Close-Grip Bench Press', 'close grip bench, cgbp, narrow grip bench press'],
  ['Standing_Dumbbell_Triceps_Extension', 'Overhead Triceps Extension', 'overhead tricep extension, french press, dumbbell overhead extension'],
  ['EZ-Bar_Skullcrusher', 'Skullcrusher', 'skull crusher, skull crushers, skullcrushers, lying triceps extension, ez bar skullcrusher, nose breaker'],
  ['Bench_Dips', 'Bench Dip', 'bench dips, tricep bench dip'],
  ['Push-Ups_-_Close_Triceps_Position', 'Diamond Push-up', 'diamond pushup, diamond push up, close grip push-up'],
  ['Tricep_Dumbbell_Kickback', 'Triceps Kickback', 'tricep kickback, dumbbell kickback, kickbacks'],
  ['Front_Barbell_Squat', 'Front Squat', 'barbell front squat, bb front squat'],
  ['Bodyweight_Squat', 'Squat (Bodyweight)', 'air squat, bodyweight squat, bw squat'],
  ['Goblet_Squat', 'Goblet Squat', 'dumbbell goblet squat, kettlebell goblet squat'],
  ['Pistol_Squat', 'Pistol Squat', 'single leg squat, one leg squat, pistol squats, pistol'],
  // The dataset's split squat is rear foot elevated (see its instructions): a Bulgarian split squat.
  ['Split_Squat_with_Dumbbells', 'Bulgarian Split Squat', 'bss, rear foot elevated split squat, rfess, split squat, dumbbell split squat'],
  ['Smith_Machine_Bulgarian_Split_Squat', 'Bulgarian Split Squat (Smith Machine)', 'smith bulgarian split squat, smith bss, smith machine split squat'],
  ['Smith_Machine_Squat', 'Smith Machine Squat', 'smith squat'],
  ['Smith_Machine_Hack_Squat', 'Hack Squat (Smith Machine)', 'smith hack squat, smith machine hack squat'],
  ['Belt_Squat', 'Belt Squat', 'belt squat machine, belt squats'],
  ['Landmine_Squat', 'Squat (Landmine)', 'landmine squat, landmine squats'],
  ['Dumbbell_Lunges', 'Lunge (Dumbbell)', 'dumbbell lunge, db lunge, lunges'],
  ['Barbell_Lunge', 'Lunge (Barbell)', 'barbell lunges, bb lunge'],
  ['Barbell_Walking_Lunge', 'Walking Lunge (Barbell)', 'walking lunges, barbell walking lunges'],
  ['Bodyweight_Walking_Lunge', 'Walking Lunge (Bodyweight)', 'walking lunges, bodyweight walking lunges'],
  ['Dumbbell_Rear_Lunge', 'Reverse Lunge (Dumbbell)', 'reverse lunge, rear lunge, db reverse lunge, dumbbell rear lunge'],
  ['Smith_Machine_Reverse_Lunge', 'Reverse Lunge (Smith Machine)', 'smith reverse lunge, smith machine rear lunge'],
  ['Dumbbell_Step_Ups', 'Step-up (Dumbbell)', 'step up, step ups, stepup, dumbbell step up, db step up'],
  ['Barbell_Step_Ups', 'Step-up (Barbell)', 'step up, step ups, stepup, barbell step up'],
  ['Barbell_Hip_Thrust', 'Hip Thrust', 'hip thrusts, barbell hip thrust, glute thrust'],
  ['Dumbbell_Hip_Thrust', 'Hip Thrust (Dumbbell)', 'dumbbell hip thrust, db hip thrust'],
  ['Smith_Machine_Hip_Thrust', 'Hip Thrust (Smith Machine)', 'smith hip thrust, smith machine hip thrusts'],
  ['Butt_Lift_Bridge', 'Glute Bridge', 'glute bridges, bridge, hip bridge, bodyweight glute bridge'],
  ['Banded_Glute_Bridge', 'Glute Bridge (Banded)', 'banded glute bridge, band glute bridge, resistance band glute bridge'],
  ['Banded_Hip_Thrust', 'Hip Thrust (Banded)', 'banded hip thrust, band hip thrust, resistance band hip thrust'],
  ['Good_Morning', 'Good Morning', 'good mornings, barbell good morning'],
  ['Smith_Machine_Good_Morning', 'Good Morning (Smith Machine)', 'smith good morning, smith machine good mornings'],
  ['Thigh_Abductor', 'Hip Abduction', 'hip abductor, abductor machine, thigh abductor, abduction machine'],
  ['Thigh_Adductor', 'Hip Adduction', 'hip adductor, adductor machine, thigh adductor, adduction machine'],
  ['Glute_Kickback', 'Glute Kickback', 'glute kickbacks, machine glute kickback, donkey kick'],
  ['One-Legged_Cable_Kickback', 'Glute Kickback (Cable)', 'cable kickback, cable glute kickback, cable donkey kick, ankle strap kickback'],
  ['Banded_Kickback', 'Kickback (Banded)', 'band kickback, banded glute kickback, resistance band kickback'],
  ['Pull_Through', 'Cable Pull-Through', 'cable pull through, pull through, pullthrough'],
  ['Stiff-Legged_Barbell_Deadlift', 'Stiff-Leg Deadlift (Barbell)', 'stiff leg deadlift, sldl, straight leg deadlift, stiff legged deadlift'],
  ['Stiff-Legged_Dumbbell_Deadlift', 'Stiff-Leg Deadlift (Dumbbell)', 'stiff leg deadlift, dumbbell sldl, dumbbell rdl, db stiff leg deadlift, stiff legged dumbbell deadlift'],
  ['Smith_Machine_Romanian_Deadlift', 'Romanian Deadlift (Smith Machine)', 'smith rdl, smith machine rdl, smith romanian deadlift'],
  ['Kettlebell_Romanian_Deadlift', 'Romanian Deadlift (Kettlebell)', 'kettlebell rdl, kb rdl, kb romanian deadlift'],
  ['Landmine_Romanian_Deadlift', 'Romanian Deadlift (Landmine)', 'landmine rdl'],
  ['Standing_Calf_Raises', 'Standing Calf Raise', 'calf raise, calf raises, standing calf raises'],
  ['Seated_Calf_Raise', 'Seated Calf Raise', 'seated calf raises'],
  ['Calf_Press', 'Calf Press', 'calf press machine, leg press calf raise'],
  ['Donkey_Calf_Raises', 'Donkey Calf Raise', 'donkey calf raises'],
  ['Plank', 'Plank', 'front plank, forearm plank'],
  ['Dead_Hang', 'Dead Hang', 'bar hang, passive hang, hang from bar, pull-up bar hang'],
  ['Side_Bridge', 'Side Plank', 'side bridge'],
  ['Hanging_Leg_Raise', 'Hanging Leg Raise', 'hanging leg raises, hanging knee raise, captain chair'],
  ['Flat_Bench_Lying_Leg_Raise', 'Lying Leg Raise', 'lying leg raises, flat bench leg raise'],
  ['Cable_Crunch', 'Cable Crunch', 'cable crunches, kneeling cable crunch, rope crunch'],
  ['Ab_Roller', 'Ab Wheel Rollout', 'ab roller, ab wheel, rollout, ab rollout'],
  ['Russian_Twist', 'Russian Twist', 'russian twists'],
  ['Dead_Bug', 'Dead Bug', 'deadbug, dead bugs'],
  ['Hollow_Body_Hold', 'Hollow Body Hold', 'hollow hold, hollow body'],
  ['Sit-Up', 'Sit-up', 'situp, sit up, sit ups, situps'],
  ['Crunches', 'Crunch', 'crunches, ab crunch'],
  ['Pallof_Press', 'Pallof Press', 'pallof, anti-rotation press'],
  ['Farmers_Walk', "Farmer's Carry", 'farmers walk, farmer walk, farmers carry, farmer carry, loaded carry'],
  ['Mountain_Climbers', 'Mountain Climber', 'mountain climbers'],
  ['Burpee', 'Burpee', 'burpees'],
  ['Palms-Up_Barbell_Wrist_Curl_Over_A_Bench', 'Wrist Curl', 'barbell wrist curl, wrist curls, forearm curl'],
  ['Palms-Down_Wrist_Curl_Over_A_Bench', 'Reverse Wrist Curl', 'reverse wrist curls, wrist extension, forearm extension'],
  ['Reverse_Barbell_Curl', 'Reverse Curl', 'reverse curls, reverse grip curl, barbell reverse curl'],
  ['Plate_Pinch', 'Plate Pinch', 'pinch grip, plate pinches'],
  ['Power_Clean', 'Power Clean', 'clean'],
  ['Power_Snatch', 'Power Snatch'],
  ['Clean_and_Jerk', 'Clean and Jerk', 'clean & jerk'],
  ['Sled_Push', 'Sled Push', 'prowler push'],
  ['Front_Box_Jump', 'Box Jump', 'box jumps'],
  ['Rope_Jumping', 'Jump Rope', 'skipping, skipping rope, rope jump'],
  // Not on the research list, but common enough that the name matters.
  ['One-Arm_Dumbbell_Row', 'One-Arm Dumbbell Row', 'single arm row, one arm row, db row, dumbbell row, kroc row'],
];

const EQUIPMENT_ALIAS: Record<string, string[]> = {
  Barbell: ['barbell', 'bb'],
  Dumbbell: ['dumbbell', 'db'],
  Cable: ['cable'],
  Machine: ['machine'],
  Bodyweight: ['bodyweight', 'bw'],
  Rope: ['rope'],
};

// Plural / spelling fixes applied word by word; only forms that are never meaningful plurals.
const WORDS: Record<string, string> = {
  curls: 'Curl', raises: 'Raise', rows: 'Row', crunches: 'Crunch', presses: 'Press', squats: 'Squat',
  lunges: 'Lunge', flyes: 'Fly', flye: 'Fly', shrugs: 'Shrug', dips: 'Dip', pulldowns: 'Pulldown',
  extensions: 'Extension', twists: 'Twist', deadlifts: 'Deadlift', swings: 'Swing', cleans: 'Clean',
  jerks: 'Jerk', climbers: 'Climber', kickbacks: 'Kickback', bicep: 'Biceps', tricep: 'Triceps',
  pullovers: 'Pullover', chins: 'Chin',
};

/** Deterministic display cleanup for entries with no hand-written name. Keeps the name when unsure. */
export function cleanName(name: string): string {
  let s = name.trim();
  // "X - Y Version" / "X - Y Grip" -> "X (Y)"; any further " - " becomes a comma.
  const dash = s.match(/^(.+?) - ?(.+)$/);
  if (dash) s = `${dash[1]} (${dash[2].replace(/ - /g, ', ').replace(/ Version$/, '')})`;
  s = s
    .replace(/\bPull[- ]?Ups?\b/gi, 'Pull-up')
    .replace(/\bChin[- ]?Ups?\b/gi, 'Chin-up')
    .replace(/\bPush[- ]?Ups?\b/gi, 'Push-up')
    .replace(/\bSit[- ]?Ups?\b/gi, 'Sit-up')
    .replace(/\bStep[- ]?Ups?\b/gi, 'Step-up')
    .replace(/\bOne Arm\b/gi, 'One-Arm')
    .replace(/\bOne Leg(ged)?\b/gi, (_, g) => (g ? 'One-Legged' : 'One-Leg'))
    .replace(/\bSingle Leg\b/gi, 'Single-Leg')
    .replace(/\bClose Grip\b/gi, 'Close-Grip')
    .replace(/\bEZ[- ]Bar\b/gi, 'EZ-Bar')
    .replace(/\bT Bar\b/gi, 'T-Bar')
    .replace(/[A-Za-z]+/g, (w) => WORDS[w.toLowerCase()] ?? w);
  return s.replace(/\s+/g, ' ');
}

export interface RawExercise {
  id: string;
  name: string;
  category: string;
}

export interface Naming {
  name: string;
  aliases: string[];
  /** Position in the default (empty search) order; lower is more popular. */
  order: number;
}

const canonical = new Map(CANONICAL.map(([id, name, aliases], i) => [id, { name, aliases, i }]));
const LAST = new Set(['plyometrics', 'cardio', 'stretching']);

const parseAliases = (s = '') => s.split(',').map((a) => a.trim()).filter(Boolean);

/** "Bench Press (Barbell)" -> "barbell bench press", "bb bench press", "bench press barbell", ... */
function equipmentAliases(name: string) {
  const m = name.match(/^(.+) \((\w+)\)$/);
  const tags = m && EQUIPMENT_ALIAS[m[2]];
  if (!m || !tags) return [];
  return tags.flatMap((t) => [`${t} ${m[1]}`, `${m[1]} ${t}`]).map((a) => a.toLowerCase());
}

/**
 * Display name, aliases (including the original dataset name) and default order for every bundled exercise.
 * Order: canonical lifts by popularity, other strength-type entries A-Z, then plyometrics, cardio, stretching.
 */
export function nameExercises(raw: RawExercise[]): Map<string, Naming> {
  const cleaned = raw.map((e) => ({ e, name: canonical.get(e.id)?.name ?? cleanName(e.name) }));
  // A cleanup that collides with another display name falls back to the dataset name, dash-formatted only.
  const taken = new Map<string, number>();
  for (const c of cleaned) taken.set(c.name.toLowerCase(), (taken.get(c.name.toLowerCase()) ?? 0) + 1);
  for (const c of cleaned) {
    if (!canonical.has(c.e.id) && taken.get(c.name.toLowerCase())! > 1) c.name = c.e.name.replace(/ - (.+)$/, ' ($1)');
  }

  const rest = cleaned
    .filter((c) => !canonical.has(c.e.id))
    .sort((a, b) => Number(LAST.has(a.e.category)) - Number(LAST.has(b.e.category)) || a.name.localeCompare(b.name));
  const restIndex = new Map(rest.map((c, i) => [c.e.id, i]));
  const out = new Map<string, Naming>();
  for (const c of cleaned) {
    const hand = canonical.get(c.e.id);
    const aliases = [...parseAliases(hand?.aliases), ...equipmentAliases(c.name)];
    if (c.e.name !== c.name) aliases.push(c.e.name.toLowerCase());
    out.set(c.e.id, { name: c.name, aliases, order: hand ? hand.i : CANONICAL.length + restIndex.get(c.e.id)! });
  }
  return out;
}

const MUSCLES: Record<string, string> = { abdominals: 'Abs', quadriceps: 'Quads', 'middle back': 'Upper Back' };
const EQUIPMENT: Record<string, string> = {
  'body only': 'Bodyweight', 'e-z curl bar': 'EZ Bar', kettlebells: 'Kettlebell', bands: 'Band',
  'foam roll': 'Foam Roller', 'medicine ball': 'Medicine Ball', 'exercise ball': 'Exercise Ball',
};

const titleCase = (s: string) => s.replace(/\b[a-z]/g, (c) => c.toUpperCase());

export const muscleLabel = (m: string) => MUSCLES[m] ?? titleCase(m);

/** Null for missing or "other", which carries no information; callers skip it. */
export function equipmentLabel(e: string | null | undefined) {
  if (!e || e === 'other') return null;
  return EQUIPMENT[e] ?? titleCase(e);
}