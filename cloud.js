// Login + online copy of your data (Firebase Auth and Realtime Database, plain web requests - no SDK).
// The phone copy stays the main one, so everything still works with no signal; this keeps the online copy in step.
import { LOGIN } from './login-config.js';

const STORE = 'shred-login';
const AUTH = 'https://identitytoolkit.googleapis.com/v1/accounts:';
export const loginOn = !!(LOGIN.apiKey && LOGIN.databaseURL);

// { uid, email, refresh, id, exp, at (online version we last matched), trying (version being sent), dirty, out (needs login again) }
let A = null;
try { A = JSON.parse(localStorage.getItem(STORE)); } catch { /* start signed out */ }
const keep = () => (A ? localStorage.setItem(STORE, JSON.stringify(A)) : localStorage.removeItem(STORE));
export const account = () => A;
export const signedIn = () => loginOn && !!A && !A.out;
export function setSync(patch) { if (A) { Object.assign(A, patch); keep(); } }
export function forget() { A = null; keep(); }

const SAY = {
  EMAIL_EXISTS: 'That email already has a login. Tap "Log in" instead.',
  INVALID_EMAIL: 'That email does not look right.',
  MISSING_PASSWORD: 'Enter a password.',
  WEAK_PASSWORD: 'Use a longer password (8 or more characters).',
  EMAIL_NOT_FOUND: 'Wrong email or password.',
  INVALID_PASSWORD: 'Wrong email or password.',
  INVALID_LOGIN_CREDENTIALS: 'Wrong email or password.',
  USER_DISABLED: 'This login was turned off.',
  TOO_MANY_ATTEMPTS_TRY_LATER: 'Too many tries. Wait a few minutes and try again.',
};
async function post(url, body, form) {
  let r;
  try {
    r = await fetch(`${url}?key=${LOGIN.apiKey}`, { method: 'POST', headers: { 'Content-Type': form ? 'application/x-www-form-urlencoded' : 'application/json' }, body: form ? new URLSearchParams(body) : JSON.stringify(body) });
  } catch { throw Object.assign(new Error('No connection - try again when you have signal.'), { offline: true }); }
  const j = await r.json().catch(() => ({}));
  if (!r.ok) {
    const code = String(j.error?.message || '').split(' ')[0];
    throw Object.assign(new Error(SAY[code] || 'That did not work. Try again in a minute.'), { code });
  }
  return j;
}

// Signing back in to the same account keeps what we know about the online copy.
function enter(j) {
  const same = A?.uid === j.localId;
  A = { ...(same ? A : { dirty: true }), uid: j.localId, email: j.email, refresh: j.refreshToken, id: j.idToken, exp: Date.now() + Number(j.expiresIn) * 1000, out: false };
  keep();
  return same;
}
export const signUp = async (email, password) => enter(await post(AUTH + 'signUp', { email, password, returnSecureToken: true }));
export const logIn = async (email, password) => enter(await post(AUTH + 'signInWithPassword', { email, password, returnSecureToken: true }));
export const resetPassword = (email) => post(AUTH + 'sendOobCode', { requestType: 'PASSWORD_RESET', email }).catch((e) => { if (e.code !== 'EMAIL_NOT_FOUND') throw e; });

async function token() {
  if (A.exp - Date.now() > 60000) return A.id;
  try {
    const j = await post('https://securetoken.googleapis.com/v1/token', { grant_type: 'refresh_token', refresh_token: A.refresh }, true);
    setSync({ id: j.id_token, refresh: j.refresh_token, exp: Date.now() + Number(j.expires_in) * 1000 });
    return A.id;
  } catch (e) {
    if (/TOKEN_EXPIRED|USER_|INVALID_REFRESH/.test(e.code || '')) setSync({ out: true }); // password changed, or login deleted
    throw e;
  }
}
async function db(path, method = 'GET', body) {
  const id = await token();
  const r = await fetch(`${LOGIN.databaseURL.replace(/\/+$/, '')}/users/${A.uid}${path}.json?auth=${id}`, { method, cache: 'no-store', ...(body === undefined ? {} : { body: JSON.stringify(body) }) });
  if (!r.ok) throw new Error(`online copy: ${r.status}`);
  return r.json();
}
export const onlineAt = () => db('/at');
export const getOnline = () => db('');
export const putOnline = (at, data) => db('', 'PUT', { at, data });
export async function deleteAccount(password) {
  // Logging in again first: deleting needs a recent login.
  enter(await post(AUTH + 'signInWithPassword', { email: A.email, password, returnSecureToken: true }));
  await db('', 'DELETE');
  await post(AUTH + 'delete', { idToken: A.id });
  forget();
}
