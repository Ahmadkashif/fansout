import { api } from "@/server/api";
import { makeReport, NewReport } from "@/product/report";
export const POST = api(async ({ ws, params, body }) => { ws.data.get("job", params.id, "That job"); return { report: makeReport(ws, params.id, await body(NewReport)) }; });
