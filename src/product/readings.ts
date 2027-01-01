/** Readings come in from phones, sometimes hours late and twice. Each is kept once. */
import type { z } from "zod";
import { db } from "../server/db.ts";
import { Oops } from "../server/errors.ts";
import { local, nowIso, today } from "./clock.ts";
import { keep, lastSaid, rethink, view } from "./outlook.ts";
import { spotSays } from "./when.ts";
import { type Actor, checkTime, firmOf, jobWith, type NewOff, type OffChange, type OffRow, type OneJob, type ReadingRow, type ReadingsIn, recheck, show } from "./store.ts";

export function saveReadings(ws: Actor, job: string, v: z.infer<typeof ReadingsIn>) {
  const j = jobWith(ws.data, job), zone = firmOf(ws.data).timezone, spots = new Map(j.rooms.flatMap(r => r.spots.map(s => [s.row.id, { s, room: r.row }]))), rooms = new Map(j.rooms.map(r => [r.row.id, r.row])), touched = new Map<string, Set<string>>(), wet: string[] = [], done: string[] = [];
  return db().transaction(() => {
    const has = db().prepare("select 1 from reading where workspace_id = ? and key = ?"), hasAir = db().prepare("select 1 from air where workspace_id = ? and key = ?"); let n = 0, a = 0;
    for (const r of v.save) { const at = spots.get(r.spot_id); if (!at) throw new Oops(404, "One of these spots is no longer on this job. Load the page again."); if (has.get(ws.id, r.key)) continue; checkTime(r.at, j.row); ws.data.insert("reading", { ...r, by_name: ws.userName }); n++; touched.set(r.spot_id, (touched.get(r.spot_id) ?? new Set()).add(local(r.at, zone).slice(0, 10))); wet.push(at.room.id); done.push(`${at.room.name}, ${at.s.row.label}: ${show(r.value)}`); }
    for (const r of v.air) { const room = rooms.get(r.room_id); if (!room) throw new Oops(404, "One of these rooms is no longer on this job. Load the page again."); if (hasAir.get(ws.id, r.key)) continue; checkTime(r.at, j.row); ws.data.insert("air", { ...r, by_name: ws.userName }); a++; }
    if (n) { keep(ws, jobWith(ws.data, job), touched); recheck(ws, wet); ws.record("readings.saved", j.row.name, undefined, done.length > 4 ? `${done.slice(0, 4).join("; ")}, and ${done.length - 4} more` : done.join("; ")); }
    const find = db().prepare("select id from reading where workspace_id = ? and key = ?"); return { saved: n, air: a, ids: Object.fromEntries(v.save.map(r => [r.key, (find.get(ws.id, r.key) as { id: string }).id])) };
  })();
}
/** After one reading or a spot's goal changed: what it teaches, and that day's forecast. */
export function again(ws: Actor, job: string, spot: string, days: string[]) { keep(ws, jobWith(ws.data, job), new Map([[spot, new Set(days)]])); }
export function jobOf(ws: Actor, r: ReadingRow) { const row = db().prepare("select j.id job, r.id room, r.name name, s.label label from spot s join room r on r.id = s.room_id join job j on j.id = r.job_id where s.id = ? and s.workspace_id = ?").get(r.spot_id, ws.id) as { job: string; room: string; name: string; label: string }; return row; }
/** What the round shows for each room after something was saved. */
export function round(ws: Actor, job: string) { const zone = firmOf(ws.data).timezone, now = today(zone); return view(jobWith(ws.data, job), lastSaid(ws.id, job)).rooms.map(r => ({ id: r.row.id, state: r.state, expect: r.expect, asks: r.asks, spots: r.spots.map(s => ({ id: s.row.id, state: s.state, say: spotSays(s, zone, now) })) })); }

function checkOff(j: OneJob, room: string, from: string, to: string, but?: string) {
  if (from >= to) throw new Oops(400, "They went on again after they went off. Check the two times."); if (Date.parse(to) - Date.parse(from) < 60_000) throw new Oops(400, "Write a longer time."); checkTime(from, j.row); if (Date.parse(to) > Date.parse(nowIso()) + 60_000) throw new Oops(400, "That time has not come yet. If they are still off, write the time until now and add the rest later.");
  return j.rooms.find(r => r.row.id === room)!.offs.some(o => o.id !== but && o.from_at < to && o.to_at > from);
}
const DOUBLE = "Part of that time is marked as off already. Change the period that is there.";
/** Marks hours when machines were off, in one room or in all of them, or keeps the answer that they ran. */
export function addOff(ws: Actor, room: string, v: z.infer<typeof NewOff>) {
  const row = ws.data.get<{ id: string; job_id: string; name: string }>("room", room, "That room"), j = jobWith(ws.data, row.job_id); if (j.row.closed) throw new Oops(409, "This job is closed. Open it again first.");
  return db().transaction(() => {
    if (v.do === "ran") { const said = lastSaid(ws.id, j.row.id), mine = j.rooms.find(r => r.row.id === room)!.spots.flatMap(s => { const q = said.get(s.row.id); return q?.ask === 1 ? [{ q, s }] : []; }); for (const { q } of mine) ws.data.update("said", q.id, { ask: 2 }); if (mine.length) ws.record("off.no", row.name, undefined, mine.map(m => m.s.row.label).join(", ")); return { job: j.row.id, offs: [] as OffRow[] }; }
    const { all, do: _, ...c } = v; if (checkOff(j, room, c.from_at, c.to_at)) throw new Oops(409, DOUBLE); const rooms = j.rooms.filter(r => r.row.id === room || (all && !r.row.dry_at && !checkOff(j, r.row.id, c.from_at, c.to_at))).map(r => r.row);
    const offs = rooms.map(r => ws.data.insert<OffRow>("off_time", { ...c, room_id: r.id, by_name: ws.userName })); rethink(ws, jobWith(ws.data, j.row.id), rooms.map(r => r.id)); ws.record("off.added", rooms.map(r => r.name).join(", "), undefined, c); return { job: j.row.id, offs };
  })();
}
const offAt = (ws: Actor, id: string) => { const o = ws.data.get<OffRow>("off_time", id, "That time"), r = ws.data.get<{ job_id: string; name: string }>("room", o.room_id), j = jobWith(ws.data, r.job_id); if (j.row.closed) throw new Oops(409, "This job is closed. Open it again first."); return { o, r, j }; };
export function changeOff(ws: Actor, id: string, v: z.infer<typeof OffChange>) { const { o, r, j } = offAt(ws, id), n = { from_at: o.from_at, to_at: o.to_at, note: o.note, ...v }; if (checkOff(j, o.room_id, n.from_at, n.to_at, id)) throw new Oops(409, DOUBLE); return db().transaction(() => { const off = ws.data.update<OffRow>("off_time", id, n); rethink(ws, jobWith(ws.data, j.row.id), [o.room_id]); ws.record("off.changed", r.name, { from_at: o.from_at, to_at: o.to_at, note: o.note }, n); return off; })(); }
export function dropOff(ws: Actor, id: string) { const { o, r, j } = offAt(ws, id); db().transaction(() => { ws.data.remove("off_time", id); rethink(ws, jobWith(ws.data, j.row.id), [o.room_id]); ws.record("off.deleted", r.name, undefined, { from_at: o.from_at, to_at: o.to_at, ...(o.note && { note: o.note }) }); })(); }
