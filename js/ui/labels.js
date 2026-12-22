import * as THREE from 'three';
import { damp } from '../core/path.js';

/** HTML labels projected from 3D anchors every frame. */
export function createLabels(container, camera, onClick) {
  const items = [], tags = []; let focus = null; const v = new THREE.Vector3();
  function add(spec, opacityFn, cls = '') {
    const el = document.createElement('button');
    el.className = `label ${spec.dir} ${cls}`; el.type = 'button';
    el.innerHTML = `<span class="label__dot"></span><span class="label__line"></span><span class="label__text">${spec.text}<small>${spec.sub || ''}</small></span>`;
    el.addEventListener('click', () => onClick && onClick(spec.id));
    container.appendChild(el);
    items.push({ el, object: spec.object, offset: new THREE.Vector3(...(spec.offset || [0, 0, 0])), opacityFn, id: spec.id, vis: -1, k: 1, hot: false });
  }
  /** A name tag that rides on a moving particle; its text may change (V²⁺ becomes V³⁺). */
  function addTag(spec, opacityFn) {
    const el = document.createElement('span'); el.className = `tag tag--${spec.cls}`; el.setAttribute('aria-hidden', 'true'); container.appendChild(el);
    tags.push({ el, spec, opacityFn, text: '', vis: 0 });
  }
  function update(dt = 0.016) {
    const w = innerWidth, h = innerHeight;
    for (const g of tags) {
      const o = g.opacityFn() * g.spec.show();
      if (o < 0.02) { if (g.vis) { g.el.style.opacity = '0'; g.vis = 0; } continue; }
      g.spec.at(v).project(camera); const s = g.spec.text();
      if (s !== g.text) { g.text = s; g.el.textContent = s; if (g.vis) { g.el.classList.remove('is-new'); void g.el.offsetWidth; g.el.classList.add('is-new'); } if (g.spec.color) g.el.style.setProperty('--c', `#${g.spec.color().getHexString()}`); }
      g.el.style.transform = `translate3d(${((v.x + 1) / 2 * w).toFixed(1)}px, ${((1 - v.y) / 2 * h).toFixed(1)}px, 0)`; g.el.style.opacity = o.toFixed(2); g.vis = 1;
    }
    for (const it of items) {
      // while an explanation points at some parts, the other labels step aside
      it.k = damp(it.k, focus && !focus.has(it.id) ? 0 : 1, 6, dt);
      const o = it.opacityFn() * it.k;
      if (o < 0.02) { if (it.vis !== 0) { it.el.style.opacity = '0'; it.el.style.pointerEvents = 'none'; it.vis = 0; } continue; }
      it.object.getWorldPosition(v).add(it.offset).project(camera);
      if (v.z > 1 || v.x < -1.3 || v.x > 1.3 || v.y < -1.3 || v.y > 1.3) { it.el.style.opacity = '0'; it.vis = 0; continue; }
      it.el.style.transform = `translate3d(${((v.x + 1) / 2 * w).toFixed(1)}px, ${((1 - v.y) / 2 * h).toFixed(1)}px, 0)`;
      it.el.style.opacity = o.toFixed(2); it.el.style.pointerEvents = o > 0.15 ? 'auto' : 'none'; it.vis = 1;
    }
  }
  function highlight(id) { items.forEach(it => it.el.classList.toggle('is-hot', it.id === id)); }
  function setFocus(ids) { focus = ids && ids.length ? new Set(ids) : null; items.forEach(it => it.el.classList.toggle('is-focus', !!focus && focus.has(it.id))); }
  return { add, addTag, update, highlight, setFocus };
}
