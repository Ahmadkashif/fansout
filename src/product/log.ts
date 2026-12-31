/** Reads the drying log that a firm already keeps: one row for each reading, or one row for each spot with a column for each day. */
import { db } from "../server/db.ts";
import { local, utc } from "./clock.ts";
import { keep } from "./outlook.ts";
import { type Actor, firmOf, type FirmRow, goalOf, type JobRow, jobWith, next, open, PLACES, type ReadingRow, roomFor, type RoomRow, type SpotRow } from "./store.ts";
import { type Material, MATERIALS } from "./words.ts";

export function cells(text: string): string[][] {
  const head = text.split("\n")[0], tab = head.includes("\t"), sep = tab ? "\t" : (head.match(/;/g)?.length ?? 0) > (head.match(/,/g)?.length ?? 0) ? ";" : ",";
  const rows: string[][] = []; let row: string[] = [], cell = "", quoted = false; const s = `${text.replace(/^\uFEFF/, "").replace(/\r\n?/g, "\n")}\n`;
  for (let i = 0; i < s.length; i++) {
    const c = s[i]; if (quoted) { if (c === '"') { if (s[i + 1] === '"') { cell += '"'; i++; } else quoted = false; } else cell += c; continue; }
    if (c === '"' && !cell.trim()) { quoted = true; cell = ""; } else if (c === sep) { row.push(cell.trim()); cell = ""; } else if (c === "\n") { row.push(cell.trim()); cell = ""; if (row.some(Boolean)) rows.push(row); row = []; } else cell += c;
  }
  return rows;
}
const num = (s: string) => (/^\d{1,3}(,\d{3})+(\.\d+)?$/.test(s) ? Number(s.replaceAll(",", "")) : /^(\d+(\.\d+)?|\.\d+)$/.test(s) ? Number(s) : null);
const norm = (s: string) => s.toLowerCase().replace(/\s+/g, " ").trim();
/** "1/8/2027", "1/8/27", "2027-01-08", "Jan 8, 2027", "1/8". A year that is left out is the last one that fits. */
export function readDate(s: string, today: string): string | null {
  const d = s.trim().replace(/^(sun|mon|tue|wed|thu|fri|sat)[a-z]*,?\s+/i, "").replace(/[ T]\d{1,2}:\d\d(:\d\d(\.\d+)?)?\s*(a|p|am|pm|Z)?$/i, ""); let y = 0, m = 0, a = 0, x: RegExpExecArray | null;
  if ((x = /^(\d{4})[-/](\d\d?)[-/](\d\d?)$/.exec(d))) [y, m, a] = [+x[1], +x[2], +x[3]];
  else if ((x = /^(\d\d?)[/-](\d\d?)(?:[/-](\d{4}|\d\d))?$/.exec(d))) [m, a, y] = [+x[1], +x[2], x[3] ? +x[3] + (x[3].length === 2 ? 2000 : 0) : 0];
  else if ((x = /^([a-z]{3})[a-z]*\.? (\d\d?)(?:,? (\d{4}))?$/i.exec(d) ?? /^()()()$/.exec(d)) && x[1]) [m, a, y] = [MONTHS.indexOf(x[1].toLowerCase()) + 1, +x[2], x[3] ? +x[3] : 0];
  else if ((x = /^(\d\d?)[ -]([a-z]{3})[a-z]*[ -](\d{4}|\d\d)$/i.exec(d))) [a, m, y] = [+x[1], MONTHS.indexOf(x[2].toLowerCase()) + 1, +x[3] + (x[3].length === 2 ? 2000 : 0)];
  else return null;
  const two = (n: number) => String(n).padStart(2, "0"), of = (year: number) => `${year}-${two(m)}-${two(a)}`; if (!y) { y = +today.slice(0, 4); if (of(y) > today) y--; }
  const real = new Date(`${of(y)}T00:00:00Z`); return Number.isNaN(real.getTime()) || real.toISOString().slice(0, 10) !== of(y) ? null : of(y);
}
const MONTHS = ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"];
/** "2:30 PM", "14:30", "8am". Noon when it is left out. */
export function readTime(s: string): string | null { const t = s.trim(); if (!t) return "12:00"; const x = /(?:^|[ T])(\d{1,2})(?::(\d\d))?(?::\d\d)?\s*(a|p)?\.?m?\.?$/i.exec(t); if (!x || (!x[2] && !x[3])) return null; let h = +x[1]; const m = +(x[2] ?? 0), p = x[3]?.toLowerCase(); if (p) { if (h < 1 || h > 12) return null; h = (h % 12) + (p === "p" ? 12 : 0); } return h > 23 || m > 59 ? null : `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`; }
const WORDS: [Material, RegExp][] = [["drywall", /dry ?wall|sheet ?rock|gyp|\bgwb\b/i], ["plaster", /plaster|lath/i], ["subfloor", /sub-? ?floor|plywood|osb|sheathing|decking/i], ["framing", /fram|stud|joist|sill|plate|beam|lumber|2 ?x ?\d/i], ["hardwood", /hard ?wood|oak|maple|laminate|wood floor/i], ["trim", /trim|base ?board|cabinet|casing|door/i], ["concrete", /concrete|slab|block|cmu|brick|masonry/i], ["insulation", /insul|batt|cellulose/i]];
/** The firm's own word for a material. Null when it is one we don't know: it becomes "Something else". */
export const materialOf = (s: string): Material => { const n = norm(s); for (const [k, t] of Object.entries(MATERIALS)) if (n === k || n === t.toLowerCase()) return k as Material; return WORDS.find(([, r]) => r.test(s))?.[0] ?? (/^wood$/i.test(n) ? "framing" : "other"); };

const COLUMNS: [string, RegExp][] = [["job", /job|customer|client|project|loss|property|address/i], ["room", /room|area|chamber|zone/i], ["material", /material|substrate|surface/i], ["dry", /dry ?(std|standard)|standard|unaffected|baseline|reference|control/i], ["goal", /goal|target/i], ["spot", /spot|point|location|where|label|position|description|#/i], ["at", /date ?(and|\/|&)? ?time|^when$|timestamp|taken(?! by)/i], ["date", /date|^day$/i], ["time", /time|hour/i], ["value", /reading|moisture|value|\bmc\b|%|result|points/i], ["by", /tech|\bby\b|name/i]];
export interface SpotIn { room: string; label: string; material: Material; dry: number; goal: number; readings: { at: string; v: number }[]; known: "new" | "more" | "same" }
export interface JobIn { name: string; spots: SpotIn[]; dry: boolean; from: string; known: "new" | "more" | "same" }
export interface Read { rows: JobIn[]; problems: string[] }

export function readLog(text: string, ws: Actor, now: string, f: FirmRow): Read {
  const t = cells(text), head = t[0] ?? [], problems: string[] = [], day = local(now, f.timezone).slice(0, 10); if (t.length < 2) return { rows: [], problems: ["Paste the headings and at least one row."] }; if (t.length > 5001) return { rows: [], problems: ["That is more than 5,000 rows. Split the list."] };
  // a heading that is itself a date is a day's column
  const days = head.flatMap((h, i) => { const d = /\d/.test(h) ? readDate(h, day) : null; return d ? [{ i, d, time: readTime(/\d:\d\d/.test(h) ? h : "") ?? "12:00" }] : []; }), map = new Map<string, number>(); for (const [k, r] of COLUMNS) { const i = head.findIndex((h, i) => ![...map.values()].includes(i) && !days.some(d => d.i === i) && r.test(h)); if (i >= 0) map.set(k, i); }
  const has = (k: string) => map.has(k), long = !days.length, gone = [!has("job") && "the job", !has("room") && "the room", !has("spot") && !has("material") && "the spot", !has("dry") && !has("goal") && "the dry standard", long && !has("value") && "the reading", long && !has("at") && !has("date") && "the date"].filter(Boolean); if (gone.length) return { rows: [], problems: [`No column for ${gone.join(", or ")} was found. The first row must name the columns.`] };
  const jobs = new Map<string, { name: string; spots: Map<string, SpotIn> }>();
  t.slice(1).forEach((r, i) => {
    const get = (k: string) => (map.has(k) ? r[map.get(k)!] ?? "" : ""), bad = (s: string) => void problems.push(`Row ${i + 2}: ${s}`), N = (s: string) => num(s.replace(/\s*(%|mc|pts?|points)\.?$/i, "")), name = get("job"), room = get("room"), word = get("material") || get("spot"), label = get("spot") || get("material"); if (!name) return bad("no job."); if (!room) return bad("no room."); if (!label) return bad("no spot."); if (name.length > 120 || room.length > 80 || label.length > 80) return bad("a name is too long.");
    const key = norm(name), sk = `${norm(room)}\n${norm(label)}`, material = materialOf(word); let j = jobs.get(key); if (!j) jobs.set(key, (j = { name, spots: new Map() })); let s = j.spots.get(sk);
    if (!s) {
      const d = get("dry") ? N(get("dry")) : null, g = get("goal") ? N(get("goal")) : null; if (get("dry") && d === null) return bad(`"${get("dry")}" is not a dry standard.`); if (get("goal") && g === null) return bad(`"${get("goal")}" is not a goal.`); if (d === null && g === null) return bad("no dry standard and no goal.");
      const goal = g ?? goalOf(f, material, d!); if (goal === null) return bad("no goal. Add a column \"Goal\", or say under How we work how close to the dry standard counts as dry."); if (d !== null && goal < d) return bad("the goal is lower than the dry standard."); if (goal > 1000) return bad("the goal can't be right."); s = { room, label, material, dry: d ?? goal, goal, readings: [], known: "new" }; j.spots.set(sk, s);
    } else if (!long) return bad(`${room}, ${label} is in the list twice.`);
    const add = (d: string, time: string, raw: string) => { const v = N(raw); if (v === null || v > 1000) return bad(`"${raw}" is not a reading.`); const at = utc(`${d}T${time}`, f.timezone); if (at > now) return bad(`${d} ${time} has not come yet.`); if (at < "2000") return bad(`${d} is before the year 2000.`); if (s!.readings.some(q => q.at === at)) return bad(`two readings of ${label} at the same time.`); if (s!.readings.length >= 120) return bad("more than 120 readings of one spot."); s!.readings.push({ at, v }); };
    if (long) { const both = get("at"), d = readDate(both || get("date"), day), time = readTime(get("time") || (/\d:\d\d/.test(both || get("date")) ? both || get("date") : "")); if (!d) return bad(both || get("date") ? `"${both || get("date")}" is not a date.` : "no date."); if (!time) return bad(`"${get("time") || both}" is not a time.`); if (!get("value")) return bad("no reading."); add(d, time, get("value")); }
    else for (const d of days) { const raw = r[d.i] ?? ""; if (raw && !/^(-+|n\/?a|x)$/i.test(raw)) add(d.d, d.time, raw); }
  });
  const have = new Map(open(ws.data).map(j => [norm(j.row.name), j])), rows = [...jobs.values()].flatMap((j): JobIn[] => {
    const old = have.get(norm(j.name)), spots = [...j.spots.values()].filter(s => s.readings.length).map(s => { s.readings.sort((a, b) => a.at.localeCompare(b.at)); const o = old?.rooms.find(r => norm(r.row.name) === norm(s.room))?.spots.find(x => norm(x.row.label) === norm(s.label)); return { ...s, known: !o ? ("new" as const) : missingIn(s, o.readings).length ? ("more" as const) : ("same" as const) }; }); if (!spots.length) return [];
    return [{ name: j.name, spots, dry: spots.every(s => s.readings.at(-1)!.v <= s.goal), from: spots.map(s => s.readings[0].at).sort()[0], known: !old ? "new" : spots.some(s => s.known !== "same") ? "more" : "same" }];
  }); return { rows, problems };
}
const missingIn = (s: SpotIn, have: ReadingRow[]) => { const t = new Set(have.map(r => r.at)); return s.readings.filter(r => !t.has(r.at)); };

/** How many past forecasts are worked out again when an old log comes in. */
export const BACK = 150;
export function saveLog(ws: Actor, rows: JobIn[], f: FirmRow) {
  const add = rows.filter(r => r.known !== "same"), started = add.filter(r => r.known === "new" && !r.dry).length; if (started) roomFor(ws, started); let budget = BACK;
  return db().transaction(() => {
    const have = new Map(open(ws.data).map(j => [norm(j.row.name), j])); let made = 0, more = 0; const changed: { job: string; spots: Map<string, string[]> }[] = [];
    for (const r of [...add].sort((a, b) => a.from.localeCompare(b.from))) {
      const old = have.get(norm(r.name)), D = (x: string) => local(x, f.timezone).slice(0, 10), job = old?.row ?? ws.data.insert<JobRow>("job", { name: r.name, wet_on: D(r.from), imported: r.dry, closed: r.dry }), rooms = new Map(old?.rooms.map(x => [norm(x.row.name), x.row]) ?? []), spots = new Map<string, string[]>(); if (old) more++; else made++;
      for (const s of r.spots) {
        if (s.known === "same") continue; let room = rooms.get(norm(s.room)); if (!room) rooms.set(norm(s.room), (room = ws.data.insert<RoomRow>("room", { job_id: job.id, seq: next("room", "job_id", job.id), name: s.room })));
        const o = old?.rooms.find(x => x.row.id === room!.id)?.spots.find(x => norm(x.row.label) === norm(s.label)), seq = o ? 0 : next("spot", "room_id", room.id), [x, y] = PLACES[Math.max(0, seq - 1) % PLACES.length], spot = o?.row ?? ws.data.insert<SpotRow>("spot", { room_id: room.id, seq, label: s.label, material: s.material, dry: s.dry, goal: s.goal, x, y }), fresh = missingIn(s, o?.readings ?? []);
        for (const q of fresh) ws.data.insert("reading", { spot_id: spot.id, at: q.at, value: q.v, by_name: ws.userName, key: `log-${spot.id}-${q.at}` }); spots.set(spot.id, [...new Set(fresh.map(q => D(q.at)))]);
      }
      changed.push({ job: job.id, spots });
    }
    // oldest first, so that each job is told what the ones before it taught; past forecasts only for the latest spots
    const skip = Math.max(0, changed.reduce((a, c) => a + c.spots.size, 0) - budget); let i = 0;
    for (const c of changed) { const j = jobWith(ws.data, c.job), touched = new Map<string, Set<string>>(); for (const [id, days] of c.spots) { const s = j.rooms.flatMap(x => x.spots).find(x => x.row.id === id)!, third = s.readings[2] && local(s.readings[2].at, f.timezone).slice(0, 10), last = s.last && local(s.last.at, f.timezone).slice(0, 10); touched.set(id, new Set(i++ < skip ? [] : [third, last].filter((d): d is string => !!d && days.includes(d)))); } keep(ws, j, touched, true); }
    ws.record("log.added", null, undefined, `${made} new ${made === 1 ? "job" : "jobs"}, ${more} with new readings`); return { made, more };
  })();
}
/** Every reading as a spreadsheet. It can be pasted back. */
export function writeLog(ws: Actor): string {
  const f = firmOf(ws.data), q = (v: unknown) => { let s = String(v ?? ""); if (/^[=+\-@\t]/.test(s)) s = `'${s}`; return /[",\n]/.test(s) ? `"${s.replaceAll('"', '""')}"` : s; }, out: unknown[][] = [["Job", "Room", "Spot", "Material", "Dry standard", "Goal", "Date", "Time", "Reading", "Taken by"]];
  for (const j of open(ws.data)) for (const r of j.rooms) for (const s of r.spots) for (const x of s.readings) { const l = local(x.at, f.timezone); out.push([j.row.name, r.row.name, s.row.label, MATERIALS[s.row.material], s.row.dry, s.row.goal, l.slice(0, 10), l.slice(11), x.value, x.by_name]); }
  return `${out.map(r => r.map(q).join(",")).join("\r\n")}\r\n`;
}
