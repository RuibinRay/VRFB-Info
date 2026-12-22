import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { createPath, createSpring, damp } from '../js/core/path.js';
import { BEATS, GAUGES, beatAt, dayState, DAY } from '../js/data/journey.js';

import { resolveMotion } from '../js/core/motion.js';

const key = (t, p, q, fov = 40, sx = 0) => ({ t, px: p[0], py: p[1], pz: p[2], tx: q[0], ty: q[1], tz: q[2], fov, sx });
const near = (a, b, e = 1e-6) => assert.ok(Math.abs(a - b) < e, `${a} ≈ ${b}`);

test('the camera path passes through its keyframes, smoothly and without overshoot', () => {
  const keys = [key(0, [0, 1, 10], [0, 0, 0]), key(100, [5, 2, 6], [1, 0, 0], 42), key(180, [2, 0.5, 2], [1.5, 0, 0], 46), key(300, [2, 0.6, 1], [1.5, 0, 0], 50)];
  const at = createPath([keys]), o = {};
  for (const k of keys) { at(k.t, o); for (const c of ['px', 'py', 'pz', 'tx', 'ty', 'tz', 'fov']) near(o[c], k[c], 1e-6); }
  const v = (t) => { const a = { ...at(t - 0.01, {}) }, b = at(t + 0.01, {}); return ['px', 'py', 'pz', 'tx'].map(c => (b[c] - a[c]) / 0.02); };
  for (const t of [100, 180]) { const l = v(t - 0.05), r = v(t + 0.05); l.forEach((x, i) => near(x, r[i], 2e-3)); } // velocity is continuous at a keyframe
  for (let t = 0; t <= 300; t += 1) { at(t, o); assert.ok(o.tx >= -1e-9 && o.tx <= 1.5 + 1e-9); assert.ok(o.fov >= 40 && o.fov <= 50); }
});

test('shots cut instead of blending, and azimuth takes the short way round', () => {
  const at = createPath([[key(0, [0, 0, 5], [0, 0, 0]), key(10, [0, 0, 4], [0, 0, 0])], [key(11, [3, 0, 0], [0, 0, 0]), key(20, [3, 0, 0.1], [0, 0, 0])]]);
  near(at(10.9, {}).pz, 4); near(at(11, {}).px, 3);
  const w = createPath([[key(0, [0.5, 0, -5], [0, 0, 0]), key(10, [-0.5, 0, -5], [0, 0, 0])]]);
  assert.ok(w(5, {}).pz < -4.9, 'crossing ±180° stays behind the subject');
});

test('the scroll spring is frame-rate independent and does not overshoot', () => {
  const run = (hz) => { const s = createSpring(0, 7.5); let max = 0; for (let i = 0; i < hz; i++) max = Math.max(max, s.step(100, 1 / hz)); return [s.value, max]; };
  const [a, ma] = run(30), [b] = run(60), [c] = run(144); near(a, b, 1e-6); near(b, c, 1e-6); assert.ok(ma <= 100 && a > 99);
  near(damp(damp(0, 1, 5, 0.01), 1, 5, 0.01), damp(0, 1, 5, 0.02), 1e-12);
});

test('every chapter with beats has matching text in every language', async () => {
  const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
  for (const lang of ['en', 'es', 'zh']) {
    const d = (await import(`../js/i18n/${lang}.js`)).default;
    for (const [name, beats] of Object.entries(BEATS)) {
      assert.ok(html.includes(`data-chapter="${name}"`), name);
      assert.equal(d.chapters[name].beats.length, beats.length - 1, `${lang}: ${name}`);
      d.chapters[name].beats.forEach(([h, p]) => assert.ok(h && p));
      assert.equal(beats[0].at, 0); for (let i = 1; i < beats.length; i++) assert.ok(beats[i].at - beats[i - 1].at >= 0.1, `${name}: beat ${i} has room to be read`);
    }
    for (const kind of Object.values(GAUGES)) assert.ok(d.journey.g[`note_${kind}`], `${lang}: note for ${kind}`);
  }
  assert.equal(beatAt('micro', 0), 0); assert.equal(beatAt('micro', 0.99), BEATS.micro.length - 1);
});

test('the illustrative day conserves energy and stays within the battery rating', () => {
  for (let h = DAY.from; h <= DAY.to; h += 0.25) { const d = dayState(h); assert.ok(d.soc >= 0 && d.soc <= 1); assert.ok(Math.abs(d.mw) <= 100); assert.ok(d.solar >= 0 && d.solar <= 1); }
  let e = 0; const dt = 0.01; for (let h = DAY.from + dt / 2; h < DAY.to; h += dt) e += dayState(h).mw * dt;
  near(e, (DAY.soc.at(-1)[1] - DAY.soc[0][1]) * DAY.mwh, 1);
});

test('the motion switch follows the device until the visitor chooses', () => {
  assert.equal(resolveMotion(null, true), 'reduced'); assert.equal(resolveMotion(null, false), 'full');
  assert.equal(resolveMotion('full', true), 'full'); assert.equal(resolveMotion('reduced', false), 'reduced');
});

test('nothing reads the device preference behind the switch', () => {
  const walk = (dir) => readdirSync(dir, { withFileTypes: true }).flatMap(e => (e.isDirectory() ? walk(new URL(`${e.name}/`, dir)) : [new URL(e.name, dir)]));
  const files = [...walk(new URL('../js/', import.meta.url)), ...walk(new URL('../css/', import.meta.url))].filter(u => !u.pathname.endsWith('/core/motion.js'));
  assert.deepEqual(files.filter(u => readFileSync(u, 'utf8').includes('prefers-reduced-motion')).map(u => u.pathname), []);
});
