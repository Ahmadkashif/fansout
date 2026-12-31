import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Do, ShareLink } from "@/client/account-forms";
import { ReplyForm, SendReport } from "@/client/drying";
import { day, local } from "@/product/clock";
import { shownOf } from "@/product/report";
import { every, firmOf, type JobRow, type QuestionRow, type ReportRow } from "@/product/store";
import { pageWorkspace } from "@/server/page";
import { getShare } from "@/server/share";
import { Sheet } from "@/ui/report";
export const metadata: Metadata = { title: "Report" };
export default async function Page({ params }: PageProps<"/app/r/[id]">) {
  const { id } = await params, ws = await pageWorkspace(), n = ws.data.find<ReportRow>("report", id); if (!n) notFound(); const zone = firmOf(ws.data).timezone, j = ws.data.get<JobRow>("job", n.job_id), qs = ws.data.list<QuestionRow>("question", { where: { report_id: id }, ...every }), D = (x: string) => day(local(x, zone));
  return <><div className="title"><p><Link href={`/app/j/${j.id}`}>{j.name}</Link></p><h1>Report {n.number}</h1><p>Written by {n.made_by} on {D(n.created_at)}. It shows the job as it was then.{n.sent_at && ` Sent to ${n.sent_to} on ${D(n.sent_at)}.`}{n.state === "replaced" && " A newer report took its place."}{n.state === "withdrawn" && " It was withdrawn, and its link no longer opens."}</p></div>
    <div className="offer"><div className="side">{qs.length > 0 && <section><h2>Questions</h2>{qs.map(q => <div key={q.id} className="ask"><p><b>{q.name}</b>, {D(q.created_at)}</p><p className="pre">{q.text}</p>{q.reply ? <blockquote><p className="pre">{q.reply}</p><footer>{q.reply_by}, {D(q.reply_at!)}</footer></blockquote> : <ReplyForm id={q.id} name={q.name} />}</div>)}</section>}{n.state === "open" && <><section><h2>Send it</h2><SendReport id={id} to={j.adjuster_email} /></section><section><h2>Or share the link</h2><p>The adjuster reads the report and asks questions without an account.</p><ShareLink kind="report" id={id} link={getShare(ws, "report", id)} /></section></>}<p className="acts"><a className="button plain" href={`/api/reports/${id}/file`} download>Download the PDF</a>{n.state === "open" && <Do path={`/api/reports/${id}`} method="PATCH" body={{ do: "withdraw" }} confirm="Withdraw this report? Its link stops working.">Withdraw</Do>}</p></div><Sheet s={shownOf(n)} number={n.number} /></div></>;
}
