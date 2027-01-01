/** What is expected of each spot, and what was said on each day. */
import { DOUBT, dryAt, FAR, forecast, lastDrop, learn, offLike, type Prior, rate, stalled } from "../engine/dry.ts";
import { db } from "../server/db.ts";
import type { Scoped } from "../server/scoped.ts";
import { addDays, local, nowIso, today, utc } from "./clock.ts";
import { clock, known, ran, type Span } from "./off.ts";
import { atGoal, counts, engineSpot, every, firmOf, HOUR, type JobRow, type OneJob, type OneRoom, type OneSpot, show, type SaidRow, unit } from "./store.ts";

type Rate = { id: string; room: string; job: string; material: string; x: number; v: number; last: string; took: number | null };
/** What every measured spot of the firm teaches. The latest 3,000 are plenty. */
const taught = (ws: string) => db().prepare("select s.id, s.room_id room, r.job_id job, s.material, s.rate_x x, s.rate_v v, s.last_at last, s.took from spot s join room r on r.id = s.room_id where s.workspace_id = ? and s.rate_x is not null order by s.last_at desc limit 3000").all(ws) as Rate[];
/** Drying hours from the first reading until the line between two readings met the goal for good. */
export function crossed(s: OneSpot): number | null { const e = engineSpot(s), t = dryAt(e); if (t === null) return null; const i = e.readings.findIndex(r => r.h === t && r.v <= e.goal); if (i <= 0) return null; const a = e.readings[i - 1], b = e.readings[i]; return a.v <= e.goal ? b.h : a.h + ((a.v - e.goal) / (a.v - b.v)) * (b.h - a.h); }
/** The moment on the clock for a number of drying hours. */
const iso = (t0: string, h: number | null, off: Span[]) => (h === null || h > 24 * 3650 ? null : new Date(clock(Date.parse(t0), h, off)).toISOString());

/** Keeps what a spot's readings teach. */
export function teach(data: Scoped, s: OneSpot) { const r = rate(engineSpot(s)); Object.assign(s.row, data.update("spot", s.row.id, { rate_x: r?.x ?? null, rate_v: r?.v ?? null, took: crossed(s), last_at: s.last?.at ?? null })); }

/** What was known at a moment about a spot of this material on this job, without the spot itself. */
export function priorAt(all: Rate[], job: OneJob, s: OneSpot, until: string, had: Map<string, ReturnType<typeof rate>> = new Map()): { prior: Prior; usual: number | null } {
  const here = new Map(job.rooms.flatMap(r => r.spots).map(x => [x.row.id, x])), seen = all.flatMap(r => { if (r.id === s.row.id) return []; if (r.last <= until) return [r]; const mine = here.get(r.id); if (!mine) return []; const key = `${r.id}${until}`; if (!had.has(key)) had.set(key, rate(engineSpot(mine, until))); const then = had.get(key); return then ? [{ ...r, ...then, took: null }] : []; }), took = seen.filter(r => r.material === s.row.material && r.took !== null).map(r => r.took!);
  return { prior: learn(seen)(s.row.material, job.row.id), usual: took.length ? took.reduce((a, b) => a + b, 0) / took.length : null };
}
/** The forecast that could be made at the end of a day, with only what was known then. Null when it was dry, or not measured. */
export function sayOn(all: Rate[], job: OneJob, s: OneSpot, day: string, zone: string, had?: Map<string, ReturnType<typeof rate>>): Omit<SaidRow, "id" | "spot_id" | "later"> | null {
  const until = new Date(Date.parse(utc(`${addDays(day, 1)}T00:00`, zone)) - 1).toISOString(), e = engineSpot(s, until, job.row.id), last = e.readings.at(-1); if (!last || last.v <= e.goal) return null;
  const { prior, usual } = priorAt(all, job, s, until, had), f = forecast(e, prior), t0 = s.readings[0].at, seen = s.readings.filter(r => r.at <= until), at = seen.at(-1)!.at, off = at === s.last!.at ? s.off : known(s.off, Date.parse(until)), before = Date.parse(seen.at(-2)?.at ?? at), far = (h: number | null) => (h === null || h > last.h + 90 * 24 ? null : h);
  return { on_day: day, at, n: e.readings.length, mid: iso(t0, far(f.mid), off), low: iso(t0, far(f.low), off), high: iso(t0, far(f.high), off), stalled: Number(stalled(e, f)), never: Math.round(f.never * 1000) / 1000, ask: Number(!s.off.some(o => o.a < Date.parse(at) && o.b > before) && offLike(e, prior)), drop_: iso(t0, lastDrop(e), off), usual: usual === null ? null : iso(t0, Math.max(last.h + 12, usual), off) };
}
/** Stores the forecast of these days for these spots. A stored day is only written again when its own readings were corrected, and a day in the past is marked as worked out afterwards. */
export function keep(ws: { id: string; data: Scoped }, job: OneJob, touched: Map<string, Set<string>>, later = false) {
  const zone = firmOf(ws.data).timezone, now = today(zone), had = new Map<string, ReturnType<typeof rate>>(), spots = job.rooms.flatMap(r => r.spots).filter(s => touched.has(s.row.id)); for (const s of spots) teach(ws.data, s); const all = taught(ws.id);
  for (const s of spots) { const days = new Set(touched.get(s.row.id)); if (s.last && !later) days.add(local(s.last.at, zone).slice(0, 10)); for (const day of days) { const old = ws.data.list<SaidRow>("said", { where: { spot_id: s.row.id, on_day: day } })[0], said = sayOn(all, job, s, day, zone, had); if (old) ws.data.remove("said", old.id); if (said) ws.data.insert("said", { ...said, ask: said.ask && old?.ask === 2 ? 2 : said.ask, spot_id: s.row.id, later: later || day < now, created_at: nowIso() }); } }
}

/** After hours without machines were marked, changed or taken back: the latest forecast of each spot in these rooms. What was said on earlier days stays as it was said. */
export function rethink(ws: { id: string; data: Scoped }, job: OneJob, rooms: string[]) { keep(ws, job, new Map(job.rooms.filter(r => rooms.includes(r.row.id)).flatMap(r => r.spots).filter(s => s.last).map(s => [s.row.id, new Set<string>()]))); }

export type State = "new" | "drying" | "stalled" | "ready" | "dry";
/** `doubt` names the spot that may never get there; empty when the words are about one spot already. */
export interface Expect { mid: string | null; low: string | null; high: string | null; doubt?: string | null }
export interface SpotView extends OneSpot { state: "new" | "wet" | "stalled" | "ok" | "gone"; said: SaidRow | undefined; why: string }
export interface RoomView extends Omit<OneRoom, "spots"> { spots: SpotView[]; state: State; expect: Expect | null; slow: SpotView | undefined; running: number; read: string | null; /** spots that stopped falling all at once, until somebody says whether the machines were off */ asks: string[] }
export interface JobView { row: JobRow; rooms: RoomView[]; expect: Expect | null; state: State }
const latest = (l: (string | null)[]) => (l.some(x => x === null) ? null : (l as string[]).sort().at(-1) ?? null);
/** "It fell 0.4 since Tuesday and has 5.2 to go." */
export function whyStalled(s: OneSpot): string { const l = s.readings, b = l.at(-1)!, a = l.at(-3) ?? l[0], d = a.value - b.value, days = Math.max(1, Math.round((Date.parse(b.at) - Date.parse(a.at)) / HOUR / 24)), u = unit(s.row.material); return `${d > 0.05 ? `It fell ${show(d)} in ${days} ${days === 1 ? "day" : "days"}` : d < -0.05 ? `It rose ${show(-d)} in ${days} ${days === 1 ? "day" : "days"}` : `It has not moved in ${days} ${days === 1 ? "day" : "days"}`} and is ${show(b.value - s.row.goal)} over its goal of ${show(s.row.goal)}${u}.`; }
/** The page's view of a job. The forecast is the one that was stored after the last reading. */
export function view(job: OneJob, said: Map<string, SaidRow>): JobView {
  const rooms = job.rooms.map((r): RoomView => {
    const spots = r.spots.map((s): SpotView => { const q = said.get(s.row.id), state = s.row.gone ? "gone" : !s.last ? "new" : atGoal(s) ? "ok" : q?.stalled ? "stalled" : "wet"; return { ...s, said: state === "wet" || state === "stalled" ? q : undefined, state, why: state === "stalled" ? whyStalled(s) : "" }; });
    const live = spots.filter(counts), wet = live.filter(s => s.state === "wet" || s.state === "stalled"), slow = [...wet].sort((a, b) => (b.said?.mid ?? "9").localeCompare(a.said?.mid ?? "9"))[0], state: State = r.row.dry_at ? "dry" : !live.length || live.some(s => s.state === "new") ? "new" : wet.some(s => s.state === "stalled") ? "stalled" : wet.length ? "drying" : "ready", known = wet.filter(s => s.said);
    // the room waits for its slowest spot
    return { ...r, spots, state, slow, expect: known.length ? { mid: latest(known.map(s => s.said!.mid)), low: latest(known.map(s => s.said!.low)), high: latest(known.map(s => s.said!.high)), doubt: [...known].sort((a, b) => b.said!.never - a.said!.never).find(s => s.said!.never > DOUBT)?.row.label ?? null } : null, asks: r.row.dry_at ? [] : wet.filter(s => s.said?.ask === 1).map(s => s.row.label), running: r.machines.filter(m => !m.out_at).length, read: live.map(s => s.last?.at ?? "").sort()[0] || null };
  }), left = rooms.filter(r => r.state !== "dry"), ex = left.flatMap(r => r.expect ?? []), order: State[] = ["stalled", "new", "ready", "drying"];
  return { row: job.row, rooms, expect: ex.length ? { mid: latest(ex.map(e => e.mid)), low: latest(ex.map(e => e.low)), high: latest(ex.map(e => e.high)), doubt: ex.find(e => e.doubt)?.doubt ?? null } : null, state: !rooms.length ? "new" : left.length ? order.find(o => left.some(r => r.state === o)) ?? "new" : "dry" };
}
/** The latest word on each spot. */
export function lastSaid(ws: string, job?: string, until = "9999"): Map<string, SaidRow> { const rows = db().prepare(`select q.* from said q join spot s on s.id = q.spot_id join room r on r.id = s.room_id join job j on j.id = r.job_id where q.workspace_id = ? and q.on_day <= ? ${job ? "and j.id = ?" : "and j.closed = 0"} order by q.on_day`).all(...(job ? [ws, until, job] : [ws, until])) as SaidRow[]; return new Map(rows.map(r => [r.spot_id, r])); }

/** Likely readings on the days ahead, for the drawing and the curve. */
export interface Ahead { day: string; mid: number; low: number; high: number }
export function ahead(ws: { id: string }, job: OneJob, zone: string, days: string[]): Map<string, Ahead[]> {
  const all = taught(ws.id), out = new Map<string, Ahead[]>(); for (const s of job.rooms.flatMap(r => r.spots)) { if (!s.last || s.row.gone || atGoal(s)) continue; const f = forecast(engineSpot(s, undefined, job.row.id), priorAt(all, job, s, "9999").prior), t0 = Date.parse(s.readings[0].at), hour = local(s.last.at, zone).slice(11); out.set(s.row.id, days.filter(d => d > local(s.last!.at, zone).slice(0, 10)).map(day => ({ day, ...f.at(ran(t0, Date.parse(utc(`${day}T${hour}`, zone)), s.off)) }))); }
  return out;
}

/** Finished spots that a firm needs before its page says how often the range held. */
export const ENOUGH = 20;
export interface Score { n: number; ours: number; ourN: number; drop: number | null; dropN: number; usual: number | null; usualN: number; held: number; rows: { spot: OneSpot; room: OneRoom; job: OneJob; said: SaidRow; dry: string; off: number | null }[] }
/** Forecasts after each spot's third reading, against the time it read dry. */
export function score(jobs: OneJob[], said: SaidRow[], later: boolean): Score | null {
  const first = new Map<string, SaidRow>(); for (const q of said) if (!!q.later === later && q.n >= 3 && (!first.has(q.spot_id) || first.get(q.spot_id)!.on_day > q.on_day)) first.set(q.spot_id, q);
  const rows = jobs.flatMap(job => job.rooms.flatMap(room => room.spots.flatMap(spot => { const q = first.get(spot.row.id); if (!q || spot.row.took === null || spot.row.gone) return []; const dry = iso(spot.readings[0].at, spot.row.took, spot.off)!; return [{ spot, room, job, said: q, dry, off: apart(q.mid, dry) }]; }))); if (!rows.length) return null;
  const mean = (l: number[]) => (l.length ? l.reduce((a, b) => a + b, 0) / l.length : null), on = (k: "mid" | "drop_" | "usual") => rows.flatMap(r => apart(r.said[k], r.dry) ?? []), o = on("mid"), d = on("drop_"), u = on("usual");
  return { n: rows.length, ours: mean(o) ?? 0, ourN: o.length, drop: mean(d), dropN: d.length, usual: mean(u), usualN: u.length, held: rows.filter(r => (r.said.low === null ? false : r.said.low <= r.dry) && (r.said.high === null || r.dry <= r.said.high)).length, rows };
}
/** Days between two moments. */
const apart = (a: string | null, b: string) => (a === null ? null : Math.abs(Date.parse(a) - Date.parse(b)) / HOUR / 24);

/** How long each material takes this firm. */
export interface Pace { material: string; n: number; done: number; mean: number | null; least: number | null; most: number | null }
export function paces(ws: string): Pace[] { const by = new Map<string, Rate[]>(); for (const r of taught(ws)) by.set(r.material, [...(by.get(r.material) ?? []), r]); return [...by].map(([material, l]) => { const t = l.flatMap(r => (r.took === null ? [] : [r.took / 24])).sort((a, b) => a - b); return { material, n: l.length, done: t.length, mean: t.length ? t.reduce((a, b) => a + b, 0) / t.length : null, least: t[Math.floor(t.length * 0.1)] ?? null, most: t[Math.ceil(t.length * 0.9) - 1] ?? null }; }).sort((a, b) => b.n - a.n); }
export const FAR_DAYS = FAR / 24;
export const allSaid = (data: Scoped) => data.list<SaidRow>("said", { order: "on_day", ...every });
