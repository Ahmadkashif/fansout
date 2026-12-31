"use client";
import { useId, useState } from "react";
import { day } from "@/product/clock";
import type { Plan } from "@/product/plan";
import { RoomPlan } from "@/ui/room";
const n1 = (v: number) => (Math.round(v * 10) / 10).toLocaleString("en-US");
/** The rooms on any day: what was read, and after today what is expected. */
export function Rooms({ plan, link }: { plan: Plan; link?: boolean }) {
  const [i, setI] = useState(plan.now), id = useId(), ahead = i > plan.now, D = plan.days[i], away = i - plan.now;
  return <figure className="rooms">
    <div className="when"><label htmlFor={id}><b>{day(D)}</b><span>{ahead ? `expected, ${away} ${away === 1 ? "day" : "days"} ahead` : away === 0 ? "as last read" : "as read that day"}</span></label><input id={id} type="range" min={0} max={plan.days.length - 1} value={i} aria-valuetext={`${day(D)}, ${ahead ? "expected" : "as read"}`} onChange={e => setI(+e.target.value)} style={{ "--now": `${(100 * plan.now) / (plan.days.length - 1)}%` } as React.CSSProperties} /><p className="ends" aria-hidden="true"><span>{day(plan.days[0])}</span><span>{day(plan.days.at(-1)!)}</span></p></div>
    <div className="floor">{plan.rooms.map(r => { const seen = r.spots.map(s => ({ s, v: s.vals[i] })), wet = seen.filter(x => x.v !== null && x.v > x.s.goal), none = seen.filter(x => x.v === null).length, signed = r.signed !== null && r.signed <= i, down = !wet.length && !none && seen.length > 0, fans = r.fans[i], say = signed ? "Signed off as dry" : !seen.length ? "No spots yet" : none === seen.length ? "Not measured yet" : down ? (ahead ? "Probably all at goal. Measure and sign before machines leave" : "All spots at goal, not signed yet") : `${wet.length} of ${seen.length} ${seen.length === 1 ? "spot" : "spots"} ${ahead ? "probably still" : ""} over goal`.replace("  ", " ");
      return <div key={r.id} className="cell" data-down={down || signed || undefined} style={{ "--ft": r.length } as React.CSSProperties}><RoomPlan length={r.length} width={r.width} fans={fans} leaving={ahead && down} label={`${r.name} from above on ${day(D)}. ${say}.`} patches={seen.map(({ s, v }, k) => ({ n: k + 1, x: s.x, y: s.y, label: s.label, stalled: s.state === "stalled" && i >= plan.now, wet: v === null ? null : Math.max(0, (v - s.goal) / (s.top - s.goal)) }))} />
        <div className="cap"><h3>{link ? <a href={`#${r.id}`}>{r.name}</a> : r.name}</h3><p>{say}{fans > 0 && `. ${fans} ${fans === 1 ? "machine" : "machines"}`}</p><ol>{seen.map(({ s, v }) => <li key={s.id} data-ok={v !== null && v <= s.goal ? true : undefined}><span>{s.label}</span><b>{v === null ? "none" : `${ahead && v > s.goal ? "about " : ""}${n1(v)}`}</b><small>goal {n1(s.goal)}</small></li>)}</ol></div></div>; })}</div>
  </figure>;
}
