import type { Metadata } from "next";
import Link from "next/link";
import { addDays, dayName, today } from "@/product/clock";
import { type JobView, lastSaid, type RoomView, view } from "@/product/outlook";
import { every, firmOf, type JobRow, open, type QuestionRow, type ReportRow } from "@/product/store";
import { between, likely, UNTESTED, when, type When } from "@/product/when";
import { pageWorkspace } from "@/server/page";
import { Tag } from "@/ui/bits";
export const metadata: Metadata = { title: "Open jobs" };
const DAYS = 10, ORDER = { stalled: 0, ready: 1, new: 2, drying: 3, dry: 4 };
export default async function Page() {
  const ws = await pageWorkspace(), f = firmOf(ws.data), zone = f.timezone, now = today(zone), said = lastSaid(ws.id), jobs = open(ws.data, { closed: 0 }).map(j => view(j, said)).sort((a, b) => ORDER[a.state] - ORDER[b.state]), closed = ws.data.list<JobRow>("job", { where: { closed: 1 }, order: "wet_on", desc: true, ...every }), asked = ws.data.list<QuestionRow>("question", { where: { reply_at: null }, ...every }), days = Array.from({ length: DAYS }, (_, i) => addDays(now, i)), stalled = jobs.flatMap(j => j.rooms.flatMap(r => r.spots.filter(s => s.state === "stalled" && !r.row.dry_at).map(s => ({ j, r, s })))), none = !jobs.length && !closed.length;
  return <>
    <div className="head"><h1>Open jobs</h1><p className="acts"><Link className="button" href="/app/new">Start a job</Link>{!none && <Link className="button plain" href="/app/round">Plan the round</Link>}</p></div>
    {none && <section className="start" aria-labelledby="st"><h2 id="st">Two ways to begin</h2><div><p><Link href="/app/paste"><b>Paste a drying log</b></Link>Finished jobs teach us how fast each material dries for your crew. They are free and don&apos;t count towards your plan.</p><p><Link href="/app/new"><b>Start a job by hand</b></Link>Rooms, spots and the first readings take about five minutes on a phone. The first forecast comes with them, and it is wide until your own rooms narrow it.</p></div>{(f.wood === null || f.other === null) && <p>First say <Link href="/app/work">how close to the dry standard counts as dry</Link> for your firm. Until then you type a goal for each spot.</p>}</section>}
    <div className="first">{asked.length > 0 && <section className="heard" aria-labelledby="as"><h2 id="as">{asked.length === 1 ? "An adjuster has a question" : `${asked.length} questions from adjusters`}</h2><ul>{asked.map(q => { const r = ws.data.get<ReportRow>("report", q.report_id), j = ws.data.get<JobRow>("job", r.job_id); return <li key={q.id}><Link href={`/app/r/${r.id}`}>{j.name}</Link> {q.name}: {q.text}</li>; })}</ul></section>}
    {stalled.length > 0 && <section aria-labelledby="sl"><h2 id="sl">Stalled, look at these today</h2><ul className="alarms">{stalled.map(({ j, r, s }) => <li key={s.row.id}><Link href={`/app/j/${j.row.id}#${r.row.id}`}><b>{s.row.label}</b></Link><span>{r.row.name}, {j.row.name}</span><p>{s.why} As things stand it will probably not get there in three weeks.</p></li>)}</ul></section>}</div>
    {jobs.length > 0 && <section aria-labelledby="wk"><div className="head"><h2 id="wk">When rooms will probably be down</h2><p className="key"><span><i className="k-band" />likely range</span><span><i className="k-mid" />most likely</span></p></div>
      <div className="week"><div className="cols" aria-hidden="true"><span />{<ol>{days.map((d, i) => <li key={d} data-weekend={["Sat", "Sun"].includes(dayName(d)) || undefined}>{i ? dayName(d) : "Today"}<small>{+d.slice(8)}</small></li>)}</ol>}<span /></div>
        {jobs.map(j => <JobRows key={j.row.id} j={j} zone={zone} now={now} />)}</div><p className="hint">{UNTESTED}</p></section>}
    {!jobs.length && closed.length > 0 && <p className="empty">Nothing is drying. <Link href="/app/new">Start a job</Link></p>}
    {closed.length > 0 && <section aria-labelledby="cl"><h2 id="cl">Closed jobs</h2><ul className="closed">{closed.slice(0, 12).map(j => <li key={j.id}><Link href={`/app/j/${j.id}`}>{j.name}</Link><span>{[j.address, j.cause].filter(Boolean).join(". ")}</span></li>)}</ul>{closed.length > 12 && <details><summary>{`${closed.length - 12} older ones`}</summary><ul className="closed">{closed.slice(12, 300).map(j => <li key={j.id}><Link href={`/app/j/${j.id}`}>{j.name}</Link><span>{j.address}</span></li>)}</ul></details>}</section>}
  </>;
}
function JobRows({ j, zone, now }: { j: JobView; zone: string; now: string }) {
  const done = j.rooms.length > 0 && j.rooms.every(r => r.row.dry_at);
  return <section className="jobrows" aria-label={j.row.name}><h3><Link href={`/app/j/${j.row.id}`}>{j.row.name}</Link><small>{[j.row.address, j.row.cause].filter(Boolean).join(". ")}</small></h3>{!j.rooms.length && <p className="hint">No rooms yet. <Link href={`/app/j/${j.row.id}`}>Add the first one</Link></p>}<ul>{j.rooms.map(r => <Row key={r.row.id} r={r} job={j.row.id} w={r.expect && when(r.expect, zone, now)} now={now} />)}</ul>{done && <p>All rooms are signed off. <Link href={`/app/j/${j.row.id}#close`}>Close the job</Link></p>}</section>;
}
function Row({ r, job, w, now }: { r: RoomView; job: string; w: When | null; now: string }) {
  const x = (d: string | null, end: number) => (d === null ? 100 : Math.min(100, (100 * (between(now, d) + end)) / DAYS)), out = r.state === "dry" ? (r.running ? `${r.running} ${r.running === 1 ? "machine" : "machines"} still there` : "Machines are out") : r.state === "ready" ? "Measure today, then sign" : r.state === "new" ? "Take the first readings" : r.state === "stalled" ? `Look at ${r.spots.find(s => s.state === "stalled")!.row.label}` : w ? likely(w, now) : "";
  return <li data-is={r.state}><Link href={`/app/j/${job}#${r.row.id}`} prefetch={false}>{r.row.name}</Link><div className="track">{w && w.low && r.state !== "dry" && <><i className="band" data-open={w.high === null || undefined} style={{ left: `${x(w.low, 0)}%`, width: `${Math.max(0, x(w.high, 1) - x(w.low, 0))}%` }} />{w.mid && between(now, w.mid) < DAYS && <i className="mid" style={{ left: `${x(w.mid, 0.5)}%` }} />}</>}</div><p><Tag is={r.state} /> <span>{out}</span></p></li>;
}
