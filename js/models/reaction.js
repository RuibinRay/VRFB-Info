import * as THREE from 'three';
import { V_COLORS } from './materials.js';
import { smooth } from '../core/path.js';

/**
 * One reaction event, enlarged: V²⁺ + VO₂⁺ + 2H⁺ → V³⁺ + VO²⁺ + H₂O.
 * Everything is a pure function of `h`, so running h from 4 back to 0 shows the
 * charging reaction. The stages are drawn one after the other to be readable; in
 * a real cell they happen at the same time.
 *
 *   0 → 1  V²⁺ (with its six water molecules) drifts to a carbon fibre and gives up an electron → V³⁺
 *   1 → 2  the electron runs along the fibre, the plate and the external wire to the positive fibre
 *   2 → 3  one H⁺ hops across the membrane between the fixed sulfonate groups
 *   3 → 4  VO₂⁺ takes the electron and two H⁺ (one that crossed, one from the acid): one oxygen leaves as water → VO²⁺
 *
 * Conceptual and not to scale. The water around the positive ion is not drawn.
 */
const RED = 0xff5a4d, V = (x, y, z) => new THREE.Vector3(x, y, z);
const frac = (h, a, b) => smooth(a, b, h);

export function buildReaction(M, { halo } = {}) {
  const group = new THREE.Group();
  const std = (o) => new THREE.MeshStandardMaterial(o);
  const ball = (r, mat, seg = 28) => new THREE.Mesh(new THREE.SphereGeometry(r, seg, seg * 0.7 | 0), mat);
  const place = (m, a, b) => { m.position.copy(a).add(b).multiplyScalar(0.5); m.scale.y = a.distanceTo(b); m.quaternion.setFromUnitVectors(V(0, 1, 0), b.clone().sub(a).normalize()); };

  // the two fibres of the story, pressed against the bipolar plates
  const nA = V(0.72, -0.2, 0.5), nB = V(2.42, 0.18, 0.5), pA = V(-0.72, -0.2, 0.5), pB = V(-2.42, 0.18, 0.5);
  [[nA, nB], [pA, pB]].forEach(([a, b]) => { const f = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 1, 20), std({ color: 0x3a4049, roughness: 0.5, metalness: 0.45 })); place(f, a, b); group.add(f); });
  const siteN = nA.clone().lerp(nB, 0.36), siteP = pA.clone().lerp(pB, 0.36), lift = V(0, 0.215, 0.05);
  const ionN = siteN.clone().add(lift), ionP = siteP.clone().add(lift);

  // --- negative ion with an octahedral shell of six water molecules -------------------
  const neg = new THREE.Group(); group.add(neg);
  const negMat = std({ color: 0xffffff, emissive: 0xffffff, emissiveIntensity: 0.35, roughness: 0.3 }); const negCore = ball(0.14, negMat); neg.add(negCore);
  const oxMat = std({ color: RED, roughness: 0.4, emissive: RED, emissiveIntensity: 0.12 }), hyMat = std({ color: 0xf4f8ff, roughness: 0.4, emissive: 0xffffff, emissiveIntensity: 0.25 });
  const shell = new THREE.Group(); neg.add(shell);
  [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]].forEach(([x, y, z]) => { const w = water(0.042, 0.024); w.position.set(x, y, z).multiplyScalar(0.235); w.quaternion.setFromUnitVectors(V(0, 1, 0), V(x, y, z)); shell.add(w); });
  /** H₂O: oxygen with two hydrogens 104.5° apart, opening along +y. */
  function water(rO, rH) { const g = new THREE.Group(), a = 104.5 / 2 * Math.PI / 180, d = rO + rH * 0.55; g.add(ball(rO, oxMat, 16)); [-1, 1].forEach(s => { const m = ball(rH, hyMat, 12); m.position.set(Math.sin(a) * d * s, Math.cos(a) * d, 0); g.add(m); }); return g; }

  // --- positive ion: vanadium with two oxygens (VO₂⁺) or one (VO²⁺) ---------------------
  const pos = new THREE.Group(); group.add(pos);
  const posMat = std({ color: 0xffffff, emissive: 0xffffff, emissiveIntensity: 0.35, roughness: 0.3 }); pos.add(ball(0.14, posMat));
  const o1At = V(-0.13, 0.17, 0.05), o2At = V(0.16, 0.15, 0.06);
  const bondMat = std({ color: 0xdfe6ef, roughness: 0.5, transparent: true });
  const bond = (to) => { const b = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 1, 10), bondMat.clone()); place(b, V(0, 0, 0), to); pos.add(b); return b; };
  const o1 = ball(0.075, oxMat, 22); o1.position.copy(o1At); pos.add(o1); bond(o1At); const bond2 = bond(o2At);
  const o2 = ball(0.075, oxMat, 22); group.add(o2);

  // --- electron, protons and their paths --------------------------------------------------
  const eMat = std({ color: 0x26d9e3, emissive: 0x26d9e3, emissiveIntensity: 2.4 }), e = ball(0.055, eMat, 18); group.add(e);
  const eHalo = halo ? new THREE.Sprite(halo(0x26d9e3, 0.75)) : null; if (eHalo) { eHalo.scale.setScalar(0.62); e.add(eHalo); }
  const pMat = std({ color: 0xffffff, emissive: 0xffffff, emissiveIntensity: 0.9 }), hA = ball(0.042, pMat, 16), hB = ball(0.042, pMat, 16); group.add(hA, hB);
  const trailN = 34, trailGeo = new THREE.BufferGeometry(), trailPos = new Float32Array(trailN * 3), trailCol = new Float32Array(trailN * 3);
  trailGeo.setAttribute('position', new THREE.BufferAttribute(trailPos, 3)); trailGeo.setAttribute('color', new THREE.BufferAttribute(trailCol, 3));
  for (let i = 0; i < trailN; i++) { const k = (1 - i / trailN) ** 1.6; trailCol[i * 3] = 0.15 * k; trailCol[i * 3 + 1] = 0.85 * k; trailCol[i * 3 + 2] = 0.9 * k; }
  const trail = new THREE.Points(trailGeo, new THREE.PointsMaterial({ size: 0.15, map: M.halo(0xffffff).map, vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })); trail.frustumCulled = false; group.add(trail);

  const onN = siteN.clone().add(V(0, 0.06, 0.06)), onP = siteP.clone().add(V(0, 0.06, 0.06));
  const ePath = new THREE.CatmullRomCurve3([onN, siteN.clone().lerp(nB, 0.5).add(V(0, 0.05, 0.06)), V(2.36, 0.3, 0.74), V(2.45, 0.8, 0.76), V(2.45, 1.32, 0.72), V(2.45, 1.6, 0.16), V(2.2, 1.76, 0.05), V(1.2, 1.87, 0.05), V(0.5, 1.87, 0.19), V(0, 1.87, 0.24),
    V(-0.5, 1.87, 0.19), V(-1.2, 1.87, 0.05), V(-2.2, 1.76, 0.05), V(-2.45, 1.6, 0.16), V(-2.45, 1.32, 0.72), V(-2.45, 0.8, 0.76), V(-2.36, 0.3, 0.74), siteP.clone().lerp(pB, 0.5).add(V(0, 0.05, 0.06)), onP], false, 'centripetal');
  ePath.arcLengthDivisions = 400;

  // sulfonate groups fixed in the membrane: the stepping stones of a proton
  const hopY = [-0.3, -0.12, -0.26, -0.08], hopX = [0.115, 0.04, -0.04, -0.115], zf = 0.69;
  const siteMat = std({ color: 0xffd98a, emissive: 0xffc65c, emissiveIntensity: 0.5, roughness: 0.5 });
  hopX.forEach((x, i) => { const s = ball(0.032, siteMat, 14); s.position.set(x, hopY[i] - 0.05, zf - 0.015); group.add(s); });
  const hStart = V(0.78, -0.5, 0.6), hWait = V(-0.62, 0.12, 0.62), hFree0 = V(-1.05, 0.72, 0.5), hFree1 = V(-0.86, 0.52, 0.58);

  const tmp = V(0, 0, 0), a = V(0, 0, 0), b = V(0, 0, 0), wPos = V(0, 0, 0), cur = { h: 0 }; let time = 0;
  const flash = (h, at, w = 0.07) => Math.exp(-(((h - at) / w) ** 2));

  function update(h, dt, visible = 1) {
    time += dt; group.visible = visible > 0.001; if (!group.visible) return; cur.h = h;
    // stage 1: approach, contact, electron released
    const come = frac(h, 0, 0.62), leave = frac(h, 1.15, 2.4), idle = 1 - come;
    neg.position.copy(ionN).add(tmp.set(-0.1 + 0.5 * idle, 0.62 * idle + 0.38 * leave, 0.12 * idle + 0.05 * leave)); neg.position.x -= 0.1 * (1 - idle) - 0.1 + 0.22 * leave;
    neg.position.y += Math.sin(time * 1.3) * 0.012 * (idle + leave);
    shell.rotation.set(time * 0.25, time * 0.35, 0); shell.scale.setScalar(1 - 0.09 * frac(h, 0.7, 0.95)); // V³⁺ pulls its water closer
    const ox = frac(h, 0.72, 0.86); negMat.color.copy(V_COLORS.v2).lerpHSL(V_COLORS.v3, ox); negMat.emissive.copy(negMat.color);
    const fN = flash(h, 0.79); negMat.emissiveIntensity = 0.35 + 0.7 * fN; negCore.scale.setScalar(1 + 0.16 * fN);

    // stage 2: the electron. It leaves the ion, waits on the fibre, and travels
    const out = frac(h, 0.72, 0.98), run = Math.min(1, Math.max(0, h - 1)), run2 = run * run * (3 - 2 * run), join = frac(h, 3.12, 3.4);
    if (h < 1) e.position.copy(neg.position).lerp(onN, out); else ePath.getPointAt(run2, e.position);
    if (h > 3) e.position.lerp(tmp.copy(ionP), join);
    e.scale.setScalar(Math.max(0.001, frac(h, 0.7, 0.8) * (1 - frac(h, 3.3, 3.42)) * (1 + 0.12 * Math.sin(time * 9))));
    const moving = Math.sin(Math.PI * run); trail.visible = moving > 0.02;
    if (trail.visible) { for (let i = 0; i < trailN; i++) { ePath.getPointAt(Math.max(0, run2 - i * 0.0042 * Math.min(1, moving * 2)), a); trailPos[i * 3] = a.x; trailPos[i * 3 + 1] = a.y; trailPos[i * 3 + 2] = a.z; } trailGeo.attributes.position.needsUpdate = true; }

    // stage 3: a proton hops from site to site through the membrane
    const q = Math.min(1, Math.max(0, h - 2));
    if (q <= 0.25) hA.position.copy(hStart).lerp(a.set(hopX[0] + 0.1, hopY[0], zf), smooth(0, 0.25, q));
    else if (q >= 0.78) hA.position.copy(a.set(hopX[3], hopY[3], zf)).lerp(hWait, smooth(0.78, 1, q));
    else { const s = (q - 0.25) / 0.53 * 4, i = Math.min(3, s | 0), f = smooth(0.25, 0.95, s - i); const x0 = i ? hopX[i - 1] : hopX[0] + 0.1, y0 = i ? hopY[i - 1] : hopY[0]; hA.position.set(x0 + (hopX[i] - x0) * f, y0 + (hopY[i] - y0) * f + Math.sin(f * Math.PI) * 0.09, zf + 0.02); }
    hB.position.copy(hFree0).lerp(hFree1, frac(h, 2.2, 3)); hB.position.y += Math.sin(time * 1.7) * 0.014 * (1 - frac(h, 2.8, 3));

    // stage 4: two protons take one oxygen of VO₂⁺ and leave as water
    pos.position.copy(ionP).add(tmp.set(-0.05 * frac(h, 3.75, 4), 0.1 * frac(h, 3.75, 4) + Math.sin(time * 1.1) * 0.008, 0));
    const red = frac(h, 3.3, 3.46); posMat.color.copy(V_COLORS.v5).lerpHSL(V_COLORS.v4, red); posMat.emissive.copy(posMat.color); posMat.emissiveIntensity = 0.35 + 0.7 * flash(h, 3.38);
    const grab = frac(h, 3.4, 3.64), away = frac(h, 3.64, 4);
    wPos.copy(pos.position).add(o2At).add(tmp.set(0.42 * away, 0.4 * away, 0.12 * away)); o2.position.copy(wPos);
    bond2.material.opacity = 1 - frac(h, 3.55, 3.7); bond2.visible = bond2.material.opacity > 0.01;
    const an = 104.5 / 2 * Math.PI / 180, sp = 0.09, tilt = -0.6 + away * 1.4;
    a.set(Math.sin(-an + tilt) * sp, Math.cos(-an + tilt) * sp, 0.03).add(wPos); b.set(Math.sin(an + tilt) * sp, Math.cos(an + tilt) * sp, 0.03).add(wPos);
    hB.position.lerp(a, grab); if (h > 3) hA.position.lerp(b, grab);
  }

  // anchors for the name tags
  const above = (obj, dy, out) => obj.getWorldPosition(out).setY(out.y + dy);
  const tags = [
    { key: 'neg', cls: 'v', at: (o) => above(neg, 0.36, o), text: () => (cur.h > 0.79 ? 'V³⁺' : 'V²⁺'), color: () => (cur.h > 0.79 ? V_COLORS.v3 : V_COLORS.v2), show: () => 1 - smooth(2.2, 2.6, cur.h) },
    { key: 'pos', cls: 'v', at: (o) => above(pos, -0.27, o), text: () => (cur.h > 3.38 ? 'VO²⁺' : 'VO₂⁺'), color: () => (cur.h > 3.38 ? V_COLORS.v4 : V_COLORS.v5), show: () => smooth(1.6, 1.95, cur.h) },
    { key: 'e', cls: 'e', at: (o) => above(e, 0.15, o), text: () => 'e⁻', show: () => smooth(0.82, 0.95, cur.h) * (1 - smooth(3.15, 3.3, cur.h)) },
    { key: 'h', cls: 'h', at: (o) => above(hA, 0.12, o), text: () => 'H⁺', show: () => smooth(1.95, 2.08, cur.h) * (1 - smooth(3.45, 3.6, cur.h)) },
    { key: 'h2', cls: 'h', at: (o) => above(hB, 0.12, o), text: () => 'H⁺', show: () => smooth(2.6, 2.9, cur.h) * (1 - smooth(3.45, 3.6, cur.h)) },
    { key: 'w', cls: 'w', at: (o) => above(o2, 0.2, o), text: () => 'H₂O', show: () => smooth(3.62, 3.75, cur.h) },
    { key: 'o', cls: 'w', at: (o) => above(shell, -0.36, o), text: () => '6 H₂O', show: () => smooth(0.05, 0.2, cur.h) * (1 - smooth(0.98, 1.1, cur.h)) },
  ];
  update(0, 0);
  return { group, update, tags };
}
