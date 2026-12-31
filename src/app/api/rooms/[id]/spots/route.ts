import { api } from "@/server/api";
import { addSpot, NewSpot, recheck, type RoomRow } from "@/product/store";
export const POST = api(async ({ ws, params, body }) => { const r = ws.data.get<RoomRow>("room", params.id, "That room"), spot = addSpot(ws, r.id, await body(NewSpot)); recheck(ws, [r.id]); ws.record("spot.added", `${r.name}, ${spot.label}`, undefined, { material: spot.material, dry: spot.dry, goal: spot.goal }); return { spot }; });
