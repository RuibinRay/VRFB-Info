/**
 * Camera path and scroll smoothing. Pure functions (no Three.js, no DOM), so
 * tests/motion.test.mjs can check them.
 *
 * A path is a list of keyframes { t, px,py,pz, tx,ty,tz, fov, sx, sy }. The
 * camera position is stored relative to its target as distance, azimuth and
 * elevation: moves become natural orbits, and zooming is even because distance
 * is interpolated on a logarithmic scale. Every channel is a monotone cubic
 * (PCHIP), which is smooth through each keyframe and never overshoots it, so the
 * camera neither stops at chapter boundaries nor swings past its subject.
 *
 *   sx, sy  shift the picture by a fraction of the screen (+x right, +y down) so
 *           the subject sits beside the caption instead of behind it.
 */
const CHANNELS = ['tx', 'ty', 'tz', 'ld', 'az', 'el', 'fov', 'sx', 'sy'];

function toOrbit(k) {
  const x = k.px - k.tx, y = k.py - k.ty, z = k.pz - k.tz, d = Math.hypot(x, y, z) || 1e-6;
  return { t: k.t, tx: k.tx, ty: k.ty, tz: k.tz, ld: Math.log(d), az: Math.atan2(x, z), el: Math.asin(y / d), fov: k.fov, sx: k.sx ?? 0, sy: k.sy ?? 0 };
}

/** Fritsch–Carlson tangents: zero at local extremes, weighted harmonic mean elsewhere. */
function tangents(ts, vs) {
  const n = ts.length, h = [], d = [], m = new Array(n).fill(0);
  for (let i = 0; i < n - 1; i++) { h.push(ts[i + 1] - ts[i]); d.push((vs[i + 1] - vs[i]) / h[i]); }
  for (let i = 1; i < n - 1; i++) {
    if (d[i - 1] * d[i] <= 0) continue;
    const w1 = 2 * h[i] + h[i - 1], w2 = h[i] + 2 * h[i - 1];
    m[i] = (w1 + w2) / (w1 / d[i - 1] + w2 / d[i]);
  }
  return m; // the first and last tangents stay 0: the path eases in and out
}

/** Build a path from one or more shots; between shots the camera cuts. */
export function createPath(shots) {
  const segs = shots.map(keys => {
    const o = keys.map(toOrbit).sort((a, b) => a.t - b.t);
    for (let i = 1; i < o.length; i++) { // take the short way round
      while (o[i].az - o[i - 1].az > Math.PI) o[i].az -= 2 * Math.PI;
      while (o[i].az - o[i - 1].az < -Math.PI) o[i].az += 2 * Math.PI;
    }
    const ts = o.map(k => k.t), ch = {};
    for (const c of CHANNELS) { const v = o.map(k => k[c]); ch[c] = { v, m: ts.length > 1 ? tangents(ts, v) : [0] }; }
    return { ts, ch };
  });
  const s = {};
  return function sample(t, out) {
    let seg = segs[0]; for (const g of segs) if (t >= g.ts[0]) seg = g;
    const { ts, ch } = seg, n = ts.length;
    let i = 0; while (i < n - 2 && t >= ts[i + 1]) i++;
    if (n === 1) for (const c of CHANNELS) s[c] = ch[c].v[0];
    else {
      const h = ts[i + 1] - ts[i], u = Math.min(1, Math.max(0, (t - ts[i]) / h)), u2 = u * u, u3 = u2 * u;
      const a = 2 * u3 - 3 * u2 + 1, b = u3 - 2 * u2 + u, c1 = -2 * u3 + 3 * u2, d1 = u3 - u2;
      for (const c of CHANNELS) { const { v, m } = ch[c]; s[c] = a * v[i] + b * h * m[i] + c1 * v[i + 1] + d1 * h * m[i + 1]; }
    }
    const d = Math.exp(s.ld), ce = Math.cos(s.el);
    out.tx = s.tx; out.ty = s.ty; out.tz = s.tz; out.fov = s.fov; out.sx = s.sx; out.sy = s.sy;
    out.px = s.tx + d * ce * Math.sin(s.az); out.py = s.ty + d * Math.sin(s.el); out.pz = s.tz + d * ce * Math.cos(s.az);
    return out;
  };
}

/**
 * Critically damped spring, solved exactly for each step: the same curve at 30,
 * 60 or 120 Hz, no overshoot, and velocity is continuous when the target moves.
 */
export function createSpring(x = 0, omega = 8) {
  let v = 0;
  return {
    get value() { return x; },
    get velocity() { return v; },
    set(nx) { x = nx; v = 0; return x; },
    step(target, dt) {
      const d = x - target, e = Math.exp(-omega * dt), k = (v + omega * d) * dt;
      x = target + (d + k) * e; v = (v - omega * k) * e;
      return x;
    },
  };
}

/** Frame-rate independent approach: `rate` is how fast the gap closes, per second. */
export const damp = (a, b, rate, dt) => b + (a - b) * Math.exp(-rate * dt);
export const smooth = (a, b, x) => { const u = Math.min(1, Math.max(0, (x - a) / (b - a))); return u * u * (3 - 2 * u); };
