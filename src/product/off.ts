/** Drying hours: the clock without the hours when the machines were off. */
const HOUR = 3600_000;
export interface Span { a: number; b: number }
/** Periods in order, with those that touch joined. */
export function spans(rows: { from_at: string; to_at: string }[]): Span[] { const out: Span[] = []; for (const s of rows.map(r => ({ a: Date.parse(r.from_at), b: Date.parse(r.to_at) })).sort((x, y) => x.a - y.a)) { const l = out.at(-1); if (l && s.a <= l.b) l.b = Math.max(l.b, s.b); else out.push(s); } return out; }
/** Hours that the machines ran between two moments. */
export const ran = (t0: number, t: number, off: Span[]) => (t - t0 - off.reduce((n, s) => n + Math.max(0, Math.min(s.b, t) - Math.max(s.a, t0)), 0)) / HOUR;
/** The moment at which so many drying hours have passed since the start. */
export function clock(t0: number, h: number, off: Span[]): number { let t = t0 + h * HOUR; for (const s of off) { if (s.b <= t0) continue; const a = Math.max(s.a, t0); if (a >= t) break; t += s.b - a; } return t; }
/** What was known at a moment: nothing that came later. */
export const known = (off: Span[], until: number): Span[] => off.filter(s => s.a < until).map(s => ({ a: s.a, b: Math.min(s.b, until) }));
export const total = (rows: { from_at: string; to_at: string }[]) => spans(rows).reduce((n, s) => n + (s.b - s.a) / HOUR, 0);
/** "14 hours", "1 hour", "40 minutes" */
export const hours = (h: number) => (h < 1 ? `${Math.max(1, Math.round(h * 60))} minutes` : `${(Math.round(h * 2) / 2).toLocaleString("en-US")} ${Math.round(h * 2) === 2 ? "hour" : "hours"}`);
