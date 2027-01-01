import { api } from "@/server/api";
import { assertPart } from "@/product/kept";
import type { AirRow, RoomRow } from "@/product/store";
export const DELETE = api(({ ws, params }) => { const a = ws.data.get<AirRow>("air", params.id, "That air reading"); assertPart(ws, a); ws.data.remove("air", a.id); ws.record("air.deleted", ws.data.get<RoomRow>("room", a.room_id).name, undefined, `${a.temp} °F, ${a.rh}%`); });
