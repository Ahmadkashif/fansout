/** A room from above, to scale in feet: the floor, the walls, the wet patches and the machines. */
export interface Patch { n: number; x: number; y: number; /** 1 as wet as it was at its worst, 0 at its goal */ wet: number | null; stalled?: boolean; label: string }
const wob = (seed: number, i: number) => { const t = Math.sin(seed * 91.7 + i * 47.3) * 43758.5453; return t - Math.floor(t); };
/** A puddle with a soft uneven edge, one foot in radius. */
export function puddle(seed: number): string {
  const N = 9, p = Array.from({ length: N }, (_, i) => { const a = (i / N) * 2 * Math.PI, r = 0.78 + 0.42 * wob(seed, i); return [Math.cos(a) * r, Math.sin(a) * r]; }), m = (a: number[], b: number[]) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], f = (q: number[]) => q.map(v => v.toFixed(3)).join(" ");
  return `M${f(m(p[N - 1], p[0]))}${p.map((q, i) => `Q${f(q)} ${f(m(q, p[(i + 1) % N]))}`).join("")}Z`;
}
export const Fan = ({ x, y, turn = 0, size = 1, off }: { x: number; y: number; turn?: number; size?: number; off?: boolean }) => <g className="fan" data-off={off || undefined} transform={`translate(${x.toFixed(2)} ${y.toFixed(2)}) rotate(${turn}) scale(${(size / 32).toFixed(4)}) translate(-14 -16)`}><path className="shell" d="M14 3a13 13 0 1 0 0 26H31V19.500H26.700A13 13 0 0 0 14 3z" /><path className="blade" d="M14 16c-1.500-3.600-.6-6.800 2.600-8.200 1.600 3.200.7 6.200-2.600 8.200zM14 16c3.900.5 6.200 2.900 5.800 6.400-3.600-.3-5.700-2.600-5.800-6.400zM14 16c-2.400 3.100-5.600 3.900-8.400 1.800 2.100-2.900 5.100-3.500 8.400-1.800z" /></g>;
/** Along the walls, blowing round the room. */
export function fanPlaces(L: number, W: number, n: number, pins: { x: number; y: number }[], size: number): { x: number; y: number; turn: number }[] {
  const out: { x: number; y: number; turn: number }[] = [], e = size * 0.62, at = (side: number, t: number) => (side === 0 ? { x: L * t, y: W - e, turn: 180 } : side === 1 ? { x: L * (1 - t), y: e, turn: 0 } : side === 2 ? { x: e, y: W * (1 - t), turn: 270 } : { x: L - e, y: W * t, turn: 90 }), gap = (p: { x: number; y: number }) => Math.min(9, ...pins.map(q => Math.hypot(q.x * L - p.x, q.y * W - p.y) * 1.1), ...out.map(q => Math.hypot(q.x - p.x, q.y - p.y)));
  for (let i = 0; i < Math.min(n, 8); i++) { const l = [0.62, 0.45, 0.78, 0.3, 0.86, 0.18].map(t => at(i % 4, t)); out.push(l.find(p => gap(p) > size * 1.15) ?? l.sort((a, b) => gap(b) - gap(a))[0]); } return out;
}
export function Boards({ L, W }: { L: number; W: number }) { const rows = Math.max(3, Math.round(W / 1.6)), h = W / rows, step = 6.5; let d = ""; for (let r = 0; r < rows; r++) { if (r) d += `M0 ${(r * h).toFixed(2)}H${L}`; for (let x = ((r * 2.7) % step) + 0.8; x < L; x += step) d += `M${x.toFixed(2)} ${(r * h).toFixed(2)}v${h.toFixed(2)}`; } return <><path className="ply" d={`M0 0H${L}V${W}H0z`} /><path className="joint" d={d} /></>; }
export function RoomPlan({ length: L, width: W, patches, fans, leaving, label }: { length: number; width: number; patches: Patch[]; fans: number; leaving?: boolean; label: string }) {
  const u = Math.max(L, W) / 15, big = Math.min(L, W) * 0.36, door = Math.min(3, L * 0.3), m = 0.35 * Math.max(1, u), fan = 1.9 * Math.max(0.75, u);
  return <svg className="plan" viewBox={`${-m} ${-m} ${L + 2 * m} ${W + 2 * m}`} role="img" aria-label={label}>
    <Boards L={L} W={W} /><svg width={L} height={W} viewBox={`0 0 ${L} ${W}`}><g className="water">{patches.map(p => <g key={p.n} transform={`translate(${(p.x * L).toFixed(2)} ${(p.y * W).toFixed(2)})`}>{[["halo", 1.3], ["deep", 0.8]].map(([c, k]) => <path key={c} className={c as string} d={puddle(p.n * 3 + (c === "deep" ? 1 : 0))} style={{ transform: `scale(${p.wet && p.wet > 0 ? (big * (k as number) * Math.sqrt(Math.min(1, p.wet)) * 0.92 + 0.28).toFixed(3) : 0})` }} />)}</g>)}</g></svg>
    <path className="wall" style={{ strokeWidth: 0.5 * Math.max(0.8, u) }} d={`M${(L * 0.06 + door).toFixed(2)} ${W}H${L}V0H0V${W}H${(L * 0.06).toFixed(2)}`} />
    {fanPlaces(L, W, fans, patches, fan).map((f, i) => <Fan key={i} {...f} size={fan} off={leaving} />)}
    {patches.map(p => <g key={p.n} className="pin" data-is={p.stalled ? "stalled" : p.wet === null ? "new" : p.wet > 0 ? "wet" : "ok"} transform={`translate(${(p.x * L).toFixed(2)} ${(p.y * W).toFixed(2)}) scale(${(u * 0.95).toFixed(3)})`}><circle r=".78" /><text y=".36" textAnchor="middle">{p.n}</text></g>)}
  </svg>;
}
