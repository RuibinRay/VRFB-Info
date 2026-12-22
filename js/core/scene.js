import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

export function createScene(canvas, env) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: !env.mobile, alpha: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, env.mobile ? 1.5 : 2));
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.shadowMap.enabled = !env.mobile;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.shadowMap.autoUpdate = false;  // redrawn only when something that casts a shadow has moved (see invalidateShadows)
  renderer.shadowMap.needsUpdate = true;

  const scene = new THREE.Scene();
  scene.fog = new THREE.FogExp2(0x070a10, 0.016);
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(renderer), 0.04).texture;
  pmrem.dispose();

  const camera = new THREE.PerspectiveCamera(38, 1, 0.05, 200);

  const key = new THREE.DirectionalLight(0xfff1e0, 2.4); key.position.set(4, 7, 5);
  key.castShadow = !env.mobile; key.shadow.mapSize.set(2048, 2048);
  Object.assign(key.shadow.camera, { left: -7, right: 7, top: 6, bottom: -4, near: 1, far: 30 }); key.shadow.bias = -0.0005; key.shadow.normalBias = 0.02;
  const fill = new THREE.DirectionalLight(0x8fb6ff, 0.7); fill.position.set(-6, 3, -2);
  const rim = new THREE.DirectionalLight(0x26d9e3, 1.0); rim.position.set(-3, 2.5, -7);
  const rim2 = new THREE.DirectionalLight(0xff9b2f, 0.6); rim2.position.set(5, 1.5, -6);
  const amb = new THREE.HemisphereLight(0x52648a, 0x080b12, 0.75);
  scene.add(key, fill, rim, rim2, amb);

  // --- time of day (hours): sun direction and colour, sky light -----------------------
  const cNoon = new THREE.Color(0xfff1e0), cDusk = new THREE.Color(0xff9a56), cNight = new THREE.Color(0x7f9cff), sky = new THREE.Color(0x52648a), skyNight = new THREE.Color(0x26345c);
  let hourShown = 11;
  function setHour(h) {
    if (Math.abs(h - hourShown) < 0.004) return; hourShown = h;
    const west = Math.min(1, Math.max(0, (h - 12.5) / 6.5)), dusk = Math.min(1, Math.max(0, (h - 15.5) / 2.5)), night = Math.min(1, Math.max(0, (h - 18) / 1.8));
    const nn = night * night * (3 - 2 * night);
    key.position.set(4 - 11 * west, 7 - 4.6 * west * (1 - nn) + nn * 1.5, 5); // the sun sets over the solar farm; moonlight takes over
    key.color.copy(cNoon).lerp(cDusk, dusk).lerp(cNight, nn); key.intensity = 2.4 - 0.5 * dusk - 1.35 * nn;
    amb.color.copy(sky).lerp(skyNight, nn); amb.intensity = 0.75 - 0.2 * nn; fill.intensity = 0.7 - 0.35 * nn;
    invalidateShadows();
  }
  let shadowAge = 9, shadowDirty = true;
  function invalidateShadows() { shadowDirty = true; }
  /** Call once per frame before rendering: refreshes shadows at most every other frame while things move. */
  function flushShadows() { shadowAge++; if (shadowDirty && shadowAge >= 2) { renderer.shadowMap.needsUpdate = true; shadowDirty = false; shadowAge = 0; } }

  // --- adaptive resolution: give up pixels, never frames ---------------------------------
  const maxRatio = renderer.getPixelRatio(), minRatio = Math.min(maxRatio, env.mobile ? 1 : 1.1);
  let ratio = maxRatio, acc = 0, n = 0, before = 0, frozen = false, warm = 0;
  function adapt(rawDt) {
    if (frozen || ratio <= minRatio) return;
    if (rawDt > 0.12) { acc = n = 0; return; }          // tab switch or loading, not a slow frame
    if (++warm < 45) return;
    acc += rawDt; if (++n < 40) return;
    const mean = acc / n; acc = n = 0;
    if (before && mean > before * 0.93) { ratio = Math.min(maxRatio, ratio / 0.82); renderer.setPixelRatio(ratio); resize(); frozen = true; return; } // resolution is not the bottleneck
    if (mean > 0.0205) { before = mean; ratio = Math.max(minRatio, ratio * 0.82); renderer.setPixelRatio(ratio); resize(); warm = 25; } else before = 0;
  }

  function resize() {
    const w = window.innerWidth, h = window.innerHeight;
    renderer.setSize(w, h, false);
    camera.aspect = w / h; camera.updateProjectionMatrix();
  }
  resize();
  return { renderer, scene, camera, resize, setHour, invalidateShadows, flushShadows, adapt, get ratio() { return ratio; } };
}
