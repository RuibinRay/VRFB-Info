import { ocv, electrolyteColor } from '../sim/electrochem.js';
import { dayState } from '../data/journey.js';

/**
 * Live instrument strips inside the journey captions. They read the same state
 * as the 3D scene, so the numbers always match the picture. Voltages come from
 * the tested Nernst model; the day curve is an illustration and says so.
 */
export function createGauge(el, kind, { t, num }) {
  const L = (k) => t(`journey.g.${k}`);
  const cells = { soc: ['soc', 'ocv', 'tanks'], scale: ['view'], cell: ['mode', 'vcell', 'reacted'], series: ['cells', 'vstack'], day: ['clock', 'solar', 'battery', 'soc'] }[kind];
  el.className = `gauge gauge--${kind}`;
  el.innerHTML = cells.map(c => `<div class="gauge__cell"><span class="gauge__k">${L(c)}</span><span class="gauge__v" data-g="${c}"></span></div>`).join('') + (kind === 'soc' || kind === 'day' ? '<div class="gauge__bar"><i></i></div>' : '') + `<p class="gauge__note">${L(`note_${kind}`)}</p>`;
  const v = Object.fromEntries([...el.querySelectorAll('[data-g]')].map(x => [x.dataset.g, x])), bar = el.querySelector('.gauge__bar i'), prev = {};
  const set = (k, s) => { if (prev[k] !== s) { prev[k] = s; v[k].innerHTML = s; } };
  const fill = (s, x) => { if (!bar) return; const w = x.toFixed(3); if (prev.bar !== w) { prev.bar = w; bar.style.transform = `scaleX(${w})`; bar.style.background = s; } };
  const pct = (x) => `${num(x * 100)} %`;
  const LENGTHS = [[1, 'm'], [1e-2, 'cm'], [1e-3, 'mm'], [1e-6, 'µm']];
  return function update(state, now) {
    if (kind === 'soc') { const s = Math.round(state.soc * 100) / 100; set('soc', pct(s)); set('ocv', `${num(ocv(s), 2)} V`); set('tanks', `<i style="background:${electrolyteColor('pos', s)}"></i><i style="background:${electrolyteColor('neg', s)}"></i>`); fill('linear-gradient(90deg,var(--cyan),var(--green))', state.soc); }
    else if (kind === 'scale') { const m = Math.exp(Math.log(0.6) + (Math.log(5e-5) - Math.log(0.6)) * Math.min(1, Math.max(0, (now.f - 0.4) / 0.54))); const [u, n] = LENGTHS.find(([q]) => m >= q) || LENGTHS[3]; const x = m / u; set('view', `${num(x < 10 ? Math.round(x) || 1 : Math.round(x / 10) * 10)} ${n}`); }
    else if (kind === 'cell') { const chg = state.microDir < 0, r = state.reaction; set('mode', L(chg ? 'charging' : 'discharging')); set('vcell', `${num(ocv(0.9 - 0.8 * r) + (chg ? 0.12 : -0.12), 2)} V`); set('reacted', pct(chg ? 1 - r : r)); }
    else if (kind === 'series') { const n = Math.max(1, Math.round(40 * Math.min(1, Math.max(0, (now.f - 0.14) / 0.66)))); set('cells', num(n)); set('vstack', `${num(n * 1.3, 1)} V`); }
    else { const d = dayState(state.hour < 12 ? 12 : state.hour), m = Math.round(d.hour * 60 / 5) * 5; set('clock', `${Math.floor(m / 60)}:${String(m % 60).padStart(2, '0')}`); set('solar', pct(Math.round(d.solar * 50) / 50)); const mw = now.f < 0.08 ? 0 : d.mw; set('battery', `<b class="${mw > 0 ? 'in' : mw < 0 ? 'out' : ''}">${mw > 0 ? '+' : mw < 0 ? '−' : ''}${num(Math.abs(mw))} MW</b>`); set('soc', pct(state.soc)); fill(electrolyteColor('pos', state.soc), state.soc); }
  };
}
