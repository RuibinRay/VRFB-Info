import * as THREE from 'three';
import { damp, smooth } from './path.js';

/**
 * Camera rig: takes the scroll path in state.cam and adds the opening move, a slow
 * drift and mouse parallax. On wide screens the picture is shifted sideways
 * (cam.sx) so the subject sits beside the caption; on tall screens the camera
 * pulls back and lifts the subject above it.
 */
export function createRig(camera, env) {
  const pos = new THREE.Vector3(), target = new THREE.Vector3(), right = new THREE.Vector3(), up = new THREE.Vector3();
  const mouse = { x: 0, y: 0, sx: 0, sy: 0 };
  if (!env.mobile) window.addEventListener('pointermove', e => { mouse.x = (e.clientX / innerWidth) * 2 - 1; mouse.y = (e.clientY / innerHeight) * 2 - 1; }, { passive: true });
  let time = 0, intro = env.reducedMotion ? 1 : 0;
  function update(state, dt) {
    time += dt; if (intro < 1) intro = Math.min(1, intro + dt / 2.6);
    const c = state.cam, a = camera.aspect;
    target.set(c.tx, c.ty, c.tz); pos.set(c.px, c.py, c.pz);
    const portrait = a < 1.3 ? Math.min(2.2, Math.pow(1.3 / a, 0.72)) : 1, settle = 1 + 0.16 * Math.pow(1 - intro, 3);
    pos.sub(target).multiplyScalar(portrait * settle).add(target);
    const dist = pos.distanceTo(target);
    if (!env.reducedMotion) {
      const s = state.sway * Math.min(1, dist / 20);
      pos.x += Math.sin(time * 0.22) * 0.5 * s; pos.y += Math.cos(time * 0.17) * 0.18 * s;
      // a breath of movement in close-ups, so a paused reader never sees a frozen frame
      pos.x += Math.sin(time * 0.31) * 0.006 * dist; pos.y += Math.sin(time * 0.23 + 1) * 0.004 * dist;
    }
    if (env.reducedMotion) mouse.x = mouse.y = 0;
    mouse.sx = damp(mouse.sx, mouse.x, 3.5, dt); mouse.sy = damp(mouse.sy, mouse.y, 3.5, dt);
    camera.position.copy(pos); camera.lookAt(target); camera.updateMatrix();
    right.setFromMatrixColumn(camera.matrix, 0); up.setFromMatrixColumn(camera.matrix, 1);
    camera.position.addScaledVector(right, mouse.sx * 0.035 * dist).addScaledVector(up, -mouse.sy * 0.022 * dist); camera.lookAt(target);
    camera.fov = c.fov;
    const w = innerWidth, h = innerHeight, wide = smooth(1.0, 1.45, a), lift = a < 1 ? 0.23 : 0;
    camera.setViewOffset(w, h, -c.sx * w * wide, (lift - c.sy) * h, w, h); // also refreshes the projection matrix
  }
  return { update };
}
