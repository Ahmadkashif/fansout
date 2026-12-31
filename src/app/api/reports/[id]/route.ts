import { z } from "zod";
import { api } from "@/server/api";
import { sendMail } from "@/server/email";
import { Oops } from "@/server/errors";
import { limit } from "@/server/limit";
import { makeShare, stopShare } from "@/server/share";
import { nowIso } from "@/product/clock";
import { shownOf, STATEMENT } from "@/product/report";
import type { ReportRow } from "@/product/store";
export const PATCH = api(async ({ ws, params, body }) => {
  const n = ws.data.get<ReportRow>("report", params.id, "That report"), v = await body(z.discriminatedUnion("do", [z.object({ do: z.literal("withdraw") }), z.object({ do: z.literal("send"), to: z.email("Write a full email address").max(200) })])), s = shownOf(n), name = `${s.job.name}, report ${n.number}`; if (n.state !== "open") throw new Oops(409, "This report is no longer open. Write a new one.");
  if (v.do === "withdraw") { stopShare(ws, "report", n.id); ws.record("report.withdrawn", name); return { report: ws.data.update<ReportRow>("report", n.id, { state: "withdrawn" }) }; }
  limit(`report:${ws.id}`, 40, 3600); const link = makeShare(ws, "report", n.id, { days: 90 }), how = await sendMail({ to: v.to, subject: `Drying report: ${s.job.name}${s.job.claim ? `, claim ${s.job.claim}` : ""}`, text: `${s.job.adjuster ? `${s.job.adjuster},\n\n` : ""}Here are the readings and machine days for ${s.job.name}${s.job.address ? `, ${s.job.address}` : ""}: ${s.rooms.length} ${s.rooms.length === 1 ? "room" : "rooms"}, ${s.machineDays} machine days so far.\n\nRead the report and ask questions here:\n${link.url}\n\n${STATEMENT}\n\n${ws.name}` });
  if (how === "failed") throw new Oops(502, "The message could not be sent. Copy the link and send it yourself."); ws.record("report.sent", name, undefined, { to: v.to, how: how === "sent" ? "by email" : "kept in the outbox" }); return { report: ws.data.update<ReportRow>("report", n.id, { sent_to: v.to, sent_at: nowIso() }), how };
});
