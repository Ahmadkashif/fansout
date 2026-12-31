import { api } from "@/server/api";
import { type JobRow, NewRoom, next, type RoomRow } from "@/product/store";
export const POST = api(async ({ ws, params, body }) => { const j = ws.data.get<JobRow>("job", params.id, "That job"), room = ws.data.insert<RoomRow>("room", { ...(await body(NewRoom)), job_id: j.id, seq: next("room", "job_id", j.id) }); ws.record("room.added", `${j.name}, ${room.name}`); return { room }; });
