// Shred training program: the exercises, the 12-week progression and the day templates.
// Everything here is plain data + small pure functions; app.js does the screens.

export const LIFTS = { squat: 'Back squat', bench: 'Bench press', deadlift: 'Deadlift', ohp: 'Overhead press' };

// type: barbell | dumbbell (weight is per hand) | machine | cable | bodyweight
// base/ratio: estimated 1-rep max for this exercise = your max on `base` x ratio.
// reps / time arrays are [base block, build block, strength block] for core moves.
export const EX = {
  squat: { name: 'Back squat', type: 'barbell', main: true, base: 'squat', ratio: 1, rest: 150, cue: 'Bar on your upper back, brace your abs like you are about to be punched, sit down between your heels until hips are just below knees, then drive up through mid-foot.' },
  bench: { name: 'Bench press', type: 'barbell', main: true, base: 'bench', ratio: 1, rest: 150, cue: 'Shoulder blades squeezed together, feet planted. Lower the bar to mid-chest with elbows about 45° from your body, then press up and slightly back.' },
  deadlift: { name: 'Deadlift', type: 'barbell', main: true, base: 'deadlift', ratio: 1, rest: 180, cue: 'Bar over mid-foot, shins touch the bar, flat back, chest up. Push the floor away and stand tall - do not lean back at the top. Reset each rep.' },
  ohp: { name: 'Overhead press', type: 'barbell', main: true, base: 'ohp', ratio: 1, rest: 150, cue: 'Standing, glutes and abs tight. Press the bar straight up past your face, then push your head "through the window" at the top.' },

  row: { name: 'Barbell bent-over row', type: 'barbell', base: 'bench', ratio: 0.8, rest: 90, cue: 'Hinge to about 45° with a flat back. Pull the bar to your lower ribs and squeeze your shoulder blades.' },
  dbShoulder: { name: 'Seated dumbbell shoulder press', type: 'dumbbell', base: 'ohp', ratio: 0.38, rest: 90, cue: 'Bench upright, dumbbells at ear height, press up until arms are straight without clanking them together.' },
  pulldown: { name: 'Lat pulldown', type: 'cable', base: 'bench', ratio: 0.8, rest: 90, cue: 'Hands just outside shoulders, lean back slightly, pull the bar to your upper chest by driving elbows down.' },
  latRaise: { name: 'Dumbbell lateral raise', type: 'dumbbell', base: 'ohp', ratio: 0.18, rest: 60, addReps: 3, cue: 'Slight bend in elbows, raise out to the sides to shoulder height, lead with the elbows. Slow on the way down.' },
  pushdown: { name: 'Cable triceps pushdown', type: 'cable', base: 'bench', ratio: 0.35, rest: 60, cue: 'Elbows pinned to your sides, push down until arms are straight, squeeze, control back up.' },
  curl: { name: 'Dumbbell curl', type: 'dumbbell', base: 'ohp', ratio: 0.25, rest: 60, cue: 'Elbows stay by your sides, no swinging. Squeeze at the top, lower slowly.' },
  rdl: { name: 'Romanian deadlift', type: 'barbell', base: 'deadlift', ratio: 0.6, rest: 90, cue: 'Soft knees, push your hips back and slide the bar down your thighs until you feel a big hamstring stretch, then squeeze glutes to stand.' },
  lunge: { name: 'Dumbbell walking lunge', type: 'dumbbell', base: 'squat', ratio: 0.2, rest: 90, note: 'reps per leg', cue: 'Long step, back knee almost touches the floor, front knee tracks over toes. Stay tall.' },
  legCurl: { name: 'Leg curl (machine)', type: 'machine', base: 'squat', ratio: 0.35, rest: 60, cue: 'Curl all the way, squeeze the hamstrings, 2-3 seconds on the way back.' },
  calf: { name: 'Standing calf raise', type: 'machine', base: 'squat', ratio: 0.7, rest: 45, addReps: 3, cue: 'Full stretch at the bottom, pause, rise as high as you can onto your toes.' },
  inclineDb: { name: 'Incline dumbbell press', type: 'dumbbell', base: 'bench', ratio: 0.33, rest: 90, cue: 'Bench at about 30°. Lower the dumbbells to upper chest, press up and slightly in.' },
  pullup: { name: 'Pull-up (assisted if needed)', type: 'bodyweight', rest: 90, cue: 'Use the assisted machine or a band if you cannot do the reps. Dead hang to chin over the bar, no kipping.' },
  cableRow: { name: 'Seated cable row', type: 'cable', base: 'bench', ratio: 0.8, rest: 90, cue: 'Sit tall, pull the handle to your belly button, squeeze shoulder blades, do not rock.' },
  facePull: { name: 'Cable face pull', type: 'cable', base: 'bench', ratio: 0.3, rest: 60, addReps: 3, cue: 'Rope at face height, pull towards your eyes with elbows high, rotate hands back. Great for posture.' },
  hammer: { name: 'Hammer curl', type: 'dumbbell', base: 'ohp', ratio: 0.27, rest: 60, cue: 'Palms facing each other, elbows still, no swinging.' },
  ohTri: { name: 'Overhead cable triceps extension', type: 'cable', base: 'bench', ratio: 0.3, rest: 60, cue: 'Face away from the cable, elbows by your ears, straighten your arms overhead.' },
  legPress: { name: 'Leg press', type: 'machine', base: 'squat', ratio: 1.6, rest: 90, cue: 'Feet shoulder width, lower until knees are at about 90°, do not let your lower back peel off the pad.' },
  bss: { name: 'Bulgarian split squat', type: 'dumbbell', base: 'squat', ratio: 0.13, rest: 90, note: 'reps per leg', cue: 'Back foot on a bench, drop straight down, front heel stays planted. Brutal - in a good way.' },
  hipThrust: { name: 'Barbell hip thrust', type: 'barbell', base: 'deadlift', ratio: 0.65, rest: 90, cue: 'Upper back on a bench, bar over hips (use a pad), drive hips up until your body is flat, squeeze glutes for a second.' },
  legExt: { name: 'Leg extension', type: 'machine', base: 'squat', ratio: 0.4, rest: 60, cue: 'Straighten your legs fully, squeeze quads, lower slowly.' },

  // Core - every workout
  kneeRaise: { name: 'Hanging knee raise', type: 'bodyweight', core: true, rest: 45, reps: [10, 12, 15], cue: 'Hang from a bar, curl your knees up towards your chest by rolling your pelvis, no swinging.' },
  plank: { name: 'Plank', type: 'bodyweight', core: true, rest: 45, time: [30, 40, 50], cue: 'Forearms down, squeeze glutes and pull belly button in. Straight line from head to heels.' },
  russian: { name: 'Russian twist', type: 'bodyweight', core: true, rest: 45, reps: [16, 20, 24], note: 'total reps', cue: 'Lean back, feet up if you can, rotate your shoulders side to side. Hold a plate to make it harder.' },
  cableCrunch: { name: 'Kneeling cable crunch', type: 'cable', core: true, base: 'bench', ratio: 0.35, rest: 45, reps: [12, 15, 15], cue: 'Rope behind your head, crunch your ribs down towards your hips - the hips stay still.' },
  deadBug: { name: 'Dead bug', type: 'bodyweight', core: true, rest: 45, reps: [8, 10, 12], note: 'per side', cue: 'Lower back pressed into the floor the whole time, reach opposite arm and leg away slowly.' },
  sidePlank: { name: 'Side plank', type: 'bodyweight', core: true, rest: 30, time: [20, 30, 40], note: 'per side', cue: 'Elbow under shoulder, hips high, body in a straight line.' },
  abWheel: { name: 'Ab wheel rollout', type: 'bodyweight', core: true, rest: 60, reps: [6, 8, 10], cue: 'From your knees, roll out only as far as you can keep your back flat, then pull back with your abs.' },
  bicycle: { name: 'Bicycle crunch', type: 'bodyweight', core: true, rest: 45, reps: [16, 20, 24], note: 'total reps', cue: 'Slow and controlled, elbow towards opposite knee, fully extend the other leg.' },
  hollow: { name: 'Hollow body hold', type: 'bodyweight', core: true, rest: 45, time: [20, 25, 30], cue: 'Lower back glued to the floor, arms and legs reaching long, just off the ground.' },
  reverseCrunch: { name: 'Reverse crunch', type: 'bodyweight', core: true, rest: 45, reps: [10, 12, 15], cue: 'Lying down, curl your hips off the floor towards your chest, lower slowly.' },
  climbers: { name: 'Mountain climbers', type: 'bodyweight', core: true, rest: 30, time: [30, 40, 45], cue: 'Push-up position, drive knees to chest fast, keep hips low.' },
  pallof: { name: 'Pallof press', type: 'cable', core: true, base: 'bench', ratio: 0.15, rest: 30, reps: [10, 10, 12], note: 'per side', cue: 'Stand side-on to the cable, press the handle straight out and resist being twisted. Anti-rotation = tight waist.' },
};

// What each abs move works - shown under the name so you know why you are doing it.
export const CORE_TARGET = {
  kneeRaise: 'Lower abs', plank: 'Whole core - holds everything tight', russian: 'Obliques (the sides of your waist)',
  cableCrunch: 'Upper abs - the "six-pack" muscle', deadBug: 'Deep core & lower abs', sidePlank: 'Obliques & waistline',
  abWheel: 'Whole six-pack, stretched under load', bicycle: 'Obliques & upper abs', hollow: 'Whole core - gymnast strength',
  reverseCrunch: 'Lower abs', climbers: 'Core + cardio burn', pallof: 'Obliques - a tighter, narrower waist',
};

// Planet Fitness versions: Smith machines instead of barbells, plus the PF machine line-up.
// For the big four, `ratio` converts between your machine max and the standard barbell lift.
// Equipment varies a little by club - if yours lacks one, use the closest machine.
export const PF = {
  // Smith machine only where PF has nothing else (no squat racks or free barbells).
  squat: { name: 'Squat', equip: 'Smith machine', type: 'smith', ratio: 1, cue: 'On the Smith machine: bar across your upper back, feet a little in front of the bar. Unhook with a twist, sit down until thighs are about parallel, drive up. Weights are the plates only - do not count the bar.' },
  deadlift: { name: 'Romanian deadlift', equip: 'Smith machine', type: 'smith', ratio: 0.75, cue: 'Stand close with the Smith bar at hip height. Soft knees, push your hips back and slide the bar down your thighs until your hamstrings stretch, then squeeze your glutes to stand. Flat back always. Plates only.' },
  hipThrust: { name: 'Hip thrust', equip: 'Smith machine, or the glute machine', type: 'smith', ratio: 0.65, cue: 'Upper back on a bench, Smith bar over your hips (grab a pad), drive your hips up until your body is flat, squeeze glutes for a second.' },
  // Everything else: plain names - use whichever machine your club has.
  bench: { name: 'Chest press', equip: 'Chest press machine, or the cable station / Smith bench', type: 'machine', ratio: 1, cue: 'Handles at mid-chest height, shoulder blades back against the pad. Press out without locking hard, control it back until you feel a chest stretch.' },
  ohp: { name: 'Shoulder press', equip: 'Seated cable shoulder press, or the shoulder press machine', type: 'cable', perArm: true, ratio: 0.5, cue: 'Seated, back flat on the pad, handles start at shoulder height. Press up until your arms are almost straight, lower slowly. On the cable version, set the SAME weight on each stack - the number shown is per arm.' },
  row: { name: 'Seated row', equip: 'Seated row machine or seated cable row', type: 'machine', ratio: 0.8, cue: 'Sit tall, pull the handles to your stomach and squeeze your shoulder blades together. Control it back.' },
  dbShoulder: { equip: 'Dumbbells - or the shoulder press machine' },
  pulldown: { equip: 'Lat pulldown machine' },
  curl: { name: 'Biceps curl', equip: 'Cable curl, biceps curl machine or dumbbells', type: 'cable', ratio: 0.55, cue: 'Elbows pinned by your sides (or on the pad), curl all the way up, squeeze, lower slowly - no swinging.' },
  pushdown: { equip: 'Cable station - rope or straight bar' },
  rdl: { name: 'Dumbbell Romanian deadlift', type: 'dumbbell', ratio: 0.3, cue: 'Dumbbells in front of your thighs, soft knees, push your hips back until your hamstrings stretch, squeeze glutes to stand. Flat back.' },
  legCurl: { name: 'Leg curl', equip: 'Seated or lying leg curl machine' },
  calf: { name: 'Calf raise', equip: 'Calf press on the leg press machine', ratio: 1, cue: 'Sit in the leg press with just the balls of your feet on the bottom edge of the platform. Push through your toes, full stretch at the bottom.' },
  pullup: { name: 'Assisted pull-up', equip: 'Assisted pull-up machine (or do lat pulldowns)', cue: 'Kneel on the pad - more weight on the stack means more help. Pull until your chin passes the handles.' },
  cableRow: { equip: 'Cable station or seated row machine' },
  facePull: { equip: 'Cable station with the rope - or the rear delt fly machine' },
  ohTri: { equip: 'Cable station with the rope - or the triceps machine' },
  legPress: { equip: 'Leg press machine' },
  legExt: { equip: 'Leg extension machine' },
  kneeRaise: { name: "Captain's chair knee raise", cue: 'Back against the pad, forearms on the rests. Curl your knees up toward your chest, lower slowly - no swinging.' },
  cableCrunch: { name: 'Ab crunch', equip: 'Abdominal crunch machine, or kneeling cable crunch', type: 'machine', ratio: 0.35, cue: 'Crunch your ribs down toward your hips using your abs, not your arms. Slow on the way back.' },
  abWheel: { name: 'Plank walkout', type: 'bodyweight', cue: 'From standing, walk your hands out to a plank (further out = harder), then walk back. Abs tight the whole time.' },
  pallof: { equip: 'Cable station - or the torso rotation machine' },
};

// The four goals. cal = calories vs what you burn, protein = grams per lb, rate = weekly change as a share of bodyweight.
// Training tweaks: mainPct (heavier big lifts), accSets/accReps (more sets/reps), rest (seconds), core (extra abs round), cardio.
export const GOALS = {
  shape: { name: 'Get in shape', desc: 'Get stronger and fitter and lose a little fat. Small calorie deficit, balanced plan.', cal: -0.1, protein: 0.9, fat: 0.28, rate: 0.004, goalPct: -0.04, mainPct: 0, accSets: 0, accReps: 0, rest: 0, core: 0, cardio: 'normal' },
  trim: { name: 'Trim', desc: 'Lose fat steadily and tone up while keeping your muscle. Moderate deficit.', cal: -0.2, protein: 1.0, fat: 0.27, rate: 0.0075, goalPct: -0.08, mainPct: 0, accSets: 0, accReps: 0, rest: 0, core: 0, cardio: 'normal' },
  shred: { name: 'Shred', desc: 'Fastest fat loss for visible abs. Bigger deficit, highest protein, more cardio, shorter rests.', cal: -0.25, protein: 1.1, fat: 0.25, rate: 0.01, goalPct: -0.12, mainPct: 0, accSets: 0, accReps: 2, rest: -15, core: 1, cardio: 'more' },
  bulk: { name: 'Bulk', desc: 'Build muscle and size. Small calorie surplus, heavier lifting, extra sets, light cardio.', cal: 0.1, protein: 0.9, fat: 0.27, rate: 0.004, goalPct: 0.07, mainPct: 0.025, accSets: 1, accReps: 0, rest: 0, mainRest: 30, core: 0, cardio: 'less' },
};
export const goalOf = (p) => GOALS[(p && p.aim) || 'trim'];

export const GYMS = { pf: 'Planet Fitness', full: 'Full gym (barbells)' };
export const gymOf = (S) => S.gym || 'pf';
export const exDef = (id, gym) => (gym === 'pf' && PF[id] ? { ...EX[id], ...PF[id] } : EX[id]);
export const liftName = (l, gym) => exDef(l, gym).name;
export const liftRatio = (l, gym) => exDef(l, gym).ratio || 1;
export const liftType = (l, gym) => exDef(l, gym).type;

const CORE_SETS = [
  ['kneeRaise', 'plank', 'russian'],
  ['cableCrunch', 'deadBug', 'sidePlank'],
  ['abWheel', 'bicycle', 'hollow'],
  ['reverseCrunch', 'climbers', 'pallof'],
];

// 12 weeks = 3 training blocks with a lighter deload week, then a test week that sets your new maxes.
export const WEEKS = [
  { phase: 'Base', block: 0, main: { sets: 3, reps: 10, pct: 0.625 }, acc: { sets: 3, reps: 12 }, accF: 1 },
  { phase: 'Base', block: 0, main: { sets: 3, reps: 10, pct: 0.65 }, acc: { sets: 3, reps: 12 }, accF: 1.025 },
  { phase: 'Base', block: 0, main: { sets: 3, reps: 10, pct: 0.675 }, acc: { sets: 3, reps: 12 }, accF: 1.05 },
  { phase: 'Deload', block: 0, deload: true, main: { sets: 3, reps: 8, pct: 0.55 }, acc: { sets: 2, reps: 12 }, accF: 0.85 },
  { phase: 'Build', block: 1, main: { sets: 4, reps: 8, pct: 0.7 }, acc: { sets: 3, reps: 10 }, accF: 1 },
  { phase: 'Build', block: 1, main: { sets: 4, reps: 8, pct: 0.725 }, acc: { sets: 3, reps: 10 }, accF: 1.025 },
  { phase: 'Build', block: 1, main: { sets: 4, reps: 8, pct: 0.75 }, acc: { sets: 3, reps: 10 }, accF: 1.05 },
  { phase: 'Deload', block: 1, deload: true, main: { sets: 3, reps: 6, pct: 0.6 }, acc: { sets: 2, reps: 10 }, accF: 0.85 },
  { phase: 'Strength', block: 2, main: { sets: 4, reps: 6, pct: 0.75 }, acc: { sets: 3, reps: 8 }, accF: 1 },
  { phase: 'Strength', block: 2, main: { sets: 4, reps: 6, pct: 0.775 }, acc: { sets: 3, reps: 8 }, accF: 1.025 },
  { phase: 'Strength', block: 2, main: { sets: 4, reps: 6, pct: 0.8 }, acc: { sets: 3, reps: 8 }, accF: 1.05 },
  { phase: 'Test', block: 0, test: true, main: { custom: [{ reps: 5, pct: 0.65 }, { reps: 3, pct: 0.75 }, { reps: 3, pct: 0.85, amrap: true }] }, acc: { sets: 2, reps: 10 }, accF: 0.85 },
];

export const PHASES = {
  Base: 'Higher reps, moderate weight. Learn the movements, build work capacity and burn plenty of calories.',
  Build: 'A bit heavier, slightly fewer reps. This is where the muscle you are "toning" actually gets built.',
  Strength: 'Heavier weights, lower reps. Keeps (and grows) muscle while you are eating in a calorie deficit.',
  Deload: 'Lighter week on purpose. Joints and nerves recover so you come back stronger. Do not skip it, do not go heavier.',
  Test: 'Last set of each big lift is "as many reps as possible" with good form. The app turns that into your new maxes for the next cycle.',
};

// Day templates
export const DAYS = {
  upperA: { title: 'Upper A', focus: 'Chest, back & arms', kind: 'upper', lifts: ['bench', 'row', 'dbShoulder', 'pulldown', 'latRaise', 'pushdown', 'curl'] },
  lowerA: { title: 'Lower A', focus: 'Squat & legs', kind: 'lower', lifts: ['squat', 'rdl', 'lunge', 'legCurl', 'calf'] },
  upperB: { title: 'Upper B', focus: 'Shoulders, back & arms', kind: 'upper', lifts: ['ohp', 'inclineDb', 'pullup', 'cableRow', 'facePull', 'hammer', 'ohTri'] },
  lowerB: { title: 'Lower B', focus: 'Deadlift, glutes & legs', kind: 'lower', lifts: ['deadlift', 'legPress', 'bss', 'hipThrust', 'legExt', 'calf'] },
  cond: { title: 'Conditioning', focus: 'Cardio, arms & extra abs', kind: 'cond', lifts: ['latRaise', 'facePull', 'curl', 'pushdown'] },
  fbA: { title: 'Full Body A', focus: 'Squat & bench', kind: 'full', lifts: ['squat', 'bench', 'row', 'latRaise', 'curl'] },
  fbB: { title: 'Full Body B', focus: 'Deadlift & press', kind: 'full', lifts: ['deadlift', 'ohp', 'pulldown', 'lunge', 'pushdown'] },
  fbC: { title: 'Full Body C', focus: 'Muscle builder', kind: 'full', lifts: ['legPress', 'inclineDb', 'cableRow', 'rdl', 'hammer', 'facePull'] },
};

export const SCHEDULES = {
  3: { days: ['fbA', 'fbB', 'fbC'], calendar: 'Mon / Wed / Fri' },
  4: { days: ['upperA', 'lowerA', 'upperB', 'lowerB'], calendar: 'Mon / Tue / Thu / Fri' },
  5: { days: ['upperA', 'lowerA', 'upperB', 'lowerB', 'cond'], calendar: 'Mon / Tue / Thu / Fri / Sat' },
};

// ---- maths ----
export const epley = (w, r) => (r <= 1 ? w : w * (1 + r / 30));
// Share of your 1-rep max you can lift for `reps` while leaving ~2 reps in the tank.
const repPct = (reps) => 1 / (1 + (reps + 2) / 30);

export function roundW(w, type, units) {
  const kg = units === 'kg';
  let step, min;
  if (type === 'barbell') { step = kg ? 2.5 : 5; min = kg ? 20 : 45; }
  else if (type === 'smith') { step = kg ? 2.5 : 5; min = kg ? 5 : 10; } // plates only
  else if (type === 'dumbbell') { step = kg ? (w < 10 ? 1 : 2) : (w < 20 ? 2.5 : 5); min = kg ? 2 : 5; }
  else { step = kg ? 2.5 : 5; min = kg ? 5 : 10; }
  return Math.max(min, Math.round(w / step) * step);
}

// What a lifter might have as a max if they have never tested it, as a share of bodyweight.
const STARTER = { male: { squat: 0.75, bench: 0.6, deadlift: 1, ohp: 0.4 }, female: { squat: 0.5, bench: 0.35, deadlift: 0.7, ohp: 0.25 } };
const EXP_F = { new: 1, some: 1.3, experienced: 1.6 };
export function starterMax(lift, sex, exp, bodyweight, units) {
  const r = (STARTER[sex] || STARTER.male)[lift] * (EXP_F[exp] || 1);
  return roundW(bodyweight * r, 'barbell', units);
}

export function platesPerSide(total, units, bar = units === 'kg' ? 20 : 45) {
  const plates = units === 'kg' ? [25, 20, 15, 10, 5, 2.5, 1.25] : [45, 25, 10, 5, 2.5];
  let side = (total - bar) / 2;
  if (side <= 0) return 'Empty bar';
  const out = [];
  for (const p of plates) while (side >= p - 1e-9) { out.push(p); side -= p; }
  return out.join(' + ') + ' per side';
}

export const sessionsPerCycle = (dpw) => 12 * dpw;

// Build one workout: idx = position within the current 12-week cycle.
export function buildSession(S, idx) {
  const dpw = S.dpw, units = S.units;
  const wi = Math.min(11, Math.floor(idx / dpw));
  const dayIdx = idx % dpw;
  const W = WEEKS[wi];
  const G = goalOf(S.profile);
  const light = W.deload || W.test; // goal tweaks pause on deload and test weeks
  const key = SCHEDULES[dpw].days[dayIdx];
  const D = DAYS[key];
  const adj = (id) => (S.adj && S.adj[id]) || 1;
  const gym = gymOf(S);

  const ex = (id, pos) => {
    const e = exDef(id, gym);
    const o = { id, name: e.name, type: e.type, perArm: !!e.perArm, equip: e.equip || '', main: !!e.main, cue: e.cue, note: e.note || '', rest: W.deload ? Math.min(e.rest, 90) : Math.max(45, e.rest + (e.main ? G.mainRest || 0 : G.rest)), sets: [] };
    if (e.main) {
      o.mainRatio = e.ratio || 1;
      const max = S.maxes[e.base] * o.mainRatio * adj(id);
      const specs = W.main.custom || Array.from({ length: W.main.sets }, () => ({ reps: W.main.reps, pct: W.main.pct }));
      o.sets = specs.map((s) => ({ w: roundW(max * (s.pct + (light ? 0 : G.mainPct)), e.type, units), reps: s.reps, amrap: !!s.amrap }));
      const top = Math.max(...o.sets.map((s) => s.w));
      // Barbell starts with the empty bar, Smith with the empty Smith bar (0 = no plates), machines/cables light.
      const bar = e.type === 'barbell' ? (units === 'kg' ? 20 : 45) : e.type === 'smith' ? 0 : roundW(top * 0.35, e.type, units);
      const wu = [{ w: bar, reps: 10 }];
      for (const [p, r] of [[0.55, 5], [0.75, 3], ...(top > (units === 'kg' ? 60 : 135) ? [[0.85, 1]] : [])]) {
        const w = roundW(top * p, e.type, units);
        if (w > wu[wu.length - 1].w && w < top) wu.push({ w, reps: r });
      }
      o.warmup = wu;
    } else {
      const reps = W.acc.reps + (e.addReps || 0) + (light ? 0 : G.accReps);
      // Bulk's extra set goes on the two big moves right after the main lift, keeping sessions a sensible length.
      const nSets = W.acc.sets + (light || pos > 2 ? 0 : G.accSets);
      let w = null;
      if (e.base) w = roundW(S.maxes[e.base] * e.ratio * adj(id) * repPct(reps) * W.accF, e.type, units);
      o.sets = Array.from({ length: nSets }, () => ({ w, reps: id === 'pullup' ? Math.max(5, reps - 4) : reps }));
      if (id === 'pullup') o.note = 'stop 1-2 reps before failure';
    }
    return o;
  };

  const core = (id) => {
    const e = exDef(id, gym);
    const b = W.block;
    const nSets = light ? 2 : 3 + G.core;
    let w = null;
    if (e.base && e.type !== 'bodyweight') w = roundW(S.maxes[e.base] * e.ratio * adj(id) * repPct(e.reps[b]), e.type, units);
    const o = { id, name: e.name, type: e.type, equip: e.equip || '', core: true, cue: e.cue, target: CORE_TARGET[id], note: e.note || '', rest: Math.max(20, e.rest + Math.min(0, G.rest)), timed: !!e.time };
    o.sets = Array.from({ length: nSets }, () => (e.time ? { w: null, reps: e.time[b], timed: true } : { w, reps: e.reps[b] }));
    return o;
  };

  let coreIds = CORE_SETS[(dayIdx + wi) % 4];
  if (D.kind === 'cond') coreIds = [...coreIds, ...CORE_SETS[(dayIdx + wi + 2) % 4].slice(0, 2)];

  return {
    idx, week: wi + 1, dayIdx, key, title: D.title, focus: D.focus, kind: D.kind, phase: W.phase, deload: !!W.deload, test: !!W.test,
    warmup: warmupCardio(W),
    lifts: D.lifts.map((id, i) => ex(id, i)),
    core: coreIds.map(core),
    finisher: finisher(W, D.kind, dayIdx, G),
  };
}

function warmupCardio(W) {
  const hill = W.block === 2 ? 'light jog, about 5 mph' : 'about 3.3 mph';
  return {
    title: '10-min treadmill warm-up',
    desc: 'Gets your heart rate up, warms your joints and adds ~100 calories to every session.',
    segments: [
      { label: 'Easy walk', detail: '3.0 mph · 1% incline', sec: 120, met: 3.7 },
      { label: 'Brisk walk', detail: '3.5 mph · 4% incline', sec: 240, met: 5.6 },
      { label: W.block === 2 ? 'Jog or hill walk' : 'Hill walk', detail: `${hill} · 6-8% incline`, sec: 240, met: W.block === 2 ? 8.5 : 6.7 },
    ],
  };
}

function incline(min, note) {
  return {
    title: `${min}-min incline walk`, desc: note || 'Treadmill at 10-12% incline, about 3.0 mph. Do not hold the rails - if you need to, lower the incline. Steady fat-burning cardio that will not wreck your legs.',
    segments: [{ label: 'Incline walk', detail: '10-12% incline · ~3.0 mph · hands off the rails', sec: min * 60, met: INCLINE_MET }],
  };
}

function intervals(rounds) {
  const segs = [];
  for (let i = 1; i <= rounds; i++) {
    segs.push({ label: `Fast ${i}/${rounds}`, detail: 'Run hard - effort 8 out of 10 (or a steep fast walk)', sec: 30, met: 10, hard: true });
    segs.push({ label: 'Recover', detail: 'Walk 3.0 mph', sec: 60, met: 4 });
  }
  segs.push({ label: 'Cool down', detail: 'Easy walk', sec: 120, met: 3 });
  return {
    title: `Intervals: ${rounds} x 30 sec fast / 60 sec easy`,
    desc: 'Short bursts burn a lot of calories in little time. On a treadmill, straddle the belt while it speeds up, or use a bike / rower.',
    segments: segs,
  };
}

function finisher(W, kind, dayIdx, G) {
  const easyWeek = W.deload || W.test;
  const upper = kind === 'upper' || (kind === 'full' && dayIdx === 1);
  // Conditioning day: a long steady walk is the main event, done before the weights.
  const longWalk = (min, note) => ({ ...incline(min, note || 'Long steady incline walk at 10-12%, about 3.0 mph - you should be able to talk but not sing. This is the main event today.'), first: true });
  if (G.cardio === 'less') {
    // Bulking: cardio for heart health and recovery, not calorie burn.
    if (kind === 'cond') return longWalk(20, 'Easy 20-minute incline walk - good for your heart and recovery without eating into the calories you need to grow.');
    return incline(8, 'Easy 8 minutes at a moderate incline. Light on purpose - while bulking, the calories go to building muscle.');
  }
  if (kind === 'cond') return longWalk(easyWeek ? 25 : G.cardio === 'more' ? [40, 45, 45][W.block] : [30, 35, 40][W.block]);
  if (easyWeek) return incline(10, 'Easy 10 minutes at a moderate incline. Recovery week - keep it relaxed.');
  // [incline minutes on upper days, lower days, interval rounds] per block; Shred does a bit more.
  const plan = G.cardio === 'more' ? [[17, 15], [10, 17], [12, 20]] : [[12, 10], [8, 12], [10, 15]];
  const [up, low] = plan[W.block];
  if (W.block === 0) return incline(upper ? up : low);
  return upper ? intervals(up) : incline(low);
}

// ---- calories burned ----
// MET = how many times harder than resting. Resting (1 MET) is taken off, because the everyday burn already includes it.
const INCLINE_MET = 7.5, LIFT_MET = 4.5;
export const toKg = (w, units) => (units === 'kg' ? w : w / 2.2046);
const metKcal = (met, sec, kg) => (met - 1) * kg * (sec / 3600);
export const cardioKcal = (def, kg) => def.segments.reduce((a, x) => a + metKcal(x.met, x.sec, kg), 0);

// Whole workout, or only what was ticked when `active` (the workout in progress) is given.
export function sessionKcal(s, kg, active = null) {
  const sets = (o) => (active ? active.ex[o.id]?.sets.filter((x) => x.done).length || 0 : o.sets.length);
  let sec = 0;
  for (const o of s.lifts) { const n = sets(o); if (n) sec += n * (o.rest + 40) + (o.warmup ? 180 : 0); }
  for (const o of s.core) sec += sets(o) * 50;
  let k = metKcal(LIFT_MET, sec, kg);
  if (!active || active.warm) k += cardioKcal(s.warmup, kg);
  if (!active || active.fin) k += cardioKcal(s.finisher, kg);
  return Math.round(k);
}

// Workouts logged before the app tracked calories: worked out from what was saved.
export function loggedKcal(entry, kg) {
  const sets = (entry.ex || []).reduce((a, e) => a + e.sets.length, 0);
  let k = metKcal(LIFT_MET, sets * 110, kg);
  if (entry.warm) k += cardioKcal(warmupCardio({ block: 0 }), kg);
  const walk = /^(\d+)-min/.exec(entry.finTitle || ''), runs = /^Intervals: (\d+)/.exec(entry.finTitle || '');
  if (entry.fin && walk) k += cardioKcal(incline(+walk[1]), kg);
  if (entry.fin && runs) k += cardioKcal(intervals(+runs[1]), kg);
  return Math.round(k);
}

// Resting calories per day (Mifflin-St Jeor).
const restingKcal = (p, units) => 10 * toKg(p.weight, units) + 6.25 * p.heightCm - 5 * p.age + (p.sex === 'female' ? -161 : 5);
// A normal day WITHOUT the gym. Workouts are added on top, so they are never counted twice.
export const everydayKcal = (p, units) => Math.round((restingKcal(p, units) * 1.35) / 10) * 10;

// ---- nutrition (Mifflin-St Jeor) ----
export function nutrition(p, units, dpw) {
  const G = goalOf(p);
  const lb = units === 'kg' ? p.weight * 2.2046 : p.weight;
  const goalLb = (units === 'kg' ? p.goal * 2.2046 : p.goal) || lb;
  const kg = lb / 2.2046;
  const act = { 3: 1.4, 4: 1.47, 5: 1.55 }[dpw] || 1.45;
  const tdee = restingKcal(p, units) * act;
  const floor = p.sex === 'female' ? 1300 : 1600;
  const autoCals = Math.max(floor, Math.round((tdee * (1 + G.cal)) / 10) * 10);
  const cals = p.calCustom > 0 ? p.calCustom : autoCals; // your own number, if you set one in Me
  // Cutting: protein from your goal weight (never below 75% of current); building: from your current weight.
  const ref = G.cal < 0 ? Math.min(lb, Math.max(goalLb, lb * 0.75)) : lb;
  const protein = Math.round(ref * G.protein);
  const fat = Math.round((cals * G.fat) / 9);
  const carbs = Math.max(50, Math.round((cals - protein * 4 - fat * 9) / 4));
  const gaining = G.cal > 0;
  const rightWay = gaining ? goalLb > lb : goalLb < lb;
  const weeks = rightWay ? Math.ceil(Math.log(goalLb / lb) / Math.log(gaining ? 1 + G.rate : 1 - G.rate)) : 0;
  return { tdee: Math.round(tdee / 10) * 10, cals, autoCals, floor, protein, fat, carbs, weeks, gaining, pct: Math.round(Math.abs(G.cal) * 100), perWeek: +((units === 'kg' ? kg : lb) * G.rate).toFixed(1) };
}
