import { download, visitor } from "@/server/api";
import { reportPdf } from "@/product/paper";
import { Ask, ask, shownOf } from "@/product/report";
import type { ReportRow } from "@/product/store";
/** The adjuster's copy, as a file. */
export const GET = visitor<ReportRow>("report", async ({ visit: { row: n } }) => download(await reportPdf(n.number, shownOf(n)), `drying-report-${n.number}.pdf`, "application/pdf"));
export const POST = visitor<ReportRow>("report", async ({ visit, body }) => { const q = await body(Ask); ask(visit.workspaceId, visit.row, q); visit.record(q.name, "report.asked", `${shownOf(visit.row).job.name}, report ${visit.row.number}`, undefined, q.text.slice(0, 300)); });
