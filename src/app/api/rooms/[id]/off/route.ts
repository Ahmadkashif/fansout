import { api } from "@/server/api";
import { addOff, round } from "@/product/readings";
import { NewOff } from "@/product/store";
/** Hours when the machines were off, or the answer that they ran. */
export const POST = api(async ({ ws, params, body }) => { ws.data.get("room", params.id, "That room"); const { job, offs } = addOff(ws, params.id, await body(NewOff)); return { offs, rooms: round(ws, job) }; });
