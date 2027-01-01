import { z } from "zod";
import type { Reading, Spot } from "../engine/dry.ts";
import { db } from "../server/db.ts";
import { Oops } from "../server/errors.ts";
import { standing, usage } from "../server/plans.ts";
import type { Scoped } from "../server/scoped.ts";
import { local, nowIso, today, ZONES } from "./clock.ts";
import { ran, type Span, spans } from "./off.ts";
import { type Kind, MACHINES, type Material, MATERIALS, WHY, type Why, WOOD } from "./words.ts";
import { isWood, show, unit } from "./show.ts";
export { isWood, show, unit };

export type Actor = { id: string; userName: string; data: Scoped; record: (action: string, subject?: string | null, before?: unknown, after?: unknown) => void };
export type FirmRow = { id: string; timezone: string; address: string; phone: string; email: string; wood: number | null; other: number | null };
export type JobRow = { id: string; name: string; address: string; cause: string; wet_on: string; claim: string; insurer: string; adjuster: string; adjuster_email: string; note: string; closed: number; imported: number; finished_at: string | null; created_at: string };
export type RoomRow = { id: string; job_id: string; seq: number; name: string; length: number; width: number; dry_at: string | null; dry_by: string | null; dry_note: string; finished_at: string | null };
export type SpotRow = { id: string; room_id: string; seq: number; label: string; material: Material; dry: number; goal: number; x: number; y: number; gone: string | null; gone_by: string | null; gone_at: string | null; rate_x: number | null; rate_v: number | null; took: number | null; last_at: string | null; finished_at: string | null };
export type ReadingRow = { id: string; spot_id: string; at: string; value: number; by_name: string; key: string; finished_at: string | null };
export type AirRow = { id: string; room_id: string; at: string; temp: number; rh: number; by_name: string; key: string; finished_at: string | null };
export type MachineRow = { id: string; room_id: string; kind: Kind; label: string; in_at: string; in_by: string; out_at: string | null; out_why: Why | null; out_note: string; out_by: string | null; finished_at: string | null };
export type SaidRow = { id: string; spot_id: string; on_day: string; at: string; n: number; mid: string | null; low: string | null; high: string | null; stalled: number; drop_: string | null; usual: string | null; later: number; never: number; ask: number };
export type OffRow = { id: string; room_id: string; from_at: string; to_at: string; note: string; by_name: string; finished_at: string | null };
export type ReportRow = { id: string; job_id: string; number: number; state: "open" | "replaced" | "withdrawn"; shown: string; made_by: string; sent_to: string | null; sent_at: string | null; created_at: string };
export type QuestionRow = { id: string; report_id: string; name: string; text: string; reply: string | null; reply_by: string | null; reply_at: string | null; created_at: string };

export const every = { limit: 200_000 };
export const firmOf = (data: Scoped): FirmRow => data.list<FirmRow>("firm")[0] ?? data.insert<FirmRow>("firm", {});
export const HOUR = 3600_000;
/** The goal the firm's own rule gives, or null while it has not said how close counts as dry. */
export const goalOf = (f: FirmRow, m: Material, dry: number) => { const t = isWood(m) ? f.wood : f.other; return t === null ? null : Math.round((dry + t) * 100) / 100; };

export interface OneSpot { row: SpotRow; readings: ReadingRow[]; last: ReadingRow | undefined; /** when the machines of its room were off */ off: Span[] }
export interface OneRoom { row: RoomRow; spots: OneSpot[]; machines: MachineRow[]; air: AirRow[]; offs: OffRow[] }
export interface OneJob { row: JobRow; rooms: OneRoom[] }
/** The spot as the engine sees it, up to a moment. Hours without machines are not drying hours. */
export function engineSpot(s: OneSpot, until?: string, job?: string): Spot { const rs = until ? s.readings.filter(r => r.at <= until) : s.readings, t0 = Date.parse(rs[0]?.at ?? "2000-01-01T00:00:00Z"); return { material: s.row.material, goal: s.row.goal, dry: Math.min(s.row.dry, s.row.goal), job, readings: rs.map((r): Reading => ({ h: ran(t0, Date.parse(r.at), s.off), v: r.value })) }; }
export const atGoal = (s: OneSpot) => !!s.last && s.last.value <= s.row.goal;
export const counts = (s: OneSpot) => !s.row.gone;

const group = <T,>(l: T[], k: (x: T) => string) => { const m = new Map<string, T[]>(); for (const x of l) { const a = m.get(k(x)); if (a) a.push(x); else m.set(k(x), [x]); } return m; };
/** Jobs with everything in them, read once for a page or a change. */
export function open(data: Scoped, pick: { id?: string; closed?: number } = {}): OneJob[] {
  const where: Record<string, string | number> = {}; if (pick.id) where.id = pick.id; if (pick.closed !== undefined) where.closed = pick.closed;
  const jobs = data.list<JobRow>("job", { where, order: "wet_on", desc: true, ...every }), one = pick.id !== undefined, rooms = one ? jobs.flatMap(j => data.list<RoomRow>("room", { where: { job_id: j.id }, order: "seq", ...every })) : data.list<RoomRow>("room", { order: "seq", ...every }), want = new Set(jobs.map(j => j.id)), mine = rooms.filter(r => want.has(r.job_id)), few = mine.length < 60;
  // Of two readings for the same minute, the one that was added last is the last one.
  const of = <T,>(table: string, key: string, ids: string[], order: string) => { const how = { order, added: order === "at", ...every }; return few ? ids.flatMap(id => data.list<T>(table, { where: { [key]: id }, ...how })) : data.list<T>(table, how); };
  const ids = mine.map(r => r.id), spots = group(of<SpotRow>("spot", "room_id", ids, "seq"), s => s.room_id), sids = ids.flatMap(i => (spots.get(i) ?? []).map(s => s.id)), readings = group(of<ReadingRow>("reading", "spot_id", sids, "at"), r => r.spot_id), machines = group(of<MachineRow>("machine", "room_id", ids, "in_at"), m => m.room_id), air = group(of<AirRow>("air", "room_id", ids, "at"), a => a.room_id), offs = group(of<OffRow>("off_time", "room_id", ids, "from_at"), o => o.room_id), by = group(mine, r => r.job_id);
  return jobs.map(row => ({ row, rooms: (by.get(row.id) ?? []).map(r => ({ row: r, machines: machines.get(r.id) ?? [], air: air.get(r.id) ?? [], offs: offs.get(r.id) ?? [], spots: (off => (spots.get(r.id) ?? []).map(s => { const l = readings.get(s.id) ?? []; return { row: s, readings: l, last: l.at(-1), off }; }))(spans(offs.get(r.id) ?? [])) })) }));
}
export const jobWith = (data: Scoped, id: string): OneJob => { data.get("job", id, "That job"); return open(data, { id })[0]; };
export const roomIn = (data: Scoped, id: string): OneRoom => { const r = data.get<RoomRow>("room", id, "That room"); return jobWith(data, r.job_id).rooms.find(x => x.row.id === id)!; };

const text = (max: number) => z.string().trim().max(max, `Use at most ${max} characters`);
const name = (what: string, max = 120) => text(max).min(1, `Write ${what}`);
const num = (lo: number, hi: number, what = "Write a number") => z.union([z.number(), z.string().trim().min(1, what).transform(s => Number(s.replace(/[%,\s]/g, "")))], { error: what }).pipe(z.number({ error: what }).min(lo, `Use ${lo} or more`).max(hi, `Use at most ${hi.toLocaleString("en-US")}`));
const maybe = <T extends z.ZodType>(n: T) => z.union([z.literal("").transform(() => null), z.null(), n]);
const mail = z.union([z.literal(""), z.email("Write a full email address").max(200)]);
const Day = z.iso.date("Write a real date"), Moment = z.iso.datetime({ error: "Write a real time" }).transform(s => new Date(s).toISOString());
const material = z.enum(Object.keys(MATERIALS) as [Material, ...Material[]], { error: "Choose a material" });
export const FirmChange = z.object({ timezone: z.enum(ZONES.map(z => z[0]) as [string, ...string[]]), address: text(300), phone: text(60), email: mail, wood: maybe(num(0, 20)), other: maybe(num(0, 200)) }).partial();
const Job_ = z.object({ name: name("the customer or the building"), address: text(300), cause: text(200), wet_on: Day, claim: text(80), insurer: text(120), adjuster: text(120), adjuster_email: mail, note: text(2000), closed: z.boolean().transform(Number) });
export const JobChange = Job_.partial(), NewJob = Job_.omit({ closed: true }).partial().required({ name: true, wet_on: true });
const Room_ = z.object({ name: name("the room's name", 80), length: num(2, 500, "How long is it, in feet?"), width: num(2, 500, "How wide is it, in feet?") });
export const RoomChange = Room_.partial().extend({ dry: z.boolean().optional(), dry_note: text(1000).optional() }), NewRoom = Room_.partial().required({ name: true });
const Spot_ = z.object({ label: name("where the spot is", 80), material, dry: num(0, 1000, "Write the dry standard"), goal: maybe(num(0, 1000)), x: z.number().min(0).max(1), y: z.number().min(0).max(1) });
export const NewSpot = Spot_.partial().required({ label: true, material: true, dry: true }), SpotChange = Spot_.partial().extend({ gone: text(200).nullable().optional() });
export const ReadingsIn = z.object({
  save: z.array(z.object({ key: z.string().min(6).max(64), spot_id: z.string().max(64), at: Moment, value: num(0, 1000, "Write the reading") })).max(500).default([]),
  air: z.array(z.object({ key: z.string().min(6).max(64), room_id: z.string().max(64), at: Moment, temp: num(20, 160), rh: num(1, 100) })).max(100).default([]),
});
export const ReadingChange = z.object({ value: num(0, 1000, "Write the reading"), at: Moment }).partial();
export const NewMachine = z.object({ kind: z.enum(Object.keys(MACHINES) as [Kind, ...Kind[]], { error: "Choose a machine" }), label: text(60).default(""), count: z.coerce.number().int().min(1, "Use 1 or more").max(40, "Add at most 40 at a time").default(1), in_at: Moment.optional() });
export const MachineChange = z.discriminatedUnion("do", [z.object({ do: z.literal("out"), why: z.enum(Object.keys(WHY) as [Why, ...Why[]], { error: "Say why it leaves" }), note: text(300).default(""), at: Moment.optional() }), z.object({ do: z.literal("move"), room_id: z.string().max(64) }), z.object({ do: z.literal("back") }), z.object({ do: z.literal("change"), label: text(60), in_at: Moment.optional() })]);

const Off_ = z.object({ from_at: Moment, to_at: Moment, note: text(200) });
/** Hours without machines, or the answer that they ran. `all` marks every room of the job, as after a power cut. */
export const NewOff = z.discriminatedUnion("do", [z.object({ do: z.literal("ran") }), Off_.extend({ do: z.literal("off"), note: text(200).default(""), all: z.boolean().default(false) })]), OffChange = Off_.partial();

/** Refuses when the plan has no room for this many new jobs. */
export function roomFor(ws: { id: string }, adding = 1) {
  const u = usage(ws.id).find(x => x.name === "jobs")!; if (u.used + adding > u.max) throw new Oops(402, `The ${standing(ws.id).plan.name} plan has room for ${u.max.toLocaleString("en-US")} new jobs in 30 days, and ${u.used.toLocaleString("en-US")} are used. Choose a bigger plan, or wait until an older one drops out. Old jobs that are finished are free.`, "plan_limit");
}
export const next = (table: "room" | "spot", key: "job_id" | "room_id", id: string) => ((db().prepare(`select max(seq) n from ${table} where ${key} = ?`).get(id) as { n: number | null }).n ?? 0) + 1;
/** Where new spots go when nobody points: spread over the room, never on top of each other. */
export const PLACES: [number, number][] = [[0.24, 0.28], [0.74, 0.3], [0.5, 0.68], [0.18, 0.74], [0.82, 0.72], [0.5, 0.22], [0.36, 0.5], [0.66, 0.52]];
export function addSpot(ws: Actor, room: string, v: z.infer<typeof NewSpot>): SpotRow {
  const f = firmOf(ws.data), goal = v.goal ?? goalOf(f, v.material, v.dry); if (goal === null) throw new Oops(400, "Write the goal for this spot, or say once how close to the dry standard counts as dry, under How we work."); if (goal < v.dry) throw new Oops(400, "The goal can't be lower than the dry standard.");
  const seq = next("spot", "room_id", room), [x, y] = PLACES[(seq - 1) % PLACES.length]; return ws.data.insert<SpotRow>("spot", { room_id: room, seq, label: v.label, material: v.material, dry: v.dry, goal, x: v.x ?? x, y: v.y ?? y });
}
/** Why a room can't be signed off as dry now. Empty when it can. */
export function missing(r: OneRoom, zone: string): string[] {
  const now = today(zone), live = r.spots.filter(counts); if (!live.length) return ["This room has no spots. Mark at least one and measure it."];
  return live.flatMap(s => !s.last ? [`${s.row.label} was never measured.`] : s.last.value > s.row.goal ? [`${s.row.label} reads ${show(s.last.value)}, over its goal of ${show(s.row.goal)}.`] : local(s.last.at, zone).slice(0, 10) !== now ? [`${s.row.label} was not measured today.`] : []);
}
/** What the history keeps of a sign-off that is taken back. */
export const signature = (r: RoomRow) => ({ dry_by: r.dry_by, dry_at: r.dry_at, ...(r.dry_note && { dry_note: r.dry_note }) });
/** A signed room with a reading over the goal is not dry. Its sign-off is taken back, and the history says so. */
export function recheck(ws: Actor, ids: Iterable<string>) {
  for (const id of new Set(ids)) { const r = roomIn(ws.data, id); if (!r.row.dry_at) continue; const wet = r.spots.filter(s => counts(s) && !atGoal(s)); if (!wet.length) continue; ws.data.update("room", id, { dry_at: null, dry_by: null, dry_note: "" }); ws.record("room.reopened", r.row.name, signature(r.row), `${wet[0].row.label} is over its goal`); }
}
export function checkTime(at: string, job: JobRow) { if (Date.parse(at) > Date.parse(nowIso()) + 15 * 60_000) throw new Oops(400, "That time has not come yet."); if (at.slice(0, 10) < job.wet_on && Date.parse(at) < Date.parse(`${job.wet_on}T00:00:00Z`) - 24 * HOUR) throw new Oops(400, "That is before the water came."); }
