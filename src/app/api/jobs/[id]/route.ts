import { api } from "@/server/api";
import { Oops } from "@/server/errors";
import { lastSaid, view } from "@/product/outlook";
import { today } from "@/product/clock";
import { assertCanDelete } from "@/product/finished";
import { JOB } from "@/product/kept";
import { firmOf, JobChange, type JobRow, jobWith } from "@/product/store";
export const GET = api(({ ws, params }) => { const v = view(jobWith(ws.data, params.id), lastSaid(ws.id, params.id)); return { job: v.row, state: v.state, expect: v.expect, rooms: v.rooms.map(r => ({ ...r.row, state: r.state, expect: r.expect, running: r.running, spots: r.spots.map(s => ({ ...s.row, state: s.state, why: s.why, last: s.last ?? null, said: s.said ?? null })), machines: r.machines })) }; });
export const PATCH = api(async ({ ws, params, body }) => {
  const old = ws.data.get<JobRow>("job", params.id, "That job"), v = await body(JobChange); if (v.wet_on && v.wet_on !== old.wet_on && v.wet_on > today(firmOf(ws.data).timezone)) throw new Oops(400, "The water can't come tomorrow. Check the date.");
  if (v.closed && !old.closed) { const j = jobWith(ws.data, old.id), left = j.rooms.flatMap(r => r.machines).filter(m => !m.out_at).length; if (left) throw new Oops(409, `${left} ${left === 1 ? "machine is" : "machines are"} still on this job. Take ${left === 1 ? "it" : "them"} out first.`); }
  const job = ws.data.update<JobRow>("job", old.id, v); if (v.closed !== undefined) ws.record(v.closed ? "job.closed" : "job.opened", job.name); else ws.record("job.changed", job.name, Object.fromEntries(Object.keys(v).map(k => [k, old[k as keyof JobRow]])), v); return { job };
});
export const DELETE = api(({ ws, params }) => { const j = ws.data.get<JobRow>("job", params.id, "That job"); assertCanDelete(ws, j, JOB); ws.data.remove("job", j.id); ws.record("job.deleted", j.name); });
