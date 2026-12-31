/** The page for the adjuster: frozen when it is made, read by link, with room for questions. */
import { z } from "zod";
import { grains } from "../engine/dry.ts";
import { db } from "../server/db.ts";
import { Oops } from "../server/errors.ts";
import type { Scoped } from "../server/scoped.ts";
import { addDays, dayTime, local, nowIso, today } from "./clock.ts";
import { hours, total } from "./off.ts";
import { lastSaid, view } from "./outlook.ts";
import { UNTESTED } from "./when.ts";
import { type Actor, every, firmOf, HOUR, type JobRow, jobWith, type MachineRow, type OneRoom, type ReportRow } from "./store.ts";
import type { Kind, Material, Why } from "./words.ts";

export interface ShownRoom { name: string; length: number; width: number; dry: { at: string; by: string; note: string } | null; expect: { mid: string | null; low: string | null; high: string | null; doubt?: string | null } | null; spots: { label: string; material: Material; dry: number; goal: number; gone: string | null; stalled: string; readings: { at: string; v: number; by: string }[] }[]; machines: { kind: Kind; label: string; from: string; to: string | null; why: Why | null; days: number }[]; air: { at: string; temp: number; rh: number; gpp: number }[]; /** missing in reports written before this was recorded */ off?: { from: string; to: string; hours: number; note: string; by: string }[] }
export interface ShownDay { day: string; machines: number; room: string; spot: string; over: number; value: number; goal: number }
export interface Shown { firm: { name: string; address: string; phone: string; email: string }; job: { name: string; address: string; cause: string; wet: string; claim: string; insurer: string; adjuster: string }; made: string; rooms: ShownRoom[]; days: ShownDay[]; machineDays: number; note: string }
export const shownOf = (r: ReportRow) => JSON.parse(r.shown) as Shown;
export const NewReport = z.object({ note: z.string().trim().max(2000, "Use at most 2,000 characters").default("") });

/** Readings side by side: one row for each round through the room. */
export function rounds<T extends { readings: { at: string; v: number }[] }>(spots: T[]): { at: string; v: (number | null)[] }[] {
  const all = spots.flatMap((s, i) => s.readings.map(r => ({ ...r, i }))).sort((a, b) => a.at.localeCompare(b.at)), out: { at: string; v: (number | null)[] }[] = [];
  for (const r of all) { const last = out.at(-1); if (last && last.v[r.i] === null && Date.parse(`${r.at}Z`) - Date.parse(`${last.at}Z`) < 90 * 60_000) last.v[r.i] = r.v; else { const v = spots.map(() => null as number | null); v[r.i] = r.v; out.push({ at: r.at, v }); } } return out;
}
/** Days of 24 hours from set to removal. A day that has begun counts. */
export const machineDays = (m: Pick<MachineRow, "in_at" | "out_at">, now: string) => Math.max(1, Math.ceil((Date.parse(m.out_at ?? now) - Date.parse(m.in_at)) / HOUR / 24 - 1e-6));
/** For each calendar day: how many machines ran, and the wettest spot beside them. */
export function reasons(rooms: OneRoom[], zone: string, now: string): ShownDay[] {
  const D = (x: string) => local(x, zone).slice(0, 10), all = rooms.flatMap(r => r.machines); if (!all.length) return []; const first = all.map(m => D(m.in_at)).sort()[0], end = all.some(m => !m.out_at) ? D(now) : all.map(m => D(m.out_at!)).sort().at(-1)!, out: ShownDay[] = [];
  for (let day = first; day <= end && out.length < 400; day = addDays(day, 1)) {
    const with_ = rooms.map(r => ({ r, n: r.machines.filter(m => D(m.in_at) <= day && (!m.out_at || D(m.out_at) >= day)).length })).filter(x => x.n); if (!with_.length) continue;
    const worst = with_.flatMap(({ r }) => r.spots.flatMap(s => { if (s.row.gone && D(s.row.gone_at!) < day) return []; const seen = s.readings.filter(q => D(q.at) <= day), q = seen.filter(q => D(q.at) === day)[0] ?? seen.at(-1); return q ? [{ room: r.row.name, spot: s.row.label, value: q.value, goal: s.row.goal, over: q.value - s.row.goal, share: (q.value - s.row.goal) / Math.max(0.5, s.row.goal) }] : []; })).sort((a, b) => b.share - a.share)[0];
    out.push({ day, machines: with_.reduce((a, x) => a + x.n, 0), room: worst?.room ?? "", spot: worst?.spot ?? "", over: Math.max(0, worst?.over ?? 0), value: worst?.value ?? 0, goal: worst?.goal ?? 0 });
  }
  return out;
}
export function makeReport(ws: Actor & { name: string }, id: string, given: z.infer<typeof NewReport>): ReportRow {
  const f = firmOf(ws.data), zone = f.timezone, now = nowIso(), full = jobWith(ws.data, id), job = { ...full, rooms: full.rooms.map(r => ({ ...r, row: r.row.dry_at && r.row.dry_at > now ? { ...r.row, dry_at: null } : r.row, air: r.air.filter(a => a.at <= now), offs: r.offs.filter(o => o.to_at <= now), spots: r.spots.map(s => { const readings = s.readings.filter(q => q.at <= now); return { ...s, readings, last: readings.at(-1) }; }) })) }; if (!job.rooms.some(r => r.spots.some(s => s.last))) throw new Oops(400, "Take the first readings before you write a report.");
  const v = view(job, lastSaid(ws.id, id, today(zone))), L = (x: string) => local(x, zone), rooms = v.rooms.map((r): ShownRoom => ({ name: r.row.name, length: r.row.length, width: r.row.width, dry: r.row.dry_at ? { at: L(r.row.dry_at), by: r.row.dry_by!, note: r.row.dry_note } : null, expect: r.expect && { mid: r.expect.mid && L(r.expect.mid), low: r.expect.low && L(r.expect.low), high: r.expect.high && L(r.expect.high), doubt: r.expect.doubt }, spots: r.spots.map(s => ({ label: s.row.label, material: s.row.material, dry: s.row.dry, goal: s.row.goal, gone: s.row.gone && `${s.row.gone}, ${L(s.row.gone_at!)}`, stalled: s.why, readings: s.readings.map(q => ({ at: L(q.at), v: q.value, by: q.by_name })) })), machines: r.machines.map(m => ({ kind: m.kind, label: m.label, from: L(m.in_at), to: m.out_at && L(m.out_at), why: m.out_why, days: machineDays(m, now) })), air: r.air.map(a => ({ at: L(a.at), temp: a.temp, rh: a.rh, gpp: Math.round(grains(a.temp, a.rh)) })), off: r.offs.map(o => ({ from: L(o.from_at), to: L(o.to_at), hours: total([o]), note: o.note, by: o.by_name })) }));
  const shown: Shown = { firm: { name: ws.name, address: f.address, phone: f.phone, email: f.email }, job: { name: job.row.name, address: job.row.address, cause: job.row.cause, wet: job.row.wet_on, claim: job.row.claim, insurer: job.row.insurer, adjuster: job.row.adjuster }, made: L(now), rooms, days: reasons(job.rooms, zone, now), machineDays: rooms.reduce((a, r) => a + r.machines.reduce((b, m) => b + m.days, 0), 0), note: given.note };
  return db().transaction(() => {
    db().prepare("update report set state = 'replaced' where workspace_id = ? and job_id = ? and state = 'open'").run(ws.id, id); const number = ((db().prepare("select max(number) n from report where workspace_id = ?").get(ws.id) as { n: number | null }).n ?? 0) + 1;
    const n = ws.data.insert<ReportRow>("report", { job_id: id, number, shown, made_by: ws.userName, created_at: now }); ws.record("report.made", `${job.row.name}, report ${number}`); return n;
  })();
}
export const reportsOf = (data: Scoped, job?: string) => data.list<ReportRow>("report", { where: job ? { job_id: job } : {}, order: "number", desc: true, ...every });
export const Ask = z.object({ name: z.string().trim().min(1, "Write your name").max(100), text: z.string().trim().min(1, "Write your question").max(2000, "Use at most 2,000 characters") });
export function ask(workspace: string, r: ReportRow, q: z.infer<typeof Ask>) {
  if (r.state !== "open") throw new Oops(409, "This report is no longer open. Ask the company for the newest link."); const n = (db().prepare("select count(*) n from question where report_id = ? and workspace_id = ?").get(r.id, workspace) as { n: number }).n; if (n >= 30) throw new Oops(409, "This report has many questions already. Please call the company.");
  db().prepare("insert into question (id, workspace_id, report_id, name, text, created_at) values (?, ?, ?, ?, ?, ?)").run(crypto.randomUUID(), workspace, r.id, q.name, q.text, nowIso());
}
export const STATEMENT = `This page shows meter readings and machines. Expected days are forecasts from the readings, never a clearance: a room is dry only when a person has measured every spot at or under its goal and signed for it. ${UNTESTED} Nothing here says that a building is free of mold or safe to close up.`;
/** "Tue, Jan 5, 9:00 PM to Wed, Jan 6, 7:00 AM: 10 hours, power cut. Marked by Cody Marsh." */
export const offLine = (o: NonNullable<ShownRoom["off"]>[number]) => `${dayTime(o.from)} to ${dayTime(o.to)}: ${hours(o.hours)}${o.note ? `, ${o.note}` : ""}. Marked by ${o.by}. Not counted as drying time.`;
export const daysRule = "Machine days are days of 24 hours from set to removal. A day that has begun counts. Hours with the machines off are listed under the room and are not taken out of the machine days.";
