/** The rooms day by day: readings up to now, forecasts after. For the drawing with the slider. */
import type { Scoped } from "../server/scoped.ts";
import { addDays, day, local, utc } from "./clock.ts";
import { ahead, type RoomView, type JobView } from "./outlook.ts";
import type { OneJob } from "./store.ts";
import { between, FAR_AHEAD, visit } from "./when.ts";
export interface PlanSpot { id: string; label: string; material: string; x: number; y: number; goal: number; top: number; vals: (number | null)[]; state: string }
export interface PlanRoom { id: string; name: string; length: number; width: number; signed: number | null; fans: number[]; spots: PlanSpot[] }
export interface Plan { days: string[]; now: number; rooms: PlanRoom[] }
export function planOf(ws: { id: string; data: Scoped }, job: OneJob, v: JobView, zone: string, now: string): Plan {
  const D = (x: string) => local(x, zone).slice(0, 10), first = [job.row.wet_on, ...v.rooms.flatMap(r => r.spots.flatMap(s => s.readings[0] ? [D(s.readings[0].at)] : []))].sort().at(job.row.imported ? -1 : 0)!, reads = v.rooms.flatMap(r => r.spots.flatMap(s => (s.last ? [D(s.last.at)] : []))).sort(), open = !job.row.closed && v.rooms.some(r => r.expect), start = [first, addDays(now, -45)].sort()[1], end0 = open ? (v.expect?.high ? visit(v.expect.high, zone) : addDays(now, 10)) : reads.at(-1) ?? now, last = open ? addDays(now, Math.max(2, Math.min(FAR_AHEAD, between(now, end0)))) : [end0, start].sort()[1], from = open ? start : [first, addDays(last, -45)].sort()[1], days: string[] = []; for (let d = from; d <= last && days.length < 70; d = addDays(d, 1)) days.push(d); if (days.length === 1) days.push(addDays(last, 1));
  const later = days.filter(d => d > now), next = open ? ahead(ws, job, zone, days) : new Map(), at = (r: RoomView["spots"][number], d: string) => { const end = Date.parse(utc(`${addDays(d, 1)}T00:00`, zone)), l = r.readings, i = l.findLastIndex(q => Date.parse(q.at) < end); return i < 0 ? null : l[i].value; };
  return { days, now: Math.max(0, days.findLastIndex(d => d <= now)), rooms: v.rooms.map(r => ({ id: r.row.id, name: r.row.name, length: r.row.length, width: r.row.width, signed: r.row.dry_at ? Math.max(0, days.indexOf(D(r.row.dry_at))) : null, fans: days.map(d => r.machines.filter(m => D(m.in_at) <= d && (!m.out_at || D(m.out_at) > d)).length), spots: r.spots.filter(s => !s.row.gone).map(s => { const f = new Map<string, number>((next.get(s.row.id) ?? []).map((a: { day: string; mid: number }) => [a.day, a.mid])), lastDay = s.last ? D(s.last.at) : ""; return { id: s.row.id, label: s.row.label, material: s.row.material, x: s.row.x, y: s.row.y, goal: s.row.goal, top: Math.max(s.row.goal + 0.01, ...s.readings.map(q => q.value)), state: s.state, vals: days.map(d => (d > lastDay && f.has(d) ? Math.round(f.get(d)! * 10) / 10 : at(s, d))) }; }) })) };
}
export const dayLabel = day;
