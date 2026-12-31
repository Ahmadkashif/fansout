import type { Metadata } from "next";
import Link from "next/link";
import { day, local } from "@/product/clock";
import { allSaid, ENOUGH, paces, type Score, score } from "@/product/outlook";
import { firmOf, open } from "@/product/store";
import { MATERIALS } from "@/product/words";
import type { Material } from "@/product/words";
import { pageWorkspace } from "@/server/page";
export const metadata: Metadata = { title: "Score" };
const d1 = (v: number) => `${v.toFixed(1)} ${v.toFixed(1) === "1.0" ? "day" : "days"}`;
export default async function Page() {
  const ws = await pageWorkspace(), zone = firmOf(ws.data).timezone, jobs = open(ws.data), said = allSaid(ws.data), live = score(jobs, said, false), late = score(jobs, said, true), pace = paces(ws.id).filter(p => p.done), most = Math.max(1, ...pace.map(p => p.most ?? 0));
  return <><div><h1>Score</h1><p className="lead">What we said after each spot&apos;s third reading, against the day it really read dry.</p>{ws.sample && <p className="heard">The drying in this sample is made up, so its figures say nothing about real rooms. Yours will.</p>}</div>
    {live && <Part s={live} sample={ws.sample} zone={zone} title="Said at the time" text="These were on file before the spot was down." />}{late && <Part s={late} sample={ws.sample} zone={zone} title="Worked out afterwards" text="From an old log or a reading typed on a later day, with only what was known then." />}
    {!live && !late && <p className="empty">Nothing to compare yet. The score starts when a spot with three readings or more gets down to its goal. <Link href="/app/paste">An old log</Link> gives you one today.</p>}
    {pace.length > 0 && <section aria-labelledby="pc"><h2 id="pc">How long each material takes your crew</h2><ul className="paces">{pace.map(p => <li key={p.material}><b>{MATERIALS[p.material as Material]}</b><div aria-hidden="true"><i style={{ left: `${(100 * p.least!) / most}%`, width: `${Math.max(1.5, (100 * (p.most! - p.least!)) / most)}%` }} /><s style={{ left: `${(100 * p.mean!) / most}%` }} /></div><span>{d1(p.mean!)} on average, from {p.done} {p.done === 1 ? "spot" : "spots"}{p.done > 1 && `. Mostly ${p.least!.toFixed(1)} to ${p.most!.toFixed(1)}`}</span></li>)}</ul><p className="hint">From the first reading until it was at its goal. These spots teach the forecasts for your next jobs.</p></section>}</>;
}
function Part({ s, title, text, zone, sample }: { sample: boolean; s: Score; title: string; text: string; zone: string }) {
  const rows: [string, number | null, number, boolean][] = [["Fansout", s.ours, s.ourN, true], ["The last day's drop goes on", s.drop, s.dropN, false], ["Your average for the material", s.usual, s.usualN, false]], top = Math.max(0.1, ...rows.map(r => r[1] ?? 0));
  return <section className="score" aria-label={title}><div className="say"><h2>{title}: {s.n} {s.n === 1 ? "spot" : "spots"}</h2><p>{text}{s.n < ENOUGH && " With so few, one odd wall moves these figures a lot."}</p></div>
    <div><h3>How far off, on average</h3><ul className="offs">{rows.map(([t, v, n, us]) => <li key={t} data-us={us || undefined}><span>{t}{v !== null && n < s.n && `, ${n} ${n === 1 ? "spot" : "spots"}`}</span><i style={{ width: `${(100 * (v ?? 0)) / top}%` }} /><b>{v === null ? "no guess" : d1(v)}</b></li>)}</ul></div><div><h3>Did the range hold?</h3>{sample ? <p className="held">Not counted here, because these rooms are made up. In your own account this says how many spots dried inside the likely range, once {ENOUGH} are finished.</p> : s.n < ENOUGH ? <p className="held">We count this once {ENOUGH} of your spots are finished. So far there {s.n === 1 ? "is" : "are"} {s.n}.</p> : <p className="held"><b>{s.held} of {s.n}</b> dried inside the likely range. That is what happened in your rooms, not a promise for the next one.</p>}</div>
    <details><summary>Each spot in a table</summary><div className="scroll"><table><thead><tr><th>Spot</th><th>Said on</th><th>Likely</th><th>Really dry</th><th>Off by</th></tr></thead><tbody>{[...s.rows].reverse().slice(0, 200).map(r => <tr key={r.spot.row.id}><th scope="row"><Link href={`/app/j/${r.job.row.id}`} prefetch={false}>{r.spot.row.label}</Link><small>{r.room.row.name}, {r.job.row.name}</small></th><td>{day(r.said.on_day)}</td><td>{r.said.mid ? day(local(r.said.mid, zone)) : "no day"}</td><td>{day(local(r.dry, zone))}</td><td>{r.off === null ? "" : d1(r.off)}</td></tr>)}</tbody></table></div></details></section>;
}
