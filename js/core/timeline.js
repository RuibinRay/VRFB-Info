import { REVEAL } from '../models/stack.js';
import { createPath } from './path.js';
import { DAY } from '../data/journey.js';

/**
 * The journey as one paused GSAP timeline measured in vh. js/core/journey.js moves
 * the playhead from the scroll position; every tween writes into `state` and the
 * camera is read from one continuous path (js/core/path.js), so the whole story
 * plays identically forwards and backwards.
 *
 * Sequence: wide shot of the installation → fly in → tanks, pumps and pipes
 * (charging) → follow the electrolyte into the stack → explode → flow field →
 * into a felt pore → one reaction, step by step (discharge) → the same reaction
 * reversed (charge) → pull back and rebuild → solar farm and grid from noon to
 * night → hand over to the page.
 */
export function buildTimeline(state, anchors) {
  const gsap = window.gsap;
  const chapters = [...document.querySelectorAll('.chapter')].map(el => ({ el, name: el.dataset.chapter, vh: parseFloat(getComputedStyle(el).getPropertyValue('--vh')) || 100 }));
  const at = {}, len = {}; let t = 0;
  chapters.forEach(c => { at[c.name] = t; len[c.name] = c.vh; t += c.vh; });
  const total = t;

  const tl = gsap.timeline({ paused: true, defaults: { ease: 'none' } });
  const memX = anchors.membraneX, faceX = anchors.bipolarFaceX, feltX = anchors.feltX + REVEAL;
  const A = (name, f) => at[name] + len[name] * f, D = (name, f) => len[name] * f;
  const io = 'sine.inOut', L = 0.17, R = -0.17; // subject to the right of a left-hand caption, and the reverse

  // --- camera -----------------------------------------------------------------------
  const k = (name, f, p, q, fov, sx = 0) => ({ t: A(name, f), px: p[0], py: p[1], pz: p[2], tx: q[0], ty: q[1], tz: q[2], fov, sx });
  const samplePath = createPath([
    [
      k('hero', 0, [4.6, 8.5, 30], [-3.4, 0.3, -1.5], 40, 0.06),
      k('hero', 0.9, [3.6, 6.8, 25], [-2.8, 0.3, -1.0], 40, 0.04),
      k('approach', 0.28, [3.0, 2.2, 10.6], [0, 0.15, 0], 38, R),
      k('approach', 0.56, [2.3, 1.0, 5.4], [0.05, 0.0, 0], 38, R),
      k('approach', 0.92, [-0.6, 1.7, 11.2], [0, 0.2, 0], 38, R * 0.6),
      k('plant', 0.2, [-5.3, 1.1, 6.0], [-2.9, 0.3, 0], 40, L),
      k('plant', 0.42, [-4.6, 0.9, 5.4], [-2.7, 0.2, 0], 40, L),
      k('plant', 0.6, [0.7, 2.7, 3.0], [-0.2, 0.15, -1.6], 42, L),
      k('plant', 0.8, [5.2, 1.2, 5.6], [2.9, 0.25, 0], 40, L),
      k('plant', 0.98, [5.0, 0.8, 5.0], [2.8, 0.1, 0], 40, L),
      k('pipe', 0.3, [3.2, -0.2, 2.5], [2.2, -0.7, 0], 40, L),
      k('pipe', 0.44, [3.05, -0.15, 2.4], [2.12, -0.62, 0], 40, L),
      k('pipe', 0.62, [3.0, 0.75, 3.0], [1.72, 0.25, 0], 42, L),
      k('pipe', 0.92, [2.0, 0.05, 1.3], [0.92, -0.2, 0], 44, L),
      k('explode', 0.3, [0.9, 1.3, 8.0], [0, 0.0, 0], 42, L),
      k('explode', 0.45, [-3.5, 0.9, 4.7], [-1.55, 0.05, 0], 42, L),
      k('explode', 0.6, [1.1, 0.55, 3.4], [faceX, 0.0, 0], 42, L),
      k('explode', 0.76, [0.75, 0.45, 3.0], [memX, 0.0, 0], 42, L),
      k('explode', 0.95, [0.95, 0.35, 2.5], [memX, 0.0, 0], 42, L * 0.8),
      k('flowcell', 0.4, [faceX + 1.6, 0.3, 0.9], [faceX, 0, 0], 46, R),
      k('flowcell', 0.68, [faceX + 1.25, 0.16, 0.4], [faceX, 0.02, 0], 46, R),
      k('flowcell', 0.96, [faceX + 1.2, 0.1, 0.55], [faceX, -0.02, 0], 46, R),
      k('dive', 0.38, [faceX + 1.0, 0.25, 1.9], [faceX + 0.95, 0, 0], 46, L),
      k('dive', 0.97, [feltX - 0.36, 0.02, 0.12], [feltX, 0, 0], 52, L * 0.5),
    ],
    [
      k('dive', 0.975, [-0.6, 0.9, 7.9], [0, 0.3, 0], 46, L),
      k('micro', 0.1, [0.2, 0.75, 7.2], [0, 0.3, 0], 46, L),
      k('micro', 0.2, [1.75, 0.55, 2.7], [1.35, 0.16, 0.5], 46, L),   // V²⁺ meets the fibre
      k('micro', 0.33, [1.6, 0.4, 2.35], [1.35, 0.12, 0.5], 46, L),
      k('micro', 0.44, [0.7, 1.7, 4.3], [0.35, 1.25, 0.2], 46, L),    // follow the electron over the top
      k('micro', 0.53, [-0.9, 1.2, 4.0], [-0.8, 0.85, 0.3], 46, L),
      k('micro', 0.605, [0.35, 0.05, 3.3], [0, -0.1, 0.4], 46, L),     // the proton in the membrane
      k('micro', 0.66, [0.1, 0.05, 3.1], [-0.25, -0.05, 0.4], 46, L),
      k('micro', 0.725, [-1.7, 0.4, 2.55], [-1.3, 0.16, 0.5], 46, L),  // VO₂⁺ becomes VO²⁺ and water
      k('micro', 0.85, [-1.5, 0.45, 2.7], [-1.2, 0.22, 0.5], 46, L),
      k('micro', 0.95, [-0.3, 0.8, 7.0], [0, 0.32, 0], 46, L),
      k('charge', 0.1, [-0.3, 0.8, 7.0], [0, 0.32, 0], 46, L),
      k('charge', 0.22, [-1.6, 0.42, 2.7], [-1.25, 0.18, 0.5], 46, L),
      k('charge', 0.4, [-1.35, 0.45, 2.9], [-1.1, 0.16, 0.5], 46, L),
      k('charge', 0.53, [0, 1.6, 4.4], [0.1, 1.2, 0.2], 46, L),
      k('charge', 0.68, [1.7, 0.45, 2.6], [1.35, 0.15, 0.5], 46, L),
      k('charge', 0.84, [1.5, 0.45, 2.8], [1.3, 0.16, 0.5], 46, L),
      k('charge', 0.98, [0.4, 0.8, 7.2], [0, 0.3, 0], 46, L),
    ],
    [
      k('charge', 0.985, [memX + 0.6, 0.14, 1.1], [memX, 0, 0], 48, L * 0.5),
      k('rebuild', 0.34, [1.9, 0.9, 4.6], [0, 0.0, 0], 40, L),
      k('rebuild', 0.62, [2.7, 1.3, 4.9], [0, 0.05, 0], 38, L),
      k('rebuild', 0.95, [3.0, 2.4, 9.4], [0, 0.15, 0], 38, L),
      k('grid', 0.2, [-4.0, 5.0, 20], [-5.0, 0.2, -1.5], 42, L),
      k('grid', 0.45, [0.5, 5.4, 19.5], [-0.6, 0.3, -1.5], 42, L),
      k('grid', 0.66, [4.4, 5.2, 21], [3.0, 0.5, -1.8], 42, L),
      k('grid', 0.92, [8.0, 4.8, 23.5], [6.2, 0.8, -2.8], 42, L),
      k('outro', 0.9, [9.5, 6.5, 27], [5.5, 0.9, -3.0], 42),
    ],
  ]);

  // --- 0 · hero and 1 · approach
  tl.to(state, { sway: 0.35, duration: D('hero', 0.6) }, A('hero', 0.4));
  tl.to(state, { sway: 0.12, duration: D('approach', 0.5) }, at.approach);

  // --- 2 · plant: pumps start, solar charges the tanks, the camera visits both sides
  tl.to(state, { flowSystem: 1, flowSolar: 1, duration: D('plant', 0.12), ease: io }, at.plant);
  tl.to(state, { soc: 0.97, duration: D('plant', 0.78), ease: io }, A('plant', 0.16));
  tl.to(state, { plantLabels: 1, duration: D('plant', 0.08) }, A('plant', 0.08));

  // --- 3 · pipe: ride the negative loop from the pump to the stack port
  tl.to(state, { flowSolar: 0, duration: D('pipe', 0.3) }, A('pipe', 0.1));
  tl.to(state, { plantLabels: 0, duration: D('pipe', 0.12) }, A('pipe', 0.86));

  // --- 4 · explode: enclosure and plant fade, layers separate from the outside in
  tl.to(state, { casing: 0, duration: D('explode', 0.1), ease: io }, at.explode);
  tl.to(state, { periphery: 0, grid: 0, duration: D('explode', 0.16), ease: io }, at.explode);
  tl.to(state, { explode: 1, duration: D('explode', 0.33) }, A('explode', 0.04)); // the layers ease individually
  tl.to(state, { labels: 1, duration: D('explode', 0.08) }, A('explode', 0.32));

  // --- 5 · flowcell: the stack opens like a book on the centre flow field
  tl.to(state, { labels: 0, duration: D('flowcell', 0.1) }, at.flowcell);
  tl.to(state, { reveal: 1, duration: D('flowcell', 0.34), ease: io }, A('flowcell', 0.02));
  tl.to(state, { flowCell: 1, duration: D('flowcell', 0.2), ease: io }, A('flowcell', 0.24));

  // --- 6 · dive: from the channels to the felt they feed, then into a pore
  tl.to(state, { flowCell: 0, duration: D('dive', 0.3) }, at.dive);
  tl.to(state, { iris: 1, duration: D('dive', 0.2), ease: 'power1.in' }, A('dive', 0.77));
  tl.set(state, { view: 1 }, A('dive', 0.975));

  // --- 7 · micro: one reaction event (hero 0 → 4), then every ion in the electrode
  tl.to(state, { iris: 0, duration: D('micro', 0.07), ease: 'power1.out' }, at.micro);
  tl.to(state, { tags: 1, duration: D('micro', 0.04) }, A('micro', 0.13));
  tl.to(state, { hero: 1, duration: D('micro', 0.18) }, A('micro', 0.15));
  tl.to(state, { hero: 2, duration: D('micro', 0.2) }, A('micro', 0.34));
  tl.to(state, { hero: 3, duration: D('micro', 0.15) }, A('micro', 0.55));
  tl.to(state, { hero: 4, duration: D('micro', 0.15) }, A('micro', 0.71));
  tl.to(state, { tags: 0, duration: D('micro', 0.04) }, A('micro', 0.88));
  tl.to(state, { reaction: 1, duration: D('micro', 0.8) }, A('micro', 0.18));

  // --- 8 · charge: the source reverses the current and the same event runs backwards
  tl.to(state, { microDir: -1, duration: D('charge', 0.12), ease: io }, at.charge);
  tl.to(state, { tags: 1, duration: D('charge', 0.05) }, A('charge', 0.14));
  tl.to(state, { hero: 3, duration: D('charge', 0.14) }, A('charge', 0.17));
  tl.to(state, { hero: 2, duration: D('charge', 0.1) }, A('charge', 0.32));
  tl.to(state, { hero: 1, duration: D('charge', 0.19) }, A('charge', 0.43));
  tl.to(state, { hero: 0, duration: D('charge', 0.2) }, A('charge', 0.63));
  tl.to(state, { tags: 0, duration: D('charge', 0.04) }, A('charge', 0.85));
  tl.to(state, { reaction: 0, duration: D('charge', 0.74) }, A('charge', 0.14));
  tl.to(state, { iris: 1, duration: D('charge', 0.07), ease: 'power1.in' }, A('charge', 0.91));
  tl.set(state, { view: 0, reveal: 0, soc: DAY.soc[0][1] }, A('charge', 0.985)); // a new day starts with nearly empty tanks

  // --- 9 · rebuild: the stack closes, plant and site return
  tl.to(state, { iris: 0, duration: D('rebuild', 0.12), ease: 'power1.out' }, at.rebuild);
  tl.to(state, { explode: 0, duration: D('rebuild', 0.5) }, A('rebuild', 0.08));
  tl.to(state, { periphery: 1, duration: D('rebuild', 0.2), ease: io }, A('rebuild', 0.62));
  tl.to(state, { casing: 1, duration: D('rebuild', 0.14), ease: io }, A('rebuild', 0.78));
  tl.to(state, { grid: 1, duration: D('rebuild', 0.24), ease: io }, A('rebuild', 0.7));

  // --- 10 · grid: noon to night. Hour, state of charge and streams follow DAY
  const f0 = 0.08, f1 = 0.94, fh = (h) => f0 + (f1 - f0) * (h - DAY.from) / (DAY.to - DAY.from);
  tl.to(state, { hour: DAY.from, duration: D('grid', f0) }, at.grid);
  tl.to(state, { hour: DAY.to, duration: D('grid', f1 - f0) }, A('grid', f0));
  for (let i = 1; i < DAY.soc.length; i++) { const [h0] = DAY.soc[i - 1], [h1, s] = DAY.soc[i]; tl.to(state, { soc: s, duration: D('grid', fh(h1) - fh(h0)) }, A('grid', fh(h0))); }
  tl.to(state, { flowSolar: 1, duration: D('grid', 0.07), ease: io }, A('grid', 0.01));
  tl.to(state, { flowSolar: 0, duration: D('grid', 0.06), ease: io }, A('grid', fh(16) - 0.03));
  tl.to(state, { flowGrid: 1, duration: D('grid', 0.06), ease: io }, A('grid', fh(17.5) - 0.02));

  // --- outro: hand over to the HTML sections
  tl.to(state, { canvas: 0, duration: D('outro', 0.8) }, A('outro', 0.15));
  tl.to(state, { flowSystem: 0, flowGrid: 0, duration: D('outro', 0.5) }, at.outro);
  tl.set({}, {}, total); // the timeline is exactly as long as the track

  return { tl, chapters, at, len, total, samplePath };
}
