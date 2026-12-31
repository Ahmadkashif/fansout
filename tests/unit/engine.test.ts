import { describe, expect, it } from "vitest";
import { DOUBT, dryAt, forecast, grains, lastDrop, learn, offLike, rate, type Spot, stalled, START } from "../../src/engine/dry";

const spot = (tau: number, days: number, o: Partial<Spot> & { end?: number; A?: number } = {}): Spot => { const dry = o.dry ?? 10, A = o.A ?? 25, end = o.end ?? 0; return { material: "subfloor", goal: dry + 3, dry, readings: Array.from({ length: days + 1 }, (_, d) => ({ h: d * 24, v: dry + A * (end + (1 - end) * Math.exp((-d * 24) / tau)) })), ...o }; };
const fresh = learn([])("subfloor"), truth = (tau: number, A = 25) => tau * Math.log(A / 3);

describe("sums", () => {
  it("grains per pound match a psychrometric chart", () => { expect(grains(70, 50)).toBeCloseTo(54.5, 0); expect(grains(80, 60)).toBeCloseTo(91.5, -0.5); expect(grains(90, 30)).toBeCloseTo(62.5, -0.5); });
  it("the last day's drop by hand: 20 to 16, goal 12, so one more day", () => { const s: Spot = { material: "drywall", goal: 12, dry: 10, readings: [{ h: 0, v: 20 }, { h: 24, v: 16 }] }; expect(lastDrop(s)).toBe(48); expect(lastDrop({ ...s, readings: [{ h: 0, v: 16 }, { h: 24, v: 16 }] })).toBeNull(); expect(lastDrop({ ...s, readings: [{ h: 0, v: 16 }] })).toBeNull(); });
  it("dry counts from when it stayed dry", () => { const r = (l: number[]): Spot => ({ material: "x", goal: 12, dry: 10, readings: l.map((v, i) => ({ h: i * 24, v })) }); expect(dryAt(r([20, 12, 11]))).toBe(24); expect(dryAt(r([20, 12, 14, 11]))).toBe(72); expect(dryAt(r([20, 14]))).toBeNull(); });
});
describe("the forecast", () => {
  it("finds the day of a steady curve and narrows with each reading", () => { const w = [1, 2, 3].map(d => { const f = forecast(spot(50, d), fresh); expect(f.low!).toBeLessThanOrEqual(f.mid!); expect(f.mid!).toBeLessThanOrEqual(f.high!); return f; }); expect(Math.abs(w[2].mid! - truth(50))).toBeLessThan(16); expect(w[2].high! - w[2].low!).toBeLessThan(w[0].high! - w[0].low!); });
  it("never gives a time that has passed for a spot that is still wet", () => { for (const d of [1, 3, 6]) { const s = spot(200, d), f = forecast(s, fresh); expect(f.low ?? Infinity).toBeGreaterThan(d * 24); } });
  it("sees a spot that stays wet, and doesn't cry wolf at a slow one", () => { const stuck = spot(20, 5, { end: 0.4 }); expect(stalled(stuck, forecast(stuck, fresh))).toBe(true); const slow = spot(110, 5); expect(stalled(slow, forecast(slow, fresh))).toBe(false); const two = spot(20, 1, { end: 0.9 }); expect(stalled(two, forecast(two, fresh))).toBe(false); });
  it("a spot that has not moved for four days is stalled", () => { const s: Spot = { material: "subfloor", goal: 13, dry: 10, readings: [30, 30, 29.8, 30.1, 30].map((v, i) => ({ h: i * 24, v })) }; expect(stalled(s, forecast(s, fresh))).toBe(true); });
  it("doubts a spot that levels off over its goal, and not one that falls steadily", () => { const leak = spot(24, 4, { end: 0.3 }), good = spot(50, 4); expect(forecast(leak, fresh).never).toBeGreaterThan(DOUBT); expect(forecast(good, fresh).never).toBeLessThan(DOUBT); });
  it("asks about the machines only when the fall stops all at once", () => { const s = spot(50, 2), v = s.readings[2].v, next = (d: number): Spot => ({ ...s, readings: [...s.readings, { h: 72, v: v - d }] }); expect(offLike(next(0.2), fresh)).toBe(true); expect(offLike(next(4), fresh)).toBe(false); expect(offLike({ ...s, readings: s.readings.slice(0, 2) }, fresh)).toBe(false); expect(offLike(next(v), fresh)).toBe(false); });
  it("two readings in the same drying hour give no last drop", () => { expect(lastDrop({ material: "x", goal: 12, dry: 10, readings: [{ h: 24, v: 20 }, { h: 24, v: 18 }] })).toBeNull(); });
  it("wetter readings never bring the day forward", () => { const a = spot(50, 3), b = { ...a, readings: a.readings.map((r, i) => (i === 3 ? { ...r, v: r.v + 3 } : r)) }, day = (s: Spot) => forecast(s, fresh).mid ?? Infinity; expect(day(b)).toBeGreaterThanOrEqual(day(a)); });
  it("the scale of the meter doesn't matter", () => { const a = spot(50, 3), b: Spot = { ...a, goal: a.goal * 5, dry: a.dry * 5, readings: a.readings.map(r => ({ h: r.h, v: r.v * 5 })) }; expect(forecast(b, fresh).mid!).toBeCloseTo(forecast(a, fresh).mid!, 6); });
  it("readings in another order give the same day", () => { const a = spot(50, 4); expect(forecast({ ...a, readings: [...a.readings].reverse() }, fresh).mid).toBe(forecast(a, fresh).mid); });
  it("works for every material, with one reading, a goal under the dry standard, or a spot that is dry", () => { for (const m of [...Object.keys(START.start), "cork"]) { const f = forecast(spot(50, 0, { material: m }), learn([])(m)); expect(f.mid).toBeGreaterThan(0); expect(f.by(f.mid!)).toBeGreaterThanOrEqual(0.5); } expect(forecast(spot(50, 3, { goal: 9 }), fresh).never).toBeGreaterThan(0.9); const d = spot(10, 6); expect(forecast(d, fresh).mid).toBeLessThan(6 * 24); });
  it("the likely reading falls and its range holds the readings", () => { const s = spot(50, 4), f = forecast(s, fresh); expect(f.at(120).mid).toBeLessThan(f.at(48).mid); for (const r of s.readings) { const a = f.at(r.h); expect(r.v).toBeGreaterThan(a.low - 0.5); expect(r.v).toBeLessThan(a.high + 0.5); } });
});
describe("learning", () => {
  const teach = (tau: number, jobs = 5) => Array.from({ length: jobs * 3 }, (_, i) => ({ material: "subfloor", job: `j${i % jobs}`, ...rate(spot(tau, 6))! }));
  it("a firm whose floors dry slowly gets later days for a new floor", () => { const s = spot(60, 1), day = (tau: number) => forecast(s, learn(teach(tau))("subfloor", "new")).mid ?? 1e9; expect(day(110)).toBeGreaterThan(day(35) * 1.2); });
  it("one odd job moves the start a little, never wildly", () => { const base = learn(teach(50))("subfloor").mean, odd = learn([...teach(50), ...teach(400, 1).map(r => ({ ...r, job: "odd" }))])("subfloor").mean; expect(Math.abs(odd - base)).toBeLessThan(0.45); expect(odd).toBeLessThan(base); });
  it("other spots of the same job count more than other jobs", () => { const slow = [1, 2, 3].map(() => ({ material: "subfloor", job: "now", ...rate(spot(120, 4))! })), l = learn([...teach(50), ...slow]); expect(l("subfloor", "now").mean).toBeLessThan(l("subfloor", "other").mean - 0.2); });
  it("one reading teaches nothing", () => { expect(rate(spot(50, 0))).toBeNull(); });
});
