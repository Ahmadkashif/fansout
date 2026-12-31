import { addDays, today, utc } from "@/product/clock";
import type { QuestionRow, ReadingRow, ReportRow } from "@/product/store";
import { db } from "@/server/db";
import type { Person } from "./helpers";
type R = Record<string, unknown>;
export const ZONE = "America/New_York";
export const ago = (n: number) => addDays(today(ZONE), -n);
/** A time some days back. Never later than now. */
export const when = (days: number) => { const t = utc(`${ago(days)}T07:00`, ZONE), now = new Date(Date.now() - 60_000).toISOString(); return t < now ? t : now; };
let n = 0;
export const read = (p: Person, job: string, spot: string, value: number, days: number, extra: R = {}) => p.ok("PUT", `/api/jobs/${job}/readings`, { save: [{ key: `key-${++n}-x`, spot_id: spot, at: when(days), value }], ...extra });
export const jobOf = async (p: Person, name = "Mill House", back = 4, extra: R = {}): Promise<string> => (await p.ok("POST", "/api/jobs", { name, wet_on: ago(back), ...extra })).job.id;
export const roomOf = async (p: Person, job: string, name = "Kitchen"): Promise<string> => (await p.ok("POST", `/api/jobs/${job}/rooms`, { name, length: 14, width: 12 })).room.id;
export const spotOf = async (p: Person, room: string, label = "Wall", extra: R = {}): Promise<string> => (await p.ok("POST", `/api/rooms/${room}/spots`, { label, material: "drywall", dry: 8, goal: 13, ...extra })).spot.id;
/** One room with two spots, a machine and three days of readings, not dry yet. */
export async function house(p: Person, name = "Mill House") {
  const job = await jobOf(p, name, 3, { claim: "C-1", adjuster: "Noor Haddad", adjuster_email: "noor@example.com" }), room = await roomOf(p, job, `${name} kitchen`), spots = [await spotOf(p, room, "Wall by fridge"), await spotOf(p, room, "Under sink", { material: "subfloor", dry: 9 })];
  const machine = (await p.ok("POST", `/api/rooms/${room}/machines`, { kind: "fan", label: "A-1", in_at: when(3) })).machines[0].id as string;
  for (const [d, a, b] of [[3, 48, 33], [2, 34, 27], [1, 25, 22.5]]) { await read(p, job, spots[0], a, d, { air: [{ key: `air-${++n}-x`, room_id: room, at: when(d), temp: 78, rh: 45 }] }); await read(p, job, spots[1], b, d); }
  return { job, room, spots, machine, reading: (db().prepare("select id from reading where spot_id = ? order by at").get(spots[0]) as ReadingRow).id, air: (db().prepare("select id from air where room_id = ?").get(room) as { id: string }).id };
}
export async function reported(p: Person, name = "Mill House"): Promise<ReportRow> { const h = await house(p, name); return (await p.ok("POST", `/api/jobs/${h.job}/reports`, { note: "SECRET-A" })).report; }
export const link = async (p: Person, id: string): Promise<string> => (await p.ok("POST", "/api/shares", { kind: "report", id, do: "make" })).link.url.split("/s/")[1];
export async function asked(p: Person, name?: string) { const r = await reported(p, name); await p.ok("POST", `/api/shared/${await link(p, r.id)}`, { name: "Noor Haddad", text: "Why?" }); return (db().prepare("select id from question where report_id = ?").get(r.id) as QuestionRow).id; }
