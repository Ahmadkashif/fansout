import type { Metadata } from "next";
import Link from "next/link";
import { addDays, day, local, today } from "@/product/clock";
import { type JobView, lastSaid, type RoomView, view } from "@/product/outlook";
import { counts, firmOf, open } from "@/product/store";
import { when } from "@/product/when";
import { type Kind, MACHINES } from "@/product/words";
import { pageWorkspace } from "@/server/page";
export const metadata: Metadata = { title: "The round" };
type At = { j: JobView; r: RoomView };
const load = (l: At[]) => { const n = new Map<Kind, number>(); for (const m of l.flatMap(x => x.r.machines)) if (!m.out_at) n.set(m.kind, (n.get(m.kind) ?? 0) + 1); return [...n].map(([k, c]) => `${c} ${MACHINES[k].toLowerCase()}${c === 1 ? "" : "s"}`).join(", "); };
export default async function Page() {
  const ws = await pageWorkspace(), zone = firmOf(ws.data).timezone, now = today(zone), next = addDays(now, 1), said = lastSaid(ws.id), all: At[] = open(ws.data, { closed: 0 }).map(j => view(j, said)).flatMap(j => j.rooms.map(r => ({ j, r }))), wet = all.filter(x => !x.r.row.dry_at), on = (x: At) => (x.r.state === "ready" ? now : x.r.state === "drying" && x.r.expect ? when(x.r.expect, zone, now).mid : null), readToday = (r: RoomView) => r.spots.filter(counts).length > 0 && r.spots.filter(counts).every(s => s.last && local(s.last.at, zone).slice(0, 10) === now);
  const signed = all.filter(x => x.r.row.dry_at && x.r.running), first = wet.filter(x => { const d = on(x); return d === now && !(readToday(x.r) && x.r.state !== "ready"); }), second = wet.filter(x => !first.includes(x) && [now, next].includes(on(x) ?? "")), rest = wet.filter(x => !first.includes(x) && !readToday(x.r)), stuck = wet.filter(x => x.r.state === "stalled");
  return <><div><h1>The round</h1><p className="lead">Where a last measurement could free machines, and who still needs today&apos;s reading.</p></div>
    {signed.length > 0 && <Part id="go" title="Pick up now" text="These rooms are signed off." list={signed} />}
    <Part id="td" title={`Today, ${day(now)}`} text="Probably at their goals. Measure every spot. If all are down, sign and take the machines." list={first} none="No room is likely to be down today." />
    <Part id="tm" title={`Tomorrow, ${day(next)}`} text="Leave space in the truck. It depends on what the meter says." list={second} none="No room is likely to be down tomorrow." />
    {stuck.length > 0 && <section aria-labelledby="sk"><h2 id="sk">Needs eyes, not another day</h2><ul className="stops">{stuck.map(({ j, r }) => <li key={r.row.id}><div><b><Link href={`/app/j/${j.row.id}#${r.row.id}`}>{r.row.name}, {j.row.name}</Link></b><small>{j.row.address}</small></div><p>{r.spots.filter(s => s.state === "stalled").map(s => `${s.row.label}: ${s.why}`).join(" ")}</p></li>)}</ul></section>}
    <section aria-labelledby="rs"><h2 id="rs">Not read today</h2>{rest.length ? <ul className="stops">{rest.map(({ j, r }) => <li key={r.row.id}><div><b><Link href={`/app/j/${j.row.id}/read`}>{r.row.name}, {j.row.name}</Link></b><small>{j.row.address}</small></div><p>{r.read ? `Last read on ${day(local(r.read, zone))}` : r.spots.length ? "Never measured in full" : "No spots marked yet"}</p></li>)}</ul> : <p className="empty">{wet.length ? "Every open room has today's readings." : "Nothing is drying."}</p>}</section></>;
}
function Part({ id, title, text, list, none }: { id: string; title: string; text: string; list: At[]; none?: string }) {
  return <section aria-labelledby={id} className="stage"><h2 id={id}>{title}</h2>{list.length ? <><p>{text}{load(list) && <> <b>{load(list)}</b>.</>}</p><ul className="stops">{list.map(x => <li key={x.r.row.id}><div><b><Link href={x.r.row.dry_at ? `/app/j/${x.j.row.id}#${x.r.row.id}` : `/app/j/${x.j.row.id}/read`}>{x.r.row.name}, {x.j.row.name}</Link></b><small>{x.j.row.address}</small></div><p>{x.r.row.dry_at ? `Signed by ${x.r.row.dry_by}` : `${x.r.spots.filter(counts).length} spots to measure`}{load([x]) ? `. ${load([x])}` : ""}{x.r.state === "drying" && x.r.expect?.doubt ? `. ${x.r.expect.doubt} may not get there: look behind it` : ""}</p></li>)}</ul></> : <p className="hint">{none}</p>}</section>;
}
