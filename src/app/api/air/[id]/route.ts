import { api } from "@/server/api";
import type { AirRow, RoomRow } from "@/product/store";
export const DELETE = api(({ ws, params }) => { const a = ws.data.remove<AirRow>("air", params.id, "That air reading"); ws.record("air.deleted", ws.data.get<RoomRow>("room", a.room_id).name, undefined, `${a.temp} °F, ${a.rh}%`); });
