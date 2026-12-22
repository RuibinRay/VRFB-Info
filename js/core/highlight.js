import * as THREE from 'three';
import { damp } from './path.js';

/**
 * Soft highlighting of components. `focus` lights the parts an explanation is
 * about, `hover` the part under the pointer; both fade in and out instead of
 * snapping. Materials whose colour is already animated (liquids, pipes, lamps)
 * are left alone.
 */
export function createHighlighter(roots) {
  const byId = new Map(), all = [];
  const idOf = (o) => { while (o && !o.userData.component) o = o.parent; return o ? o.userData.component : null; };
  roots.forEach(root => root.traverse(o => {
    if (!o.isMesh) return; const id = idOf(o); if (!id) return;
    (Array.isArray(o.material) ? o.material : [o.material]).forEach(m => {
      if (!m.emissive || m.userData.live || (m.emissive.getHex() !== 0 && !m.userData.soft)) return;
      if (!m.userData.hl) { m.userData.hl = { m, id, base: m.emissive.clone(), k: m.emissiveIntensity, w: 0, focus: 0, hover: 0 }; all.push(m.userData.hl); }
      if (!byId.has(id)) byId.set(id, []); byId.get(id).push(m.userData.hl);
    });
  }));
  const clearHover = () => { hovered.forEach(h => { h.hover = 0; }); hovered = []; };
  const glow = new THREE.Color(0x1f7f8a); let key = '', hovered = [], time = 0;
  return {
    focus(ids) { const k = (ids || []).join(); if (k === key) return; key = k; const set = new Set(ids || []); all.forEach(h => { h.focus = set.has(h.id) ? 1 : 0; }); },
    hover(obj) {
      clearHover();
      if (obj) obj.traverse(c => { if (c.isMesh) (Array.isArray(c.material) ? c.material : [c.material]).forEach(m => { const h = m.userData?.hl; if (h) { h.hover = 1; hovered.push(h); } }); });
    },
    hoverId(id) { clearHover(); (byId.get(id) || []).forEach(h => { h.hover = 1; hovered.push(h); }); },
    update(dt) {
      time += dt; const pulse = 0.36 + 0.1 * Math.sin(time * 2.6);
      for (const h of all) {
        const goal = Math.max(h.hover * 0.75, h.focus * pulse); if (h.w === 0 && goal === 0) continue;
        h.w = damp(h.w, goal, 7, dt); if (goal === 0 && h.w < 0.004) h.w = 0;
        h.m.emissive.copy(h.base).lerp(glow, h.w); h.m.emissiveIntensity = h.k + (1 - h.k) * h.w;
      }
    },
  };
}
