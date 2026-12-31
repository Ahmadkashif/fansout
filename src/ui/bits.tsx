import type { SpotView } from "@/product/outlook";
import { day, local } from "@/product/clock";
import { isWood, show } from "@/product/show";
import type { Ahead, State } from "@/product/outlook";
export const STATE: Record<State, string> = { stalled: "Stalled", new: "Needs readings", ready: "Ready for a signature", drying: "Drying", dry: "Signed off" };
/** A word and a shape: a full drop, an empty one, a barred one, a tick. */
export function Tag({ is, children }: { is: State; children?: string }) {
  return <span className="tag" data-is={is}><svg width="16" height="18" viewBox="0 0 16 18" aria-hidden="true"><path className="drop" d="M8 1C8 1 2 7.500 2 11.500a6 6 0 0 0 12 0C14 7.500 8 1 8 1z" />{is === "stalled" && <path className="ln" d="M1 16L15 5" />}{(is === "ready" || is === "dry") && <path className="ln" d="M5 11.500l2.300 2.500L11.300 9" />}</svg>{children ?? STATE[is]}</span>;
}
/** One spot over time: what was read, the goal, and what is expected. */
export function SpotChart({ s, zone, next = [] }: { s: Pick<SpotView, "row" | "readings">; zone: string; next?: Ahead[] }) {
  const rs = s.readings.map(r => ({ t: Date.parse(r.at), v: r.value, at: local(r.at, zone) })); if (!rs.length) return null;
  const last = rs.at(-1)!, fut = next.slice(0, 14).map((a, i) => ({ t: last.t + (i + 1) * 864e5, ...a })), W = 320, H = 150, L = 34, R = 10, B = 24, t0 = rs[0].t, t1 = Math.max(fut.at(-1)?.t ?? 0, last.t, t0 + 864e5), max = Math.max(s.row.goal, ...rs.map(r => r.v), ...fut.map(f => f.high)) * 1.06, min = Math.max(0, Math.min(s.row.dry, ...rs.map(r => r.v), ...fut.map(f => f.low)) - 2), X = (t: number) => L + ((W - L - R) * (t - t0)) / (t1 - t0), Y = (v: number) => H - B - ((H - B - 8) * (v - min)) / (max - min), P = (l: [number, number][]) => l.map(([t, v]) => `${X(t).toFixed(1)} ${Y(Math.max(min, v)).toFixed(1)}`).join("L"), u = isWood(s.row.material) ? "%" : "", ends = [rs[0].at, fut.at(-1)?.day ?? last.at];
  return <svg className="spotchart" viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`${s.row.label}: ${rs.map(r => `${show(r.v)}${u} on ${day(r.at)}`).join(", ")}. Goal ${show(s.row.goal)}${u}.${fut.length ? ` Expected on ${day(fut.at(-1)!.day)}: about ${show(fut.at(-1)!.mid)}${u}.` : ""}`}>
    <path className="under" d={`M${L} ${Y(s.row.goal)}H${W - R}V${H - B}H${L}z`} />{fut.length > 0 && <><path className="band" d={`M${P([[last.t, last.v], ...fut.map(f => [f.t, f.high] as [number, number])])}L${P([...fut].reverse().map(f => [f.t, f.low] as [number, number]))}Z`} /><path className="guess" d={`M${P([[last.t, last.v], ...fut.map(f => [f.t, f.mid] as [number, number])])}`} /></>}
    <path className="line" d={`M${P(rs.map(r => [r.t, r.v]))}`} />{rs.map(r => <circle key={r.t} cx={X(r.t)} cy={Y(r.v)} r="4"><title>{`${show(r.v)}${u}, ${day(r.at)}`}</title></circle>)}
    <text x={L - 6} y={Y(s.row.goal) + 4} textAnchor="end">{show(s.row.goal)}</text><text x={L - 6} y={Math.max(12, Y(rs[0].v) + 4)} textAnchor="end">{show(rs[0].v)}</text><text x={L} y={H - 7}>{day(ends[0])}</text><text x={W - R} y={H - 7} textAnchor="end">{day(ends[1])}</text></svg>;
}
