import { api, download } from "@/server/api";
import { reportPdf } from "@/product/paper";
import { shownOf } from "@/product/report";
import type { ReportRow } from "@/product/store";
export const GET = api(async ({ ws, params }) => { const n = ws.data.get<ReportRow>("report", params.id, "That report"); return download(await reportPdf(n.number, shownOf(n)), `drying-report-${n.number}.pdf`, "application/pdf"); });
