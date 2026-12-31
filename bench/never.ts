/**
 * node bench/never.ts dev|held. Made-up spots only, to set two limits: when to say "it may not get there", and when to ask
 * whether the machines were off. These are NOT accuracy figures. No real reading is in here.
 */
import { DOUBT, START, forecast, learn, offLike, stalled, type Reading, type Spot } from "../src/engine/dry.ts";
if (process.env.TUNE) Object.assign(START, JSON.parse(process.env.TUNE));
let seed = process.argv[2] === "held" ? 51966 : 11; const u = () => { seed = (seed * 48271) % 2147483647; return seed / 2147483647; }, z = () => Math.sqrt(-2 * Math.log(u())) * Math.cos(2 * Math.PI * u());
const MATS: [string, number, number, number, number][] = [["drywall", 36, 8, 5, 34], ["subfloor", 60, 10, 4, 24], ["framing", 60, 11, 4, 20], ["hardwood", 110, 8, 4, 16]], N = 400, LIMITS = [0.1, DOUBT, 0.2, 0.3], prior = learn([]);
const curve = (law: number, x: number) => (law === 0 ? Math.exp(-x) : law === 1 ? (x < 0.4 ? 1 - x : 0.6 * Math.exp(-(x - 0.4) / 0.6)) : 1 / (1 + x) ** 1.8);
interface Made { sp: (n: number, fix?: boolean) => Spot; done: number | null; off: boolean }
/** `behind` settles 3 to 7 points over its goal. `cut` has a day without machines after the third reading: 24 hours in which it dries at a tenth of its speed. */
function make(kind: "ordinary" | "behind" | "cut", speed: number): Made {
  const [name, tau, dry, over, wet] = MATS[Math.floor(u() * 4)], T = (tau * Math.exp(0.3 * z())) / speed, A = wet * (0.6 + 0.7 * u()), goal = dry + over, law = Math.floor(u() * 3), settle = kind === "behind" ? over + 3 + 4 * u() : 0, scatter = 0.02 + 0.03 * u(), from = 48, to = 72;
  const eff = (h: number) => (kind !== "cut" ? h : h <= from ? h : h <= to ? from + 0.1 * (h - from) : h - (to - from) * 0.9), truth = (h: number) => dry + settle + Math.max(1, A - settle) * curve(law, eff(h) / T); let done: number | null = null; for (let h = 0; h < 24 * 60; h++) if (truth(h) <= goal) { done = h; break; }
  const all: Reading[] = Array.from({ length: 8 }, (_, d) => { const v = truth(d * 24); return { h: d * 24, v: Math.max(0, v * (1 + scatter * z())) }; });
  return { done, off: kind === "cut", sp: (n, fix) => ({ material: name, goal, dry, readings: all.slice(0, n).map(r => ({ v: r.v, h: fix ? (r.h <= from ? r.h : r.h >= to ? r.h - (to - from) : from) : r.h })) }) };
}
const pct = (a: number, b: number) => `${b ? ((100 * a) / b).toFixed(0).padStart(3) : "  -"}%`, row = (name: string, l: string[]) => console.log(`  ${name.padEnd(44)} ${l.join("  ")}`);
console.log(`${process.argv[2] ?? "dev"}: made-up spots, for setting limits only`);
for (const n of [3, 4, 5]) { console.log(`\nafter ${n} daily readings. Share with never above ${LIMITS.map(x => x.toFixed(2)).join(", ")} | stalled | range held | asked "off?"`);
  for (const [kind, speeds] of [["ordinary", [0.5, 1, 2]], ["behind", [0.5, 1, 2]], ["cut", [0.5, 1, 2]]] as const) for (const speed of speeds) for (const fix of kind === "cut" ? [false, true] : [false]) {
    let c = 0, st = 0, held = 0, asked = 0, early = 0; const over = LIMITS.map(() => 0);
    for (let i = 0; i < N; i++) { const m = make(kind, speed), sp = m.sp(n, fix), last = sp.readings.at(-1)!; if (last.v <= sp.goal || (m.done !== null && m.done <= (n - 1) * 24)) continue; c++; const f = forecast(sp, prior(sp.material)); LIMITS.forEach((x, k) => { if (f.never > x) over[k]++; }); if (stalled(sp, f)) st++; if (offLike(sp, prior(sp.material))) asked++;
      if (m.done !== null) { const T = fix ? m.done - 24 * 1 : m.done; if (f.low !== null && T < f.low - 1) early++; if (f.low !== null && T >= f.low - 1 && T <= (f.high ?? Infinity) + 1) held++; } }
    row(`${kind}, ${speed} speed${kind === "cut" ? (fix ? ", hours taken out" : ", not told") : ""} (${c})`, [over.map(x => pct(x, c)).join(" "), "|", pct(st, c), "|", kind === "behind" ? "   -" : pct(held, c), "|", pct(asked, c)]); } }
