/**
 * Shader additions that run on the GPU, so moving liquid costs nothing per frame
 * on the main thread.
 *   flowify   bright chevrons travelling along a tube in the pumping direction
 *   swirl     slow mixing currents inside a tank, with fresher electrolyte
 *             arriving at the top from the return pipe
 */
export function flowify(mat, length, spacing = 0.34) {
  const u = mat.userData.flow = { uPhase: { value: 0 }, uFlow: { value: 0 }, uTurns: { value: length / spacing } };
  mat.defines = { ...(mat.defines || {}), USE_UV: '' };
  mat.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, u);
    s.fragmentShader = 'uniform float uPhase, uFlow, uTurns;\n' + s.fragmentShader.replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
      { float q = fract(vUv.x * uTurns - uPhase + abs(fract(vUv.y * 2.0) - 0.5) * 0.55);
        float band = smoothstep(0.0, 0.55, q) * (1.0 - smoothstep(0.86, 1.0, q));
        diffuseColor.rgb *= 1.0 - 0.45 * uFlow * (1.0 - band);
        totalEmissiveRadiance += mix(diffuse, vec3(1.0), 0.35) * band * band * uFlow * 0.75; }`);
  };
  mat.customProgramCacheKey = () => 'vrfb-flow';
  return mat;
}

export function swirl(mat, y0, y1) {
  const u = mat.userData.swirl = { uTime: { value: 0 }, uFresh: { value: mat.color.clone() }, uMix: { value: 0 }, uY: { value: [y0, y1] } };
  mat.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, u);
    s.vertexShader = 'varying vec3 vWorldP;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vWorldP = (modelMatrix * vec4(position, 1.0)).xyz;');
    s.fragmentShader = 'varying vec3 vWorldP; uniform float uTime, uMix; uniform vec3 uFresh; uniform vec2 uY;\n' + s.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
      { vec3 p = vWorldP * vec3(2.6, 1.9, 2.6); float tt = uTime * 0.35;
        float n = sin(p.x + 1.7 * sin(p.y * 1.3 - tt) + tt) * sin(p.z * 1.2 + 1.4 * sin(p.x * 0.8 + tt * 0.7)) + 0.5 * sin(p.y * 2.7 + 2.0 * sin(p.x * 1.6 - tt * 1.3) - tt * 1.6);
        float hgt = smoothstep(uY.x, uY.y, vWorldP.y + n * 0.16);
        diffuseColor.rgb = mix(diffuseColor.rgb, uFresh, uMix * hgt) * (1.0 + 0.10 * n); }`)
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n totalEmissiveRadiance *= diffuseColor.rgb / max(diffuse, vec3(0.05));');
  };
  mat.customProgramCacheKey = () => 'vrfb-swirl';
  return mat;
}

/** Evenly spaced points along a curve, for particles: a table look-up instead of an arc-length search. */
export function sampleCurve(curve, n = 400) {
  const pts = curve.getSpacedPoints(n), a = new Float32Array((n + 1) * 3); pts.forEach((p, i) => { a[i * 3] = p.x; a[i * 3 + 1] = p.y; a[i * 3 + 2] = p.z; });
  return { length: curve.getLength(), at(u, out) { u = (u - Math.floor(u)) * n; const i = Math.min(n - 1, u | 0), f = u - i, j = i * 3; out.x = a[j] + (a[j + 3] - a[j]) * f; out.y = a[j + 1] + (a[j + 4] - a[j + 1]) * f; out.z = a[j + 2] + (a[j + 5] - a[j + 2]) * f; return out; } };
}
