import { z } from "zod";
import { api } from "@/server/api";
import { nowIso } from "@/product/clock";
import { shownOf } from "@/product/report";
import type { QuestionRow, ReportRow } from "@/product/store";
export const PATCH = api(async ({ ws, params, body }) => { const q = ws.data.get<QuestionRow>("question", params.id, "That question"), { reply } = await body(z.object({ reply: z.string().trim().min(1, "Write an answer").max(2000, "Use at most 2,000 characters") })), n = ws.data.get<ReportRow>("report", q.report_id); ws.record("report.replied", `${shownOf(n).job.name}, report ${n.number}`, undefined, reply.slice(0, 200)); return { question: ws.data.update<QuestionRow>("question", q.id, { reply, reply_by: ws.userName, reply_at: nowIso() }) }; });
