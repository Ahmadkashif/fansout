/**
 * From daily moisture readings of one spot to the day it will read dry, with a range. Only readings, drying
 * hours, material and the firm's own past spots go in. Hours when the machines were off are taken out before they get here. Nothing here looks at temperature, humidity or heat.
 *
 * Over the goal by y = A * g(h),  g(h) = s + (1 - s) * exp(-(k * h) ^ n)
 *   k  how fast the spot dries, per hour: learned for each material, then for the job, then for the spot
 *   n  the bend of the curve
 *   s  where the curve is heading, as a share of A. Below zero it passes the goal. Zero or above, it never gets there.
 * Every mix of k, n, s and meter scatter on a grid is weighed by how well it explains the readings.
 */
export interface Reading { h: number; v: number }
export interface Spot { material: string; goal: number; /** reading of the same material where it never got wet */ dry: number; readings: Reading[]; job?: string }
export interface Tune { start: Record<string, number>; other: number; matSd: number; jobSd: number; spotSd: number; bend: [number, number][]; end: [number, number][]; noise: [number, number][] }
/** Where a firm begins, before it has rooms of its own. Rates are per hour. Our own starting guess, quickly replaced by the firm's rooms. */
export const START: Tune = {
  start: { drywall: 1 / 36, plaster: 1 / 80, subfloor: 1 / 60, framing: 1 / 60, hardwood: 1 / 110, concrete: 1 / 120, insulation: 1 / 40, trim: 1 / 50 }, other: 1 / 60,
  matSd: 0.6, jobSd: 0.3, spotSd: 0.35,
  bend: [[0.7, 1], [0.85, 2], [1, 3], [1.15, 2], [1.35, 1]], end: [[-0.05, 1], [-0.02, 2.8], [0, 5], [0.03, 0.2], [0.07, 0.2], [0.12, 0.27], [0.2, 0.27], [0.3, 0.27], [0.45, 0.27]], noise: [[0.02, 1], [0.05, 2], [0.1, 1]],
};
export interface Prior { mean: number; sd: number }
export interface Forecast { /** hours from the start; null when more than that share never gets there as things stand */ mid: number | null; low: number | null; high: number | null; never: number; /** chance that it reads dry by an hour */ by: (h: number) => number; /** likely reading at an hour */ at: (h: number) => { mid: number; low: number; high: number } }

const STEPS = 33, norm = (x: number) => Math.exp(-0.5 * x * x);
interface Cell { k: number; lk: number; n: number; s: number; w: number; T: number; A: number; vA: number; r: number }
/** Weighs the grid. `y` is over the goal, hours from the first reading. */
function weigh(sp: Spot, p: Prior, t: Tune): Cell[] {
  const rs = [...sp.readings].sort((a, b) => a.h - b.h), y = rs.map(r => r.v - sp.goal), h0 = rs[0]?.h ?? 0, h = rs.map(r => r.h - h0), top = Math.max(...y, 1e-6), gap = (sp.dry - sp.goal) / top, out: Cell[] = []; let best = -Infinity;
  for (let i = 0; i < STEPS; i++) {
    const z = (6 * i) / (STEPS - 1) - 3, lk = p.mean + z * p.sd, k = Math.exp(lk);
    for (const [n, wn] of t.bend) { const e = h.map(x => Math.exp(-((k * x) ** n)));
      for (const [end, we] of t.end) { const s = Math.min(0.9, Math.max(-3, gap + end)), g = e.map(x => s + (1 - s) * x);
        for (const [r, wr] of t.noise) { const v = (r * top) ** 2; let gg = 1 / (0.6 * top) ** 2, gy = top / (0.6 * top) ** 2, yy = top ** 2 / (0.6 * top) ** 2; for (let j = 0; j < y.length; j++) { gg += (g[j] * g[j]) / v; gy += (g[j] * y[j]) / v; yy += (y[j] * y[j]) / v; }
          const A = gy / gg, l = Math.log(norm(z) * wn * we * wr) - 0.5 * (yy - gy * A) - 0.5 * Math.log(gg) - (y.length / 2) * Math.log(v); if (l > best) best = l;
          out.push({ k, lk, n, s, w: l, A, vA: 1 / gg, r: r * top, T: s < 0 ? h0 + Math.log((1 - s) / -s) ** (1 / n) / k : Infinity }); } } } }
  let sum = 0; for (const c of out) { c.w = Math.exp(c.w - best); sum += c.w; } for (const c of out) c.w /= sum; return out;
}
/** When the spot will read dry. If it isn't dry yet, only hours after the last reading count. */
export function forecast(sp: Spot, p: Prior, t: Tune = START): Forecast {
  const cells = weigh(sp, p, t), last = sp.readings.reduce((a, r) => (r.h >= a.h ? r : a), sp.readings[0] ?? { h: 0, v: Infinity }), h0 = sp.readings.reduce((a, r) => Math.min(a, r.h), Infinity), wet = last.v > sp.goal, live = wet ? cells.map(c => ({ ...c, T: Math.max(c.T, last.h + 1) })) : cells; live.sort((a, b) => a.T - b.T);
  const never = live.reduce((a, c) => a + (c.T === Infinity ? c.w : 0), 0), q = (x: number) => { let a = 0; for (const c of live) { a += c.w; if (a >= x) return c.T === Infinity ? null : c.T; } return null; };
  return { mid: q(0.5), low: q(0.1), high: q(0.9), never, by: h => live.reduce((a, c) => a + (c.T <= h ? c.w : 0), 0),
    at: h => { let m = 0, v = 0; for (const c of cells) { const g = c.s + (1 - c.s) * Math.exp(-((c.k * Math.max(0, h - h0)) ** c.n)); m += c.w * c.A * g; } for (const c of cells) { const g = c.s + (1 - c.s) * Math.exp(-((c.k * Math.max(0, h - h0)) ** c.n)); v += c.w * ((c.A * g - m) ** 2 + c.vA * g * g + c.r ** 2); } const sd = Math.sqrt(v); return { mid: sp.goal + m, low: Math.max(0, sp.goal + m - 1.28 * sd), high: sp.goal + m + 1.28 * sd }; } };
}
/** What one spot's readings say about its rate on their own. */
export function rate(sp: Spot, t: Tune = START): { x: number; v: number } | null {
  if (sp.readings.length < 2) return null; const wide = 1.2, mean = Math.log(t.start[sp.material] ?? t.other), cells = weigh(sp, { mean, sd: wide }, t), m = cells.reduce((a, c) => a + c.w * c.lk, 0), v = cells.reduce((a, c) => a + c.w * (c.lk - m) ** 2, 0), left = 1 / v - 1 / wide ** 2;
  return left > 0.2 ? { x: (m / v - mean / wide ** 2) / left, v: 1 / left } : null;
}
/** What the firm's other spots teach about a spot of this material on this job. */
export function learn(rates: { material: string; job: string; x: number; v: number }[], t: Tune = START): (material: string, job?: string) => Prior {
  const mats = new Map<string, Prior>(), jobs = new Map<string, typeof rates>(); for (const r of rates) jobs.set(r.job, [...(jobs.get(r.job) ?? []), r]);
  const material = (m: string, skip?: string): Prior => { const key = `${m}|${skip ?? ""}`, got = mats.get(key); if (got) return got; let a = 1 / t.matSd ** 2, b = Math.log(t.start[m] ?? t.other) * a;
    for (const [j, l] of jobs) { if (j === skip) continue; let ja = 0, jb = 0; for (const r of l) if (r.material === m) { const w = 1 / (r.v + t.spotSd ** 2); ja += w; jb += w * r.x; } if (!ja) continue; const w = 1 / (1 / ja + t.jobSd ** 2); a += w; b += (w * jb) / ja; }
    const p = { mean: b / a, sd: Math.sqrt(1 / a) }; mats.set(key, p); return p; };
  return (m, job) => { const base = material(m, job); let a = 1 / t.jobSd ** 2, b = 0; for (const r of (job && jobs.get(job)) || []) { const o = material(r.material, job), w = 1 / (r.v + t.spotSd ** 2 + o.sd ** 2 * (r.material === m ? 0.3 : 1)); a += w; b += w * (r.x - o.mean); } return { mean: base.mean + b / a, sd: Math.sqrt(base.sd ** 2 + 1 / a + t.spotSd ** 2) }; };
}

/** Grains of water in a pound of dry air, from the air's temperature in Fahrenheit and its relative humidity, at sea level. For the log only: no forecast reads it. */
export function grains(tempF: number, rh: number): number { const c = ((tempF - 32) * 5) / 9, p = (rh / 100) * 6.112 * Math.exp((17.62 * c) / (243.12 + c)); return (7000 * 0.62198 * p) / (1013.25 - p); }
/** The simple guess that most people make: tomorrow it drops as much as since yesterday. Null when it didn't drop. */
export function lastDrop(sp: Spot): number | null { const r = [...sp.readings].sort((a, b) => a.h - b.h), b = r.at(-1), a = r.at(-2); if (!a || !b) return null; if (b.v <= sp.goal) return b.h; if (b.h <= a.h) return null; const d = (a.v - b.v) / (b.h - a.h); return d > 0 ? b.h + (b.v - sp.goal) / d : null; }
/** Beyond this a day means nothing: the spot needs a person, not a date. */
export const FAR = 21 * 24;
/** A spot that will probably not get there in three more weeks as things stand. Only said after three readings over a day and a half or more. */
export const stalled = (sp: Spot, f: Forecast) => { const hs = sp.readings.map(r => r.h), last = Math.max(...hs); return hs.length >= 3 && last - Math.min(...hs) >= 36 && f.by(last + FAR) < 0.5; };
/** Above this chance of never getting there, the day alone would mislead. Set on made-up spots in bench/never.ts. */
export const DOUBT = 0.15;
/** The first time it read dry and stayed so. Null while it is wet. */
export function dryAt(sp: Spot): number | null { const r = [...sp.readings].sort((a, b) => a.h - b.h); let t: number | null = null; for (const x of r) { if (x.v <= sp.goal) t ??= x.h; else t = null; } return t; }
/**
 * The last reading stopped falling all at once: the readings before it promised a clear drop, and hardly any of it came.
 * Machines that were off look like this, and so does a wet source. Only a person knows which, so this only asks.
 */
export function offLike(sp: Spot, p: Prior, t: Tune = START): boolean {
  const r = [...sp.readings].sort((a, b) => a.h - b.h), b = r.at(-1), a = r.at(-2); if (r.length < 3 || !a || !b || b.v <= sp.goal || b.h - a.h < 6) return false;
  const want = a.v - forecast({ ...sp, readings: r.slice(0, -1) }, p, t).at(b.h).mid; return want > ASK.drop * a.v && a.v - b.v < ASK.share * want;
}
export const ASK = { drop: 0.08, share: 0.3 };
