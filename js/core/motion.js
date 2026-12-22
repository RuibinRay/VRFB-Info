/**
 * Motion setting shared by the whole site. It follows the device's Reduce Motion
 * preference until the visitor uses the switch in the top bar; that choice is kept
 * in localStorage('vrfb-motion') as 'full' or 'reduced' and wins from then on.
 * Mirrored on <html data-motion>, which the stylesheets read. Ask isReduced() at
 * the moment of use, never once at load: the setting can change on an open page.
 */
const KEY = 'vrfb-motion', browser = typeof document !== 'undefined';
const query = browser ? matchMedia('(prefers-reduced-motion: reduce)') : null;
const saved = () => { try { const v = localStorage.getItem(KEY); return v === 'full' || v === 'reduced' ? v : null; } catch { return null; } };

/** The visitor's own choice, if there is one, otherwise the device preference. */
export const resolveMotion = (choice, deviceReduces) => choice ?? (deviceReduces ? 'reduced' : 'full');

const listeners = new Set();
let mode = null, choice = browser ? saved() : null;
export const isReduced = () => mode === 'reduced';
/** Calls fn(reduced) whenever the setting changes. */
export const onMotion = (fn) => { listeners.add(fn); };

function apply() {
  const next = resolveMotion(choice, !!query?.matches), changed = mode !== null && next !== mode;
  mode = next; if (!browser) return;
  document.documentElement.dataset.motion = mode;
  document.querySelectorAll('[data-motion-switch]').forEach(b => b.setAttribute('aria-checked', String(!isReduced())));
  if (changed) listeners.forEach(fn => fn(isReduced()));
}
export function setMotion(value) { choice = value; try { localStorage.setItem(KEY, value); } catch {} apply(); }
export function initMotion(scope = document) {
  scope.querySelectorAll('[data-motion-switch]').forEach(b => b.addEventListener('click', () => setMotion(isReduced() ? 'full' : 'reduced')));
  apply();
}

apply();
if (browser) {
  query.addEventListener?.('change', apply);
  addEventListener('storage', (e) => { if (e.key === KEY) { choice = saved(); apply(); } });      // another tab
  addEventListener('pageshow', (e) => { if (e.persisted) { choice = saved(); apply(); } });       // back button
  addEventListener('pageswap', (e) => { if (isReduced()) e.viewTransition?.skipTransition(); });  // no cross-fade between pages
}
