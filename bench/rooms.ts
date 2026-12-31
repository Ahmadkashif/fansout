/**
 * node bench/rooms.ts dev|held. Made-up firms, only to build and break the method. These are NOT accuracy figures: how a
 * real wet room dries is for real readings to say. Three laws of drying that the engine doesn't assume are mixed on purpose.
 */
import { START, forecast, learn, rate, stalled, type Spot } from "../src/engine/dry.ts";
if (process.env.TUNE) Object.assign(START, JSON.parse(process.env.TUNE)); // to compare settings while building
let seed = process.argv[2] === "held" ? 90210 : 7; const u = () => { seed = (seed * 48271) % 2147483647; return seed / 2147483647; }, z = () => Math.sqrt(-2 * Math.log(u())) * Math.cos(2 * Math.PI * u());
const MATS: [string, number, number, number][] = [["drywall", 30, 0.6, 30], ["subfloor", 75, 10, 28], ["framing", 65, 11, 26], ["hardwood", 130, 8, 20]];
const curve = (law: number, tau: number, h: number) => (law === 0 ? Math.exp(-h / tau) : law === 1 ? (h < tau * 0.4 ? 1 - h / tau : 0.6 * Math.exp(-(h - tau * 0.4) / (tau * 0.6))) : 1 / (1 + h / tau) ** 1.8);
let flagged = 0; const FIRMS = Number(process.argv[3] ?? 20), VISIT = 24, err: Record<string, number[]> = {}, held: number[] = [], stall = { yes: 0, seen: 0, no: 0, falsely: 0 }, put = (k: string, v: number) => (err[k] ??= []).push(v);
for (let firm = 0; firm < FIRMS; firm++) {
  const fast = MATS.map(() => Math.exp(0.35 * z())), past: { material: string; job: string; x: number; v: number }[] = [], days: Record<string, number[]> = {};
  for (let j = 0; j < 16; j++) {
    const jobRate = Math.exp(0.25 * z()), spots = Array.from({ length: 6 }, () => { const m = Math.floor(u() * 4), [name, tau, dry, wet] = MATS[m], stuck = u() < 0.08, T = (tau * fast[m] * jobRate * Math.exp(0.3 * z())) / 1.6, A = wet * (0.4 + u() * 0.8), end = stuck ? 0.15 + 0.3 * u() : 0, goal = dry + (name === "drywall" ? 0.5 : 3), law = Math.floor(u() * 3), scatter = 0.02 + 0.05 * u();
      const truth = (h: number) => dry + A * (end + (1 - end) * curve(law, T, h)); let done: number | null = null; for (let h = 0; h < 24 * 40; h++) if (truth(h) <= goal) { done = h; break; }
      return { name, goal, dry, done, all: Array.from({ length: 21 }, (_, d) => ({ h: d * VISIT, v: Math.max(0, truth(d * VISIT) + scatter * A * z()) })) }; }).filter(s => s.all[0].v > s.goal);
    if (j >= 4) for (let day = 1; day <= 5; day++) { const sofar = spots.map(s => ({ material: s.name, goal: s.goal, dry: s.dry, readings: s.all.slice(0, day + 1), job: `j${j}` })) as Spot[], mine = sofar.map(s => rate(s)), know = (skip: number) => learn([...past, ...sofar.flatMap((s, i) => { const r = i === skip ? null : mine[i]; return r ? [{ material: s.material, job: `j${j}`, ...r }] : []; })]);
      spots.forEach((s, i) => { const sp = sofar[i], l = sp.readings.at(-1)!; if (l.v <= s.goal || (s.done !== null && s.done <= l.h)) return; const f = forecast(sp, know(i)(s.name, `j${j}`));
        if (s.done === null) { if (day >= 3) { stall.yes++; if (stalled(sp, f)) stall.seen++; } return; } if (day >= 3) { stall.no++; if (stalled(sp, f)) stall.falsely++; }
        const cap = (h: number | null) => Math.min(24 * 20, h ?? 24 * 20), b = sp.readings.at(-2)!, drop = (b.v - l.v) / VISIT, own = days[s.name] ?? []; const tag = day <= 2 ? "days 1 and 2" : "days 3 to 5";
        if (f.mid === null) flagged++; else { put(`${tag}|Ours, where a day is given`, Math.abs(cap(f.mid) - s.done) / 24); }
        put(`${tag}|Our forecast`, Math.abs(cap(f.mid) - s.done) / 24); put(`${tag}|The last day's drop continues`, Math.abs(cap(drop > 0 ? l.h + (l.v - s.goal) / drop : null) - s.done) / 24); put(`${tag}|The firm's average days for the material`, Math.abs(Math.max(l.h + 12, own.length ? own.reduce((a, c) => a + c, 0) / own.length : 96) - s.done) / 24);
        const x = sp.readings.map(r => r.h), y = sp.readings.map(r => Math.log(Math.max(0.05 * (sp.readings[0].v - s.dry), r.v - s.dry))), mx = x.reduce((a, c) => a + c) / x.length, my = y.reduce((a, c) => a + c) / y.length, sl = x.reduce((a, c, q) => a + (c - mx) * (y[q] - my), 0) / x.reduce((a, c) => a + (c - mx) ** 2, 0); put(`${tag}|One curve through this spot's readings`, Math.abs(cap(sl < 0 ? Math.max(l.h, mx + (Math.log(s.goal - s.dry) - my) / sl) : null) - s.done) / 24);
        held.push(f.low !== null && s.done >= f.low - 1 && s.done <= (f.high ?? Infinity) + 1 ? 1 : 0); }); }
    for (const s of spots) { const upto = s.done === null ? s.all.slice(0, 7) : s.all.filter(r => r.h <= s.done! + VISIT), r = rate({ material: s.name, goal: s.goal, dry: s.dry, readings: upto }); if (r) past.push({ material: s.name, job: `j${j}`, ...r }); if (s.done !== null) (days[s.name] ??= []).push(s.done); }
  }
}
console.log(`${process.argv[2] ?? "dev"}: ${FIRMS} made-up firms. For building only, not an accuracy figure`); for (const [k, l] of Object.entries(err).sort()) console.log(`  ${k.replace("|", ": ").padEnd(62)} ${(l.reduce((a, b) => a + b, 0) / l.length).toFixed(2)} days off on average (${l.length})`);
console.log(`  80% range held the day in ${((100 * held.reduce((a, b) => a + b, 0)) / held.length).toFixed(0)}%\n  stalled spots flagged from day 3: ${stall.seen} of ${stall.yes}; flagged wrongly: ${stall.falsely} of ${stall.no}`);
