import { api } from "@/server/api";
import { db } from "@/server/db";
import { Oops } from "@/server/errors";
import { local, nowIso } from "@/product/clock";
import { assertPart } from "@/product/kept";
import { again } from "@/product/readings";
import { firmOf, goalOf, recheck, roomIn, SpotChange, type SpotRow } from "@/product/store";
export const PATCH = api(async ({ ws, params, body }) => {
  const old = ws.data.get<SpotRow>("spot", params.id, "That spot"), { gone, ...v } = await body(SpotChange), r = roomIn(ws.data, old.room_id), subject = `${r.row.name}, ${old.label}`;
  if (gone !== undefined) { const spot = ws.data.update<SpotRow>("spot", old.id, gone ? { gone, gone_by: ws.userName, gone_at: nowIso() } : { gone: null, gone_by: null, gone_at: null }); if (!gone) recheck(ws, [old.room_id]); ws.record(gone ? "spot.gone" : "spot.back", subject, undefined, gone || undefined); return { spot }; }
  const dry = v.dry ?? old.dry, goal = v.goal ?? ("goal" in v ? goalOf(firmOf(ws.data), v.material ?? old.material, dry) : old.goal); if (goal === null) throw new Oops(400, "Write the goal for this spot."); if (goal < dry) throw new Oops(400, "The goal can't be lower than the dry standard.");
  const spot = db().transaction(() => { const s = ws.data.update<SpotRow>("spot", old.id, { ...v, dry, goal }); if (s.goal !== old.goal || s.dry !== old.dry || s.material !== old.material) { const last = r.spots.find(x => x.row.id === old.id)!.last; if (last) again(ws, r.row.job_id, s.id, [local(last.at, firmOf(ws.data).timezone).slice(0, 10)]); recheck(ws, [old.room_id]); } return s; })();
  if (Object.keys(v).some(k => k !== "x" && k !== "y")) ws.record("spot.changed", subject, Object.fromEntries(Object.keys(v).map(k => [k, old[k as keyof SpotRow]])), Object.fromEntries(Object.keys(v).map(k => [k, spot[k as keyof SpotRow]]))); return { spot };
});
export const DELETE = api(({ ws, params }) => { const old = ws.data.get<SpotRow>("spot", params.id, "That spot"), n = (db().prepare("select count(*) n from reading where spot_id = ?").get(old.id) as { n: number }).n; if (n) throw new Oops(409, "This spot has readings, so it stays in the log. Say that it is no longer measured instead."); assertPart(ws, old); ws.data.remove("spot", old.id); ws.record("spot.deleted", old.label); });
