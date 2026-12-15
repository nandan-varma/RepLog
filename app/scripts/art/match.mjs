// Maps catalog exercises to line art by normalised name tokens. Deliberately conservative: a match must be the
// same movement; grip / stance wording may differ, implement class (barbell vs dumbbell vs cable...) may not.

const PHRASES = [
  [/e-?z[ -]?(curl )?bar|ez-?bar/g, 'ezbar'], [/smith machine/g, 'smith'], [/\b(one|single)[ -](arm(ed)?|handed)\b/g, 'onearm'],
  [/\b(one|single)[ -](leg(ged)?)\b/g, 'oneleg'], [/push[ -]?ups?\b/g, 'pushup'], [/pull[ -]?ups?\b/g, 'pullup'], [/chin[ -]?ups?\b/g, 'chinup'],
  [/sit[ -]?ups?\b/g, 'situp'], [/dead[ -]?lifts?\b/g, 'deadlift'], [/skull[ -]?crushers?\b/g, 'skullcrusher'], [/pull[ -]?downs?\b/g, 'pulldown'],
  [/push[ -]?downs?\b/g, 'pushdown'], [/fly'?s|flyes?|flies/g, 'fly'], [/step[ -]?ups?\b/g, 'stepup'], [/hyper[ -]?extensions?/g, 'backextension'],
  [/back extensions?/g, 'backextension'], [/e-z/g, 'ez'], [/trap bar|hex bar/g, 'trapbar'], [/lever(age)?|selectorized/g, 'machine'],
  [/dumb-?bells?/g, 'dumbbell'], [/bar-?bells?/g, 'barbell'], [/kettle-?bells?/g, 'kettlebell'], [/bodyweight|body only|body weight|\bbody\b/g, 'bodyweight'],
  [/resistance bands?|exercise bands?|\bbands?\b|banded/g, 'band'], [/\bdb\b/g, 'dumbbell'], [/\bbb\b/g, 'barbell'], [/\bkb\b/g, 'kettlebell'],
  [/romanian dead ?lift|\brdl\b/g, 'romanian deadlift'], [/jumping jacks?/g, 'jumpingjack'], [/\bcrossover\b/g, 'crossover'],
  [/lunges?\b/g, 'lunge'], [/\bglutes?\b/g, 'glute'], [/calves/g, 'calf'], [/curtsy|curtsey/g, 'curtsy'], [/bench dips?/g, 'benchdip'], [/hang clean/g, 'hangclean'],
];
const STOP = new Set(['the', 'a', 'an', 'with', 'using', 'on', 'and', 'of', 'in', 'for']);
const EQ = new Set(['barbell', 'dumbbell', 'cable', 'machine', 'kettlebell', 'band', 'smith', 'ezbar', 'landmine', 'trapbar', 'bodyweight', 'rope', 'plate', 'ball']);
const SOFT = new Set(['grip', 'medium', 'version', 'wide', 'narrow', 'close', 'neutral', 'underhand', 'overhand', 'supinated', 'pronated', 'palms', 'standard', 'regular', 'stance', 'normal', 'alternate', 'alternating', 'weighted']);
const CLASS = { barbell: 'bar', ezbar: 'bar', smith: 'smith', landmine: 'landmine', trapbar: 'trapbar', dumbbell: 'hand', kettlebell: 'hand', cable: 'pulley', rope: 'pulley', machine: 'machine', band: 'band', bodyweight: 'body', plate: 'plate', ball: 'ball' };

const stem = (w) => (w.length > 3 && /s$/.test(w) && !/(ss|us|is)$/.test(w) ? (/ches$/.test(w) ? w.slice(0, -2) : w.slice(0, -1)) : w);

export function tokens(name) {
  let s = name.toLowerCase().replace(/&/g, ' and ').replace(/[’']s\b/g, 's');
  for (const [re, to] of PHRASES) s = s.replace(re, ` ${to} `);
  return s.split(/[^a-z0-9]+/).filter((w) => w && !STOP.has(w)).map(stem);
}

const FIELD_EQ = { 'body only': 'bodyweight', barbell: 'barbell', dumbbell: 'dumbbell', cable: 'cable', machine: 'machine', kettlebells: 'kettlebell', bands: 'band', 'e-z curl bar': 'ezbar', 'medicine ball': 'ball', 'exercise ball': 'ball' };
const ART_FIELD_EQ = { barbell: 'barbell', dumbbell: 'dumbbell', dumbbells: 'dumbbell', cable: 'cable', machine: 'machine', 'smith machine': 'smith', body: 'bodyweight', bodyweight: 'bodyweight', 'resistance band': 'band', 'exercise band': 'band', kettlebell: 'kettlebell', 'weight plate': 'plate', plate: 'plate' };

/** { moves: sorted unique movement tokens, soft: sorted soft tokens, eq: Set of implement tokens, all: sorted string } */
export function profile(name, fieldEquipment = []) {
  const t = tokens(name);
  const eq = new Set(t.filter((w) => EQ.has(w)));
  if (!eq.size) for (const f of fieldEquipment) { const m = FIELD_EQ[f] ?? ART_FIELD_EQ[String(f).toLowerCase()]; if (m) eq.add(m); }
  const moves = [...new Set(t.filter((w) => !EQ.has(w) && !SOFT.has(w)))].sort();
  const soft = [...new Set(t.filter((w) => SOFT.has(w)))].sort();
  return { moves, soft, eq, all: [...new Set(t)].sort().join(' '), key: moves.join(' ') };
}

const classes = (eq) => new Set([...eq].map((e) => CLASS[e]).filter((c) => c && c !== 'body'));
function compatible(e, a) {
  const ec = classes(e.eq), ac = classes(a.eq);
  return ec.size === ac.size && [...ec].every((c) => ac.has(c));
}

const SRC_RANK = { wg: 0, ek: 1 };

/** Best art entry for an exercise, or null. `names`: display name, dataset name, aliases. Returns { art, tier }. */
export function bestArt(ex, names, sources) {
  const eProfiles = names.map((n) => profile(n, ex.equipment ? [ex.equipment] : []));
  let best = null;
  for (const a of sources) {
    const aProfiles = a.names.map((n) => profile(n, a.equipment));
    let tier = 99;
    let pen = 9;
    for (const [ei, e] of eProfiles.entries()) for (const p of aProfiles) {
      if (!e.key || e.key !== p.key) continue;
      const ok = compatible(e, p);
      if (!ok) continue;
      const exact = e.all === p.all || (e.soft.join() === p.soft.join() && sameEq(e.eq, p.eq));
      const t = exact ? 1 : e.soft.join() === p.soft.join() ? 2 : 3;
      const q = ei === 0 ? 0 : ei === 1 ? 1 : 3; // display name beats dataset name beats aliases
      if (t * 10 + q < tier * 10 + pen) { tier = t; pen = q; }
    }
    if (tier === 99) continue;
    const cand = { art: a, tier, rank: tier * 100 + SRC_RANK[a.src] * 10 + pen };
    if (!best || cand.rank < best.rank) best = cand;
  }
  return best;
}
const sameEq = (a, b) => a.size === b.size && [...a].every((x) => b.has(x));

/** Review aid only (never auto-applied): nearest art by token overlap with a compatible implement. */
export function suggest(ex, names, sources, n = 3) {
  const eProfiles = names.map((x) => profile(x, ex.equipment ? [ex.equipment] : []));
  const scored = [];
  for (const a of sources) {
    let best = 0;
    for (const e of eProfiles) for (const an of a.names) {
      const p = profile(an, a.equipment);
      if (!compatible(e, p)) continue;
      const A = new Set([...e.moves, ...e.soft]), B = new Set([...p.moves, ...p.soft]);
      const inter = [...A].filter((x) => B.has(x)).length;
      const j = inter / (A.size + B.size - inter || 1);
      if (j > best) best = j;
    }
    if (best >= 0.5) scored.push([best, a]);
  }
  return scored.sort((x, y) => y[0] - x[0] || SRC_RANK[x[1].src] - SRC_RANK[y[1].src]).slice(0, n).map(([j, a]) => `${a.src}:${a.id} [${a.names[0]}] ${j.toFixed(2)}`);
}
