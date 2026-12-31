import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Reader } from "@/client/reader";
import { day, local, today } from "@/product/clock";
import { lastSaid, view } from "@/product/outlook";
import { firmOf, type JobRow, jobWith, unit } from "@/product/store";
import { spotSays, UNTESTED } from "@/product/when";
import { MATERIALS } from "@/product/words";
import { pageWorkspace } from "@/server/page";
export const metadata: Metadata = { title: "Take readings" };
export default async function Page({ params }: PageProps<"/app/j/[id]/read">) {
  const { id } = await params, ws = await pageWorkspace(), j = ws.data.find<JobRow>("job", id); if (!j) notFound(); const zone = firmOf(ws.data).timezone, now = today(zone), v = view(jobWith(ws.data, id), lastSaid(ws.id, id));
  const rooms = v.rooms.map(r => ({ id: r.row.id, name: r.row.name, signed: r.row.dry_at && `Signed off by ${r.row.dry_by}. A reading over the goal opens it again.`, asks: r.asks, machines: r.machines.filter(m => !m.out_at).map(m => m.id), spots: r.spots.filter(s => !s.row.gone).map(s => { const t = s.last && local(s.last.at, zone).slice(0, 10) === now ? s.last : null, before = t ? s.readings.at(-2) : s.last; return { id: s.row.id, label: s.row.label, material: MATERIALS[s.row.material], unit: unit(s.row.material), goal: s.row.goal, last: before?.value ?? null, when: before ? `on ${day(local(before.at, zone))}` : "", today: t && { id: t.id, value: t.value }, say: t ? spotSays(s, zone, now) : "", state: s.state }; }) }));
  return <div className="narrow"><div className="title"><p><Link href={`/app/j/${id}`}>{j.name}</Link></p><h1>Readings for {day(now)}</h1><p>Type the number on the meter. No signal? Keep this page open: readings wait on the phone. {UNTESTED}</p></div>{j.closed ? <p className="empty">This job is closed. <Link href={`/app/j/${id}`}>Open it again</Link> to take readings.</p> : <Reader job={id} rooms={rooms} who={ws.userName} />}</div>;
}
