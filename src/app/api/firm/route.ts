import { api } from "@/server/api";
import { FirmChange, firmOf, type FirmRow } from "@/product/store";
export const GET = api(({ ws }) => ({ firm: firmOf(ws.data) }));
export const PATCH = api(async ({ ws, body }) => { const old = firmOf(ws.data), v = await body(FirmChange), firm = ws.data.update<FirmRow>("firm", old.id, v); ws.record("firm.changed", null, Object.fromEntries(Object.keys(v).map(k => [k, old[k as keyof FirmRow]])), v); return { firm }; }, { owner: true });
