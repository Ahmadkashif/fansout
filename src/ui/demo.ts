/** The house on the home page: made-up readings, and what the real engine says about them on each morning. Runs when the site is built. */
import { DOUBT, type Forecast, forecast, lastDrop, learn, type Spot, stalled } from "../engine/dry.ts";
export const WEEK = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
export const weekday = (i: number) => (i >= 7 ? `next ${WEEK[i % 7]}` : WEEK[i]);
export interface DemoSpot { label: string; material: string; dry: number; goal: number; x: number; y: number; v: number[] }
export interface DemoRoom { id: string; name: string; x: number; y: number; L: number; W: number; fans: [number, number, number][]; signed: number | null; note?: [number, string]; spots: DemoSpot[] }
/** Feet from the corner of the house. Water came on Sunday afternoon; a reading each morning at nine from Monday. */
export const ROOMS: DemoRoom[] = [
  { id: "kitchen", name: "Kitchen", x: 0, y: 0, L: 14, W: 12, signed: 8, note: [4, "The crew opened the cabinet base on Thursday, after the reading."], fans: [[12.8, 6, 90], [5.5, 10.7, 180], [10, 10.7, 180]], spots: [
    { label: "Under the sink", material: "subfloor", dry: 9, goal: 13, x: 4.6, y: 3.3, v: [34, 32.9, 30.1, 29, 28.2, 21.5, 16.4, 13.9, 11.8] }, { label: "Wall by the fridge", material: "drywall", dry: 8, goal: 13, x: 11, y: 4.4, v: [46.5, 32, 20.5, 14.1, 10.4, 9.1, 8.6, 8.4, 8.2] }] },
  { id: "living", name: "Living room", x: 14, y: 0, L: 20, W: 12, signed: 6, fans: [[27, 1.2, 0], [32.8, 8, 90], [15.2, 8.5, 270], [24, 10.8, 180]], spots: [
    { label: "Oak by the window", material: "hardwood", dry: 8, goal: 12, x: 29, y: 4.6, v: [24.4, 21.9, 18.9, 16.4, 14.2, 12.6, 11.3, 10.4, 9.8] }, { label: "Shared wall, low", material: "drywall", dry: 8, goal: 13, x: 17.6, y: 4, v: [52, 36.4, 23.8, 15.9, 11.5, 9.6, 8.8, 8.5, 8.3] }] },
  { id: "bath", name: "Hall bath", x: 0, y: 12, L: 9, W: 8, signed: 3, fans: [[7.8, 16, 90]], spots: [{ label: "Floor by the tub", material: "subfloor", dry: 9, goal: 13, x: 4.2, y: 15.6, v: [26, 18.6, 14.1, 11.4, 10.2, 9.6, 9.3, 9.2, 9.1] }] },
];
export interface Said { value: number; wet: number; mid: number | null; low: number | null; high: number | null; stalled: boolean; ok: boolean; doubt: boolean; drop: number | null }
export const hour = (i: number) => (i === 0 ? 0 : i * 24 - 8);
/** Hours to the morning on which somebody finds it dry. */
export const morning = (h: number | null) => (h === null || h > 21 * 24 ? null : Math.ceil((h + 8) / 24 - 1e-9));
const prior = learn([]);
export const spotAt = (s: DemoSpot, i: number): Spot => ({ material: s.material, dry: s.dry, goal: s.goal, readings: s.v.slice(0, i + 1).map((v, k) => ({ h: hour(k), v })) });
export function sayAt(s: DemoSpot, i: number): Said { const sp = spotAt(s, i), v = s.v[i], ok = v <= s.goal, f: Forecast | null = ok ? null : forecast(sp, prior(s.material)); return { value: v, wet: Math.max(0, (v - s.goal) / (s.v[0] - s.goal)), ok, stalled: !!f && stalled(sp, f), doubt: !!f && f.never > DOUBT, mid: f && morning(f.mid), low: f && morning(f.low), high: f && morning(f.high), drop: ok ? null : morning(lastDrop(sp)) }; }
export const DAYS = 9;
export const story = () => ROOMS.map(r => ({ ...r, days: Array.from({ length: DAYS }, (_, i) => r.spots.map(s => sayAt(s, i))) }));
export type Story = ReturnType<typeof story>;
