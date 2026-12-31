/**
 * node bench/curves.ts <file.csv> [dev|held]. Scores the frozen engine on real drying curves, to the plan in docs/results/FROZEN.txt.
 * The file has one row for each weighing, with the columns curve, material, hours and moisture. Rows without a number are left out.
 * It refuses to run if src/engine/dry.ts is not the file that was frozen.
 */
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { FAR, forecast, lastDrop, learn, rate, stalled, type Spot } from "../src/engine/dry.ts";
const FROZEN = "c17cfdba19ba2e183a9ee914d8969b339f681b68ae923d8bbde900ae71a0cab2", at = (p: string) => new URL(p, import.meta.url);
if (createHash("sha256").update(readFileSync(at("../src/engine/dry.ts"))).digest("hex") !== FROZEN) throw new Error("The engine has changed since it was frozen, so this score would not count.");
const [head, ...rows] = readFileSync(process.argv[2], "utf8").trim().split(/\r?\n/).map(l => l.split(",").map(c => c.trim())), col = (n: string) => { const i = head.indexOf(n); if (i < 0) throw new Error(`No column called ${n}`); return i; }, C = col("curve"), M = col("material"), H = col("hours"), V = col("moisture");
const curves = new Map<string, { material: string; r: { h: number; v: number }[] }>(); for (const x of rows) { const h = Number(x[H]), v = Number(x[V]); if (!x[H] || !x[V] || !Number.isFinite(h) || !Number.isFinite(v)) continue; const c = curves.get(x[C]) ?? { material: x[M], r: [] }; c.r.push({ h, v }); curves.set(x[C], c); }
const all = [...curves].map(([id, c]) => { const r = c.r.sort((a, b) => a.h - b.h), dry = r.at(-1)!.v, goal = dry + 0.1 * (r[0].v - dry), i = r.findIndex(x => x.v <= goal), done = i < 1 ? null : r[i - 1].h + ((r[i - 1].v - goal) / (r[i - 1].v - r[i].v)) * (r[i].h - r[i - 1].h); return { id, material: c.material, r, dry, goal, done }; }).filter(c => c.r.length >= 4 && c.done !== null);
const taught = new Map(all.map(c => [c.id, rate({ material: c.material, goal: c.goal, dry: c.dry, readings: c.r })])), err: Record<string, number[]> = {}, held: number[] = []; let wrong = 0, none = 0, n = 0;
for (const c of all) {
  const others = all.filter(o => o !== c && o.material === c.material), prior = learn(others.flatMap(o => { const t = taught.get(o.id); return t ? [{ material: o.material, job: o.id, ...t }] : []; }))(c.material, c.id), usual = others.length ? others.reduce((a, o) => a + (o.done! - o.r[0].h), 0) / others.length : null;
  for (let k = 3; k <= 6 && k < c.r.length; k++) {
    const readings = c.r.slice(0, k), last = readings.at(-1)!, sp: Spot = { material: c.material, goal: c.goal, dry: c.dry, readings }; if (last.v <= c.goal || c.done! <= last.h) continue; n++;
    const f = forecast(sp, prior), far = last.h + FAR, off = (h: number | null) => Math.abs(Math.min(far, h ?? far) - c.done!) / (c.done! - c.r[0].h), put = (t: string, h: number | null) => (err[t] ??= []).push(off(h)); if (f.mid === null) none++; if (stalled(sp, f)) wrong++;
    const x = readings.map(r => r.h), y = readings.map(r => Math.log(Math.max(0.05 * (readings[0].v - c.dry), r.v - c.dry))), mx = x.reduce((a, b) => a + b) / k, my = y.reduce((a, b) => a + b) / k, sl = x.reduce((a, b, i) => a + (b - mx) * (y[i] - my), 0) / x.reduce((a, b) => a + (b - mx) ** 2, 0);
    put("Fansout", f.mid); put("The last drop continues", lastDrop(sp)); if (usual !== null) put("The average time of the other curves", Math.max(last.h, c.r[0].h + usual)); put("One curve through this sample's own readings", sl < 0 ? Math.max(last.h, mx + (Math.log(c.goal - c.dry) - my) / sl) : null);
    held.push(f.low !== null && c.done! >= f.low - 1 && c.done! <= (f.high ?? Infinity) + 1 ? 1 : 0);
  }
}
console.log(`${all.length} curves, ${n} forecasts. Wood samples weighed in a laboratory dryer, not a wet room with machines in it.`);
for (const [t, l] of Object.entries(err)) console.log(`  ${t.padEnd(48)} ${((100 * l.reduce((a, b) => a + b, 0)) / l.length).toFixed(1)}% of the real drying time off on average (${l.length})`);
console.log(`  80% range held the time in ${((100 * held.reduce((a, b) => a + b, 0)) / held.length).toFixed(0)}%\n  called stalled, wrongly: ${wrong} of ${n}\n  no time given: ${none} of ${n}`);
