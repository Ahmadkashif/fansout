import type { Metadata } from "next";
import Link from "next/link";
import { addDays, dayName, nowIso, today } from "@/product/clock";
import { lastSaid, view } from "@/product/outlook";
import { machineDays } from "@/product/report";
import { firmOf, open } from "@/product/store";
import { between, likely, when } from "@/product/when";
import { type Kind, MACHINES } from "@/product/words";
import { pageWorkspace } from "@/server/page";
export const metadata: Metadata = { title: "Machines" };
export default async function Page() {
  const ws = await pageWorkspace(), zone = firmOf(ws.data).timezone, now = today(zone), said = lastSaid(ws.id), all = open(ws.data, { closed: 0 }).map(j => view(j, said)).flatMap(j => j.rooms.flatMap(r => { const l = r.machines.filter(m => !m.out_at), w = r.expect && when(r.expect, zone, now); return l.length ? [{ j, r, l, w, on: r.row.dry_at || r.state === "ready" ? now : r.state === "new" ? null : w?.mid ?? null, oldest: Math.max(...l.map(m => machineDays(m, nowIso()))) }] : []; })), kinds = (Object.keys(MACHINES) as Kind[]).filter(k => all.some(x => x.l.some(m => m.kind === k))), n = (k?: Kind, by?: string) => all.filter(x => !by || (x.on !== null && x.on <= by)).reduce((a, x) => a + x.l.filter(m => !k || m.kind === k).length, 0), days = Array.from({ length: 8 }, (_, i) => addDays(now, i)), total = n();
  return <><div><h1>Machines</h1><p className="lead">{total ? `${total} are out on jobs. This is when they will probably be free.` : "What is out on jobs, and when it will probably be free."}</p></div>
    {total ? <><section aria-labelledby="fr"><h2 id="fr">Probably free by</h2><div className="scroll" tabIndex={0} role="region" aria-label="Probably free by"><table className="free"><thead><tr><th>Machine</th><th>Out now</th>{days.map((d, i) => <th key={d}>{i ? dayName(d) : "Today"}</th>)}</tr></thead><tbody>{kinds.map(k => <tr key={k}><th scope="row">{MACHINES[k]}</th><td>{n(k)}</td>{days.map(d => <td key={d}><i style={{ height: `${(100 * n(k, d)) / n(k)}%` }} /><b>{n(k, d)}</b></td>)}</tr>)}</tbody></table></div><p className="hint">Counted up from the most likely day of each room. A stalled room gives no day. Nothing leaves before somebody has measured and signed.</p></section>
      <section aria-labelledby="wh"><h2 id="wh">Where they are</h2><ul className="stops">{all.sort((a, b) => (a.on ?? "9").localeCompare(b.on ?? "9")).map(({ j, r, l, w, on, oldest }) => <li key={r.row.id}><div><b><Link href={`/app/j/${j.row.id}#${r.row.id}`}>{r.row.name}, {j.row.name}</Link></b><small>{kinds.flatMap(k => { const c = l.filter(m => m.kind === k); return c.length ? [`${c.length} ${MACHINES[k].toLowerCase()}${c.length === 1 ? "" : "s"}${c.some(m => m.label) ? ` (${c.map(m => m.label).filter(Boolean).join(", ")})` : ""}`] : []; }).join("; ")}</small></div><p>{r.row.dry_at ? "Signed off, pick them up" : r.state === "ready" ? "Measure today, then sign" : r.state === "new" ? "No day yet: readings are missing" : w ? likely(w, now) : ""}. Day {oldest} here{on && between(now, on) > 0 ? `, ${oldest + between(now, on)} by then` : ""}.</p></li>)}</ul></section></>
      : <p className="empty">No machine is out. Set them on the page of a <Link href="/app">job</Link>, under its room.</p>}</>;
}
