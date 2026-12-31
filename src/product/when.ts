/** Forecast moments as days on which somebody visits. */
import { addDays, day, local } from "./clock.ts";
import type { Expect, SpotView } from "./outlook.ts";
import { DOUBT } from "../engine/dry.ts";
/** A spot that gets there after five in the afternoon is found dry at the next day's visit. */
export const visit = (iso: string, zone: string) => { const l = local(iso, zone), d = l.slice(0, 10); return +l.slice(11, 13) >= 17 ? addDays(d, 1) : d; };
export const between = (a: string, b: string) => Math.round((Date.parse(b.slice(0, 10)) - Date.parse(a.slice(0, 10))) / 86400_000);
/** Days ahead that still mean something. */
export const FAR_AHEAD = 21;
export interface When { mid: string | null; low: string | null; high: string | null; late: boolean; doubt: string | null }
/** The visit days of a forecast. Beyond three weeks it gives no day. `late` when the likely day has passed without a reading. */
export function when(e: Expect, zone: string, now: string): When { const f = (x: string | null) => { if (!x) return null; const d = visit(x, zone); return between(now, d) > FAR_AHEAD ? null : d; }, up = (d: string | null) => (d && d < now ? now : d), mid = f(e.mid); return { mid: up(mid), low: up(f(e.low)), high: up(f(e.high)), late: !!mid && mid < now, doubt: e.doubt ?? null }; }
export const near = (d: string, now: string) => { const n = between(now, d); return n === 0 ? "today" : n === 1 ? "tomorrow" : day(d); };
/** Beside the day when a spot may never get there. */
export const orNot = (doubt: string | null) => (doubt === null ? "" : `, or ${doubt || "it"} may not get there: look behind it`);
/** "Probably Thu, Jan 7" */
export const likely = (w: When, now: string) => (w.late ? "Probably down by now, measure it" : `${w.mid ? `Probably ${near(w.mid, now)}` : "Probably more than three weeks"}${orNot(w.doubt)}`);
export const range = (w: When, now: string) => (w.late || w.low === null ? "" : w.high === null ? `not before ${near(w.low, now)}${w.mid ? ", and it may take more than three weeks" : ""}` : w.low === w.high ? "" : `likely range ${near(w.low, now)} to ${near(w.high, now)}`);
export const upper = (s: string) => s.replace(/^./, c => c.toUpperCase());
/** The day, the doubt and the range as sentences. */
export function says(w: When, now: string): string { const r = range(w, now), a = likely(w, now); return !r ? `${a}.` : w.doubt === null ? `${a}, ${r}.` : `${a}. ${upper(r)}.`; }
/** Said once near every likely range, until real rooms have been scored. */
export const UNTESTED = "The likely range has not been tested on real rooms yet.";
/** One line about a spot after its reading. */
export function spotSays(s: SpotView, zone: string, now: string): string { if (s.state === "ok") return "At its goal."; const ran = s.said?.ask === 2 ? " The machines ran, so look behind it." : ""; if (s.state === "stalled") return `Stalled. ${s.why}${ran}`; return s.said ? `${says(when({ ...s.said, doubt: s.said.never > DOUBT ? "" : null }, zone, now), now)}${ran}` : ""; }
