import { api } from "@/server/api";
import { db } from "@/server/db";
import { Oops } from "@/server/errors";
import { nowIso } from "@/product/clock";
import { assertPart } from "@/product/kept";
import { checkTime, type JobRow, MachineChange, type MachineRow, type RoomRow } from "@/product/store";
import { MACHINES } from "@/product/words";
export const PATCH = api(async ({ ws, params, body }) => {
  const m = ws.data.get<MachineRow>("machine", params.id, "That machine"), v = await body(MachineChange), room = ws.data.get<RoomRow>("room", m.room_id), job = ws.data.get<JobRow>("job", room.job_id), subject = `${room.name}, ${MACHINES[m.kind]}${m.label ? ` ${m.label}` : ""}`;
  if (v.do === "change") { if (v.in_at) { checkTime(v.in_at, job); if (m.out_at && v.in_at > m.out_at) throw new Oops(400, "It left before that."); } const { do: _, ...c } = v, machine = ws.data.update<MachineRow>("machine", m.id, c); ws.record("machine.changed", subject, { label: m.label, in_at: m.in_at }, { label: machine.label, in_at: machine.in_at }); return { machine }; }
  if (v.do === "back") { if (!m.out_at) throw new Oops(409, "This machine is still in the room."); if (job.closed) throw new Oops(409, "This job is closed. Open it again first."); const machine = ws.data.update<MachineRow>("machine", m.id, { out_at: null, out_why: null, out_note: "", out_by: null }); ws.record("machine.back", subject, { out_at: m.out_at, out_why: m.out_why, out_by: m.out_by, ...(m.out_note && { note: m.out_note }) }); return { machine }; }
  if (m.out_at) throw new Oops(409, "This machine has left the room already.");
  if (v.do === "move") { const to = ws.data.get<RoomRow>("room", v.room_id, "That room"); if (to.id === room.id) throw new Oops(400, "It is in that room already."); const at = nowIso(); return db().transaction(() => { ws.data.update("machine", m.id, { out_at: at, out_why: "moved", out_note: `To ${to.name}`, out_by: ws.userName }); const machine = ws.data.insert<MachineRow>("machine", { room_id: to.id, kind: m.kind, label: m.label, in_at: at, in_by: ws.userName }); ws.record("machine.moved", subject, undefined, `to ${to.name}`); return { machine }; })(); }
  // the one door that a forecast can never open
  if (v.why === "dry" && !room.dry_at) throw new Oops(409, `${room.name} is not signed off as dry. Measure every spot today and sign the room first, or choose another reason.`);
  const at = v.at ?? nowIso(); checkTime(at, job); if (at < m.in_at) throw new Oops(400, "It can't leave before it came."); const machine = ws.data.update<MachineRow>("machine", m.id, { out_at: at, out_why: v.why, out_note: v.note, out_by: ws.userName }); ws.record("machine.out", subject, undefined, { out_why: v.why, ...(v.note && { note: v.note }) }); return { machine };
});
export const DELETE = api(({ ws, params }) => { const m = ws.data.get<MachineRow>("machine", params.id, "That machine"); assertPart(ws, m); ws.data.remove("machine", m.id); ws.record("machine.deleted", `${ws.data.get<RoomRow>("room", m.room_id).name}, ${MACHINES[m.kind]}${m.label ? ` ${m.label}` : ""}`, { in_at: m.in_at, ...(m.out_at && { out_at: m.out_at, out_why: m.out_why, out_by: m.out_by }) }); });
