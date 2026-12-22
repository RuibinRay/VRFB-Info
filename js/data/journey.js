/**
 * The explanation beats of the scroll journey. Each entry is the fraction of the
 * chapter at which the beat starts and the components it points at; the text is
 * in the dictionaries as chapters.<name>.beats (beat 0 is the chapter's own
 * opening paragraph, so there is one fewer text than there are starts).
 */
export const BEATS = {
  approach: [{ at: 0 }, { at: 0.36, focus: ['endplate', 'casing', 'tierod'] }, { at: 0.68, focus: ['tank_pos', 'tank_neg'] }],
  plant: [{ at: 0 }, { at: 0.2, focus: ['tank_pos'] }, { at: 0.48, focus: ['cabinet'] }, { at: 0.72, focus: ['tank_neg'] }],
  pipe: [{ at: 0 }, { at: 0.24, focus: ['pump'] }, { at: 0.5, focus: ['valve', 'sensor'] }, { at: 0.75, focus: ['port_neg'] }],
  explode: [{ at: 0 }, { at: 0.36, focus: ['endplate', 'collector', 'gasket', 'tierod'] }, { at: 0.53, focus: ['bipolar'] }, { at: 0.68, focus: ['felt_pos', 'felt_neg'] }, { at: 0.83, focus: ['membrane'] }],
  flowcell: [{ at: 0 }, { at: 0.36 }, { at: 0.68 }],
  dive: [{ at: 0 }, { at: 0.42 }],
  micro: [{ at: 0 }, { at: 0.14 }, { at: 0.34 }, { at: 0.54 }, { at: 0.7 }, { at: 0.86 }],
  charge: [{ at: 0 }, { at: 0.16 }, { at: 0.42 }, { at: 0.62 }],
  rebuild: [{ at: 0 }, { at: 0.34, focus: ['tierod', 'endplate'] }, { at: 0.66 }],
  grid: [{ at: 0 }, { at: 0.36 }, { at: 0.55 }, { at: 0.8 }],
};
/** Which live instrument strip a chapter shows (js/ui/gauges.js). */
export const GAUGES = { plant: 'soc', dive: 'scale', micro: 'cell', charge: 'cell', rebuild: 'series', grid: 'day' };

/** Index of the beat at fraction f of a chapter. */
export function beatAt(name, f) { const b = BEATS[name]; if (!b) return 0; let i = 0; while (i < b.length - 1 && f >= b[i + 1].at) i++; return i; }

/**
 * Illustrative day for a 100 MW / 400 MWh battery beside a solar farm: hour of
 * the day → solar output (share of its peak), state of charge and battery power.
 * Losses are left out; it exists to make the clock in the last chapter readable.
 */
export const DAY = { from: 12, to: 21.5, soc: [[12, 0.3], [16, 0.95], [17.5, 0.95], [21.5, 0.25]], mwh: 400 };
export function dayState(hour) {
  const s = DAY.soc; let i = 0; while (i < s.length - 2 && hour >= s[i + 1][0]) i++;
  const [h0, a] = s[i], [h1, b] = s[i + 1], u = Math.min(1, Math.max(0, (hour - h0) / (h1 - h0)));
  return { hour, soc: a + (b - a) * u, mw: (b - a) / (h1 - h0) * DAY.mwh, solar: Math.max(0, Math.cos((hour - 12.5) / 6.6 * Math.PI / 2)) ** 1.2 };
}
