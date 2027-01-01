import { api } from "@/server/api";
import { Oops } from "@/server/errors";
import { nowIso } from "@/product/clock";
import { assertCanDelete } from "@/product/finished";
import { ROOM } from "@/product/kept";
import { firmOf, type JobRow, missing, RoomChange, roomIn, type RoomRow, signature } from "@/product/store";
export const PATCH = api(async ({ ws, params, body }) => {
  const r = roomIn(ws.data, params.id), old = r.row, { dry, dry_note, ...v } = await body(RoomChange);
  if (dry === true) { if (old.dry_at) throw new Oops(409, `${old.dry_by} signed this room off already.`); const no = missing(r, firmOf(ws.data).timezone); if (no.length) throw new Oops(409, `Not yet. ${no.slice(0, 3).join(" ")}${no.length > 3 ? ` And ${no.length - 3} more.` : ""}`); const room = ws.data.update<RoomRow>("room", old.id, { dry_at: nowIso(), dry_by: ws.userName, dry_note: dry_note ?? "" }); ws.record("room.dry", old.name, undefined, r.spots.filter(s => !s.row.gone).map(s => `${s.row.label} ${s.last!.value}`).join(", ").slice(0, 300)); return { room }; }
  if (dry === false) { if (old.dry_at && ws.data.get<JobRow>("job", old.job_id).closed) throw new Oops(409, "This job is closed. Open it again first."); const room = ws.data.update<RoomRow>("room", old.id, { dry_at: null, dry_by: null, dry_note: "" }); if (old.dry_at) ws.record("room.undone", old.name, signature(old)); return { room }; }
  const room = ws.data.update<RoomRow>("room", old.id, v); ws.record("room.changed", room.name, Object.fromEntries(Object.keys(v).map(k => [k, old[k as keyof RoomRow]])), v); return { room };
});
export const DELETE = api(({ ws, params }) => { const r = ws.data.get<RoomRow>("room", params.id, "That room"); assertCanDelete(ws, r, ROOM); ws.data.remove("room", r.id); ws.record("room.deleted", r.name); });
