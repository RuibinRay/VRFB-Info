import { createSpring, smooth } from './path.js';
import { BEATS, beatAt } from '../data/journey.js';

/**
 * Turns the scroll position into the playhead of the journey. The wheel moves in
 * steps; a critically damped spring turns those steps into continuous motion, and
 * it runs inside the render loop so camera, captions and models are always drawn
 * for the same instant.
 */
export function createJourney({ tl, chapters, at, len, total, samplePath }, state, env) {
  const track = document.getElementById('scroll-track');
  let top = 0, range = 1;
  function measure() { top = track.offsetTop; range = Math.max(1, track.offsetHeight - innerHeight); }
  measure(); addEventListener('resize', measure);
  const target = () => Math.min(total, Math.max(0, (scrollY - top) / range * total));
  const spring = createSpring(target(), 7.5);
  let shown = -1;
  const now = { name: chapters[0].name, index: 0, f: 0, beat: 0, t: 0, past: false };

  function locate(t) {
    let i = 0; while (i < chapters.length - 1 && t >= at[chapters[i + 1].name]) i++;
    const name = chapters[i].name; now.index = i; now.name = name; now.f = (t - at[name]) / len[name]; now.beat = beatAt(name, now.f); now.t = t; now.past = scrollY > top + range + 4;
  }
  function update(dt) {
    const goal = target();
    // a jump of several chapters (deep link, End key) should not replay the whole film
    if (env.reducedMotion || Math.abs(goal - spring.value) > 900) spring.set(goal); else spring.step(goal, dt);
    let t = spring.value; if (Math.abs(goal - t) < 0.01 && Math.abs(spring.velocity) < 0.05) t = spring.set(goal);
    if (t !== shown) { shown = t; tl.time(t); samplePath(t, state.cam); }
    locate(t);
    return now;
  }
  /** Scroll position (px) of a point in a chapter. */
  const scrollFor = (name, f = 0) => top + (at[name] + len[name] * f) / total * range;
  /** Scroll there; far jumps skip the browser's long smooth scroll. */
  function go(name, f = 0) { scrollTo({ top: scrollFor(name, f), behavior: env.reducedMotion ? 'instant' : 'smooth' }); }
  const goBeat = (name, i) => go(name, (BEATS[name]?.[i]?.at ?? 0) + (i ? 0.05 : 0.03));
  function seek(name, f = 0) { scrollTo({ top: scrollFor(name, f), behavior: 'instant' }); spring.set(target()); shown = -1; }
  /** Opacity of a chapter's caption: a short cross-fade around each chapter boundary. */
  function presence(i, t) {
    const c = chapters[i], a = at[c.name], b = a + len[c.name];
    return (i === 0 ? 1 : smooth(a - 2, a + 9, t)) * (i === chapters.length - 1 ? 1 : 1 - smooth(b - 13, b - 2, t));
  }
  return { update, go, goBeat, seek, presence, measure, now };
}
