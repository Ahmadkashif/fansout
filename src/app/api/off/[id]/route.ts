import { api } from "@/server/api";
import { assertPart } from "@/product/kept";
import { changeOff, dropOff } from "@/product/readings";
import { OffChange, type OffRow } from "@/product/store";
export const PATCH = api(async ({ ws, params, body }) => { ws.data.get<OffRow>("off_time", params.id, "That time"); return { off: changeOff(ws, params.id, await body(OffChange)) }; });
export const DELETE = api(({ ws, params }) => { assertPart(ws, ws.data.get<OffRow>("off_time", params.id, "That time")); dropOff(ws, params.id); });
