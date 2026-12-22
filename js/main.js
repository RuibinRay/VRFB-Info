import * as THREE from 'three';
import { state, env } from './core/state.js';
import { createScene } from './core/scene.js';
import { createRig } from './core/rig.js';
import { buildTimeline } from './core/timeline.js';
import { createJourney } from './core/journey.js';
import { createHighlighter } from './core/highlight.js';
import { damp, smooth } from './core/path.js';
import { BEATS } from './data/journey.js';
import { buildTextures } from './models/textures.js';
import { makeMaterials, posColor } from './models/materials.js';
import { buildStack } from './models/stack.js';
import { buildSystem } from './models/system.js';
import { buildMicro } from './models/micro.js';
import { buildGrid } from './models/grid.js';
import { sampleCurve } from './models/flow.js';
import { createLabels } from './ui/labels.js';
import { createPanel } from './ui/panel.js';
import { setupCaptions } from './ui/captions.js';
import { createPicker } from './ui/picker.js';
import { mountChrome } from './ui/chrome.js';
import { revealOnScroll } from './ui/reveal.js';
import { init as initI18n, t, num, pillarPath, pagePath } from './i18n/index.js';

// Language first: chrome, captions, labels and the panel all read the dictionary.
await initI18n();
mountChrome({ active: 'home', footer: true });
revealOnScroll();

const canvas = document.getElementById('stage'), chaptersNav = document.getElementById('chapters-nav');
const done = () => { document.getElementById('loader').classList.add('is-done'); document.body.classList.add('is-ready'); };

let gl = null;
try { gl = createScene(canvas, env); } catch (err) { console.warn('WebGL unavailable, showing the illustrated journey instead.', err); }

if (!gl) {
  // Fallback for devices without WebGL: a still render behind the same captions.
  document.body.classList.add('no-webgl');
  const line = buildTimeline(state, { membraneX: 0, bipolarFaceX: 0, feltX: 0 });
  const journey = createJourney(line, state, env), captions = setupCaptions(line.chapters, chaptersNav, journey, { t, num });
  let last = performance.now();
  const frame = (now) => { captions(journey.update(Math.min(0.05, (now - last) / 1000)), state); last = now; requestAnimationFrame(frame); };
  requestAnimationFrame(frame); done();
} else {
  const { renderer, scene, camera, resize } = gl;
  const T = buildTextures();
  const M = makeMaterials(T);

  // --- world ---------------------------------------------------------------
  const macro = new THREE.Group(); scene.add(macro);
  const stack = buildStack(M, T, { shadows: !env.mobile }); macro.add(stack.group);
  const system = buildSystem(M, { shadows: !env.mobile, mobile: env.mobile, glow: T.glow }); macro.add(system.group);
  scene.add(system.lights); // outside `macro`, so the light count is the same in every chapter
  const grid = buildGrid(M, { mobile: env.mobile, glow: T.glow }); macro.add(grid.group);
  const micro = buildMicro(M, { mobile: env.mobile, halo: M.halo }); scene.add(micro.group);

  // electrolyte in the serpentine channel of the centre cell: comets with fading tails
  const TAIL = 18, flowN = (env.mobile ? 14 : 26) * TAIL, serp = sampleCurve(stack.serpCurve, 900);
  const flowPos = new Float32Array(flowN * 3), flowCol = new Float32Array(flowN * 3);
  for (let i = 0; i < flowN; i++) flowCol.fill((1 - (i % TAIL) / TAIL) ** 1.6, i * 3, i * 3 + 3);
  const flowGeo = new THREE.BufferGeometry(); flowGeo.setAttribute('position', new THREE.BufferAttribute(flowPos, 3)); flowGeo.setAttribute('color', new THREE.BufferAttribute(flowCol, 3));
  const flowMat = new THREE.PointsMaterial({ size: 0.05, map: T.glow, color: 0x8fc0ff, vertexColors: true, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending });
  const flowPts = new THREE.Points(flowGeo, flowMat); flowPts.frustumCulled = false; macro.add(flowPts);

  // --- UI --------------------------------------------------------------------
  const panel = createPanel(document.getElementById('panel'), { t, pillarPath, components: t('components', null), labPath: (id) => { const p = pagePath('lab'); return `${p}${p.includes('?') ? '&' : '?'}part=${id}`; } });
  const labels = createLabels(document.getElementById('labels'), camera, id => panel.open(id));
  const tr = (s) => ({ ...s, text: t(`labels.${s.key}.text`, s.text), sub: t(`labels.${s.key}.sub`, s.sub) });
  stack.labelSpecs.forEach(s => labels.add(tr(s), () => state.labels * (1 - state.iris)));
  system.labelSpecs.forEach(s => labels.add(tr(s), () => state.plantLabels * state.periphery, 'plant'));
  micro.labelSpecs.forEach(s => labels.add(tr(s), () => (state.view ? 1 : 0) * (1 - state.iris) * (1 - state.tags), 'micro'));
  micro.tags.forEach(s => labels.addTag(s, () => (state.view ? 1 : 0) * (1 - state.iris) * state.tags));
  const line = buildTimeline(state, stack.anchors);
  const journey = createJourney(line, state, env);
  const captions = setupCaptions(line.chapters, chaptersNav, journey, { t, num });
  const glow = createHighlighter([stack.group, system.group]);

  createPicker({
    canvas, camera,
    getList: () => (state.view ? [] : state.periphery > 0.5 ? [...stack.pickables, ...system.pickables] : stack.pickables),
    onPick: (id) => { panel.open(id); labels.highlight(id); },
    onHover: (id, o) => { glow.hover(o); labels.highlight(id); },
  });

  // --- loop: one clock moves the playhead, the models, the camera and the captions ------------
  const rig = createRig(camera, env);
  const iris = document.getElementById('iris'), dusk = document.getElementById('dusk'), night = document.getElementById('night');
  const v = new THREE.Vector3(), cFlow = new THREE.Color(), white = new THREE.Color(0xffffff);
  let flowT = 0, focusKey = '', prev = performance.now(), dtS = 1 / 60;
  const shown = {}; const css = (k, el, x) => { const s = x.toFixed(3); if (shown[k] !== s) { shown[k] = s; el.style.opacity = s; } };

  function step(dt) {
    const now = journey.update(dt);
    const microOn = state.view >= 0.5;
    macro.visible = !microOn; micro.group.visible = microOn;

    if (stack.update(state) || (state.periphery < 1 && state.periphery > 0)) gl.invalidateShadows();
    system.update(state, dt);
    if (!microOn) grid.update(state, dt);
    micro.update(state, dt);
    gl.setHour(state.hour);

    flowMat.opacity = state.flowCell * (1 - state.iris); flowPts.visible = flowMat.opacity > 0.01;
    if (flowPts.visible) {
      flowT += dt; flowMat.color.copy(posColor(state.soc, cFlow)).lerp(white, 0.25);
      const x = stack.bipolarCenter.position.x + 0.03, heads = flowN / TAIL, gap = 0.0125 / serp.length, adv = flowT * 0.3 / serp.length;
      for (let i = 0; i < flowN; i++) { const h = Math.floor(i / TAIL); serp.at(h / heads + adv - (i % TAIL) * gap, v); flowPos[i * 3] = x; flowPos[i * 3 + 1] = v.y; flowPos[i * 3 + 2] = v.z; }
      flowGeo.attributes.position.needsUpdate = true;
    }

    // point at what the current explanation is about
    const ids = BEATS[now.name]?.[now.beat]?.focus || null, key = ids ? ids.join() : '';
    if (key !== focusKey) { focusKey = key; glow.focus(ids); labels.setFocus(ids); }
    glow.update(dt);

    rig.update(state, dt); camera.updateMatrixWorld();
    labels.update(dt); captions(now, state);
    css('iris', iris, state.iris); css('canvas', canvas, state.canvas);
    css('dusk', dusk, smooth(15.5, 18, state.hour) * (1 - smooth(18.6, 20.4, state.hour)) * state.canvas * (microOn ? 0 : 1)); css('night', night, smooth(18.4, 20.6, state.hour) * state.canvas * (microOn ? 0 : 1));
  }
  function render() { if (state.canvas > 0.01 && state.iris < 0.995) { gl.flushShadows(); renderer.render(scene, camera); } }

  let resizeTimer = 0;
  window.addEventListener('resize', () => { clearTimeout(resizeTimer); resizeTimer = setTimeout(() => { resize(); journey.measure(); }, 60); });

  // --- warm-up behind the loader: compile every shader and upload every texture now, so that
  //     no chapter has to do it in the middle of a camera move ------------------------------------
  step(0);
  const vis = [macro.visible, micro.group.visible]; macro.visible = micro.group.visible = grid.group.visible = true;
  scene.traverse(o => { if (o.isPoints || o.isSprite) { o.userData.wasVisible = o.visible; o.visible = true; } });
  try { await renderer.compileAsync(scene, camera); } catch { renderer.compile(scene, camera); }
  const culled = []; scene.traverse(o => { if (o.frustumCulled) { o.frustumCulled = false; culled.push(o); } });
  renderer.shadowMap.needsUpdate = true; renderer.render(scene, camera); culled.forEach(o => { o.frustumCulled = true; });
  scene.traverse(o => { if ('wasVisible' in o.userData) { o.visible = o.userData.wasVisible; delete o.userData.wasVisible; } });
  [macro.visible, micro.group.visible] = vis; system.allowOpaque(); grid.allowOpaque();

  prev = performance.now();
  renderer.setAnimationLoop((time) => {
    const raw = Math.max(0, (time - prev) / 1000); prev = time; if (!raw) return;
    gl.adapt(raw);
    dtS = damp(dtS, Math.min(raw, 0.05), 20, Math.min(raw, 0.05)); // evens out timer jitter between frames
    step(dtS); render();
  });
  requestAnimationFrame(() => requestAnimationFrame(done));

  // Debug hook: inspect the scroll-driven state from the console.
  window.__vrfb = { state, env, renderer, journey, gl, scene, camera,
    /** Jump to a point inside a chapter, e.g. __vrfb.seek('plant', 0.5). */
    seek: (name, f = 0) => journey.seek(name, f),
    /** Advance and draw n frames by hand (useful when the tab is in the background). */
    frame: (n = 1, dt = 1 / 60) => { for (let i = 0; i < n; i++) { step(dt); render(); } } };
}
