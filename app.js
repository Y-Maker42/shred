// Shred - screens, workout tracking, timers. Data lives on the phone (localStorage).
import { EX, GOALS, GYMS, cardioKcal, everydayKcal, exDef, goalOf, LIFTS, PHASES, SCHEDULES, WEEKS, buildSession, epley, gymOf, liftName, liftRatio, liftType, loggedKcal, nutrition, platesPerSide, roundW, sessionKcal, sessionsPerCycle, starterMax, toKg } from './program.js';
import { MEALS, NKEYS, STAPLES, foodTargets, getDetector, lookupBarcode, parseLabel, readLabelText, searchOFF } from './food.js';
import { account, deleteAccount, forget, getOnline, logIn, loginOn, onlineAt, putOnline, resetPassword, setSync, signUp, signedIn } from './cloud.js';
import { MEAL_IDEAS, RESTAURANTS, atPortion, loadUsda, menuOf, restaurantFor, searchFoods } from './foods-db.js';
import { buildById, buildFood, fillSel } from './meals.js';

const KEY = 'shred-v1';
const $ = (s, el = document) => el.querySelector(s);
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const num = (v) => { const n = parseFloat(String(v ?? '').replace(',', '.')); return Number.isFinite(n) ? n : NaN; };
const localDate = (d = new Date()) => new Date(d - d.getTimezoneOffset() * 6e4).toISOString().slice(0, 10);
const fmtDate = (s) => new Date(s + 'T12:00').toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
const mmss = (ms) => { const s = Math.max(0, Math.ceil(ms / 1000)); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };
const r1 = (n) => Math.round(n * 10) / 10;

let S = migrate(load());
let tab = 'today';
let ob = null; // onboarding draft
const ui = { planOpen: null, logOpen: null, cue: null };
let rest = null; // { end, total }
let seg = null; // segment timer for cardio
let wakeLock = null;

function load() { try { return JSON.parse(localStorage.getItem(KEY)); } catch { return null; } }
// Fills in anything an older version or backup is missing, so nothing crashes on undefined.
function migrate(st) {
  if (!st?.ready) return st;
  st.adj ||= {}; st.estimated ||= {}; st.habits ||= {}; st.log ||= []; st.weights ||= []; st.maxHistory ||= [];
  st.cycle ||= 1; st.idx ||= 0;
  if (st.profile && !GOALS[st.profile.aim]) st.profile.aim = 'trim';
  for (const l of st.log) if (l.kcal == null && st.profile) l.kcal = loggedKcal(l, toKg(st.profile.weight, st.units));
  return st;
}
function store() { const v = JSON.stringify(S); localStorage.setItem(KEY, v); idbPut(v); }
function save() { S.savedAt = Date.now(); store(); if (loginOn && account()) { setSync({ dirty: true }); syncSoon(); } }

// ---------- keeping the online copy in step (only when logged in) ----------
let syncTimer = null, syncing = false, changes = 0;
function syncSoon(ms = 2500) { changes++; clearTimeout(syncTimer); syncTimer = setTimeout(sync, ms); }
// Do not swap data under someone who is typing, in a workout or has a sheet open.
const occupied = () => !!(ob || seg || !$('#modal').hidden || document.activeElement?.matches('input, select, textarea'));
async function sync(force) {
  clearTimeout(syncTimer);
  if (!signedIn() || (syncing && !force)) { if (syncing) syncTimer = setTimeout(sync, 2000); return false; }
  syncing = true;
  const me = account().uid;
  try {
    const at = await onlineAt();
    // "trying" is a version we sent but never heard back about - if it is there, it arrived.
    if (at && at !== account().at && at !== account().trying) {
      if (!force && occupied()) { syncTimer = setTimeout(sync, 5000); return false; }
      const seen = changes;
      const online = await getOnline();
      const st = migrate(JSON.parse(online.data));
      if (!st?.ready || !st.maxes) throw new Error('unreadable online copy');
      if (account()?.uid !== me) return false;
      if (S?.ready && (account().dirty || changes !== seen)) { S = combine(S, st); setSync({ at: online.at, dirty: true }); } else { S = st; setSync({ at: online.at, dirty: false }); }
      store(); render();
    } else if (at) setSync({ at });
    if (S?.ready && (account().dirty || !at)) {
      const seen = changes, stamp = Date.now();
      setSync({ trying: stamp });
      await putOnline(stamp, JSON.stringify(S));
      if (account()?.uid !== me) return false;
      setSync({ at: stamp, trying: null, dirty: changes !== seen, ok: stamp });
      if (changes !== seen) syncTimer = setTimeout(sync, 2500);
    } else setSync({ ok: Date.now() });
    return true;
  } catch { return false; /* no signal: stays marked as not sent, and goes out next time */ } finally {
    syncing = false;
    const el = $('#syncLine'); if (el) el.textContent = syncText();
  }
}
// Two phones both changed things while apart: keep everything from both; for settings, the latest change wins.
function combine(x, y) {
  const [top, old] = (x.savedAt || 0) >= (y.savedAt || 0) ? [x, y] : [y, x];
  if (old.units !== top.units) { const cur = S; S = old; convertUnits(top.units); S = cur; }
  const union = (p = [], q = [], key) => { const have = new Set(p.map(key)); return [...p, ...q.filter((e) => !have.has(key(e)))]; };
  const out = { ...old, ...top, habits: { ...old.habits, ...top.habits }, water: { ...old.water, ...top.water }, food: { ...old.food, ...top.food } };
  for (const d of Object.keys(out.food)) out.food[d] = union(top.food?.[d], old.food?.[d], JSON.stringify);
  out.log = union(top.log, old.log, (l) => `${l.date}|${l.cycle}|${l.week}|${l.title}`).sort((p, q) => q.date.localeCompare(p.date));
  out.weights = union(top.weights, old.weights, (w) => w.date);
  out.maxHistory = union(top.maxHistory, old.maxHistory, (m) => `${m.date}|${m.cycle}|${m.squat}|${m.bench}|${m.deadlift}|${m.ohp}`).sort((p, q) => p.date.localeCompare(q.date));
  out.myFoods = union(top.myFoods, old.myFoods, (f) => `${f.name}|${f.brand}|${f.unit}`).slice(0, 80);
  return out;
}
function syncText() {
  const c = account();
  if (!c) return '';
  if (c.out) return 'Logged out - log in again to keep saving online.';
  if (c.dirty || !c.ok) return 'Waiting to save online - this happens by itself when you have signal.';
  return `Saved online ${new Date(c.ok).toLocaleString(undefined, { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' })}.`;
}
function eraseHere() { stopTimers(); clearTimeout(syncTimer); localStorage.removeItem(KEY); idbPut(null); S = null; ob = null; tab = 'today'; }

// ---------- login sheet ----------
let L = null; // { mode: 'new' | 'in' | 'reset' | 'delete', email, busy, msg }
function openLogin(mode, email = account()?.email || '') { L = { mode, email }; drawLogin(); }
function drawLogin() {
  const T = {
    new: ['Create your login', S?.ready ? 'Everything already in the app gets saved to it, so you never lose your stuff.' : 'Your plan, food and workouts get saved to it.', 'Create login'],
    in: ['Log in', 'Brings your plan, food and workouts to this phone.', 'Log in'],
    reset: ['Forgot password', 'We email you a link to pick a new one. Check spam if it does not show up.', 'Email me a link'],
    delete: ['Delete my login', 'This deletes your login and the online copy for good. What is on this phone stays.', 'Delete it'],
  }[L.mode];
  modal(`<form id="loginForm"><h2>${T[0]}</h2><p class="muted">${T[1]}</p>
    <label class="field">Email<input id="lEmail" type="email" inputmode="email" autocomplete="username" autocapitalize="none" spellcheck="false" value="${esc(L.email)}" ${L.mode === 'delete' ? 'readonly' : ''}></label>
    ${L.mode === 'reset' ? '' : `<label class="field">Password<input id="lPass" type="password" autocomplete="${L.mode === 'new' ? 'new-password' : 'current-password'}" placeholder="${L.mode === 'new' ? '8 or more characters' : ''}"></label>`}
    <p class="hint warn" id="lMsg">${esc(L.msg || '')}</p>
    <button class="btn ${L.mode === 'delete' ? 'ghost danger' : 'primary big'}" type="submit" ${L.busy ? 'disabled' : ''}>${L.busy ? 'One second…' : T[2]}</button>
    ${L.mode === 'new' ? '<button class="btn ghost" type="button" data-act="login" data-m="in">I already have a login</button>' : ''}
    ${L.mode === 'in' ? '<button class="btn ghost" type="button" data-act="login" data-m="new">Create a login</button><button class="btn link" type="button" data-act="login" data-m="reset">Forgot password?</button>' : ''}
    <button class="btn link" type="button" data-act="login-close">${L.mode === 'new' ? 'Not now' : 'Cancel'}</button></form>`);
}
async function submitLogin() {
  if (L.busy) return;
  const mode = L.mode, email = $('#lEmail').value.trim(), pass = $('#lPass')?.value || '';
  const fail = (msg) => { if (!L) return; L.email = email; L.busy = false; L.msg = msg; drawLogin(); };
  if (!/^\S+@\S+\.\S+$/.test(email)) return fail('Enter your email.');
  if (mode !== 'reset' && !pass) return fail('Enter your password.');
  if (mode === 'new' && pass.length < 8) return fail('Use 8 or more characters.');
  Object.assign(L, { email, busy: true, msg: '' }); drawLogin();
  try {
    if (mode === 'reset') { await resetPassword(email); L = null; closeModal(); return toast('If that email has a login, a link is on its way'); }
    if (mode === 'delete') { await deleteAccount(pass); L = null; closeModal(); render(); return toast('Login deleted'); }
    const same = await (mode === 'new' ? signUp : logIn)(email, pass);
    // Someone already used this phone without this login: ask before mixing the two.
    if (!same && S?.ready) {
      const at = await onlineAt();
      if (at && !confirm('This phone already has Shred data on it. OK = add it to your login. Cancel = use only what is in your login (this phone\'s data is replaced).')) setSync({ dirty: false });
    }
    ob = null;
    const ok = await sync(true);
    L = null; closeModal(); render(true);
    if (!ok) { syncSoon(8000); return toast('Logged in. Saving will finish when the connection is better'); }
    toast(mode === 'new' ? (S?.ready ? 'Login created - your stuff is saved' : 'Login created - now set up your plan') : S?.ready ? `Welcome back${S.profile.name ? ', ' + S.profile.name : ''}` : 'Logged in - now set up your plan');
  } catch (e) { fail(e.message.startsWith('online copy') ? 'Logged in, but the online copy could not be reached. Try again.' : e.message); }
}
function loginCard() {
  if (!loginOn) return '';
  const c = account();
  if (!c) return `<h3>Login</h3><div class="card"><p class="small"><b>Save your stuff to a login</b> so a new phone, or deleting the app, never loses it.</p><button class="btn primary" data-act="login" data-m="new">Create a login</button><button class="btn ghost" data-act="login" data-m="in">Log in</button></div>`;
  return `<h3>Login</h3><div class="card"><p class="small"><b>${esc(c.email)}</b><br><span class="muted" id="syncLine">${syncText()}</span></p>${c.out ? '<button class="btn primary" data-act="login" data-m="in">Log in again</button>' : ''}<button class="btn ghost" data-act="logout">Log out</button><button class="btn link danger" data-act="login" data-m="delete">Delete my login</button></div>`;
}


// A second copy in IndexedDB: if the browser ever clears localStorage, your data comes back on the next open.
const idb = () => new Promise((res, rej) => { const r = indexedDB.open('shred', 1); r.onupgradeneeded = () => r.result.createObjectStore('kv'); r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); });
async function idbGet() { const db = await idb(); return new Promise((res) => { const q = db.transaction('kv').objectStore('kv').get(KEY); q.onsuccess = () => res(q.result || null); q.onerror = () => res(null); }); }
let idbTimer;
function idbPut(v) {
  clearTimeout(idbTimer);
  idbTimer = setTimeout(async () => { try { const db = await idb(); const st = db.transaction('kv', 'readwrite').objectStore('kv'); if (v == null) st.delete(KEY); else st.put(v, KEY); } catch { /* private mode etc. */ } }, 300);
}
const isIOS = /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
const isInstalled = () => matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;

const U = () => S.units;
const LEN = () => (U() === 'kg' ? 'cm' : 'in');
// How a weight is counted, so a number is never ambiguous: per dumbbell, per arm (each cable stack), Smith plates, or the total.
const loadOf = (o) => (o.type === 'dumbbell' ? 'per dumbbell' : o.perArm ? 'per arm' : o.type === 'smith' ? 'plates only' : o.type === 'bodyweight' ? '' : 'total');
const wUnit = (w, o) => (w == null ? '' : `${r1(w)} ${U()}${o.type === 'dumbbell' ? ' each' : o.perArm ? ' per arm' : ''}`);
// Your max on the lift as done at your gym (e.g. Smith machine), from the stored barbell-equivalent.
const shownMax = (l, st = S) => roundW(st.maxes[l] * liftRatio(l, gymOf(st)), liftType(l, gymOf(st)), st.units);
const BODY = [['w', 'Weight', 'wt'], ['bf', 'Body fat', '%'], ['waist', 'Waist', 'len'], ['chest', 'Chest', 'len'], ['hips', 'Hips', 'len'], ['arm', 'Arm (flexed)', 'len'], ['thigh', 'Thigh', 'len'], ['neck', 'Neck', 'len']];
const bodyUnit = (k) => (k === 'wt' ? U() : k === 'len' ? LEN() : '%');

// ---------- icons ----------
const ICON = {
  today: '<svg viewBox="0 0 24 24"><path d="M6.5 6.5v11M17.5 6.5v11M3 9v6M21 9v6M6.5 12h11" /></svg>',
  plan: '<svg viewBox="0 0 24 24"><rect x="4" y="5" width="16" height="15" rx="2"/><path d="M4 10h16M9 3v4M15 3v4"/></svg>',
  progress: '<svg viewBox="0 0 24 24"><path d="M4 19l5-6 4 3 7-9"/><path d="M15 7h5v5"/></svg>',
  body: '<svg viewBox="0 0 24 24"><rect x="3.5" y="3.5" width="17" height="17" rx="4"/><path d="M8 9.5a5 5 0 0 1 8 0"/><path d="M12 9.5l1.5-2"/></svg>',
  food: '<svg viewBox="0 0 24 24"><path d="M12 7c-1.5-2.5-6-2.5-7 1.5-.8 3.3 1.5 9.5 4.5 10.5 1.2.4 1.8-.3 2.5-.3s1.3.7 2.5.3c3-1 5.3-7.2 4.5-10.5C18 4.5 13.5 4.5 12 7z"/><path d="M12 7c0-2 1-3.5 3-4"/></svg>',
  plus: '<svg viewBox="0 0 24 24"><path d="M12 5v14M5 12h14"/></svg>',
  barcode: '<svg viewBox="0 0 24 24"><path d="M4 6v12M7 6v12M10 6v12M14 6v12M16 6v12M20 6v12M3 4h3M18 4h3M3 20h3M18 20h3"/></svg>',
  camera: '<svg viewBox="0 0 24 24"><path d="M4 8h3l2-3h6l2 3h3v11H4z"/><circle cx="12" cy="13" r="3.5"/></svg>',
  bolt: '<svg viewBox="0 0 24 24"><path d="M13 3L5 14h6l-1 7 8-11h-6z"/></svg>',
  me: '<svg viewBox="0 0 24 24"><circle cx="12" cy="8" r="4"/><path d="M4 20c1.5-4 4.5-6 8-6s6.5 2 8 6"/></svg>',
  check: '<svg viewBox="0 0 24 24"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>',
  play: '<svg viewBox="0 0 24 24"><path d="M8 5l11 7-11 7z" fill="currentColor"/></svg>',
};

// Goal icons: drawn to match the rest of the app, each with its own colour.
const GOAL_SVG = {
  shape: '<path d="M12 20s-7.5-4.6-7.5-10.2A4.3 4.3 0 0 1 12 7.2a4.3 4.3 0 0 1 7.5 2.6C19.5 15.4 12 20 12 20z"/><path d="M7.5 12.5h2.2l1.3-2.2 2 4 1.3-1.8h2.2"/>',
  trim: '<circle cx="9" cy="12" r="6"/><circle cx="9" cy="12" r="1.8"/><path d="M9 18h12v-3h-6.8M17 15v1.4M19.2 15v1.4"/>',
  shred: '<path d="M12 21c-3.9 0-6.5-2.8-6.5-6.4 0-3.3 2.3-5.2 3.6-7.4.4 1.8 1.2 2.9 2.4 3.4.3-3 1.7-5.6 3.9-7.6.3 3.3 3.1 5.3 3.1 10.1 0 4.5-2.8 7.9-6.5 7.9z"/><path d="M12 21c-1.6 0-2.8-1.2-2.8-2.9 0-1.8 1.4-2.8 2.3-4.2 1 1.6 3.3 2.3 3.3 4.4 0 1.5-1.2 2.7-2.8 2.7z"/>',
  bulk: '<rect x="4.5" y="6.5" width="3.5" height="11" rx="1.2"/><rect x="16" y="6.5" width="3.5" height="11" rx="1.2"/><path d="M2.5 10v4M21.5 10v4M8 12h8"/>',
};
const goalKey = (p) => (GOALS[p?.aim] ? p.aim : 'trim');
const goalIcon = (k, cls = 'g-ic') => `<span class="${cls} g-${k}"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${GOAL_SVG[k]}</svg></span>`;
// Shown when you try to change the plan mid-workout.
const busy = () => { if (!S.active) return false; toast('Finish or cancel your workout first'); return true; };

// ================= ONBOARDING =================
function newDraft() {
  const m = () => ({ mode: 'know', v: '', w: '', r: '' });
  return { step: 0, units: 'lb', gym: 'pf', name: '', sex: 'male', age: '', ft: '', inch: '', cm: '', weight: '', goal: '', exp: 'some', dpw: 4, maxes: { squat: m(), bench: m(), deadlift: m(), ohp: m() } };
}

// Redo setup: the same questions, already filled in from what is saved.
function redoDraft() {
  const p = S.profile, b = sortedBody();
  const last = (k) => b.filter((x) => x[k] != null).pop()?.[k] ?? '';
  return { ...newDraft(), redo: true, keepWeek: true, units: U(), gym: gymOf(S), name: p.name || '', sex: p.sex, age: p.age, exp: p.exp || 'some', dpw: S.dpw, aim: goalKey(p), bf: last('bf'), ...redoNumbers(U(), gymOf(S)) };
}
// Saved weights, height and maxes in the units and gym picked on the form.
function redoNumbers(units, gym) {
  const p = S.profile, f = units === U() ? 1 : units === 'kg' ? 1 / 2.2046 : 2.2046;
  const st = { ...S, units, gym, maxes: Object.fromEntries(Object.keys(LIFTS).map((l) => [l, S.maxes[l] * f])) };
  const inches = Math.round(p.heightCm / 2.54);
  const waist = sortedBody().filter((x) => x.waist != null).pop()?.waist;
  const lf = units === U() ? 1 : units === 'kg' ? 2.54 : 1 / 2.54;
  return { cm: p.heightCm, ft: Math.floor(inches / 12), inch: inches % 12, waist: waist ? r1(waist * lf) : '', weight: r1(p.weight * f), goal: r1(p.goal * f), maxes: Object.fromEntries(Object.keys(LIFTS).map((l) => [l, { mode: 'know', v: shownMax(l, st), w: '', r: '' }])) };
}
// New answers go on top of the saved data: food, workouts, body log, habits and records all stay.
function finishRedo() {
  const asShown = redoNumbers(ob.units, ob.gym);
  const d = draftState(), old = S;
  const sameMax = (l) => ob.maxes[l].mode === 'know' && num(ob.maxes[l].v) === asShown.maxes[l].v;
  const gymChanged = ob.gym !== gymOf(old), aimChanged = d.profile.aim !== goalKey(old.profile);
  convertUnits(ob.units);
  const changed = [];
  for (const l of Object.keys(LIFTS)) {
    if (gymChanged) delete S.adj[l];
    if (sameMax(l)) continue;
    S.maxes[l] = d.maxes[l]; S.adj[l] = 1; changed.push(l);
    if (d.estimated[l]) S.estimated[l] = true; else delete S.estimated[l];
  }
  if (changed.length) S.maxHistory.push({ date: localDate(), cycle: S.cycle, ...S.maxes });
  const week = Math.floor(S.idx / S.dpw);
  if (!ob.keepWeek) S.idx = 0; else if (d.dpw !== S.dpw) S.idx = week * d.dpw;
  S.dpw = d.dpw; S.gym = d.gym;
  const weight = num(ob.weight), sameWeight = weight === asShown.weight;
  const height = obHeightCm(), oldCm = S.profile.heightCm;
  S.profile = { ...S.profile, ...d.profile, weight: sameWeight ? S.profile.weight : weight, heightCm: Math.abs(height - oldCm) <= 1 ? oldCm : height };
  if (aimChanged) delete S.profile.calCustom; // a new goal brings its own calories
  const last = (k) => sortedBody().filter((x) => x[k] != null).pop()?.[k];
  const body = {};
  if (!sameWeight) body.w = weight;
  if (num(ob.waist) > 0 && num(ob.waist) !== asShown.waist) body.waist = num(ob.waist);
  if (num(ob.bf) > 0 && num(ob.bf) !== last('bf')) body.bf = num(ob.bf);
  if (Object.keys(body).length) logBody(body);
}

function seg3(field, value, opts) {
  return `<div class="segmented">${opts.map(([v, label]) => `<button data-act="ob-set" data-f="${field}" data-v="${v}" class="${String(value) === String(v) ? 'on' : ''}">${label}</button>`).join('')}</div>`;
}

function obMax(lift) {
  const d = ob.maxes[lift];
  const bw = num(ob.weight);
  const type = liftType(lift, ob.gym);
  let result = '';
  if (d.mode === 'set') { const w = num(d.w), r = num(d.r); if (w > 0 && r > 0) result = `Estimated max: <b>${roundW(epley(w, Math.min(r, 15)), type, ob.units)} ${ob.units}</b>`; }
  if (d.mode === 'unsure') result = bw > 0 ? `We will start you around <b>${roundW(starterMax(lift, ob.sex, ob.exp, bw, ob.units) * liftRatio(lift, ob.gym), type, ob.units)} ${ob.units}</b> and adjust after your first workouts.` : 'We will estimate it from your bodyweight.';
  return `<div class="card max-card">
    <div class="row-between"><b>${liftName(lift, ob.gym)}</b>${loadOf(exDef(lift, ob.gym)) !== 'total' ? `<span class="load">${loadOf(exDef(lift, ob.gym))}</span>` : ''}</div>
    ${exDef(lift, ob.gym).equip ? `<p class="equip">${esc(exDef(lift, ob.gym).equip)}${exDef(lift, ob.gym).perArm ? ' - enter the weight on ONE stack' : ''}</p>` : ''}
    <div class="segmented small">${[['know', 'I know my max'], ['set', 'From a recent set'], ['unsure', 'Not sure']].map(([v, l]) => `<button data-act="ob-max" data-l="${lift}" data-v="${v}" class="${d.mode === v ? 'on' : ''}">${l}</button>`).join('')}</div>
    ${d.mode === 'know' ? `<label class="field">Heaviest weight for 1 rep<div class="suffix"><input type="number" inputmode="decimal" data-ob="maxes.${lift}.v" value="${esc(d.v)}" placeholder="e.g. ${ob.units === 'kg' ? 60 : 135}"><span>${ob.units}</span></div></label>` : ''}
    ${d.mode === 'set' ? `<div class="two"><label class="field">Weight<div class="suffix"><input type="number" inputmode="decimal" data-ob="maxes.${lift}.w" value="${esc(d.w)}"><span>${ob.units}</span></div></label><label class="field">Reps<input type="number" inputmode="numeric" data-ob="maxes.${lift}.r" value="${esc(d.r)}" placeholder="e.g. 8"></label></div>` : ''}
    <p class="hint" id="obmax-${lift}">${result}</p>
  </div>`;
}

function renderOnboarding() {
  if (!ob) ob = newDraft();
  const steps = 6;
  const dots = `<div class="ob-dots">${Array.from({ length: steps }, (_, i) => `<i class="${i <= ob.step ? 'on' : ''}"></i>`).join('')}</div>`;
  let body = '';
  if (ob.step === 0) {
    body = `<div class="ob-hero"><img src="icons/icon.svg" alt="" width="84" height="84"><h1>${ob.redo ? 'Redo your setup' : 'Shred'}</h1>
      <p>${ob.redo ? 'Same questions as before, already filled in with what you saved. Change what you want and tap Next through the rest.' : 'Your all-in-one plan to get in shape: workouts built from your maxes, cardio, food tracking and body stats - whether you want to lose fat or build muscle.'}</p></div>
      ${ob.redo ? `<div class="card info"><b>Nothing gets erased</b><p class="small">${savedSummary()} all stay.</p></div>` : `${loginOn && !signedIn() ? '<button class="btn primary" data-act="login" data-m="in">Log in - bring my stuff back</button>' : ''}<label class="btn ghost file">I already have a backup - bring my stuff back<input type="file" accept="application/json,.json" id="importFile" hidden></label>`}
      ${!ob.redo && isIOS && !isInstalled() ? '<div class="card warn-card"><b>Install it first</b><p class="small">Tap Safari\'s <b>Share</b> button, then <b>Add to Home Screen</b>, and open Shred from your home screen to set up. On iPhone, anything you enter here in Safari stays in Safari - the home screen app starts fresh.</p></div>' : ''}
      ${!isIOS && !isInstalled() && installEvt ? '<button class="btn ghost" data-act="install">Install Shred on this phone</button>' : ''}
      <label class="field">What should we call you? <small>(optional)</small><input data-ob="name" value="${esc(ob.name)}" placeholder="Your first name" autocomplete="given-name"></label>
      ${ob.redo ? '' : `<div class="card info"><b>How it works</b><ul>
        <li>Tell us your maxes once - every weight is worked out for you.</li>
        <li>Every workout: 10-min treadmill warm-up → weights → abs → cardio finisher.</li>
        <li>A 12-week plan that gets heavier as you get stronger, with daily calorie and protein targets.</li></ul></div>
      <p class="hint">You only set up once - everything you enter is saved and stays private to you.</p>`}`;
  } else if (ob.step === 1) {
    body = `<h2>What's your goal?</h2><p class="muted">Your calories, protein, weights, sets, rest times and cardio are all set from this. You can change it any time.</p>
      ${Object.entries(GOALS).map(([k, g]) => `<button class="choice goal ${ob.aim === k ? 'on' : ''}" data-act="ob-set" data-f="aim" data-v="${k}">${goalIcon(k)}<div><b>${g.name}</b><small>${g.desc}</small></div></button>`).join('')}`;
  } else if (ob.step === 2) {
    const u = ob.units;
    const G = GOALS[ob.aim];
    const w = num(ob.weight);
    const sug = w > 30 ? Math.round(w * (1 + G.goalPct)) : '';
    body = `<h2>About you</h2><p class="muted">Used to set your calories and starting weights.</p>
      <label class="field">Units</label>${seg3('units', u, [['lb', 'Pounds (lb)'], ['kg', 'Kilos (kg)']])}
      <label class="field">Sex (for the calorie formula)</label>${seg3('sex', ob.sex, [['male', 'Male'], ['female', 'Female']])}
      <div class="two"><label class="field">Age<input type="number" inputmode="numeric" data-ob="age" value="${esc(ob.age)}"></label>
      ${u === 'lb' ? `<label class="field">Height<div class="two tight"><div class="suffix"><input type="number" inputmode="numeric" data-ob="ft" value="${esc(ob.ft)}"><span>ft</span></div><div class="suffix"><input type="number" inputmode="numeric" data-ob="inch" value="${esc(ob.inch)}"><span>in</span></div></div></label>`
        : `<label class="field">Height<div class="suffix"><input type="number" inputmode="numeric" data-ob="cm" value="${esc(ob.cm)}"><span>cm</span></div></label>`}</div>
      <div class="two"><label class="field">Weight now<div class="suffix"><input type="number" inputmode="decimal" data-ob="weight" value="${esc(ob.weight)}"><span>${u}</span></div></label>
      <label class="field">Goal weight<div class="suffix"><input type="number" inputmode="decimal" data-ob="goal" value="${esc(ob.goal)}" placeholder="${sug}"><span>${u}</span></div></label></div>
      <p class="hint">${G.cal > 0 ? 'Bulking: aim for about 5-10% above your current weight, gained slowly so it is mostly muscle.' : `Not sure? Leave it blank and we will use about ${Math.round(Math.abs(G.goalPct) * 100)}% ${G.cal < 0 ? 'below' : 'from'} your current weight. You can change it any time.`}</p>
      <div class="two"><label class="field">Waist <small>(optional)</small><div class="suffix"><input type="number" inputmode="decimal" data-ob="waist" value="${esc(ob.waist)}"><span>${u === 'kg' ? 'cm' : 'in'}</span></div></label>
      <label class="field">Body fat <small>(optional)</small><div class="suffix"><input type="number" inputmode="decimal" data-ob="bf" value="${esc(ob.bf)}"><span>%</span></div></label></div>
      <p class="hint">Waist: measure around your belly button. You can add chest, arms, thighs and more in the Body tab.</p>`;
  } else if (ob.step === 3) {
    const exps = [['new', 'New to lifting', 'Less than 6 months, or coming back after a long break.'], ['some', 'Some experience', 'You know your way around a barbell.'], ['experienced', 'Experienced', 'Lifting consistently for 2+ years.']];
    const days = [[3, '3 days', 'Full-body workouts. Great if you are busy.'], [4, '4 days', 'Upper / lower split. The sweet spot for most people.'], [5, '5 days', '4 lifting days plus a cardio-and-abs day. Fastest results.']];
    const gyms = [['pf', 'Planet Fitness', 'Smith machines, dumbbells and the PF machines. Every exercise uses PF names.'], ['full', 'Full gym', 'Squat racks and free barbells for squat, bench and deadlift.']];
    body = `<h2>Your training</h2>
      <label class="field">Where do you train?</label>${gyms.map(([v, t, d]) => `<button class="choice ${ob.gym === v ? 'on' : ''}" data-act="ob-set" data-f="gym" data-v="${v}"><b>${t}</b><small>${d}</small></button>`).join('')}
      <label class="field">Experience</label>${exps.map(([v, t, d]) => `<button class="choice ${ob.exp === v ? 'on' : ''}" data-act="ob-set" data-f="exp" data-v="${v}"><b>${t}</b><small>${d}</small></button>`).join('')}
      <label class="field">Days per week at the gym</label>${days.map(([v, t, d]) => `<button class="choice ${ob.dpw === v ? 'on' : ''}" data-act="ob-set" data-f="dpw" data-v="${v}"><b>${t}</b><small>${d}</small></button>`).join('')}`;
  } else if (ob.step === 4) {
    body = `<h2>Your maxes</h2><p class="muted">Your 1-rep max is the most you can lift once with good form. Do not know it? Enter a recent set (like 135 x 8) or tap "Not sure" - the app adjusts as you log workouts.</p>
      ${ob.gym === 'pf' ? '<p class="hint">Smith machine: count only the plates, not the bar. Cable machines with two stacks: enter what is on one stack (per arm). Machines with one stack: the number on the stack.</p>' : ''}
      ${Object.keys(LIFTS).map(obMax).join('')}`;
  } else {
    const draft = draftState();
    if (ob.redo && draft.profile.aim === goalKey(S.profile) && S.profile.calCustom) draft.profile.calCustom = S.profile.calCustom;
    const n = nutrition(draft.profile, draft.units, draft.dpw);
    const wk = Math.floor(S?.idx / S?.dpw) + 1;
    body = `<h2>Your plan is ready${ob.name ? ', ' + esc(ob.name) : ''}</h2>
      ${ob.redo && S.idx > 0 ? `<label class="field">Where should the plan pick up?</label><div class="segmented"><button data-act="ob-week" data-v="1" class="${ob.keepWeek ? 'on' : ''}">Stay on week ${wk}</button><button data-act="ob-week" data-v="" class="${ob.keepWeek ? '' : 'on'}">Start at week 1</button></div>` : ''}
      <div class="card"><b>${draft.dpw} workouts a week · 12 weeks</b><p class="muted small">Suggested days: ${SCHEDULES[draft.dpw].calendar}. ${SCHEDULES[draft.dpw].days.map((k) => buildSession(draft, SCHEDULES[draft.dpw].days.indexOf(k)).title).join(', ')}.</p>
      <div class="maxes-row">${Object.keys(LIFTS).map((l) => `<div><small>${liftName(l, draft.gym).replace(/^Smith machine /, 'Smith ')}</small><b>${shownMax(l, draft)}</b></div>`).join('')}</div></div>
      <div class="card goal-card">${goalIcon(draft.profile.aim)}<div><small class="eyebrow">Your goal</small><b>${GOALS[draft.profile.aim].name}</b><p class="muted small">${GOALS[draft.profile.aim].desc}</p></div></div>
      <div class="card"><b>${n.gaining ? 'Eat to build muscle' : 'Eat for fat loss'}</b>
        <div class="macro-big"><div><b>${n.cals.toLocaleString()}</b><small>calories / day</small></div><div><b>${n.protein} g</b><small>protein / day</small></div></div>
        <p class="muted small">${goalNote(n, draft.units)}</p></div>
      ${n.gaining ? '<div class="card info"><b>Lean bulk</b><p class="small">A small surplus plus heavy lifting builds muscle with little fat. If the scale climbs more than 1% a month faster than planned, trim 150 calories.</p></div>' : ''}
      <div class="card info" ${n.gaining ? 'hidden' : ''}><b>About those abs</b><p class="small">Everyone has abs - they show up once body fat is low enough (roughly 10-12% for men, 18-20% for women). The calorie target and cardio get you there; the core work in every session makes them thicker so they pop sooner.</p></div>
      <p class="hint">This is general fitness guidance, not medical advice. Check with a doctor before starting if you have any health conditions.</p>`;
  }
  const last = ob.step === 5;
  return `<div class="ob"><div class="ob-body">${dots}${body}</div>
    <div class="ob-foot">${ob.step > 0 ? '<button class="btn ghost" data-act="ob-back">Back</button>' : ob.redo ? '<button class="btn ghost" data-act="ob-cancel">Cancel</button>' : '<span></span>'}
    <button class="btn primary" data-act="${last ? 'ob-finish' : 'ob-next'}">${last ? (ob.redo ? 'Save my setup' : 'Start my plan') : 'Next'}</button></div></div>`;
}

function goalNote(n, u) {
  const goal = n.weeks ? ` - goal in about ${n.weeks} weeks` : '';
  if (n.gaining) return `That is about ${n.pct}% above what you burn (${n.tdee.toLocaleString()}), for roughly ${n.perWeek} ${u} of gain a week${goal}. Plenty of protein and carbs fuel heavier lifting.`;
  return `That is about ${n.pct}% below what you burn (${n.tdee.toLocaleString()}), for roughly ${n.perWeek} ${u} of fat loss a week${goal}. High protein keeps your muscle while the fat comes off.`;
}

function obHeightCm() { return ob.units === 'lb' ? Math.round(((num(ob.ft) || 0) * 12 + (num(ob.inch) || 0)) * 2.54) : num(ob.cm); }

function obValidate() {
  if (ob.step === 1 && !ob.aim) return 'Pick a goal to continue.';
  if (ob.step === 2) {
    const a = num(ob.age), h = obHeightCm(), w = num(ob.weight), g = num(ob.goal);
    if (!(a >= 13 && a <= 90)) return 'Please enter your age.';
    if (!(h >= 120 && h <= 230)) return 'Please enter your height.';
    if (!(w > 30)) return 'Please enter your weight.';
    if (ob.goal && !(g > 30)) return 'Goal weight does not look right.';
    if (ob.goal && GOALS[ob.aim].cal > 0 && g < w) return 'For a bulk, your goal weight should be above your current weight.';
    if (ob.goal && GOALS[ob.aim].cal < -0.15 && g > w) return 'For this goal, your goal weight should be below your current weight.';
  }
  if (ob.step === 4) {
    for (const l of Object.keys(LIFTS)) {
      const d = ob.maxes[l];
      if (d.mode === 'know' && !(num(d.v) > 0)) return `Enter your ${liftName(l, ob.gym).toLowerCase()} max, or pick "Not sure".`;
      if (d.mode === 'set' && !(num(d.w) > 0 && num(d.r) > 0)) return `Enter the weight and reps for ${liftName(l, ob.gym).toLowerCase()}.`;
    }
  }
  return '';
}

function draftState() {
  const units = ob.units, weight = num(ob.weight);
  const maxes = {}, estimated = {};
  for (const l of Object.keys(LIFTS)) {
    const d = ob.maxes[l];
    // Stored as the barbell-equivalent; PF machine maxes are converted with the lift's ratio.
    const ratio = liftRatio(l, ob.gym);
    if (d.mode === 'know') maxes[l] = r1(num(d.v) / ratio);
    else if (d.mode === 'set') maxes[l] = r1(epley(num(d.w), Math.min(num(d.r), 15)) / ratio);
    else { maxes[l] = starterMax(l, ob.sex, ob.exp, weight, units); estimated[l] = true; }
  }
  return {
    ready: true, v: 1, units, gym: ob.gym, dpw: Number(ob.dpw), maxes, estimated,
    profile: { name: ob.name.trim(), sex: ob.sex, age: num(ob.age), heightCm: obHeightCm(), weight, goal: num(ob.goal) || Math.round(weight * (1 + GOALS[ob.aim || 'trim'].goalPct)), exp: ob.exp, aim: ob.aim || 'trim' },
    cycle: 1, idx: 0, adj: {}, log: [], habits: {}, active: null, autoRest: true,
    weights: [{ date: localDate(), w: weight, ...(num(ob.waist) > 0 ? { waist: num(ob.waist) } : {}), ...(num(ob.bf) > 0 ? { bf: num(ob.bf) } : {}) }],
    maxHistory: [{ date: localDate(), cycle: 1, ...maxes }],
    created: localDate(),
  };
}

function setPath(obj, path, value) {
  const keys = path.split('.');
  let o = obj;
  for (const k of keys.slice(0, -1)) o = o[k];
  o[keys[keys.length - 1]] = value;
}

// ================= TODAY =================
function setsSummary(o) {
  const s = o.sets;
  const unit = o.timed ? ' sec' : '';
  if (s.some((x) => x.amrap)) return `${s.map((x) => (x.amrap ? x.reps + '+' : x.reps)).join(', ')} reps @ ${s[0].w}-${wUnit(s[s.length - 1].w, o)}`;
  return `${s.length} x ${s[0].reps}${unit}${s[0].w != null ? ' @ ' + wUnit(s[0].w, o) : ''}`;
}

function estMinutes(s) {
  // each set ~40 s of work plus its rest; the abs circuit rests less because you rotate moves
  const lifts = s.lifts.reduce((a, o) => a + o.sets.length * (o.rest + 40) + (o.warmup ? 180 : 0), 0);
  const core = s.core.reduce((a, o) => a + o.sets.length * 50, 0);
  const fin = s.finisher.segments.reduce((a, x) => a + x.sec, 0);
  return Math.round((600 + lifts + core + fin) / 300) * 5;
}

function weekStrip() {
  const wk = Math.floor(S.idx / S.dpw);
  return `<div class="strip">${SCHEDULES[S.dpw].days.map((k, d) => {
    const i = wk * S.dpw + d;
    const s = buildSession(S, i);
    const cls = i < S.idx ? 'done' : i === S.idx ? 'now' : '';
    return `<div class="${cls}"><span>${i < S.idx ? ICON.check : d + 1}</span><small>${esc(s.title.replace('Full Body', 'Full'))}</small></div>`;
  }).join('')}</div>`;
}

function viewToday() {
  if (S.active) return viewWorkout();
  const s = buildSession(S, S.idx);
  const n = nutrition(S.profile, U(), S.dpw);
  const today = localDate();
  const h = { ...(S.habits[today] || {}) };
  const ft = totals(dayFood(today));
  if (ft.p >= n.protein) h.protein = true;
  if ((S.water?.[today] || 0) >= 12) h.water = true;
  const habits = [['steps', '8-10k steps'], ['protein', `${n.protein} g protein`], ['cals', `${n.gaining ? 'Hit' : 'Under'} ${n.cals.toLocaleString()} cal`], ['water', '3 L water'], ['sleep', '7+ hrs sleep']];
  const weighed = S.weights.find((x) => x.date === today);
  const doneToday = S.log.filter((x) => x.date === today).length;
  const greet = (() => { const hr = new Date().getHours(); return hr < 12 ? 'Good morning' : hr < 18 ? 'Good afternoon' : 'Good evening'; })();
  return `
    <div class="page-head"><small>${greet}${S.profile.name ? ', ' + esc(S.profile.name) : ''}</small><h1>${doneToday ? 'Nice work today' : 'Today'}</h1></div>
    <div class="phase-line"><span class="chip goal-chip">${goalIcon(goalKey(S.profile), 'g-mini')}${goalOf(S.profile).name}</span><span class="chip phase-${s.phase.toLowerCase()}">${s.phase}</span> Cycle ${S.cycle} · Week ${s.week} of 12</div>
    ${weekStrip()}
    <div class="card next">
      <small class="eyebrow">${doneToday ? 'Next workout' : 'Up next'} · ~${estMinutes(s)} min · ~${kc(sessionKcal(s, myKg()))} cal</small>
      <h2>${s.title} <span class="muted">· ${s.focus}</span></h2>
      <ol class="preview">
        <li class="cardio">${s.warmup.title}</li>
        ${s.finisher.first ? `<li class="cardio">${esc(s.finisher.title)}</li>` : ''}
        ${s.lifts.map((o) => `<li><span>${esc(o.name)}</span><small>${setsSummary(o)}</small></li>`).join('')}
        ${s.core.map((o) => `<li class="core"><span>${esc(o.name)}<em>${esc(o.target)}</em></span><small>${setsSummary(o)}</small></li>`).join('')}
        ${s.finisher.first ? '' : `<li class="cardio">${esc(s.finisher.title)}</li>`}
      </ol>
      <button class="btn primary big" data-act="start">${ICON.play} Start workout</button>
      <button class="btn link" data-act="skip">Skip this workout</button>
    </div>
    <h3>Food today</h3>
    <button class="card food-mini" data-act="tab" data-tab="food">
      <div><b>${kc(Math.abs(n.cals - ft.kcal))}</b><small>${ft.kcal > n.cals ? 'cal over' : 'cal left'}</small></div>
      <div><b>${kc(ft.kcal)}</b><small>eaten</small></div>
      <div><b>${Math.round(ft.p)}/${n.protein}</b><small>g protein</small></div>
      <span class="go">${ICON.plus}</span>
    </button>
    <h3>Today's targets</h3>
    <div class="habits">${habits.map(([k, l]) => `<button class="habit ${h[k] ? 'on' : ''}" data-act="habit" data-k="${k}"><span>${ICON.check}</span>${l}</button>`).join('')}</div>
    <h3>Weigh-in</h3>
    <div class="card row-between">
      ${weighed ? `<div><b>${weighed.w} ${U()}</b> <span class="muted">logged today</span></div><button class="btn small ghost" data-act="tab" data-tab="body">Body stats</button>`
        : `<div class="suffix grow"><input type="number" inputmode="decimal" id="quickWeight" placeholder="Today's weight"><span>${U()}</span></div><button class="btn small primary" data-act="quick-weigh">Save</button>`}
    </div>
    <p class="hint">Weigh yourself first thing in the morning, after the bathroom. Daily weight jumps around - the weekly trend is what counts.</p>`;
}

function cardioCard(def, kind, done) {
  const total = def.segments.reduce((a, x) => a + x.sec, 0);
  const segs = def.segments.length > 4
    ? `<li>${def.segments.filter((x) => x.hard).length} rounds: ${def.segments[0].detail.toLowerCase()} 30 sec, then walk 60 sec</li><li>2-min cool-down walk</li>`
    : def.segments.map((x) => `<li><b>${mmss(x.sec * 1000)}</b> ${esc(x.label)} - ${esc(x.detail)}</li>`).join('');
  return `<div class="ex cardio-card ${done ? 'done' : ''}">
    <div class="ex-head"><div><b>${esc(def.title)}</b><small>${Math.round(total / 60)} min · ~${Math.round(cardioKcal(def, myKg()))} cal · ${esc(def.desc)}</small></div></div>
    <ul class="segs">${segs}</ul>
    <div class="row-gap"><button class="btn small primary" data-act="seg-start" data-k="${kind}">${ICON.play} Guided timer</button>
    <button class="btn small ${done ? 'done-btn' : 'ghost'}" data-act="cardio-done" data-k="${kind}">${done ? ICON.check + ' Done' : 'Mark done'}</button></div>
  </div>`;
}

function exCard(o) {
  const A = S.active.ex[o.id];
  if (!A) return '';
  const allDone = A.sets.every((x) => x.done);
  const doneN = A.sets.filter((x) => x.done).length;
  const weighted = o.sets[0].w != null;
  const top = weighted ? Math.max(...A.sets.map((x) => num(x.w) || 0)) : 0;
  const rows = A.sets.map((x, i) => {
    const t = o.sets[i];
    return `<div class="set ${x.done ? 'done' : ''}">
      <span class="n">${i + 1}</span>
      ${weighted ? `<div class="suffix"><input type="number" inputmode="decimal" data-set="${o.id}:${i}:w" value="${esc(x.w)}"><span>${U()}</span></div><span class="x">x</span>` : `<span class="bw">${o.type === 'bodyweight' ? 'Bodyweight' : ''}</span>`}
      <div class="suffix"><input type="number" inputmode="numeric" data-set="${o.id}:${i}:r" value="${esc(x.r)}" placeholder="${t.amrap ? 'max' : t.reps}"><span>${t.timed ? 'sec' : t.amrap ? 'reps!' : 'reps'}</span></div>
      <button class="tick" data-act="set" data-id="${o.id}" data-i="${i}" aria-label="Set done">${ICON.check}</button>
    </div>`;
  }).join('');
  const rating = allDone && weighted && !o.core ? `<div class="rate"><small>How did that feel?</small>${[['easy', 'Too easy'], ['good', 'Just right'], ['hard', 'Too hard']].map(([v, l]) => `<button class="${A.rating === v ? 'on' : ''}" data-act="rate" data-id="${o.id}" data-v="${v}">${l}</button>`).join('')}</div>` : '';
  const amrapNote = o.sets.some((x) => x.amrap) ? '<p class="hint warn">Last set: as many good reps as you can - stop when form breaks. This sets your new max.</p>' : '';
  return `<div class="ex ${allDone ? 'done' : ''}" id="ex-${o.id}">
    <div class="ex-head" data-act="cue" data-id="${o.id}"><div><b>${esc(o.name)}</b>${weighted && loadOf(o) ? `<span class="load">${loadOf(o)}</span>` : ''}${o.equip ? `<p class="equip">Use: <b>${esc(o.equip)}</b></p>` : ''}<small>${setsSummary(o)}${o.note ? ' · ' + esc(o.note) : ''} · rest ${o.rest >= 120 ? o.rest / 60 + ' min' : o.rest + 's'}</small></div><span class="count">${doneN}/${A.sets.length}</span></div>
    ${o.core ? `<p class="about"><b>${esc(o.target)}.</b> ${esc(o.cue)}</p>` : ui.cue === o.id ? `<p class="cue">${esc(o.cue)}</p>` : ''}
    ${o.warmup ? `<details class="wu"><summary>Warm-up sets first</summary><div>${o.warmup.map((x) => `<span>${x.w ? `${x.w} ${U()}` : 'Empty bar'} x ${x.reps}</span>`).join('')}</div></details>` : ''}
    ${o.type === 'barbell' && top ? `<p class="plates">${platesPerSide(top, U())} (${U() === 'kg' ? '20 kg' : '45 lb'} bar)</p>` : ''}
    ${o.type === 'smith' && top ? `<p class="plates">${platesPerSide(top, U(), 0)} - plates only, ignore the bar</p>` : ''}
    ${amrapNote}${rows}${rating}
  </div>`;
}

function viewWorkout() {
  const s = buildSession(S, S.active.idx);
  const A = S.active;
  const all = [...s.lifts, ...s.core];
  const total = all.reduce((a, o) => a + (A.ex[o.id]?.sets.length || 0), 0);
  const done = all.reduce((a, o) => a + (A.ex[o.id]?.sets.filter((x) => x.done).length || 0), 0) + (A.warm ? 1 : 0) + (A.fin ? 1 : 0);
  const pct = Math.round((done / (total + 2)) * 100);
  return `
    <div class="wo-head"><div><small>Week ${s.week} · ${s.phase} · ~${kc(sessionKcal(s, myKg(), A))} cal burned</small><h1>${s.title}</h1></div><div class="elapsed" id="elapsed">${mmss(Date.now() - A.startedAt)}</div></div>
    <div class="bar"><i style="width:${pct}%"></i></div>
    <h3>1 · Warm up</h3>${cardioCard(s.warmup, 'warm', A.warm)}
    ${s.finisher.first ? `<h3>2 · Cardio</h3>${cardioCard(s.finisher, 'fin', A.fin)}` : ''}
    <h3>${s.finisher.first ? 3 : 2} · Weights</h3><p class="hint">Tap an exercise name for form tips. Change the weight if you used something different - the app learns from it.</p>
    ${s.lifts.map(exCard).join('')}
    <h3>${s.finisher.first ? 4 : 3} · Abs</h3><p class="hint">Go round as a circuit: one set of each, then repeat. Every session hits a different part of your core: upper abs, lower abs and obliques (the sides).</p>
    ${s.core.map(exCard).join('')}
    ${s.finisher.first ? '' : `<h3>4 · Cardio finisher</h3>${cardioCard(s.finisher, 'fin', A.fin)}`}
    <button class="btn primary big" data-act="finish">Finish workout</button>
    <button class="btn link danger" data-act="cancel">Cancel workout</button>`;
}

function startWorkout() {
  const s = buildSession(S, S.idx);
  S.active = { idx: S.idx, cycle: S.cycle, startedAt: Date.now(), warm: false, fin: false, ex: {} };
  for (const o of [...s.lifts, ...s.core]) S.active.ex[o.id] = { sets: o.sets.map((x) => ({ w: x.w, r: x.amrap ? '' : x.reps, done: false })), rating: null };
  save();
  render(true);
}

// Moves to the next session; after the last one a new cycle starts with fresh main-lift learning. Returns true on a new cycle.
function advance() {
  S.idx++;
  if (S.idx < sessionsPerCycle(S.dpw)) return false;
  S.idx = 0; S.cycle++;
  for (const l of Object.keys(LIFTS)) S.adj[l] = 1;
  return true;
}

function finishWorkout() {
  const A = S.active;
  const s = buildSession(S, A.idx);
  const entry = { date: localDate(), cycle: S.cycle, week: s.week, title: s.title, focus: s.focus, min: Math.round((Date.now() - A.startedAt) / 60000), warm: A.warm, fin: A.fin, finTitle: s.finisher.title, kcal: sessionKcal(s, myKg(), A), ex: [] };
  let sets = 0, volume = 0;
  const newMax = [];
  S.adj = S.adj || {};
  for (const o of [...s.lifts, ...s.core]) {
    const a = A.ex[o.id];
    if (!a) continue;
    const done = a.sets.map((x, i) => ({ ...x, t: o.sets[i] })).filter((x) => x.done);
    if (!done.length) continue;
    entry.ex.push({ id: o.id, name: o.name, timed: !!o.timed, type: o.type, sets: done.map((x) => ({ w: num(x.w) || null, r: num(x.r) || 0 })) });
    sets += done.length;
    for (const x of done) if (num(x.w) && num(x.r) && !x.t.timed) volume += num(x.w) * num(x.r) * (o.type === 'dumbbell' ? 2 : 1);

    // Test week: the all-out set becomes the new max.
    const am = done.find((x) => x.t.amrap);
    if (am && num(am.w) > 0 && num(am.r) >= 1) {
      const lift = EX[o.id].base;
      const m = roundW(epley(num(am.w), Math.min(num(am.r), 15)), o.type, U());
      newMax.push({ lift, from: shownMax(lift), to: m });
      S.maxes[lift] = r1(m / (o.mainRatio || 1)); S.adj[o.id] = 1; delete S.estimated[lift];
      continue;
    }
    // Learn: if you used different weights, or rated it easy/hard, next time's numbers follow.
    if (o.sets[0].w != null && !s.deload && !s.test) {
      const ratios = done.filter((x) => num(x.w) > 0 && x.t.w > 0).map((x) => num(x.w) / x.t.w);
      let f = ratios.length ? ratios.reduce((p, q) => p + q, 0) / ratios.length : 1;
      const missed = done.some((x) => !x.t.timed && num(x.r) < x.t.reps - 1);
      if (a.rating === 'easy') f *= o.main ? 1.025 : 1.05;
      else if (a.rating === 'hard' || (missed && a.rating !== 'good')) f *= o.main ? 0.96 : 0.93;
      S.adj[o.id] = Math.min(2, Math.max(0.5, (S.adj[o.id] || 1) * f));
    }
  }
  if (newMax.length) S.maxHistory.push({ date: localDate(), cycle: S.cycle, ...S.maxes });
  S.log.unshift(entry);
  const cycleDone = advance();
  S.active = null;
  stopTimers();
  save();
  render(true);
  modal(`<div class="done-modal"><div class="big-check">${ICON.check}</div><h2>Workout done!</h2>
    <div class="stats3 four"><div><b>~${kc(entry.kcal)}</b><small>calories burned</small></div><div><b>${entry.min}</b><small>minutes</small></div><div><b>${sets}</b><small>sets</small></div><div><b>${Math.round(volume).toLocaleString()}</b><small>${U()} lifted</small></div></div>
    ${newMax.length ? `<div class="card"><b>New maxes</b>${newMax.map((m) => `<div class="row-between"><span>${liftName(m.lift, gymOf(S))}</span><span>${m.from} → <b class="good">${m.to} ${U()}</b></span></div>`).join('')}</div>` : ''}
    ${cycleDone ? `<div class="card info"><b>Cycle ${S.cycle - 1} complete!</b><p class="small">12 weeks done. Cycle ${S.cycle} starts at week 1 with your new maxes - same structure, heavier weights. Take a photo and compare with day one.</p></div>` : ''}
    <p class="muted small">Now: eat a high-protein meal and get your steps in.</p>
    <button class="btn primary big" data-act="close-modal">Nice</button></div>`);
}

// ================= PLAN =================
function viewPlan() {
  const curWeek = Math.floor(S.idx / S.dpw);
  const open = ui.planOpen ?? curWeek;
  const sched = SCHEDULES[S.dpw];
  return `
    <div class="page-head"><small>${goalOf(S.profile).name} · Cycle ${S.cycle} · ${S.dpw} days a week</small><h1>Your 12-week plan</h1></div>
    <div class="card goal-card">${goalIcon(goalKey(S.profile))}<div><b>${goalOf(S.profile).name} plan</b><p class="muted small">${goalOf(S.profile).desc}</p></div><button class="btn small ghost" data-act="tab" data-tab="me">Change</button></div>
    <div class="card info small-text"><b>Every workout looks like this</b>
      <ol class="flow"><li><b>10 min treadmill</b> warm-up, building to a hill</li><li><b>Weights</b> - one big lift, then 4-6 muscle builders</li><li><b>Abs circuit</b> - 3 exercises, ${3 + goalOf(S.profile).core} rounds, changes every session</li><li><b>Cardio finisher</b> - ${{ less: 'an easy 8-min incline walk', more: 'incline walk or intervals, 15-20 min', normal: 'incline walk or intervals, 10-15 min' }[goalOf(S.profile).cardio]}</li></ol>
      <p class="muted">Suggested days: ${sched.calendar}. On rest days, walk - 8-10k steps ${goalOf(S.profile).cal > 0 ? 'keeps you healthy without hurting your gains' : 'does more for fat loss than people think'}.</p></div>
    <h3>Phases</h3>
    <div class="phases">${['Base', 'Build', 'Strength', 'Deload', 'Test'].map((p) => `<div><span class="chip phase-${p.toLowerCase()}">${p}</span><p>${PHASES[p]}</p></div>`).join('')}</div>
    <h3>Weeks</h3>
    ${WEEKS.map((W, w) => {
      const done = (w + 1) * S.dpw <= S.idx;
      const isOpen = open === w;
      const sum = W.main.custom ? 'Test your maxes' : `Big lifts ${W.main.sets} x ${W.main.reps} @ ${Math.round(W.main.pct * 100)}%`;
      return `<div class="week ${w === curWeek ? 'current' : ''} ${done ? 'done' : ''}">
        <button class="week-head" data-act="plan-week" data-w="${w}"><span class="wk">${done ? ICON.check : w + 1}</span><div><b>Week ${w + 1}</b> <span class="chip phase-${W.phase.toLowerCase()}">${W.phase}</span><small>${sum}</small></div><span class="chev">${isOpen ? '−' : '+'}</span></button>
        ${isOpen ? `<div class="week-body">${sched.days.map((k, d) => {
          const s = buildSession(S, w * S.dpw + d);
          return `<div class="day"><b>Day ${d + 1}: ${s.title}</b> <small class="muted">${s.focus}</small>
            <ul><li class="cardio">${s.warmup.title}</li>${s.finisher.first ? `<li class="cardio">${esc(s.finisher.title)}</li>` : ''}${s.lifts.map((o) => `<li>${esc(o.name)} <small>${setsSummary(o)}</small></li>`).join('')}
            ${s.core.map((o) => `<li class="core">${esc(o.name)} <small>${setsSummary(o)} · ${esc(o.target.split(' - ')[0].toLowerCase())}</small></li>`).join('')}${s.finisher.first ? '' : `<li class="cardio">${esc(s.finisher.title)}</li>`}</ul></div>`;
        }).join('')}</div>` : ''}
      </div>`;
    }).join('')}`;
}

// ================= PROGRESS =================
function weekKey(dateStr) { const d = new Date(dateStr + 'T12:00'); const day = (d.getDay() + 6) % 7; d.setDate(d.getDate() - day); return localDate(d); }

function weekStreak() {
  const counts = {};
  for (const l of S.log) counts[weekKey(l.date)] = (counts[weekKey(l.date)] || 0) + 1;
  const need = Math.max(2, S.dpw - 1);
  const d = new Date(weekKey(localDate()) + 'T12:00');
  let streak = 0;
  if ((counts[localDate(d)] || 0) < need) d.setDate(d.getDate() - 7);
  while ((counts[localDate(d)] || 0) >= need) { streak++; d.setDate(d.getDate() - 7); }
  return streak;
}

const sortedBody = () => [...S.weights].sort((a, b) => a.date.localeCompare(b.date));

// US Navy tape-measure body fat estimate (needs neck + waist, and hips for women).
function navyBF(e) {
  if (!e || !e.neck || !e.waist || !S.profile.heightCm) return null;
  const toIn = (v) => (U() === 'kg' ? v / 2.54 : v);
  const h = S.profile.heightCm / 2.54, n = toIn(e.neck), w = toIn(e.waist);
  let bf;
  if (S.profile.sex === 'female') { if (!e.hips) return null; bf = 163.205 * Math.log10(w + toIn(e.hips) - n) - 97.684 * Math.log10(h) - 78.387; }
  else { if (w <= n) return null; bf = 86.01 * Math.log10(w - n) - 70.041 * Math.log10(h) + 36.76; }
  return bf > 2 && bf < 60 ? r1(bf) : null;
}

function metricChart(key) {
  const pts = sortedBody().filter((p) => p[key] != null).map((p) => ({ date: p.date, w: p[key] }));
  if (pts.length < 2) return '<p class="muted small">Log this a couple of times and your trend line shows up here.</p>';
  const W = 320, H = 150, P = 8;
  const t0 = +new Date(pts[0].date), t1 = +new Date(pts[pts.length - 1].date) || t0 + 1;
  const ws = pts.map((p) => p.w);
  const goal = key === 'w' ? S.profile.goal : null;
  let lo = Math.min(...ws), hi = Math.max(...ws);
  if (goal && goal > lo - (hi - lo) * 0.6) lo = Math.min(lo, goal);
  lo -= 1; hi += 1;
  const x = (d) => P + ((+new Date(d) - t0) / Math.max(1, t1 - t0)) * (W - 2 * P);
  const y = (w) => P + (1 - (w - lo) / (hi - lo)) * (H - 2 * P);
  // 7-entry moving average = the "real" trend
  const avg = pts.map((p, i) => { const sl = pts.slice(Math.max(0, i - 6), i + 1); return { date: p.date, w: sl.reduce((a, q) => a + q.w, 0) / sl.length }; });
  const path = avg.map((p, i) => `${i ? 'L' : 'M'}${x(p.date).toFixed(1)},${y(p.w).toFixed(1)}`).join('');
  return `<svg class="chart" viewBox="0 0 ${W} ${H}" preserveAspectRatio="none">
    ${goal >= lo && goal <= hi ? `<line x1="0" x2="${W}" y1="${y(goal)}" y2="${y(goal)}" class="goal"/><text x="${W - 4}" y="${y(goal) - 4}" text-anchor="end" class="lbl">goal ${goal}</text>` : ''}
    ${pts.map((p) => `<circle cx="${x(p.date)}" cy="${y(p.w)}" r="2.5" class="dot"/>`).join('')}
    <path d="${path}" class="trend"/>
  </svg><div class="row-between muted small"><span>${fmtDate(pts[0].date)} · <b>${pts[0].w}</b></span><span>${fmtDate(pts[pts.length - 1].date)} · <b>${pts[pts.length - 1].w}</b></span></div>`;
}

function viewBody() {
  const pts = sortedBody();
  const date = ui.bodyDate || localDate();
  const cur = S.weights.find((x) => x.date === date) || {};
  const latest = (k) => [...pts].reverse().find((p) => p[k] != null);
  const firstOf = (k) => pts.find((p) => p[k] != null);
  const has = BODY.filter(([k]) => pts.some((p) => p[k] != null));
  const metric = has.some(([k]) => k === ui.metric) ? ui.metric : 'w';
  const lw = latest('w'), fw = firstOf('w');
  const gainGoal = goalOf(S.profile).cal > 0;
  const toGo = lw ? r1(gainGoal ? S.profile.goal - lw.w : lw.w - S.profile.goal) : null;
  const navy = navyBF(latest('neck') && latest('waist') ? { neck: latest('neck').neck, waist: latest('waist').waist, hips: latest('hips')?.hips } : null);
  const bfNow = latest('bf')?.bf ?? navy;
  const goodDown = gainGoal ? ['bf', 'waist'] : ['w', 'bf', 'waist', 'hips', 'neck', 'thigh'];
  return `
    <div class="page-head"><small>Weight & measurements</small><h1>Body</h1></div>
    <div class="tiles three">
      <div><b>${lw ? lw.w : '-'}</b><small>${U()} now</small></div>
      <div><b class="${lw && fw && (gainGoal ? lw.w > fw.w : lw.w < fw.w) ? 'good' : ''}">${lw && fw ? (lw.w - fw.w > 0 ? '+' : '') + r1(lw.w - fw.w) : '-'}</b><small>${U()} since start</small></div>
      <div><b>${toGo == null ? '-' : toGo > 0 ? toGo : ICON.check}</b><small>${toGo > 0 ? `${U()} to goal` : 'goal'}</small></div>
    </div>
    ${bfNow != null && !gainGoal ? `<div class="card row-between"><div><b>${bfNow}% body fat</b><small class="muted block">${latest('bf') ? 'from your last entry' : 'estimated from your neck & waist (tape-measure method)'}</small></div><span class="chip phase-build">${S.profile.sex === 'female' ? (bfNow <= 20 ? 'abs zone' : `${r1(bfNow - 20)}% to abs`) : bfNow <= 12 ? 'abs zone' : `${r1(bfNow - 12)}% to abs`}</span></div>` : ''}
    <h3>Trend</h3>
    <div class="card">
      ${has.length > 1 ? `<div class="chips">${has.map(([k, l]) => `<button class="${metric === k ? 'on' : ''}" data-act="metric" data-k="${k}">${l.replace(' (flexed)', '')}</button>`).join('')}</div>` : ''}
      ${metricChart(metric)}
    </div>
    <h3>Log measurements</h3>
    <div class="card">
      <label class="field inline">Date<input type="date" id="bDate" value="${date}" max="${localDate()}"></label>
      <div class="body-grid">${BODY.map(([k, l, u]) => `<label class="field">${l}<div class="suffix"><input type="number" inputmode="decimal" id="b-${k}" value="${cur[k] ?? ''}" placeholder="${latest(k)?.[k] ?? ''}"><span>${bodyUnit(u)}</span></div></label>`).join('')}</div>
      <button class="btn primary" data-act="save-body">Save${date === localDate() ? '' : ' for ' + fmtDate(date)}</button>
      <p class="hint">Fill in whatever you have - only weight is needed day to day. Grey numbers are your last entry. Change the date to add old measurements.</p>
    </div>
    ${has.length ? `<h3>Since you started</h3><div class="card">${has.map(([k, l, u]) => {
      const a = firstOf(k), b = latest(k), d = r1(b[k] - a[k]);
      const good = goodDown.includes(k) ? d < 0 : k === 'arm' || (gainGoal && ['w', 'chest', 'thigh'].includes(k)) ? d > 0 : false;
      return `<div class="row-between maxrow"><span>${l}</span><span>${a[k]} → <b>${b[k]} ${bodyUnit(u)}</b> ${d ? `<small class="${good ? 'good' : 'muted'}">${d > 0 ? '+' : ''}${d}</small>` : ''}</span></div>`;
    }).join('')}</div>` : ''}
    <details class="card how"><summary>How to measure</summary><ul class="small">
      <li><b>Weight</b> - morning, after the bathroom, before eating. Same scale every time.</li>
      <li><b>Waist</b> - around your belly button, relaxed, not sucked in. The best "abs are coming" number.</li>
      <li><b>Chest</b> - around the nipples, arms down. <b>Hips</b> - widest part of your butt.</li>
      <li><b>Arm</b> - biggest part of your bicep, flexed. <b>Thigh</b> - halfway between hip and knee.</li>
      <li><b>Neck</b> - just below the Adam's apple. With waist (and hips for women) this estimates body fat.</li>
      <li>Measure once a week, same day and time. Take a progress photo too.</li></ul></details>
    ${pts.length ? `<h3>All entries</h3><div class="card">${[...pts].reverse().map((p) => `<div class="row-between entry"><button class="entry-date" data-act="body-edit" data-d="${p.date}">${fmtDate(p.date)}</button><span class="entry-vals">${BODY.filter(([k]) => p[k] != null).map(([k, l, u]) => `${k === 'w' ? '' : k === 'bf' ? 'BF ' : l.split(' ')[0] + ' '}${p[k]}${k === 'bf' ? '%' : k === 'w' ? ' ' + U() : ''}`).join(' · ')}</span><button class="x-btn" data-act="del-weight" data-d="${p.date}" aria-label="Delete">×</button></div>`).join('')}</div>` : ''}`;
}

function viewProgress() {
  const pts = sortedBody().filter((p) => p.w != null);
  const change = pts.length > 1 ? r1(pts[pts.length - 1].w - pts[0].w) : 0;
  const thisWeek = S.log.filter((l) => weekKey(l.date) === weekKey(localDate())).length;
  const first = S.maxHistory[0] || S.maxes;
  return `
    <div class="page-head"><small>Since ${fmtDate(S.created)}</small><h1>Progress</h1></div>
    <div class="tiles">
      <div><b>${S.log.length}</b><small>workouts</small></div>
      <div><b>${thisWeek}/${S.dpw}</b><small>this week</small></div>
      <div><b class="${(goalOf(S.profile).cal > 0 ? change > 0 : change < 0) ? 'good' : ''}">${change > 0 ? '+' : ''}${change}</b><small>${U()} change</small></div>
      <div><b>${weekStreak()}</b><small>week streak</small></div>
    </div>
    <h3>Bodyweight</h3>
    <div class="card">${metricChart('w')}<button class="btn ghost" data-act="tab" data-tab="body">Weight & measurements</button></div>
    ${balanceWeek()}
    <h3>Strength (1-rep maxes)</h3>
    <div class="card">${Object.keys(LIFTS).map((l) => {
      const diff = r1((S.maxes[l] - first[l]) * liftRatio(l, gymOf(S)));
      return `<div class="row-between maxrow"><span>${liftName(l, gymOf(S))}${S.estimated?.[l] ? ' <small class="muted">(estimate)</small>' : ''}</span><span><b>${shownMax(l)} ${U()}</b>${diff > 0 ? ` <small class="good">+${diff}</small>` : ''}</span></div>`;
    }).join('')}<p class="hint">Maxes update after the test week (week 12), or edit them in Me.</p></div>
    <h3>History</h3>
    ${S.log.length ? S.log.slice(0, 30).map((l, i) => `<div class="card log">
      <button class="row-between log-head" data-act="log-open" data-i="${i}"><div><b>${esc(l.title)}</b><small>${fmtDate(l.date)} · week ${l.week} · ${l.min} min · ~${kc(l.kcal)} cal</small></div><span class="chev">${ui.logOpen === i ? '−' : '+'}</span></button>
      ${ui.logOpen === i ? `<div class="log-body">${l.warm ? `<div class="cardio">Treadmill warm-up ${ICON.check}</div>` : ''}${l.ex.map((e) => `<div><b>${esc(e.name)}</b><small>${e.sets.map((x) => (x.w ? `${x.w}x${x.r}` : `${x.r}${e.timed ? 's' : ''}`)).join(', ')}</small></div>`).join('')}${l.fin ? `<div class="cardio">${esc(l.finTitle)} ${ICON.check}</div>` : ''}</div>` : ''}
    </div>`).join('') : '<p class="muted">Your finished workouts show up here.</p>'}`;
}

// ================= FOOD =================
const dayFood = (d) => (S.food && S.food[d]) || [];
function totals(list) {
  const t = Object.fromEntries(NKEYS.map((k) => [k, 0]));
  for (const e of list) for (const k of NKEYS) t[k] += (e.food.n[k] || 0) * e.qty;
  return t;
}
function targets() { const n = nutrition(S.profile, U(), S.dpw); return foodTargets(n.cals, n.protein, n.fat, n.carbs); }
const qtyText = (e) => (e.food.grams && e.qtyMode === 'g' ? `${Math.round(e.qty * e.food.grams)} g` : `${r1(e.qty) === 1 ? '' : r1(e.qty) + ' x '}${e.food.unit}`);
const guessMeal = () => { const h = new Date().getHours(); return h < 10.5 ? 'breakfast' : h < 15 ? 'lunch' : h < 21 ? 'dinner' : 'snacks'; };
const kc = (n) => Math.round(n).toLocaleString();

// ----- calories in vs out -----
const myKg = () => toKg(S.profile.weight, U());
function balance(date) {
  const w = [...sortedBody()].reverse().find((p) => p.w != null && p.date <= date)?.w ?? S.profile.weight; // your weight at the time
  const base = everydayKcal({ ...S.profile, weight: w }, U());
  const workout = S.log.filter((l) => l.date === date).reduce((a, l) => a + (l.kcal || 0), 0);
  const list = dayFood(date), eaten = Math.round(totals(list).kcal);
  return { date, base, workout, burn: base + workout, eaten, diff: eaten - base - workout, logged: list.length > 0 };
}
const diffWord = (d) => (d > 0 ? 'surplus' : 'deficit');
const diffCls = (d) => ((d > 0) === (goalOf(S.profile).cal > 0) ? 'good' : 'bad');
// What a daily deficit / surplus adds up to on the scale: about 7,700 kcal per kg.
const perWeekText = (d) => `${r1((Math.abs(d) * 7) / 7700 * (U() === 'kg' ? 1 : 2.2046))} ${U()} a week`;

function balanceCard(date) {
  const b = balance(date), today = date === localDate(), goal = targets().kcal, plan = goal - b.burn;
  const row = (l, v, cls = '') => `<div class="row-between bal ${cls}"><span>${l}</span><b>${v}</b></div>`;
  return `<h3>Burned vs eaten</h3><div class="card">
    ${row('Everyday burn <small class="muted">(no gym)</small>', kc(b.base))}
    ${row('Workouts', `+ ${kc(b.workout)}`)}
    ${row('Total burned', `~${kc(b.burn)}`, 'sum')}
    ${row(today ? 'Eaten so far' : 'Eaten', b.logged ? `− ${kc(b.eaten)}` : 'nothing logged')}
    ${b.logged ? row(`Estimated ${diffWord(b.diff)}${today ? ' so far' : ''}`, `<span class="${today ? '' : diffCls(b.diff)}">${kc(Math.abs(b.diff))} cal</span>`, 'sum') : ''}
    <p class="hint">${today ? `The burn is for the whole day. If you finish the day at your ${kc(goal)} cal goal, you will be in a <b>${kc(Math.abs(plan))} cal ${diffWord(plan)}</b>.${b.workout ? '' : ' A workout gets added here when you finish it.'}` : b.logged ? 'Only as accurate as the food you logged that day.' : 'Log what you ate that day to see your deficit.'}</p>
  </div>`;
}

function balanceWeek() {
  const days = Array.from({ length: 7 }, (_, i) => { const x = new Date(localDate() + 'T12:00'); x.setDate(x.getDate() - 1 - i); return balance(localDate(x)); });
  const logged = days.filter((x) => x.logged);
  const avg = logged.length ? logged.reduce((a, x) => a + x.diff, 0) / logged.length : 0;
  return `<h3>Burned vs eaten · last 7 days</h3><div class="card">
    ${logged.length ? `<div class="bal-row head"><span>Day</span><span>Burned</span><span>Eaten</span><span>Difference</span></div>
      ${days.map((x) => `<div class="bal-row"><span>${fmtDate(x.date)}</span><span>${kc(x.burn)}</span><span>${x.logged ? kc(x.eaten) : '-'}</span><span class="${x.logged ? diffCls(x.diff) : ''}">${x.logged ? (x.diff > 0 ? '+' : '−') + kc(Math.abs(x.diff)) : '-'}</span></div>`).join('')}
      <p class="small">Average <b class="${diffCls(avg)}">${kc(Math.abs(avg))} cal ${diffWord(avg)}</b> a day over ${logged.length} logged day${logged.length > 1 ? 's' : ''}. Kept up, that is about ${perWeekText(avg)}.</p>` : '<p class="muted small">Log a full day of food and your daily deficit shows up here the next day.</p>'}
    <p class="hint">These are estimates - real burn can be a few hundred calories off. Your weight trend is the real test.</p>
    <button class="btn ghost" data-act="tab" data-tab="me">Adjust my calorie goal</button></div>`;
}

function ring(val, target) {
  const R = 50, C = 2 * Math.PI * R, pct = Math.min(1, val / Math.max(1, target));
  const over = val > target;
  return `<svg class="ring" viewBox="0 0 120 120"><circle cx="60" cy="60" r="${R}" class="ring-bg"/>
    <circle cx="60" cy="60" r="${R}" class="ring-fg ${over ? 'over' : ''}" stroke-dasharray="${(pct * C).toFixed(1)} ${C.toFixed(1)}" transform="rotate(-90 60 60)"/>
    <text x="60" y="58" text-anchor="middle" class="ring-n">${kc(val)}</text><text x="60" y="76" text-anchor="middle" class="ring-l">eaten</text></svg>`;
}
function nbar(label, v, t, unit, cls, limit) {
  const pct = Math.min(100, (v / Math.max(1, t)) * 100);
  const bad = limit ? v > t : false;
  return `<div class="nbar ${cls}"><div class="row-between"><span>${label}</span><span><b>${r1(v) >= 100 ? Math.round(v) : r1(v)}</b> / ${t} ${unit}${limit ? ' max' : ''}</span></div><div class="track"><i class="${bad ? 'over' : ''}" style="width:${pct}%"></i></div></div>`;
}

function viewFood() {
  const today = localDate();
  const d = ui.foodDate || today;
  const list = dayFood(d);
  const t = totals(list), T = targets();
  const left = T.kcal - t.kcal;
  const gaining = goalOf(S.profile).cal > 0;
  const macroK = t.p * 4 + t.c * 4 + t.f * 9;
  const split = macroK ? [['p', t.p * 4], ['c', t.c * 4], ['f', t.f * 9]].map(([k, v]) => [k, Math.round((v / macroK) * 100)]) : null;
  const water = (S.water && S.water[d]) || 0;
  // last 7 days
  const days = Array.from({ length: 7 }, (_, i) => { const x = new Date(d + 'T12:00'); x.setDate(x.getDate() - 6 + i); return localDate(x); });
  const dk = days.map((x) => { const t7 = totals(dayFood(x)); return { d: x, k: t7.kcal, p: t7.p }; });
  const logged = dk.filter((x) => x.k > 0);
  const maxK = Math.max(T.kcal * 1.25, ...dk.map((x) => x.k));
  return `
    <div class="page-head"><small>Nutrition</small><h1>Food</h1></div>
    <div class="daynav"><button data-act="food-day" data-n="-1" aria-label="Previous day">‹</button><b>${d === today ? 'Today' : new Date(d + 'T12:00').toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric' })}</b><button data-act="food-day" data-n="1" ${d >= today ? 'disabled' : ''} aria-label="Next day">›</button></div>
    <div class="card energy">
      ${ring(t.kcal, T.kcal)}
      <div class="energy-nums">
        <div><small>Target</small><b>${kc(T.kcal)}</b></div>
        <div><small>Eaten</small><b>${kc(t.kcal)}</b></div>
        <div><small>${left >= 0 ? (gaining ? 'To go' : 'Remaining') : 'Over'}</small><b class="${left >= 0 ? 'good' : gaining ? '' : 'bad'}">${kc(Math.abs(left))}</b></div>
      </div>
    </div>
    <div class="card">
      ${nbar('Protein', t.p, T.p, 'g', 'mp')}${nbar('Carbs', t.c, T.c, 'g', 'mc')}${nbar('Fat', t.f, T.f, 'g', 'mf')}
      ${split ? `<div class="split"><i class="mp" style="width:${split[0][1]}%"></i><i class="mc" style="width:${split[1][1]}%"></i><i class="mf" style="width:${split[2][1]}%"></i></div>
        <div class="split-l"><span class="mp">Protein ${split[0][1]}%</span><span class="mc">Carbs ${split[1][1]}%</span><span class="mf">Fat ${split[2][1]}%</span></div>` : ''}
      <details class="more"><summary>Fiber, sugar & sodium</summary>${nbar('Fiber', t.fiber, T.fiber, 'g', 'mfib')}${nbar('Sugar', t.sugar, T.sugar, 'g', 'msug', true)}${nbar('Sodium', t.sodium, T.sodium, 'mg', 'msod', true)}</details>
    </div>
    ${balanceCard(d)}
    <div class="add-row">
      <button data-act="food-open" data-view="search">${ICON.plus}<span>Add food</span></button>
      <button data-act="food-open" data-view="scan">${ICON.barcode}<span>Barcode</span></button>
      <button data-act="food-open" data-view="label">${ICON.camera}<span>Label</span></button>
      <button data-act="food-open" data-view="quick">${ICON.bolt}<span>Quick add</span></button>
    </div>
    ${MEALS.map(([k, l]) => {
      const items = list.map((e, i) => ({ e, i })).filter((x) => x.e.meal === k);
      const mk = items.reduce((a, x) => a + x.e.food.n.kcal * x.e.qty, 0);
      return `<div class="meal"><div class="meal-head"><b>${l}</b><span>${mk ? kc(mk) + ' cal' : ''}</span><button class="meal-add" data-act="food-open" data-view="search" data-meal="${k}" aria-label="Add to ${l}">${ICON.plus}</button></div>
        ${items.map(({ e, i }) => `<button class="food-row" data-act="food-edit" data-i="${i}"><div><b>${esc(e.food.name)}</b><small>${e.food.brand ? esc(e.food.brand) + ' · ' : ''}${esc(qtyText(e))}</small></div><span><b>${kc(e.food.n.kcal * e.qty)}</b><small>${r1(e.food.n.p * e.qty)}p · ${r1(e.food.n.c * e.qty)}c · ${r1(e.food.n.f * e.qty)}f</small></span></button>`).join('')}
      </div>`;
    }).join('')}
    <h3>Water</h3>
    <div class="card water"><div class="glasses">${Array.from({ length: 12 }, (_, i) => `<i class="${i < water ? 'on' : ''}"></i>`).join('')}</div>
      <div class="row-between"><span><b>${water}</b> / 12 glasses <small class="muted">(${U() === 'kg' ? '250 ml' : '8 oz'} each)</small></span><div class="row-gap"><button class="btn small ghost" data-act="water" data-n="-1">−</button><button class="btn small primary" data-act="water" data-n="1">+ Glass</button></div></div></div>
    <h3>Last 7 days</h3>
    <div class="card week7">
      <div class="bars">${dk.map((x) => `<div><i class="${x.k > T.kcal ? 'over' : ''}" style="height:${(x.k / maxK) * 100}%"></i><small>${new Date(x.d + 'T12:00').toLocaleDateString(undefined, { weekday: 'narrow' })}</small></div>`).join('')}<span class="tline" style="bottom:calc(${(T.kcal / maxK) * 100}% * .82 + 18px)"></span></div>
      <p class="small">${logged.length ? `Average <b>${kc(logged.reduce((a, x) => a + x.k, 0) / logged.length)}</b> cal and <b>${Math.round(logged.reduce((a, x) => a + x.p, 0) / logged.length)} g</b> protein on the ${logged.length} day${logged.length > 1 ? 's' : ''} you logged. Target ${kc(T.kcal)} cal / ${T.p} g.` : 'Log a few days and your weekly average shows here.'}</p>
    </div>
    <p class="hint">${S.profile.calCustom ? 'You are using your own calorie goal - change it in Me.' : 'Your automatic target already averages in your workouts - no need to "eat back" exercise calories.'} Foods come from restaurant menus and the USDA, barcodes and packaged products from Open Food Facts, a free open food database; label photos are read on your phone.</p>`;
}

// ----- add / edit food sheet -----
let scanStream = null, scanTimer = null, searchCtl = null;
function stopScanner() {
  clearInterval(scanTimer); scanTimer = null;
  if (scanStream) { scanStream.getTracks().forEach((t) => t.stop()); scanStream = null; }
}
function closeSheet() { stopScanner(); ui.add = null; closeModal(); }

function mealChips(sel) {
  return `<div class="chips meals">${MEALS.map(([k, l]) => `<button class="${sel === k ? 'on' : ''}" data-act="food-meal" data-meal="${k}">${l}</button>`).join('')}</div>`;
}
function foodListHtml(foods, start = 0) {
  return foods.map((f, i) => `<button class="food-row pick" data-act="food-pick" data-i="${start + i}"><div><b>${esc(f.name)}</b><small>${f.brand ? esc(f.brand) + ' · ' : ''}${esc(f.unit)}</small></div><span><b>${kc(f.n.kcal)}</b><small>${r1(f.n.p)}g protein</small></span></button>`).join('');
}

function renderSheet() {
  const A = ui.add;
  if (!A) return;
  const head = (title) => `<div class="sheet-top"><button class="x-btn" data-act="${A.back ? 'food-back' : 'food-close'}" aria-label="Back">${A.back ? '‹' : '×'}</button><b>${title}</b><span></span></div>`;
  let html = '';
  if (A.view === 'search') {
    const mine = S.myFoods || [];
    ui.list = A.q ? findFoods(A.q) : [...mine.slice(0, 15), ...STAPLES];
    html = `${head('Add food')}${mealChips(A.meal)}
      <input id="foodQ" type="search" placeholder="Search - e.g. DD $6 meal deal, eggs" value="${esc(A.q || '')}" autocomplete="off">
      <div class="add-row small"><button data-act="food-go" data-view="scan">${ICON.barcode}<span>Barcode</span></button><button data-act="food-go" data-view="label">${ICON.camera}<span>Label</span></button><button data-act="food-go" data-view="quick">${ICON.bolt}<span>Quick add</span></button></div>
      <div id="foodResults">${foodResults()}</div>`;
  } else if (A.view === 'scan') {
    html = `${head('Scan a barcode')}
      <div class="scanbox"><video id="scanVid" playsinline muted></video><div class="scanline"></div></div>
      <p class="hint center" id="scanMsg">${esc(A.msg || 'Point your camera at the barcode')}</p>
      <div class="two"><input id="codeIn" inputmode="numeric" placeholder="Or type the number"><button class="btn small primary" data-act="code-lookup">Look up</button></div>
      <label class="btn ghost file">Take a photo of the barcode instead<input type="file" accept="image/*" capture="environment" id="codePhoto" hidden></label>`;
  } else if (A.view === 'label') {
    html = `${head('Scan a nutrition label')}
      ${A.busy ? `<div class="ocr-busy"><div class="spinner"></div><p>${esc(A.busy)}</p></div>` : `
      <p class="muted small">Take a clear, straight-on photo of the <b>Nutrition Facts</b> panel in good light. The numbers fill in below - check them, then add.</p>
      <label class="btn primary big file">${ICON.camera} Take photo of label<input type="file" accept="image/*" capture="environment" id="labelPhoto" hidden></label>
      ${A.msg ? `<p class="hint warn">${esc(A.msg)}</p>` : ''}`}`;
  } else if (A.view === 'form') {
    const n = A.form || {};
    const f = (k, l, u) => `<label class="field">${l}<div class="suffix"><input type="number" inputmode="decimal" id="ff-${k}" value="${n[k] ?? ''}"><span>${u}</span></div></label>`;
    html = `${head(A.formTitle || 'Food details')}
      <label class="field">Name<input id="ff-name" value="${esc(A.name || '')}" placeholder="e.g. Protein bar"></label>
      <div class="two"><label class="field">Serving<input id="ff-unit" value="${esc(A.unit || '')}" placeholder="1 bar"></label>${f('grams', 'Serving weight', 'g')}</div>
      <div class="body-grid">${f('kcal', 'Calories', 'cal')}${f('p', 'Protein', 'g')}${f('c', 'Carbs', 'g')}${f('f', 'Fat', 'g')}${f('fiber', 'Fiber', 'g')}${f('sugar', 'Sugar', 'g')}${f('sodium', 'Sodium', 'mg')}${f('sat', 'Saturated fat', 'g')}</div>
      ${A.msg ? `<p class="hint">${esc(A.msg)}</p>` : ''}
      <button class="btn primary big" data-act="form-use">Next</button>`;
  } else if (A.view === 'build') {
    const b = buildById(A.food.build.id), sel = A.food.build.sel;
    html = `${head(A.edit != null ? 'Edit meal' : 'Build your meal')}
      <h2 class="food-title">${A.food.brand ? esc(A.food.brand) + ' ' : ''}${esc(b.name)}</h2><p class="muted small">Tap what you got - the numbers update as you go.</p>
      ${b.slots.map((s) => `<label class="field">${esc(s.label)}${s.many ? ' <small>(pick any)</small>' : ''}</label><div class="picks">${s.opts.map((o, i) => `<button class="${(s.many ? sel[s.k].includes(o[0]) : sel[s.k] === o[0]) ? 'on' : ''}" data-act="build-pick" data-k="${s.k}" data-i="${i}">${esc(o[0])}</button>`).join('')}</div>`).join('')}
      <label class="field">Meal</label>${mealChips(A.meal)}
      <div class="build-foot"><div id="foodPreview">${previewHtml()}</div>
      <button class="btn primary big" data-act="food-save">${A.edit != null ? 'Save' : `Add to ${MEALS.find((m) => m[0] === A.meal)[1]}`}</button></div>
      ${A.edit != null ? '<button class="btn link danger" data-act="food-del">Remove</button>' : ''}`;
  } else if (A.view === 'food') {
    const fd = A.food;
    const grams = A.qtyMode === 'g';
    html = `${head(A.edit != null ? 'Edit entry' : 'Add food')}
      <h2 class="food-title">${esc(fd.name)}</h2><p class="muted small">${fd.brand ? esc(fd.brand) + ' · ' : ''}${esc(fd.unit)}${fd.grams && fd.unit !== fd.grams + ' g' ? ` (${fd.grams} g)` : ''}</p>
      ${(fd.sizes || fd.portions)?.length > 1 ? `<label class="field">${fd.sizes ? 'Size' : 'Serving size'}</label><div class="picks">${(fd.sizes || fd.portions).map(([u], i) => `<button class="${fd.portion === i ? 'on' : ''}" data-act="portion" data-i="${i}">${esc(u)}</button>`).join('')}</div>` : ''}
      <div class="qty"><button class="btn ghost" data-act="qty" data-n="-1">−</button>
        <div class="suffix"><input id="qtyIn" type="number" inputmode="decimal" value="${grams ? Math.round(A.qty * fd.grams) : r1(A.qty)}"><span>${grams ? 'g' : 'servings'}</span></div>
        <button class="btn ghost" data-act="qty" data-n="1">+</button></div>
      ${fd.grams ? `<div class="segmented small"><button class="${grams ? '' : 'on'}" data-act="qty-mode" data-m="s">Servings</button><button class="${grams ? 'on' : ''}" data-act="qty-mode" data-m="g">Grams</button></div>` : ''}
      ${mealChips(A.meal)}
      <div id="foodPreview">${previewHtml()}</div>
      <button class="btn primary big" data-act="food-save">${A.edit != null ? 'Save' : `Add to ${MEALS.find((m) => m[0] === A.meal)[1]}`}</button>
      ${A.edit != null ? '<button class="btn link danger" data-act="food-del">Remove</button>' : ''}`;
  }
  modal(html);
  $('#modal .sheet').classList.add('food-sheet');
  if (A.view === 'scan') startScanner();
  if (A.view === 'search' && A.focus) { const q = $('#foodQ'); q.focus(); q.setSelectionRange(q.value.length, q.value.length); A.focus = false; }
}

// A restaurant's name lists its whole menu; anything else is a search.
let menu = null;
function findFoods(q) {
  const brand = restaurantFor(q);
  menu = brand ? menuOf(brand) : null;
  return menu ? menu.flatMap(([, l]) => l) : searchFoods(q, S.myFoods || []);
}
function menuHtml() {
  let i = 0;
  return menu.map(([title, l], k) => { const html = `<details class="menu-sec" ${k === 0 || menu.length < 3 ? 'open' : ''}><summary>${esc(title)} <small>${l.length}</small></summary>${foodListHtml(l, i)}</details>`; i += l.length; return html; }).join('');
}
function foodResults() {
  const A = ui.add;
  const local = ui.list || [];
  const online = A.online || [];
  let html = '';
  if (!A.q) {
    const mine = (S.myFoods || []).length ? Math.min(15, S.myFoods.length) : 0;
    html += `<h4>Restaurant menus</h4><div class="chips ideas">${RESTAURANTS.map((r) => `<button data-act="menu" data-r="${esc(r)}">${esc(r)}</button>`).join('')}</div>`;
    html += `<h4>Build a meal</h4><div class="chips ideas">${MEAL_IDEAS.map((f, i) => `<button data-act="idea" data-i="${i}">${f.brand ? `<b>${esc(f.brand)}</b> ` : ''}${esc(f.name)}</button>`).join('')}</div>`;
    if (mine) html += `<h4>Recent & my foods</h4>${foodListHtml(local.slice(0, mine))}`;
    html += `<h4>Common foods</h4>${foodListHtml(local.slice(mine), mine)}`;
  } else {
    if (menu) return menuHtml();
    if (local.length) html += foodListHtml(local);
    html += `<h4>${A.searching ? 'Searching products…' : online.length ? 'Products' : A.searched ? 'No products found - try fewer words, or scan it' : ''}</h4>`;
    html += foodListHtml(online, local.length);
  }
  return html;
}

function previewHtml() {
  const { food: fd, qty } = ui.add;
  const v = (k) => (fd.n[k] || 0) * qty;
  return `<div class="preview-n"><div class="big"><b>${kc(v('kcal'))}</b><small>calories</small></div>
    <div><b>${r1(v('p'))} g</b><small>protein</small></div><div><b>${r1(v('c'))} g</b><small>carbs</small></div><div><b>${r1(v('f'))} g</b><small>fat</small></div></div>
    <p class="muted small center">Fiber ${r1(v('fiber'))} g · Sugar ${r1(v('sugar'))} g · Sodium ${Math.round(v('sodium'))} mg</p>`;
}

const QUICK = () => ({ view: 'form', formTitle: 'Quick add', name: 'Quick add', unit: '1 serving', form: {} });
function openFood(view, meal) {
  ui.add = { view, meal: meal || guessMeal(), q: '', focus: view === 'search', ...(view === 'quick' ? QUICK() : {}) };
  renderSheet();
  loadUsda().then(() => { if (ui.add?.view === 'search' && ui.add.q && $('#foodResults')) { ui.list = findFoods(ui.add.q); $('#foodResults').innerHTML = foodResults(); } });
}
function goFood(view) {
  const A = ui.add;
  A.back = A.view; stopScanner(); A.msg = '';
  A.view = view;
  if (view === 'quick') Object.assign(A, QUICK());
  renderSheet();
}
function pickFood(food) {
  stopScanner();
  const b = food.build && buildById(food.build.id);
  if (b) food = buildFood(b, fillSel(b, food.build.sel));
  Object.assign(ui.add, { back: ui.add.view === 'form' ? null : ui.add.view, view: b ? 'build' : 'food', food, qty: 1, qtyMode: 's', edit: null });
  renderSheet();
}

let searchTimer = null;
function runSearch() {
  const A = ui.add;
  clearTimeout(searchTimer);
  A.online = []; A.searched = false;
  ui.list = findFoods(A.q);
  $('#foodResults').innerHTML = foodResults();
  // Asked for a restaurant meal we have: no need to look through packaged products too.
  if (A.q.trim().length < 3 || menu || (ui.list[0]?.build && ui.list[0].brand)) return;
  searchTimer = setTimeout(async () => {
    if (ui.add !== A || A.view !== 'search') return; // closed or moved on while typing
    searchCtl?.abort(); searchCtl = new AbortController();
    A.searching = true; $('#foodResults').innerHTML = foodResults();
    try { A.online = await searchOFF(A.q, searchCtl.signal); } catch (e) { if (e.name === 'AbortError') return; A.online = []; }
    A.searching = false; A.searched = true;
    if (ui.add === A && A.view === 'search' && $('#foodResults')) $('#foodResults').innerHTML = foodResults();
  }, 450);
}

async function startScanner() {
  const vid = $('#scanVid');
  const msg = (t) => { const m = $('#scanMsg'); if (m) m.textContent = t; };
  let det;
  try { det = await getDetector(); } catch { msg('Scanner could not load - type the number or take a photo.'); return; }
  try {
    scanStream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment', width: { ideal: 1280 } }, audio: false });
  } catch { msg('Camera not available - allow camera access, or type the number below.'); return; }
  if (!vid || ui.add?.view !== 'scan') { stopScanner(); return; }
  vid.srcObject = scanStream; await vid.play().catch(() => {});
  let busy = false;
  scanTimer = setInterval(async () => {
    if (busy || !scanStream || vid.readyState < 2) return;
    busy = true;
    try { const codes = await det.detect(vid); if (codes.length) { stopScanner(); buzz(60); beep(1200, 0.08); await lookupCode(codes[0].rawValue); } } catch { /* keep trying */ }
    busy = false;
  }, 300);
}

async function lookupCode(code) {
  const A = ui.add;
  const m = $('#scanMsg'); if (m) m.textContent = `Looking up ${code}…`;
  let food = null;
  const mine = (S.myFoods || []).find((f) => f.code === code);
  try { food = mine || await lookupBarcode(code); } catch { if (m) m.textContent = 'No connection - try again, or scan the label.'; return; }
  if (ui.add !== A) return;
  if (food) return pickFood(food);
  A.msg = `Barcode ${code} is not in the database yet. Scan the label instead - it will be saved so the barcode works next time.`;
  A.pendingCode = code;
  A.view = 'label'; A.back = 'search';
  renderSheet();
}

function rememberFood(food) {
  S.myFoods = (S.myFoods || []).filter((f) => !(f.name === food.name && (f.brand || '') === (food.brand || '') && f.unit === food.unit));
  S.myFoods.unshift(food);
  S.myFoods = S.myFoods.slice(0, 80);
}

// ================= ME =================
// "12 workouts, 30 days of food and 8 body check-ins"
function savedSummary() {
  const n = (c, one, many) => `${c} ${c === 1 ? one : many}`;
  return `${n(S.log.length, 'workout', 'workouts')}, ${n(Object.values(S.food || {}).filter((l) => l.length).length, 'day of food', 'days of food')} and ${n(S.weights.length, 'body check-in', 'body check-ins')}`;
}
const CAL_MIN = 1200, CAL_MAX = 7000;
function calEditor(p, n) {
  const custom = !!p.calCustom || ui.calEdit;
  const d = n.cals - n.tdee;
  return `<div class="segmented"><button class="${custom ? '' : 'on'}" data-act="cal-mode" data-v="auto">Automatic</button><button class="${custom ? 'on' : ''}" data-act="cal-mode" data-v="custom">Set my own</button></div>
    ${custom ? `<div class="qty"><button class="btn ghost" data-act="cal-step" data-n="-50" aria-label="50 less">−</button><div class="suffix"><input id="calIn" type="number" inputmode="numeric" value="${n.cals}"><span>cal</span></div><button class="btn ghost" data-act="cal-step" data-n="50" aria-label="50 more">+</button></div>
      <button class="btn primary" data-act="cal-save">Save calorie goal</button>` : ''}
    <p class="hint">${p.calCustom ? `Your own goal. Automatic would be ${kc(n.autoCals)}.` : `Set from your ${goalOf(p).name} goal and weight.`} On average that is ${kc(Math.abs(d))} cal ${d > 0 ? 'above' : 'below'} what you burn, about ${perWeekText(d)} ${d > 0 ? 'gained' : 'lost'}.</p>
    ${n.cals < n.floor ? `<p class="hint warn">Under ${kc(n.floor)} is very low for most people. Check with a doctor or dietitian before staying there.</p>` : ''}`;
}
function viewMe() {
  const p = S.profile;
  const n = nutrition(p, U(), S.dpw);
  const ftin = Math.round(p.heightCm / 2.54);
  return `
    <div class="page-head"><small>Settings & nutrition</small><h1>${esc(p.name || 'Me')}</h1></div>
    ${loginCard()}
    <h3>Goal</h3>
    <div class="goal-grid">${Object.entries(GOALS).map(([k, g]) => `<button class="${goalKey(p) === k ? 'on' : ''}" data-act="set-goal" data-v="${k}">${goalIcon(k)}<b>${g.name}</b></button>`).join('')}</div>
    <p class="hint">${goalOf(p).desc}</p>
    <h3>Nutrition</h3>
    <div class="card">
      <div class="macro-big"><div><b>${n.cals.toLocaleString()}</b><small>calories</small></div><div><b>${n.protein} g</b><small>protein</small></div></div>
      <label class="field">Daily calorie goal</label>${calEditor(p, n)}
      <div class="macros"><span>Carbs <b>${n.carbs} g</b></span><span>Fat <b>${n.fat} g</b></span><span>Burn <b>${n.tdee.toLocaleString()}</b></span></div>
      <p class="small muted">${p.calCustom ? '' : 'Updates as you log your weight. '}${n.gaining ? 'If the weekly average has not gone up for 2 weeks, add 150 calories. Easy wins: an extra snack, milk, rice, oats, nut butter, a shake after training.' : 'If the weekly average has not dropped for 2 weeks, cut 100-150 calories or add 2,000 daily steps. Easy wins: lean meat, eggs, Greek yogurt, protein shakes, lots of vegetables, cut liquid calories.'}</p>
    </div>
    <h3>Your maxes</h3>
    <div class="card">${Object.keys(LIFTS).map((l) => `<label class="field inline"><span>${liftName(l, gymOf(S))}${['per arm', 'plates only', 'per dumbbell'].includes(loadOf(exDef(l, gymOf(S)))) ? `<span class="load">${loadOf(exDef(l, gymOf(S)))}</span>` : ''}</span><div class="suffix"><input type="number" inputmode="decimal" data-max="${l}" value="${shownMax(l)}"><span>${U()}</span></div></label>`).join('')}
      <button class="btn primary" data-act="save-maxes">Save maxes</button><p class="hint">Changing a max recalculates every weight in the plan.</p></div>
    <h3>Profile</h3>
    <div class="card">
      <div class="two"><label class="field">Name<input id="pName" value="${esc(p.name)}"></label><label class="field">Age<input id="pAge" type="number" inputmode="numeric" value="${p.age}"></label></div>
      <div class="two"><label class="field">Height<div class="suffix"><input id="pHeight" type="number" inputmode="numeric" value="${U() === 'kg' ? p.heightCm : ftin}"><span>${U() === 'kg' ? 'cm' : 'in'}</span></div></label>
      <label class="field">Goal weight<div class="suffix"><input id="pGoal" type="number" inputmode="decimal" value="${p.goal}"><span>${U()}</span></div></label></div>
      <label class="field">Gym</label>
      <div class="segmented">${Object.entries(GYMS).map(([v, l]) => `<button data-act="set-gym" data-v="${v}" class="${gymOf(S) === v ? 'on' : ''}">${l}</button>`).join('')}</div>
      <label class="field">Days per week</label>
      <div class="segmented">${[3, 4, 5].map((d) => `<button data-act="set-dpw" data-v="${d}" class="${S.dpw === d ? 'on' : ''}">${d} days</button>`).join('')}</div>
      <label class="field">Sex (calorie formula)</label>
      <div class="segmented">${[['male', 'Male'], ['female', 'Female']].map(([v, l]) => `<button data-act="set-sex" data-v="${v}" class="${p.sex === v ? 'on' : ''}">${l}</button>`).join('')}</div>
      <label class="field">Units</label>
      <div class="segmented">${['lb', 'kg'].map((v) => `<button data-act="set-units" data-v="${v}" class="${U() === v ? 'on' : ''}">${v}</button>`).join('')}</div>
      <label class="toggle"><input type="checkbox" id="autoRest" ${S.autoRest !== false ? 'checked' : ''}> Start rest timer when I tick a set</label>
      <button class="btn primary" data-act="save-profile">Save profile</button>
    </div>
    <h3>Your data</h3>
    <div class="card">
      <p class="small">Saved on this phone: <b>${savedSummary()}</b>. It stays when you close or update the app.</p>
      <button class="btn primary" data-act="redo">Redo my setup (keeps everything)</button>
      <button class="btn ghost" data-act="export">Save a backup</button>
      <p class="hint">${S.backupAt ? `Last backup: ${fmtDate(S.backupAt)}. ` : 'No backup yet. '}${signedIn() ? 'Your login already keeps a copy - this is an extra one.' : 'New phone, or deleting the app? Save a backup to Files or send it to yourself first, then tap "Restore" in the new one.'}</p>
      <label class="btn ghost file">Restore a backup<input type="file" accept="application/json,.json" id="importFile" hidden></label>
      ${installHtml()}
      <button class="btn ghost" data-act="restart">Restart plan from week 1</button>
      <button class="btn ghost danger" data-act="wipe">Erase everything</button>
    </div>
    <p class="hint">${signedIn() ? 'Your data is on this phone and in your private login.' : 'Your data stays on this phone - nothing is uploaded.'} Shred gives general fitness guidance, not medical advice. Stop any exercise that causes sharp pain.</p>`;
}

let installEvt = null;
addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); installEvt = e; });
function installHtml() {
  if (isInstalled()) return '';
  if (installEvt) return '<button class="btn primary" data-act="install">Install Shred on this device</button>';
  if (isIOS) return '<p class="small">To install: tap Safari\'s Share button, then <b>Add to Home Screen</b>.</p>';
  return '';
}

// ================= SHELL =================
const views = { today: viewToday, plan: viewPlan, food: viewFood, body: viewBody, progress: viewProgress, me: viewMe };
let lastTab = null;

function render(top = false) {
  const app = $('#app');
  if (!S?.ready || ob?.redo) { app.innerHTML = renderOnboarding(); document.body.classList.add('onboarding'); return; }
  document.body.classList.remove('onboarding');
  const prev = $('#view');
  const scroll = !top && prev && lastTab === tab ? prev.scrollTop : 0;
  app.innerHTML = `<main><div class="view" id="view">${views[tab]()}</div></main>
    <nav class="tabs">${[['today', S.active ? 'Workout' : 'Today'], ['plan', 'Plan'], ['food', 'Food'], ['body', 'Body'], ['progress', 'Progress'], ['me', 'Me']].map(([k, l]) => `<button data-act="tab" data-tab="${k}" class="${tab === k ? 'on' : ''}">${ICON[k]}<span>${l}</span>${k === 'today' && S.active ? '<i></i>' : ''}</button>`).join('')}</nav>`;
  $('#view').scrollTop = scroll;
  lastTab = tab;
}

function toast(msg) {
  const t = $('#toast');
  t.textContent = msg; t.classList.add('show');
  clearTimeout(toast.t); toast.t = setTimeout(() => t.classList.remove('show'), 2600);
}

function modal(html) { const m = $('#modal'); m.innerHTML = `<div class="sheet">${html}</div>`; m.hidden = false; }
function closeModal() { $('#modal').hidden = true; }

// ---------- sound / vibration ----------
let ctx = null;
function unlockAudio() { try { ctx = ctx || new (window.AudioContext || window.webkitAudioContext)(); ctx.resume(); } catch { /* no audio */ } }
function beep(freq = 880, dur = 0.15, times = 1) {
  if (!ctx) return;
  for (let i = 0; i < times; i++) {
    const o = ctx.createOscillator(), g = ctx.createGain();
    const t = ctx.currentTime + i * (dur + 0.08);
    o.frequency.value = freq; o.connect(g); g.connect(ctx.destination);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.4, t + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.start(t); o.stop(t + dur + 0.02);
  }
}
const buzz = (p) => { try { navigator.vibrate?.(p); } catch { /* ignore */ } };
async function keepAwake() { try { wakeLock = await navigator.wakeLock?.request('screen'); } catch { /* ignore */ } }
function letSleep() { try { wakeLock?.release(); } catch { /* ignore */ } wakeLock = null; }

// ---------- rest timer ----------
function startRest(sec) {
  unlockAudio();
  rest = { end: Date.now() + sec * 1000, total: sec * 1000 };
  const bar = $('#restbar');
  bar.innerHTML = `<span>Rest</span><b id="restT"></b><div class="rprog"><i id="restP"></i></div><button data-act="rest-add">+30s</button><button data-act="rest-skip">Skip</button>`;
  bar.hidden = false;
  tick();
}
function endRest(done) { rest = null; $('#restbar').hidden = true; if (done) { beep(988, 0.18, 3); buzz([200, 100, 200]); } }

// ---------- guided cardio timer ----------
function startSeg(kind) {
  const s = buildSession(S, S.active.idx);
  const def = kind === 'warm' ? s.warmup : s.finisher;
  unlockAudio(); keepAwake(); endRest(false);
  seg = { kind, title: def.title, segs: def.segments, i: 0, left: def.segments[0].sec * 1000, last: Date.now(), paused: false, beeped: -1 };
  $('#timer').hidden = false;
  beep(660, 0.2);
  drawSeg();
}
function stopSeg() { seg = null; $('#timer').hidden = true; letSleep(); }
function stopTimers() { endRest(false); stopSeg(); }
function drawSeg() {
  if (!seg) return;
  const cur = seg.segs[seg.i], next = seg.segs[seg.i + 1];
  const remaining = seg.left + seg.segs.slice(seg.i + 1).reduce((a, x) => a + x.sec * 1000, 0);
  $('#timer').innerHTML = `<div class="timer ${cur.hard ? 'hard' : ''}">
    <div class="t-top"><small>${esc(seg.title)}</small><button class="x-btn" data-act="seg-close" aria-label="Close">×</button></div>
    <div class="t-mid"><p class="t-label">${esc(cur.label)}</p><p class="t-time" id="segT">${mmss(seg.left)}</p><p class="t-detail">${esc(cur.detail)}</p>
    <div class="rprog big"><i id="segP" style="width:${(1 - seg.left / (cur.sec * 1000)) * 100}%"></i></div>
    <p class="t-next">${next ? `Next: ${esc(next.label)} · ${mmss(next.sec * 1000)}` : 'Last one!'}</p></div>
    <div class="t-bot"><span>Total left <b id="segTotal">${mmss(remaining)}</b></span>
      <div class="row-gap"><button class="btn ghost" data-act="seg-pause">${seg.paused ? 'Resume' : 'Pause'}</button><button class="btn ghost" data-act="seg-next">Skip ›</button></div></div></div>`;
}

function tick() {
  const now = Date.now();
  if (rest) {
    const left = rest.end - now;
    if (left <= 0) endRest(true);
    else { const t = $('#restT'), p = $('#restP'); if (t) t.textContent = mmss(left); if (p) p.style.width = `${(1 - left / rest.total) * 100}%`; }
  }
  if (seg) {
    if (!seg.paused) seg.left -= now - seg.last;
    seg.last = now;
    const secLeft = Math.ceil(seg.left / 1000);
    if (secLeft <= 3 && secLeft > 0 && seg.beeped !== secLeft && !seg.paused) { seg.beeped = secLeft; beep(520, 0.09); }
    if (seg.left <= 0) {
      seg.i++;
      if (seg.i >= seg.segs.length) {
        const kind = seg.kind;
        beep(988, 0.25, 3); buzz([300, 100, 300, 100, 300]);
        stopSeg();
        if (S?.active) { S.active[kind] = true; save(); render(); toast('Cardio done - nice!'); }
      } else {
        seg.left += seg.segs[seg.i].sec * 1000; seg.beeped = -1;
        beep(seg.segs[seg.i].hard ? 1100 : 760, 0.3); buzz(400);
        drawSeg();
      }
    } else {
      const t = $('#segT'), p = $('#segP'), tt = $('#segTotal');
      if (t) t.textContent = mmss(seg.left);
      if (p) p.style.width = `${(1 - seg.left / (seg.segs[seg.i].sec * 1000)) * 100}%`;
      if (tt) tt.textContent = mmss(seg.left + seg.segs.slice(seg.i + 1).reduce((a, x) => a + x.sec * 1000, 0));
    }
  }
  if (S?.active) { const e = $('#elapsed'); if (e) e.textContent = mmss(now - S.active.startedAt); }
}
setInterval(tick, 250);

// ---------- units ----------
function convertUnits(to) {
  if (to === S.units) return;
  const f = to === 'kg' ? 1 / 2.2046 : 2.2046;
  const lf = to === 'kg' ? 2.54 : 1 / 2.54;
  for (const l of Object.keys(LIFTS)) S.maxes[l] = r1(S.maxes[l] * f);
  for (const h of S.maxHistory) for (const l of Object.keys(LIFTS)) h[l] = r1(h[l] * f);
  S.profile.weight = r1(S.profile.weight * f); S.profile.goal = r1(S.profile.goal * f);
  for (const w of S.weights) for (const [k, , u] of BODY) if (w[k] != null && u !== '%') w[k] = r1(w[k] * (u === 'wt' ? f : lf));
  for (const l of S.log) for (const e of l.ex) for (const x of e.sets) if (x.w) x.w = r1(x.w * f);
  if (S.active) for (const e of Object.values(S.active.ex)) for (const x of e.sets) if (num(x.w)) x.w = r1(num(x.w) * f);
  S.units = to;
}

// Adds values to the entry for `date` (keeps anything already logged that day).
function logBody(vals, date = localDate()) {
  let e = S.weights.find((x) => x.date === date);
  if (!e) { e = { date }; S.weights.push(e); }
  for (const [k, v] of Object.entries(vals)) if (v > 0) e[k] = r1(v);
  // Calories follow your most recent weight.
  const lw = [...sortedBody()].reverse().find((p) => p.w != null);
  if (lw) S.profile.weight = lw.w;
  save();
}
const logWeight = (w) => logBody({ w });

// ---------- actions ----------
const actions = {
  'ob-set': (b) => { const f = b.dataset.f; let v = b.dataset.v; if (f === 'dpw') v = Number(v); if (ob[f] === v) return; ob[f] = v; if (ob.redo && (f === 'units' || f === 'gym')) Object.assign(ob, f === 'units' ? redoNumbers(ob.units, ob.gym) : { maxes: redoNumbers(ob.units, ob.gym).maxes }); render(); },
  'ob-week': (b) => { ob.keepWeek = !!b.dataset.v; render(); },
  'ob-cancel': () => { ob = null; render(true); },
  redo: () => { if (busy()) return; ob = redoDraft(); render(); $('.ob-body')?.scrollTo(0, 0); },
  'ob-max': (b) => { ob.maxes[b.dataset.l].mode = b.dataset.v; render(); },
  'ob-next': () => { const err = obValidate(); if (err) return toast(err); ob.step++; render(); $('.ob-body')?.scrollTo(0, 0); },
  'ob-back': () => { ob.step--; render(); },
  'ob-finish': () => {
    if (ob.redo) { finishRedo(); ob = null; save(); tab = 'today'; render(true); return toast('Setup saved - all your history is still here'); }
    S = draftState(); ob = null; save(); navigator.storage?.persist?.().catch(() => {}); tab = 'today'; render(true); toast('Your plan is set. Let\'s go!');
    if (loginOn && !account()) openLogin('new');
  },
  login: (b) => openLogin(b.dataset.m, $('#lEmail')?.value ?? undefined),
  'login-close': () => { L = null; closeModal(); },
  logout: async () => {
    if (busy() || !confirm('Log out? Your stuff leaves this phone and comes back when you log in.')) return;
    if (account().dirty || !account().ok) { toast('Saving first…'); if (!(await sync(true)) || account().dirty) { if (!confirm('Some changes could not be saved online. Log out anyway and lose them?')) return; } }
    forget(); eraseHere(); render(true); toast('Logged out');
  },

  tab: (b) => { tab = b.dataset.tab; render(true); },
  start: () => { unlockAudio(); startWorkout(); },
  skip: () => { if (confirm('Skip this workout and move to the next one?')) { advance(); save(); render(); } },
  habit: (b) => { const d = localDate(); S.habits[d] = S.habits[d] || {}; S.habits[d][b.dataset.k] = !S.habits[d][b.dataset.k]; save(); render(); },
  'quick-weigh': () => { const w = num($('#quickWeight').value); if (!(w > 30)) return toast('Enter your weight'); logWeight(w); render(); toast('Weight saved'); },
  'save-body': () => {
    const date = $('#bDate').value || localDate();
    if (date > localDate()) return toast('That date is in the future');
    const vals = {};
    for (const [k] of BODY) { const v = num($(`#b-${k}`).value); if (v > 0) vals[k] = v; }
    if (!Object.keys(vals).length) return toast('Enter at least one number');
    if (vals.w && vals.w < 30) return toast('Weight does not look right');
    if (vals.bf && vals.bf > 70) return toast('Body fat should be a %');
    // A field you cleared on an existing day is removed.
    const e = S.weights.find((x) => x.date === date);
    if (e) for (const [k] of BODY) if (!vals[k] && $(`#b-${k}`).value === '' && e[k] != null) delete e[k];
    logBody(vals, date);
    ui.bodyDate = null; render(); toast(date === localDate() ? 'Saved' : `Saved for ${fmtDate(date)}`);
  },
  'body-edit': (b) => { ui.bodyDate = b.dataset.d; render(); $('#bDate')?.scrollIntoView({ block: 'center' }); },
  metric: (b) => { ui.metric = b.dataset.k; render(); },
  'del-weight': (b) => { if (!confirm(`Delete everything logged on ${fmtDate(b.dataset.d)}?`)) return; S.weights = S.weights.filter((x) => x.date !== b.dataset.d); save(); render(); },
  'log-open': (b) => { const i = Number(b.dataset.i); ui.logOpen = ui.logOpen === i ? null : i; render(); },
  'plan-week': (b) => { const w = Number(b.dataset.w); const cur = ui.planOpen ?? Math.floor(S.idx / S.dpw); ui.planOpen = cur === w ? -1 : w; render(); },

  cue: (b) => { ui.cue = ui.cue === b.dataset.id ? null : b.dataset.id; render(); },
  set: (b) => {
    const x = S.active.ex[b.dataset.id].sets[Number(b.dataset.i)];
    x.done = !x.done;
    save(); render();
    if (x.done) {
      buzz(30);
      const s = buildSession(S, S.active.idx);
      const o = [...s.lifts, ...s.core].find((e) => e.id === b.dataset.id);
      if (S.autoRest !== false && o) startRest(o.rest);
    }
  },
  rate: (b) => { const a = S.active.ex[b.dataset.id]; a.rating = a.rating === b.dataset.v ? null : b.dataset.v; save(); render(); },
  'cardio-done': (b) => { S.active[b.dataset.k] = !S.active[b.dataset.k]; save(); render(); },
  'seg-start': (b) => startSeg(b.dataset.k),
  'seg-close': () => { if (confirm('Stop the timer?')) stopSeg(); },
  'seg-pause': () => { seg.paused = !seg.paused; seg.last = Date.now(); drawSeg(); },
  'seg-next': () => { seg.left = 0; seg.beeped = 0; tick(); },
  'rest-add': () => { rest.end += 30000; rest.total += 30000; },
  'rest-skip': () => endRest(false),
  finish: () => {
    const s = buildSession(S, S.active.idx);
    const left = [...s.lifts, ...s.core].reduce((a, o) => a + (S.active.ex[o.id]?.sets.filter((x) => !x.done).length || 0), 0);
    if (left && !confirm(`You have ${left} sets not ticked. Finish anyway?`)) return;
    finishWorkout();
  },
  cancel: () => { if (confirm('Cancel this workout? Nothing will be saved.')) { S.active = null; stopTimers(); save(); render(true); } },
  'close-modal': closeModal,

  // food
  'food-day': (b) => { const x = new Date((ui.foodDate || localDate()) + 'T12:00'); x.setDate(x.getDate() + Number(b.dataset.n)); const d = localDate(x); ui.foodDate = d >= localDate() ? null : d; render(); },
  'food-open': (b) => openFood(b.dataset.view, b.dataset.meal),
  'food-go': (b) => goFood(b.dataset.view),
  'food-back': () => { const A = ui.add; stopScanner(); A.view = A.back; A.back = A.view === 'search' ? null : 'search'; A.msg = ''; renderSheet(); },
  'food-close': closeSheet,
  'food-meal': (b) => { ui.add.meal = b.dataset.meal; document.querySelectorAll('.chips.meals button').forEach((x) => x.classList.toggle('on', x === b)); const s = $('[data-act=food-save]'); if (s && ui.add.edit == null) s.textContent = `Add to ${MEALS.find((m) => m[0] === ui.add.meal)[1]}`; },
  'food-pick': (b) => { const i = Number(b.dataset.i); const local = ui.list || []; pickFood(i < local.length ? local[i] : ui.add.online[i - local.length]); },
  'food-edit': (b) => {
    const d = ui.foodDate || localDate(), i = Number(b.dataset.i), e = dayFood(d)[i];
    const m = e.food.build && buildById(e.food.build.id);
    ui.add = { view: m ? 'build' : 'food', food: m ? buildFood(m, fillSel(m, e.food.build.sel)) : e.food, qty: e.qty, qtyMode: e.qtyMode || 's', meal: e.meal, edit: i };
    renderSheet();
  },
  qty: (b) => {
    const A = ui.add, step = A.qtyMode === 'g' ? 10 / A.food.grams : 0.5;
    A.qty = Math.max(step, r1((A.qty + Number(b.dataset.n) * step) * 1000) / 1000);
    $('#qtyIn').value = A.qtyMode === 'g' ? Math.round(A.qty * A.food.grams) : r1(A.qty);
    $('#foodPreview').innerHTML = previewHtml();
  },
  menu: (b) => { ui.add.q = b.dataset.r; ui.add.focus = false; renderSheet(); },
  idea: (b) => pickFood(MEAL_IDEAS[Number(b.dataset.i)]),
  'build-pick': (btn) => {
    const A = ui.add, { id, sel } = A.food.build, b = buildById(id);
    const s = b.slots.find((x) => x.k === btn.dataset.k), label = s.opts[Number(btn.dataset.i)][0];
    const next = { ...sel, [s.k]: !s.many ? label : sel[s.k].includes(label) ? sel[s.k].filter((x) => x !== label) : [...sel[s.k], label] };
    A.food = buildFood(b, next);
    [...btn.parentElement.children].forEach((x, i) => { const l = s.opts[i][0]; x.classList.toggle('on', s.many ? next[s.k].includes(l) : next[s.k] === l); });
    $('#foodPreview').innerHTML = previewHtml();
  },
  portion: (b) => { const A = ui.add; A.food = atPortion(A.food, Number(b.dataset.i)); A.qty = 1; A.qtyMode = 's'; renderSheet(); },
  'qty-mode': (b) => { ui.add.qtyMode = b.dataset.m; renderSheet(); },
  'food-save': () => {
    const A = ui.add, d = ui.foodDate || localDate();
    if (!(A.qty > 0)) return toast('Enter an amount');
    S.food = S.food || {};
    const list = (S.food[d] = S.food[d] || []);
    const entry = { meal: A.meal, qty: A.qty, qtyMode: A.qtyMode, food: A.food };
    if (A.edit != null) list[A.edit] = entry; else list.push(entry);
    if (A.food.src !== 'quick') rememberFood(A.food);
    save(); closeSheet(); render();
    toast(A.edit != null ? 'Updated' : `Added ${kc(A.food.n.kcal * A.qty)} cal`);
  },
  'food-del': () => { const d = ui.foodDate || localDate(); S.food[d].splice(ui.add.edit, 1); save(); closeSheet(); render(); toast('Removed'); },
  'form-use': () => {
    const A = ui.add;
    const g = (k) => num($(`#ff-${k}`).value);
    const n = {};
    for (const k of NKEYS) n[k] = r1(Math.max(0, g(k) || 0));
    if (!n.kcal && (n.p || n.c || n.f)) n.kcal = Math.round(n.p * 4 + n.c * 4 + n.f * 9);
    if (!n.kcal) return toast('Enter the calories');
    const isQuick = A.formTitle === 'Quick add';
    const food = { name: $('#ff-name').value.trim() || (isQuick ? 'Quick add' : 'My food'), brand: '', unit: $('#ff-unit').value.trim() || '1 serving', grams: g('grams') > 0 ? g('grams') : null, n, src: isQuick ? 'quick' : 'label', ...(A.pendingCode ? { code: A.pendingCode } : {}) };
    pickFood(food);
    ui.add.back = null;
  },
  'code-lookup': () => { const c = $('#codeIn').value.replace(/\D/g, ''); if (c.length < 6) return toast('Enter the numbers under the barcode'); stopScanner(); lookupCode(c); },
  water: (b) => { const d = ui.foodDate || localDate(); S.water = S.water || {}; S.water[d] = Math.max(0, Math.min(20, (S.water[d] || 0) + Number(b.dataset.n))); save(); render(); },

  'save-maxes': () => {
    const vals = {};
    for (const i of document.querySelectorAll('[data-max]')) { const v = num(i.value); if (!(v > 0)) return toast('Check your maxes'); vals[i.dataset.max] = v; }
    // Entered as the lift at your gym (e.g. Smith machine); stored as the barbell-equivalent.
    for (const l of Object.keys(vals)) if (vals[l] !== shownMax(l)) { S.maxes[l] = r1(vals[l] / liftRatio(l, gymOf(S))); S.adj[l] = 1; delete S.estimated[l]; }
    S.maxHistory.push({ date: localDate(), cycle: S.cycle, ...S.maxes });
    save(); render(); toast('Maxes saved - weights updated');
  },
  'set-dpw': (b) => {
    const d = Number(b.dataset.v);
    if (d === S.dpw || busy()) return;
    const week = Math.floor(S.idx / S.dpw);
    S.dpw = d; S.idx = week * d; save(); render(); toast(`Switched to ${d} days a week`);
  },
  'set-goal': (b) => {
    const p = S.profile, G = GOALS[b.dataset.v];
    if (goalKey(p) === b.dataset.v || busy()) return;
    p.aim = b.dataset.v;
    const hadCustom = !!p.calCustom;
    delete p.calCustom; ui.calEdit = false; // a new goal brings its own calories
    // Goal weight must point the right way (up for a bulk, down for a cut).
    if ((G.cal > 0 && p.goal <= p.weight) || (G.cal < -0.15 && p.goal >= p.weight)) p.goal = Math.round(p.weight * (1 + G.goalPct));
    save(); render();
    const n = nutrition(p, U(), S.dpw);
    toast(`${G.name}: ${n.cals.toLocaleString()} cal, ${n.protein} g protein - workouts updated${hadCustom ? '. Your own calorie goal was turned off' : ''}`);
  },
  'cal-mode': (b) => {
    ui.calEdit = b.dataset.v === 'custom';
    if (!ui.calEdit && S.profile.calCustom) { delete S.profile.calCustom; save(); toast('Back to automatic calories'); }
    render();
  },
  'cal-step': (b) => { const i = $('#calIn'); i.value = Math.min(CAL_MAX, Math.max(CAL_MIN, (num(i.value) || 0) + Number(b.dataset.n))); },
  'cal-save': () => {
    const v = Math.round(num($('#calIn').value));
    if (!(v >= CAL_MIN && v <= CAL_MAX)) return toast(`Enter between ${kc(CAL_MIN)} and ${kc(CAL_MAX)} calories`);
    S.profile.calCustom = v; ui.calEdit = false; save(); render(); toast(`Calorie goal set to ${kc(v)}`);
  },
  'set-gym': (b) => {
    if (b.dataset.v === gymOf(S) || busy()) return;
    S.gym = b.dataset.v; S.adj = {}; // different machines - start the learning fresh
    save(); render(); toast(`Exercises switched to ${GYMS[S.gym]}`);
  },
  'set-sex': (b) => { S.profile.sex = b.dataset.v; save(); render(); },
  'set-units': (b) => { convertUnits(b.dataset.v); save(); render(); },
  'save-profile': () => {
    const p = S.profile;
    p.name = $('#pName').value.trim();
    const age = num($('#pAge').value); if (age >= 13 && age <= 90) p.age = age;
    const h = num($('#pHeight').value); if (h > 0) p.heightCm = U() === 'kg' ? h : Math.round(h * 2.54);
    const g = num($('#pGoal').value); if (g > 30) p.goal = g;
    S.autoRest = $('#autoRest').checked;
    save(); render(); toast('Saved');
  },
  install: async () => { if (installEvt) { installEvt.prompt(); installEvt = null; render(); } },
  export: async () => {
    const data = JSON.stringify(S, null, 1), name = `shred-backup-${localDate()}.json`;
    const done = () => { S.backupAt = localDate(); save(); render(); };
    // On a phone: the share sheet, so it can go to Files, iCloud, Drive or a message to yourself.
    const file = new File([data], name, { type: 'application/json' });
    if (navigator.maxTouchPoints > 0 && navigator.canShare?.({ files: [file] })) {
      try { await navigator.share({ files: [file] }); done(); toast('Backup saved'); return; } catch (e) { if (e.name === 'AbortError') return; }
    }
    const blob = new Blob([data], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob); a.download = name; a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 2000);
    done(); toast('Backup saved to your downloads');
  },
  restart: () => { if (confirm('Go back to week 1? Your history and maxes are kept.')) { S.idx = 0; S.active = null; stopTimers(); save(); tab = 'today'; render(true); } },
  wipe: () => { if (confirm((account() ? 'Erase everything on this phone and log out? The copy in your login stays - use "Delete my login" for that.' : 'Erase ALL your data on this device - workouts, food, weights, everything? This cannot be undone.') + ' (To just change your answers, use "Redo my setup" instead.)')) { forget(); eraseHere(); render(true); } },
};

document.addEventListener('click', (e) => {
  const b = e.target.closest('[data-act]');
  if (b) { actions[b.dataset.act]?.(b, e); return; }
  if (e.target.id === 'modal') { if (L) return; if (ui.add) closeSheet(); else closeModal(); }
});

document.addEventListener('input', (e) => {
  const t = e.target;
  if (t.dataset.ob) {
    setPath(ob, t.dataset.ob, t.value);
    if (t.dataset.ob === 'weight') { const g = $('[data-ob=goal]'), w = num(t.value); if (g) g.placeholder = w > 30 ? Math.round(w * (1 + GOALS[ob.aim].goalPct)) : ''; }
    if (t.dataset.ob.startsWith('maxes.')) { const lift = t.dataset.ob.split('.')[1]; const hint = $(`#obmax-${lift}`); if (hint) hint.outerHTML = obMax(lift).match(/<p class="hint" id="obmax-[^"]+">[\s\S]*?<\/p>/)[0]; }
  } else if (t.id === 'foodQ' && ui.add) {
    ui.add.q = t.value; runSearch();
  } else if (t.id === 'qtyIn' && ui.add) {
    const v = num(t.value);
    if (v > 0) { ui.add.qty = ui.add.qtyMode === 'g' ? v / ui.add.food.grams : v; $('#foodPreview').innerHTML = previewHtml(); }
  } else if (t.dataset.set && S?.active) {
    const [id, i, k] = t.dataset.set.split(':');
    S.active.ex[id].sets[Number(i)][k] = t.value;
    save();
  }
});

document.addEventListener('change', async (e) => {
  if (e.target.id === 'bDate') { ui.bodyDate = e.target.value || null; render(); return; }
  if (e.target.id === 'codePhoto' && e.target.files[0] && ui.add) {
    const m = $('#scanMsg'); if (m) m.textContent = 'Reading the barcode…';
    try {
      const det = await getDetector();
      const codes = await det.detect(await createImageBitmap(e.target.files[0]));
      if (codes.length) { stopScanner(); lookupCode(codes[0].rawValue); } else if (m) m.textContent = 'No barcode found in that photo - get closer and keep it sharp, or type the number.';
    } catch { if (m) m.textContent = 'Could not read that photo - type the number instead.'; }
    return;
  }
  if (e.target.id === 'labelPhoto' && e.target.files[0] && ui.add) {
    const A = ui.add, file = e.target.files[0];
    A.busy = 'Getting the label reader ready…'; renderSheet();
    try {
      const text = await readLabelText(file, (p) => {
        if (p.status === 'recognizing text' && ui.add === A) { const el = $('.ocr-busy p'); if (el) el.textContent = `Reading label… ${Math.round(p.progress * 100)}%`; }
      });
      if (ui.add !== A) return;
      const r = parseLabel(text);
      A.busy = null;
      if (r.found < 2) { A.msg = 'Could not read the numbers. Try again closer, straight on, with no glare - or type them in with Quick add.'; renderSheet(); return; }
      Object.assign(A, { view: 'form', back: 'label', formTitle: 'Check the numbers', name: '', unit: r.unit || '1 serving', form: { ...r.n, grams: r.grams }, msg: 'Read from your photo - fix anything that looks off, and give it a name.' });
      renderSheet();
    } catch { A.busy = null; A.msg = 'The label reader could not start. Check your connection the first time you use it.'; renderSheet(); }
    return;
  }
  if (e.target.id !== 'importFile') return;
  const f = e.target.files[0];
  if (!f) return;
  try {
    const data = JSON.parse(await f.text());
    if (!data?.ready || !data.maxes) throw new Error();
    if (S?.ready && !confirm('Replace the data on this device with this backup?')) return;
    stopTimers(); S = migrate(data); S.backupAt ||= localDate(); ob = null; save(); tab = 'today'; render(true); toast('Backup restored');
  } catch { toast('That file is not a Shred backup'); }
});

document.addEventListener('submit', (e) => { if (e.target.id === 'loginForm') { e.preventDefault(); submitLogin(); } });
addEventListener('online', () => sync());

document.addEventListener('keydown', (e) => {
  if (e.key === 'Enter' && e.target.id === 'quickWeight') actions['quick-weigh']();
  if (e.key === 'Enter' && e.target.id === 'calIn') actions['cal-save']();
});

document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'visible' && seg) keepAwake();
  if (document.visibilityState === 'visible' || account()?.dirty) sync(); // catch up when opened, send changes when leaving
});

(async () => {
  // localStorage cleared by the browser? Bring back the IndexedDB copy.
  if (!S) { try { const v = await idbGet(); if (v) { S = migrate(JSON.parse(v)); localStorage.setItem(KEY, v); } } catch { /* none */ } }
  if (S?.ready) navigator.storage?.persist?.().catch(() => {});
  render(true);
  sync();
  // First open after the update: offer a login once.
  if (loginOn && S?.ready && !S.active && !account() && !localStorage.getItem('shred-login-asked')) { localStorage.setItem('shred-login-asked', '1'); openLogin('new'); }
})();
if ('serviceWorker' in navigator && location.protocol !== 'file:') navigator.serviceWorker.register('sw.js').catch(() => {});
