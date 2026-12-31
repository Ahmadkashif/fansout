import { api } from "@/server/api";
import { db } from "@/server/db";
import { Oops } from "@/server/errors";
import { nowIso } from "@/product/clock";
import { checkTime, type JobRow, type MachineRow, NewMachine, type RoomRow } from "@/product/store";
import { MACHINES } from "@/product/words";
export const POST = api(async ({ ws, params, body }) => {
  const r = ws.data.get<RoomRow>("room", params.id, "That room"), v = await body(NewMachine), at = v.in_at ?? nowIso(), job = ws.data.get<JobRow>("job", r.job_id); if (job.closed) throw new Oops(409, "This job is closed. Open it again first."); checkTime(at, job);
  const machines = db().transaction(() => Array.from({ length: v.count }, (_, i) => ws.data.insert<MachineRow>("machine", { room_id: r.id, kind: v.kind, label: v.count > 1 && v.label ? `${v.label} ${i + 1}` : v.label, in_at: at, in_by: ws.userName })))(); ws.record("machine.added", r.name, undefined, `${v.count} × ${MACHINES[v.kind]}`); return { machines };
});
