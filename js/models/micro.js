import * as THREE from 'three';
import { V_COLORS } from './materials.js';
import { buildReaction } from './reaction.js';
import { sampleCurve } from './flow.js';
import { smooth } from '../core/path.js';

function mulberry(seed) { return function () { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }

/**
 * Microscopic cross-section of one cell (a conceptual animation, not to scale):
 * carbon-fibre felts either side of the membrane, vanadium ions, protons, and
 * an external circuit that carries the electrons from one electrode to the other.
 *
 *   state.reaction  0 = fully charged ions … 1 = fully discharged ions.
 *                   Colour flips are threshold-based, so scrubbing backwards
 *                   re-charges the ions exactly.
 *   state.microDir  +1 discharge (e⁻ leave the negative felt, H⁺ cross to the
 *                   positive side), −1 charge (everything reverses), 0 at rest.
 *   state.hero      the enlarged single reaction in front of the crowd (js/models/reaction.js).
 * Layout: positive electrode on the left, negative on the right, as everywhere on the site.
 */
export function buildMicro(M, opts = {}) {
  const group = new THREE.Group(); group.name = 'micro'; group.visible = false;
  const rand = mulberry(42);
  const mobile = !!opts.mobile;

  // membrane and bipolar walls
  const mem = new THREE.Mesh(new THREE.BoxGeometry(0.3, 2.7, 1.3), M.membrane()); mem.material.opacity = 0.6; mem.material.color.set(0x6fae9b); mem.material.emissiveIntensity = 0.05; group.add(mem);
  // sulfonate channels hinted as faint vertical striations inside the membrane
  for (let i = 0; i < 5; i++) { const s = new THREE.Mesh(new THREE.BoxGeometry(0.012, 2.6, 1.22), new THREE.MeshBasicMaterial({ color: 0xbff5dd, transparent: true, opacity: 0.08 })); s.position.x = -0.1 + i * 0.05; group.add(s); }
  [-2.45, 2.45].forEach(x => { const w = new THREE.Mesh(new THREE.BoxGeometry(0.16, 2.9, 1.4), M.graphite()); w.position.x = x; group.add(w); });

  // fibres (instanced)
  const nF = mobile ? 90 : 170;
  const fib = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.035, 0.035, 1, 8), M.carbon(), nF);
  const dummy = new THREE.Object3D();
  for (let i = 0; i < nF; i++) {
    const side = i % 2 === 0 ? -1 : 1;
    dummy.position.set(side * (0.35 + rand() * 1.9), (rand() - 0.5) * 2.5, -0.6 + rand() * 0.82);
    dummy.rotation.set(rand() * Math.PI, rand() * Math.PI, rand() * Math.PI);
    dummy.scale.set(1, 0.8 + rand() * 1.4, 1);
    // keep the foreground clear for the enlarged reaction: no fibre reaches past z = 0.3
    dummy.updateMatrix(); const reach = Math.abs(dummy.matrix.elements[6]) / 2; dummy.position.z = Math.min(dummy.position.z, 0.3 - reach);
    dummy.updateMatrix(); fib.setMatrixAt(i, dummy.matrix);
  }
  group.add(fib);

  // Moving particles are instanced: one draw call per kind instead of one per particle.
  const swarm = (geo, mat, n) => { const m = new THREE.InstancedMesh(geo, mat, n); m.frustumCulled = false; m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); group.add(m); return m; };
  const put = (m, i, x, y, z, s) => { const a = m.instanceMatrix.array, o = i * 16; a[o] = a[o + 5] = a[o + 10] = s; a[o + 1] = a[o + 2] = a[o + 3] = a[o + 4] = a[o + 6] = a[o + 7] = a[o + 8] = a[o + 9] = a[o + 11] = 0; a[o + 12] = x; a[o + 13] = y; a[o + 14] = z; a[o + 15] = 1; };

  // vanadium ions: carried slowly upwards by the pumped electrolyte, changing colour as they react
  const nI = mobile ? 34 : 62, ions = [];
  const ionMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.35, metalness: 0.05 });
  ionMat.onBeforeCompile = (sh) => { sh.fragmentShader = sh.fragmentShader.replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n totalEmissiveRadiance += diffuseColor.rgb * 0.38;'); };
  for (let s = 0; s < 2; s++) for (let i = 0; i < nI; i++) ions.push({ x: (s ? 1 : -1) * (0.32 + rand() * 1.95), y: rand(), z: -0.5 + rand() * 0.82, side: s ? 1 : -1, th: 0.04 + rand() * 0.92, ph: rand() * 6.28, r: 0.8 + rand() * 0.45, sp: 0.75 + rand() * 0.5 });
  const ionMesh = swarm(new THREE.SphereGeometry(0.062, 18, 14), ionMat, ions.length); ionMesh.setColorAt(0, V_COLORS.v2);
  // protons crossing the membrane
  const protons = Array.from({ length: mobile ? 12 : 22 }, () => ({ off: rand(), y: (rand() - 0.5) * 2.3, z: (rand() - 0.5) * 0.9, sp: 0.8 + rand() * 0.6 }));
  const pMesh = swarm(new THREE.SphereGeometry(0.026, 10, 8), new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xffffff, emissiveIntensity: 1.2 }), protons.length);

  // external circuit: wire over the top with a load / source in the middle
  const wirePts = [[-2.45, 1.4, 0], [-2.45, 1.72, 0], [-1.2, 1.86, 0], [0, 1.86, 0], [1.2, 1.86, 0], [2.45, 1.72, 0], [2.45, 1.4, 0]].map(p => new THREE.Vector3(...p));
  const wireCurve = new THREE.CatmullRomCurve3(wirePts, false, 'catmullrom', 0.2);
  group.add(new THREE.Mesh(new THREE.TubeGeometry(wireCurve, 60, 0.028, 8, false), new THREE.MeshStandardMaterial({ color: 0xc9773a, metalness: 0.9, roughness: 0.35 })));
  const device = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.3, 0.3), new THREE.MeshStandardMaterial({ color: 0x1b2433, metalness: 0.4, roughness: 0.4 })); device.position.set(0, 1.86, 0); group.add(device);
  const deviceGlowMat = new THREE.MeshStandardMaterial({ color: 0xffb347, emissive: 0xffb347, emissiveIntensity: 1.5 });
  const deviceGlow = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.16, 0.02), deviceGlowMat); deviceGlow.position.set(0, 1.86, 0.16); group.add(deviceGlow);
  const deviceHalo = opts.halo ? new THREE.Sprite(opts.halo(0xffb347, 0.5)) : null; if (deviceHalo) { deviceHalo.position.set(0, 1.86, 0.2); deviceHalo.scale.set(1.5, 1.0, 1); group.add(deviceHalo); }

  // electrons: in the fibres on both sides and along the wire
  const electrons = Array.from({ length: mobile ? 14 : 28 }, (_, i) => ({ off: rand(), side: i % 2 ? 1 : -1, y: (rand() - 0.5) * 2.4, z: -0.45 + rand() * 0.75, sp: 0.5 + rand() * 0.5 }));
  const nW = mobile ? 14 : 26, wire = sampleCurve(wireCurve, 200);
  const eMesh = swarm(new THREE.SphereGeometry(0.024, 8, 6), new THREE.MeshStandardMaterial({ color: 0x26d9e3, emissive: 0x26d9e3, emissiveIntensity: 2 }), electrons.length + nW);
  const reaction = buildReaction(M, { halo: opts.halo }); group.add(reaction.group);

  // soft backdrop
  const back = new THREE.Mesh(new THREE.PlaneGeometry(11, 7), new THREE.MeshBasicMaterial({ color: 0x0a1222, transparent: true, opacity: 0.85 })); back.position.set(0, 0.4, -1.2); group.add(back);

  // label anchors
  const anchor = (x, y, z) => { const o = new THREE.Object3D(); o.position.set(x, y, z); group.add(o); return o; };
  const labelSpecs = [
    { object: anchor(-1.5, 1.15, 0.2), text: 'Positive electrode', sub: 'VO₂⁺ + 2H⁺ + e⁻ ⇌ VO²⁺ + H₂O', dir: 'up', id: 'felt_pos', key: 'micro_pos', offset: [0, 0, 0] },
    { object: anchor(0, -1.4, 0.3), text: 'Membrane', sub: 'H⁺ passes · vanadium blocked', dir: 'down', id: 'membrane', key: 'micro_mem', offset: [0, 0, 0] },
    { object: anchor(1.3, 1.15, 0.2), text: 'Negative electrode', sub: 'V²⁺ ⇌ V³⁺ + e⁻', dir: 'up', id: 'felt_neg', key: 'micro_neg', offset: [0, 0, 0] },
    { object: anchor(0.42, 1.98, 0.2), text: 'External circuit', sub: 'electrons do the work here', dir: 'up', id: 'cabinet', key: 'micro_circuit', offset: [0, 0, 0] },
  ];

  let phase = 0, wobble = 0, drift = 0;
  const v = new THREE.Vector3(); const cDis = new THREE.Color(0xffb347), cChg = new THREE.Color(0x26d9e3), cOff = new THREE.Color(0x3a4558), col = new THREE.Color();
  const frac = (x) => ((x % 1) + 1) % 1;
  function update(state, dt) {
    if (!group.visible) return;
    const dir = state.microDir ?? 1;
    phase += dt * dir; wobble += dt;
    drift += dt * 0.035;                       // the pumps push the same way in both modes
    const r = state.reaction, pick = V_COLORS;
    ions.forEach((ion, i) => {
      const d = (r - ion.th) / 0.03, pulse = Math.exp(-d * d), u = frac(ion.y + drift * ion.sp), edge = smooth(0, 0.07, u) * (1 - smooth(0.93, 1, u));
      put(ionMesh, i, ion.x + Math.sin(wobble * 0.8 + ion.ph) * 0.05, -1.25 + u * 2.5, ion.z + Math.sin(wobble * 0.9 + ion.ph * 0.7) * 0.04, Math.max(0.001, ion.r * edge * (1 + 0.55 * pulse)));
      const k = smooth(-0.6, 0.6, d); // the colour itself changes over the pulse instead of switching
      col.copy(ion.side > 0 ? pick.v2 : pick.v5).lerpHSL(ion.side > 0 ? pick.v3 : pick.v4, k).multiplyScalar(1 + 0.3 * pulse); ionMesh.setColorAt(i, col);
    });
    ionMesh.instanceMatrix.needsUpdate = true; ionMesh.instanceColor.needsUpdate = true;
    // discharge: H⁺ cross from the negative (right) to the positive (left) side;
    // electrons leave the negative felt, cross the wire right → left and enter the positive felt
    protons.forEach((p, i) => { const u = frac(p.off + phase * 0.13 * p.sp); put(pMesh, i, 0.95 - u * 1.9, p.y + Math.sin(u * 22 + p.off * 9) * 0.035, p.z, Math.max(0.001, 1.25 * Math.sin(u * Math.PI))); });
    pMesh.instanceMatrix.needsUpdate = true;
    electrons.forEach((e, i) => { const u = frac(e.off + phase * 0.16 * e.sp), x = e.side < 0 ? -2.35 + u * 1.95 : 0.4 + u * 1.95; put(eMesh, i, x, e.y + Math.sin(u * 14) * 0.08, e.z, Math.max(0.001, smooth(0, 0.12, u) * (1 - smooth(0.88, 1, u)))); });
    for (let i = 0; i < nW; i++) { wire.at(i / nW - phase * 0.065, v); put(eMesh, electrons.length + i, v.x, v.y + 0.034, v.z + 0.02, 1); }
    eMesh.instanceMatrix.needsUpdate = true;
    reaction.update(state.hero ?? 0, dt, state.hero === undefined ? 0 : 1);
    // the device in the circuit glows warm as a load (discharge) and cyan as a source (charge)
    const a = Math.min(1, Math.abs(dir));
    deviceGlowMat.color.copy(cOff).lerp(dir >= 0 ? cDis : cChg, a); deviceGlowMat.emissive.copy(deviceGlowMat.color); deviceGlowMat.emissiveIntensity = 0.2 + 1.6 * a + 1.8 * Math.exp(-((((state.hero ?? 0) - 1.5) / 0.09) ** 2)); // the hero electron does its work here
    if (deviceHalo) { deviceHalo.material.color.copy(deviceGlowMat.color); deviceHalo.material.opacity = 0.5 * a; }
  }
  return { group, update, labelSpecs, tags: reaction.tags };
}
