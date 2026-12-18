// Everything you can search without internet: your foods, customizable meals, common foods,
// restaurant items and thousands of everyday foods from the USDA (public domain, FoodData Central / FNDDS).
import { NKEYS, STAPLES } from './food.js';
import { COMMON } from './foods-common.js';
import { CHAINS, CHAIN_FOODS } from './foods-chains.js';
import { BUILDS, buildFood, fillSel } from './meals.js';

const toN = (a, f = 1) => Object.fromEntries(NKEYS.map((k, i) => [k, Math.round(a[i] * f * 10) / 10]));
const norm = (s) => s.toLowerCase().replace(/['’.]/g, '').replace(/&/g, ' and ').replace(/[^a-z0-9%/]+/g, ' ').trim();
const stem = (w) => (w.length > 3 && w.endsWith('s') && !w.endsWith('ss') ? w.slice(0, -1) : w);
const STOP = new Set('a an the with and of from at in on im i going to my today for some had ate got having get'.split(' '));

const NOSIDE = new Set();
const entry = (rank, food, extra = '', side = NOSIDE) => { // side: words that only describe what is inside a meal
  const name = norm(food.name).split(' ').map(stem);
  return { rank, food, name, side, words: [...new Set([...name, ...norm(`${food.brand || ''} ${extra}`).split(' ').map(stem)])].filter(Boolean) };
};
const builds = BUILDS.map((b) => entry(0, { ...buildFood(b, fillSel(b)), unit: 'Pick what you got', build: { id: b.id } }, `${b.aka || ''} ${b.chain ? CHAINS[b.chain][1] : ''}`, new Set(norm(b.aka || '').split(' ').map(stem))));
const chains = CHAIN_FOODS.map(([id, name, unit, grams, n, sizes, section]) => {
  const [brand, aka] = CHAINS[id.split('/')[0]];
  return { ...entry(2, { name, brand, unit, grams, n: toN(n), src: 'chain', ...(sizes ? { sizes, portion: sizes.findIndex((s) => s[0] === unit) } : {}) }, aka), section };
});
const staples = [...STAPLES.map((f) => entry(1, f)), ...COMMON.map(([name, unit, grams, kcal, p, c, f, fiber, sugar, sodium, aka]) => entry(1, { name, unit, grams, n: { kcal, p, c, f, fiber, sugar, sodium }, src: 'staple' }, aka))];
let usda = [];

// A USDA food at one of its serving sizes; the per-100 g numbers stay with it so you can switch size.
export function atPortion(food, i) {
  if (food.sizes) return { ...food, portion: i, unit: food.sizes[i][0], n: toN(food.sizes[i][1]) }; // Small / Medium / Large drinks
  const [unit, grams] = food.portions[i];
  return { ...food, portion: i, unit, grams, n: toN(food.per100, grams / 100) };
}

let loading = null;
export function loadUsda() {
  loading ||= fetch('foods-usda.json')
    .then((r) => { if (!r.ok) throw new Error('not loaded'); return r.json(); })
    .then((rows) => {
      usda = rows.map(([name, per100, portions, aka]) => entry(3, atPortion({ name, brand: '', src: 'usda', per100, portions }, 0), aka || ''));
      vocab = null;
    })
    .catch(() => { loading = null; }); // offline the very first time: try again on the next open
  return loading;
}

// ---- typo help: "bagle" -> bagel ----
let vocab = null;
function nearest(w) {
  if (!vocab) {
    vocab = new Map();
    for (const e of [...builds, ...staples, ...chains, ...usda]) for (const x of e.words) vocab.set(x, (vocab.get(x) || 0) + 1);
  }
  let best = null, score = 0;
  for (const [x, count] of vocab) if (Math.abs(x.length - w.length) <= 1 && count > score && oneOff(w, x)) { best = x; score = count; }
  return best;
}
// One letter added, missing, wrong, or two swapped.
function oneOff(a, b) {
  let i = 0;
  while (i < a.length && a[i] === b[i]) i++;
  const A = a.slice(i), B = b.slice(i);
  return A.slice(1) === B.slice(1) || A.slice(1) === B || A === B.slice(1) || (A[0] === B[1] && A[1] === B[0] && A.slice(2) === B.slice(2));
}

export function searchFoods(q, mine = [], limit = 60) {
  let words = norm(q).split(' ').map(stem).filter((w) => w && !STOP.has(w));
  if (!words.length) return [];
  const all = [...mine.map((f) => entry(-1, f)), ...builds, ...staples, ...chains, ...usda];
  const find = () => {
    const hits = [];
    for (const e of all) {
      let s = e.rank * 3, ok = true;
      for (const w of words) {
        const exact = e.words.includes(w);
        if (!exact && !e.words.some((x) => x.startsWith(w))) { ok = false; break; }
        s += (exact ? 0 : 2) + (e.name[0] === w ? -3 : 0) + (e.rank === 0 && words.length === 1 && !e.food.brand && !e.name.includes(w) ? 5 : 0) + (e.rank === 0 && e.food.brand && e.side.has(w) ? 5 : 0);
      }
      if (ok) hits.push([s + Math.min(6, e.name.length * 0.6), e.food]);
    }
    return hits;
  };
  let hits = find();
  if (!hits.length) {
    const fixed = words.map((w) => (w.length < 4 || all.some((e) => e.words.some((x) => x.startsWith(w))) ? w : nearest(w) || w));
    if (fixed.join() !== words.join()) { words = fixed; hits = find(); }
  }
  const seen = new Set();
  return hits.sort((a, b) => a[0] - b[0]).map((h) => h[1]).filter((f) => {
    const k = `${f.name}|${f.brand || ''}|${f.src === 'build' || f.src === 'label' ? f.unit : ''}`.toLowerCase();
    return !seen.has(k) && seen.add(k);
  }).slice(0, limit);
}

export const RESTAURANTS = Object.values(CHAINS).map((c) => c[0]).sort((a, b) => (b === "Dunkin'") - (a === "Dunkin'") || a.localeCompare(b));
// A restaurant's whole menu: [[section, foods]], meals you can customize first.
export function menuOf(brand) {
  const out = new Map([['Build it your way', builds.filter((e) => e.food.brand === brand).map((e) => e.food)]]);
  for (const e of chains) if (e.food.brand === brand) { const k = e.section || 'Menu'; out.set(k, [...(out.get(k) || []), e.food]); }
  return [...out].filter(([, l]) => l.length);
}
// "dunkin", "DD", "mcd menu" -> that restaurant's whole menu.
export function restaurantFor(q) {
  const w = norm(q).split(' ').filter((x) => x && !STOP.has(x) && x !== 'menu').join(' ');
  if (!w) return null;
  return Object.values(CHAINS).find(([name, aka]) => norm(name) === w || aka.split(' ').includes(w) || (w.includes(' ') && aka.includes(w)))?.[0] || null;
}

export const MEAL_IDEAS = builds.map((e) => e.food);
