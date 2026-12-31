import { z } from "zod";
import { api, download } from "@/server/api";
import { nowIso } from "@/product/clock";
import { readLog, saveLog, writeLog } from "@/product/log";
import { firmOf } from "@/product/store";
export const POST = api(async ({ ws, body }) => { const { text, save } = await body(z.object({ text: z.string().max(1_500_000, "That list is too long. Split it."), save: z.boolean().default(false) })), f = firmOf(ws.data), got = readLog(text, ws, nowIso(), f); return save && got.rows.length ? { ...got, ...saveLog(ws, got.rows, f) } : got; });
export const GET = api(({ ws }) => download(writeLog(ws), "drying-log.csv", "text/csv; charset=utf-8"));
