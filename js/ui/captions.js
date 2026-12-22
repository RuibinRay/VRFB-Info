import { BEATS, GAUGES } from '../data/journey.js';
import { createGauge } from './gauges.js';

/**
 * Chapter captions. They stay in place while the 3D scene plays and cross-fade at
 * chapter boundaries. A chapter with beats shows one explanation at a time, in
 * step with what the camera is looking at; the segments under the headline show
 * progress and jump to a beat.
 */
export function setupCaptions(chapters, navEl, journey, { t, num }) {
  const beatWord = t('journey.step'), els = chapters.map(c => c.el.querySelector('.caption')), wraps = chapters.map(c => c.el.querySelector('.chapter__sticky'));
  const dots = chapters.map(c => {
    const b = document.createElement('button'); b.type = 'button'; const name = c.el.dataset.title || c.name;
    b.innerHTML = `<span>${name}</span>`; b.setAttribute('aria-label', name);
    b.addEventListener('click', () => journey.go(c.name, c.name === 'hero' ? 0 : 0.1));
    navEl.appendChild(b); return b;
  });
  const parts = chapters.map((c, i) => {
    const texts = t(`chapters.${c.name}.beats`, null), intro = els[i].querySelector(`[data-i18n="chapters.${c.name}.p"]`); let segs = [], items = [], gauge = null;
    if (Array.isArray(texts) && intro && BEATS[c.name]) {
      const rail = document.createElement('div'); rail.className = 'beats__rail';
      const list = document.createElement('ol'); list.className = 'beats';
      const first = document.createElement('li'); intro.replaceWith(list); first.appendChild(intro); list.appendChild(first);
      texts.forEach(([h, p]) => { const li = document.createElement('li'); li.innerHTML = `<h3>${h}</h3><p>${p}</p>`; list.appendChild(li); });
      items = [...list.children];
      items.forEach((_, j) => { const b = document.createElement('button'); b.type = 'button'; b.innerHTML = '<i></i>'; const n = `${beatWord} ${j + 1}/${items.length}${j ? `: ${texts[j - 1][0].replace(/<[^>]+>/g, '')}` : ''}`; b.setAttribute('aria-label', n); b.title = j ? texts[j - 1][0].replace(/<[^>]+>/g, '') : ''; b.addEventListener('click', () => journey.goBeat(c.name, j)); rail.appendChild(b); });
      segs = [...rail.children]; list.before(rail);
      if (GAUGES[c.name]) { const g = document.createElement('div'); list.after(g); gauge = createGauge(g, GAUGES[c.name], { t, num }); }
    }
    return { segs, items, gauge, fills: segs.map(s => s.firstElementChild), beat: -1, on: null, o: -1, w: [] };
  });
  // Tabbing to a control of a chapter that is off screen brings that chapter into view
  chapters.forEach((c, i) => c.el.addEventListener('focusin', () => { if (!c.el.classList.contains('is-live')) journey.go(c.name, i ? 0.1 : 0); }));
  let active = -1, navOn = true;
  return function update(now, state) {
    chapters.forEach((c, i) => {
      const P = parts[i], o = now.past && i < chapters.length - 1 ? 0 : journey.presence(i, now.t), on = o > 0.01;
      if (on !== P.on) { P.on = on; c.el.classList.toggle('is-active', on); }
      if (!on) { if (P.o) { P.o = 0; wraps[i].style.opacity = '0'; c.el.classList.remove('is-live'); } return; }
      if (Math.abs(o - P.o) > 0.002) { P.o = o; const dir = i === now.index ? 1 : -1; wraps[i].style.opacity = o.toFixed(3); wraps[i].style.transform = `translate3d(0,${((1 - o) * 22 * dir).toFixed(1)}px,0)`; c.el.classList.toggle('is-live', o > 0.6); }
      if (P.items.length) {
        const f = i === now.index ? now.f : i < now.index ? 1 : 0, B = BEATS[c.name]; let beat = 0; while (beat < B.length - 1 && f >= B[beat + 1].at) beat++;
        if (beat !== P.beat) { P.beat = beat; P.items.forEach((li, j) => { li.classList.toggle('is-on', j === beat); li.classList.toggle('is-past', j < beat); }); P.segs.forEach((s, j) => s.setAttribute('aria-current', j === beat ? 'step' : 'false')); }
        P.fills.forEach((el, j) => { const a = B[j].at, b = B[j + 1]?.at ?? 0.97, w = Math.min(1, Math.max(0, (f - a) / (b - a))).toFixed(3); if (P.w[j] !== w) { P.w[j] = w; el.style.transform = `scaleX(${w})`; } });
      }
      if (P.gauge) P.gauge(state, now);
    });
    if (now.index !== active) { active = now.index; dots.forEach((d, j) => { d.classList.toggle('is-active', j === active); d.setAttribute('aria-current', j === active ? 'true' : 'false'); }); }
    if (navOn === now.past) { navOn = !now.past; navEl.classList.toggle('is-hidden', now.past); }
  };
}
