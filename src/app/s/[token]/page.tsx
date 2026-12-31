import type { Metadata } from "next";
import { AskForm } from "@/client/drying";
import { date } from "@/product/clock";
import { shownOf } from "@/product/report";
import type { QuestionRow, ReportRow } from "@/product/store";
import { db } from "@/server/db";
import { pageShare } from "@/server/page";
import { Sheet } from "@/ui/report";
export const metadata: Metadata = { title: "Drying report", robots: "noindex" };
/** What the adjuster sees: the frozen report, and the questions about it. */
export default async function Page({ params }: PageProps<"/s/[token]">) {
  const { token } = await params, { row: n } = await pageShare<ReportRow>("report", token), s = shownOf(n), qs = db().prepare("select * from question where report_id = ? order by created_at").all(n.id) as QuestionRow[];
  return <main className="reader"><Sheet s={s} number={n.number} page /><section className="answer" aria-labelledby="an"><h2 id="an">{n.state === "open" ? `Ask ${s.firm.name}` : "There is a newer report"}</h2>
    {qs.map(q => <div key={q.id} className="ask"><p><b>{q.name}</b>, {date(q.created_at)}</p><p className="pre">{q.text}</p>{q.reply ? <blockquote><p className="pre">{q.reply}</p><footer>{q.reply_by}, {date(q.reply_at!)}</footer></blockquote> : <p className="hint">No answer yet.</p>}</div>)}
    {n.state === "open" ? <AskForm token={token} /> : <p>Ask {s.firm.name} for its link.</p>}<p><a href={`/api/shared/${token}`} download>Download as a PDF</a></p></section></main>;
}
