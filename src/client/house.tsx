"use client";
import { useId, useState } from "react";
import type { Said, Story } from "@/ui/demo";
import { Boards, Fan, puddle } from "@/ui/room";
import { Tag } from "@/ui/bits";
import type { State } from "@/product/outlook";
const WEEK = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"], name = (d: number, i: number) => (d === i ? "today" : d === i + 1 ? "tomorrow" : d >= 14 ? `${WEEK[d % 7]} in two weeks` : d >= 7 && i < 7 ? `next ${WEEK[d % 7]}` : WEEK[d % 7]), n1 = (v: number) => String(Math.round(v * 10) / 10);
/** What the app says about a room on a morning: the slowest spot decides. */
function roomSays(r: Story[number], i: number): { is: State; say: string } {
  const d = r.days[i], bad = d.findIndex(s => s.stalled); if (r.signed !== null && r.signed <= i) return { is: "dry", say: "Measured, signed off by a person. The machines are out." };
  if (bad >= 0) return { is: "stalled", say: `${r.spots[bad].label} fell only ${n1(r.spots[bad].v[i - 2] - r.spots[bad].v[i])} in two days. Look at it.` }; if (d.every(s => s.ok)) return { is: "ready", say: "All spots are at their goals. Sign, then take the machines." };
  const last = (k: "mid" | "low" | "high") => { const l = d.filter(s => !s.ok).map(s => s[k]); return l.some(x => x === null) ? null : Math.max(...(l as number[])); }, mid = last("mid"), low = last("low"), high = last("high"), doubt = d.findIndex(s => s.doubt), not = doubt < 0 ? "" : `, or ${r.spots[doubt].label} may not get there: look behind it`;
  return { is: "drying", say: mid === null || mid - i > 7 ? `No firm day yet${low === null ? "" : `, ${name(low, i)} at the earliest`}${not}.` : `Probably ${name(mid, i)}${not || (low !== null && low !== high ? `, ${name(low, i)} at the earliest` : "")}.` };
}
const Dry = ({ x, y, w, h, t }: { x: number; y: number; w: number; h: number; t: string }) => <g transform={`translate(${x} ${y})`}><rect className="calm" width={w} height={h} /><text x={w / 2} y={h / 2 + 0.35} textAnchor="middle">{t}</text></g>;
export function House({ story }: { story: Story }) {
  const [i, setI] = useState(2), id = useId(), days = story[0].days.length; let n = 0;
  return <div className="house"><svg className="plan home" viewBox="-.5 -.5 35 21" role="img" aria-label={`A house from above on ${WEEK[i % 7]}, day ${i}. ${story.map(r => `${r.name}: ${roomSays(r, i).say}`).join(" ")}`}>
    <Dry x={9} y={12} w={7} h={8} t="Hall" /><Dry x={16} y={12} w={18} h={8} t="" /><text className="lab" x="33.300" y="19.300" style={{ textAnchor: "end" }}>Bedroom</text>
    {story.map(r => <g key={r.id} transform={`translate(${r.x} ${r.y})`}><Boards L={r.L} W={r.W} /></g>)}
    <g className="things"><path d="M.3 .3H13.700V2.300H.3zM3 .7h3.200v1.200H3zM8.200 .5h2.400v1.600H8.200z" /><path d="M11.700 7.200h2v3h-2z" /><path d="M.4 12.400h2.800v5.600H.4zM.8 12.900h2v4.600h-2z" /><path d="M5.200 18.100h1.800v1.600H5.200z" /><path d="M20.500 6.300h7v2.900h-7zM20.500 8.300h7M24 6.300v2" /><path d="M23 14.500h5v5.200h-5zM23 16h5M23.500 18.400h4" /></g>
    {story.map((r, a) => <svg key={r.id} className="water" x={r.x} y={r.y} width={r.L} height={r.W} viewBox={`${r.x} ${r.y} ${r.L} ${r.W}`}>{r.spots.map((s, b) => { const w = r.days[i][b].wet, big = 4.300 * Math.sqrt(w); return <g key={s.label} transform={`translate(${s.x} ${s.y})`}><path className="halo" d={puddle(a * 7 + b * 3 + 1)} style={{ transform: `scale(${w ? big : 0})` }} /><path className="deep" d={puddle(a * 7 + b * 3 + 2)} style={{ transform: `scale(${w ? big * 0.62 : 0})` }} /></g>; })}</svg>)}
    {story.flatMap(r => (r.signed !== null && r.signed <= i ? [] : r.fans.map(([x, y, turn]) => <Fan key={`${x}-${y}`} x={x} y={y} turn={turn} size={2.500} />)))}
    <path className="wall" style={{ strokeWidth: 0.5 }} d="M0 0H34V20H11.500M9.500 20H0V0M14 0V3M14 6.500V12M0 12H2.500M5.500 12H18M21 12H34M9 12V14M9 17V20M16 12V13M16 16V20" />
    {story.flatMap((r, a) => r.spots.map((s, b) => { n++; const d = r.days[i][b]; return <g key={s.label} className="pin" data-is={d.stalled ? "stalled" : d.ok ? "ok" : "wet"} transform={`translate(${s.x} ${s.y}) scale(1.350)`}><circle r=".78" /><text y=".36" textAnchor="middle" data-a={a}>{n}</text></g>; }))}
  </svg>
    <div className="when"><label htmlFor={id}><b>{WEEK[i % 7]}</b><span>{i ? `day ${i}, after the morning's readings` : "the day the water came"}</span></label><input id={id} type="range" min={0} max={days - 1} value={i} aria-valuetext={`${WEEK[i % 7]}, day ${i}`} onChange={e => setI(+e.target.value)} style={{ "--now": `${(100 * i) / (days - 1)}%` } as React.CSSProperties} /></div>
    <ul className="says" aria-live="polite">{story.map(r => { const s = roomSays(r, i), first = story.slice(0, story.indexOf(r)).reduce((a, x) => a + x.spots.length, 1); return <li key={r.id} data-is={s.is}><h2>{r.name}</h2><Tag is={s.is}>{s.is === "ready" ? "Ready to sign" : undefined}</Tag><p>{s.say}</p><p className="nums">{r.spots.map((x, b) => { const d: Said = r.days[i][b]; return <span key={x.label}><i>{first + b}</i> {n1(d.value)} <small>goal {x.goal}</small></span>; })}</p></li>; })}</ul></div>;
}
