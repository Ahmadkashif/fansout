import { api } from "@/server/api";
import { round, saveReadings } from "@/product/readings";
import { ReadingsIn } from "@/product/store";
/** Readings from a phone. Sent again after a lost signal, each is still kept once. */
export const PUT = api(async ({ ws, params, body }) => { const v = await body(ReadingsIn); ws.data.get("job", params.id, "That job"); return { ...saveReadings(ws, params.id, v), rooms: round(ws, params.id) }; });
