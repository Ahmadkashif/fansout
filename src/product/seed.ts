import { db } from "../server/db.ts";
import type { Scoped } from "../server/scoped.ts";
import { record } from "../server/audit.ts";
import { addDays, atMoment, local, today, utc } from "./clock.ts";
import { keep } from "./outlook.ts";
import { ran, spans } from "./off.ts";
import { makeReport } from "./report.ts";
import { type Actor, firmOf, type JobRow, jobWith, PLACES, type RoomRow, type SpotRow } from "./store.ts";
import type { Kind, Material } from "./words.ts";

type S = [label: string, material: Material, dry: number, first: number, speed: number, end?: number, at?: [number, number]];
type R = [name: string, length: number, width: number, spots: S[], machines: Partial<Record<Kind, number>>];
/** Hours that this made-up firm needs for most of the drop. */
const HOURS: Record<Material, number> = { drywall: 34, plaster: 76, subfloor: 52, framing: 56, hardwood: 100, concrete: 105, insulation: 38, trim: 46, other: 55 };
/** Fills a sample workspace. Used by "try it with sample data" and by `npm run seed`. Every name is made up. */
export function seedSample({ id, data }: { id: string; data: Scoped }) {
  const FIRM = "Tidewell Restoration", BOSS = "Renee Alvarado", TECH = ["Cody Marsh", "Lena Osei"], zone = "America/New_York"; db().prepare("update organization set name = ? where id = ? and exists (select 1 from workspace w where w.id = organization.id and w.sample = 1)").run(FIRM, id);
  /** The history shows when each step of the story happened. */
  const dated = (at: string, userName: string, action: string, subject?: string | null, before?: unknown, after?: unknown) => { record({ workspaceId: id, userId: null, userName }, action, subject, before, after); db().prepare("update audit set at = ? where id = (select max(id) from audit where workspace_id = ?)").run(at, id); };
  let clock = new Date().toISOString(); const as = (userName: string): Actor & { name: string } => ({ id, name: FIRM, userName, data, record: (action, subject, before, after) => dated(clock, userName, action, subject, before, after) }), ws = as(BOSS);
  let a = 4207; const u = () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }, z = () => Math.sqrt(-2 * Math.log(1 - u())) * Math.cos(2 * Math.PI * u());
  data.update("firm", firmOf(data).id, { address: "48 Culvert Street, Springfield", phone: "555-0118", email: "office@example.com", wood: 4, other: 5 }); const now = new Date().toISOString(), day0 = today(zone); let k = 0, m = 0;
  /** One job, `ago` days old. Read each morning until its rooms are down, or until `stop` days ago. */
  const job = (name: string, address: string, cause: string, ago: number, rooms: R[], more: Partial<JobRow> & { stop?: number; hour?: number; open?: string[]; /** machines off in one room overnight, that many days after the water came */ night?: { room: string; day: number; note: string } } = {}) => {
    const { stop = 0, hour = 9, open = [], night, ...row } = more, wet = addDays(day0, -ago), J = data.insert<JobRow>("job", { name, address, cause, wet_on: wet, imported: 0, created_at: utc(`${wet}T15:00`, zone), ...row }), tech = TECH[k++ % 2], touched = new Map<string, Set<string>>(), stamp = (d: string, min: number) => utc(`${d}T${String(hour + Math.floor(min / 60)).padStart(2, "0")}:${String(min % 60).padStart(2, "0")}`, zone);
    rooms.forEach(([rn, length, width, spots, machines], ri) => {
      const at0 = stamp(wet, 300), R = data.insert<RoomRow>("room", { job_id: J.id, seq: ri + 1, name: rn, length, width, created_at: at0 }), ends: string[] = [], offs = night?.room === rn ? [{ from_at: utc(`${addDays(wet, night.day)}T20:00`, zone), to_at: utc(`${addDays(wet, night.day + 1)}T07:30`, zone) }] : [], pace = Math.exp(0.16 * z());
      spots.forEach(([label, material, dry, first, speed, end = -0.03, place], si) => {
        const goal = dry + (["subfloor", "framing", "hardwood", "trim"].includes(material) ? 4 : 5), [x, y] = place ?? PLACES[si % PLACES.length], S = data.insert<SpotRow>("spot", { room_id: R.id, seq: si + 1, label, material, dry, goal, x, y, created_at: at0 }), days = new Set<string>(); touched.set(S.id, days); let below = 0;
        for (let i = 0; i <= ago - stop; i++) { const at = i ? stamp(addDays(wet, i), ri * 6 + si * 2) : stamp(wet, 330 + ri * 6 + si * 2); if (at > now) break; const h = ran(Date.parse(at0), Date.parse(at), spans(offs)), g = end + (1 - end) * Math.exp(-((h / (HOURS[material] * speed * pace)) ** 1.05)), v = Math.round(((end > 0 ? goal : dry) + (first - (end > 0 ? goal : dry)) * g * (1 + 0.025 * z())) * 10) / 10; data.insert("reading", { spot_id: S.id, at, value: Math.max(dry - 1, v), by_name: tech, key: `s-${S.id}-${i}`, created_at: at }); days.add(local(at, zone).slice(0, 10)); if (v <= goal) below++; if (below >= 2 && !open.includes(rn)) { ends.push(at); break; } if (below) ends[si] = at; }
      });
      for (const o of offs) { const by = stamp(addDays(wet, night!.day + 1), 2); data.insert("off_time", { room_id: R.id, ...o, note: night!.note, by_name: tech, created_at: by }); dated(by, tech, "off.added", rn, undefined, { ...o, note: night!.note }); }
      const reads = db().prepare("select max(r.at) at from reading r join spot s on s.id = r.spot_id where s.room_id = ?").get(R.id) as { at: string }, down = (db().prepare("select count(*) n from spot s where s.room_id = ? and (select value from reading r where r.spot_id = s.id order by r.at desc, r.rowid desc limit 1) > s.goal").get(R.id) as { n: number }).n === 0, done = down && !open.includes(rn), end = new Date(Date.parse(reads.at) + 20 * 60_000).toISOString(), out = done && end < now;
      if (out) { data.update("room", R.id, { dry_at: end, dry_by: tech, updated_at: end }); dated(end, tech, "room.dry", `${rn}, ${name}`, undefined, "All spots at or under their goals"); }
      for (const [kind, n] of Object.entries(machines) as [Kind, number][]) for (let i = 0; i < n; i++) data.insert("machine", { room_id: R.id, kind, label: `${kind === "fan" ? "A" : kind === "dehu" ? "D" : "X"}-${String(11 + (m++ % 48))}`, in_at: at0, in_by: tech, ...(out && { out_at: end, out_why: "dry", out_by: tech }) });
      for (let i = 0; i <= ago - stop; i += 1) { const at = i ? stamp(addDays(wet, i), ri * 6) : stamp(wet, 330 + ri * 6); if (at > now || at > end) break; data.insert("air", { room_id: R.id, at, temp: Math.round(72 + 8 * u()), rh: Math.round(30 + 32 * Math.exp(-i / 2.5) + 4 * u()), by_name: tech, key: `a-${R.id}-${i}` }); }
    });
    return { J, touched };
  };
  const old: [string, string, string, number, R[]][] = [
    ["Whitlock house", "17 Fern Lane", "Washing machine hose", 58, [["Laundry", 9, 8, [["Wall behind washer", "drywall", 8, 46, 1], ["Floor by door", "subfloor", 9, 31, 1]], { fan: 2, dehu: 1 }]]],
    ["Saint Brendan's hall", "200 Mercer Road", "Roof leak", 51, [["Hall, north side", 28, 16, [["North wall, low", "drywall", 9, 52, 1.1], ["Stage edge", "framing", 11, 30, 1], ["Oak floor", "hardwood", 8, 21, 0.9]], { fan: 5, dehu: 2 }]]],
    ["Iyer apartment", "9B Canal Court", "Dishwasher", 44, [["Kitchen", 12, 10, [["Under sink", "subfloor", 9, 34, 0.95], ["Wall by range", "drywall", 8, 40, 0.95], ["Toe kick", "trim", 10, 27, 1]], { fan: 3, dehu: 1 }]]],
    ["Dunning basement", "61 Quarry Road", "Sump failure", 38, [["Rec room", 22, 14, [["East wall", "drywall", 8, 55, 1.05], ["Studs, east wall", "framing", 11, 33, 1.1], ["Slab, middle", "concrete", 14, 38, 0.9]], { fan: 5, dehu: 2 }]]],
    ["Marlow dental", "330 Bridge Street", "Pipe burst", 30, [["Treatment room 2", 12, 11, [["Wall, low", "drywall", 8, 48, 0.9], ["Subfloor by chair", "subfloor", 10, 30, 1]], { fan: 3, dehu: 1, scrubber: 1 }]]],
    ["Okonkwo house", "5 Larkspur Drive", "Bath overflow", 23, [["Bathroom", 9, 7, [["Floor by tub", "subfloor", 9, 36, 1.1], ["Wall by tub", "drywall", 8, 44, 1.1]], { fan: 2, dehu: 1 }], ["Room below", 13, 11, [["Ceiling", "drywall", 8, 41, 1], ["Joist", "framing", 11, 28, 1.1]], { fan: 2, dehu: 1 }]]],
  ];
  const all: { J: JobRow; touched: Map<string, Set<string>>; old?: boolean }[] = []; for (const [n, ad, c, ago, rooms] of old) all.push({ ...job(n, ad, c, ago, rooms, { closed: 1, stop: Math.max(0, ago - 9) }), old: true });
  const H = job("Hollis house", "14 Beech Row", "Supply line upstairs", 4, [
    ["Living room", 20, 14, [["Baseboard, north wall", "drywall", 8, 58, 1.05, -0.03, [0.3, 0.12]], ["Oak by hearth", "hardwood", 8, 24, 0.8, -0.03, [0.74, 0.42]], ["Oak by window", "hardwood", 8, 19, 0.75, -0.03, [0.28, 0.72]]], { fan: 4, dehu: 1 }],
    ["Kitchen", 14, 12, [["Under sink", "subfloor", 9, 33, 1.7, 0.42, [0.2, 0.2]], ["Island, toe kick", "trim", 10, 26, 0.9, -0.03, [0.6, 0.55]], ["Wall by fridge", "drywall", 8, 47, 0.95, -0.03, [0.85, 0.2]]], { fan: 3, dehu: 1 }],
    ["Hall bath", 9, 6, [["Floor by toilet", "subfloor", 9, 27, 0.9, -0.03, [0.7, 0.5]], ["Wall, low", "drywall", 8, 43, 0.8, -0.03, [0.2, 0.3]]], { fan: 2 }],
  ], { claim: "CLM-20417", insurer: "Granite Mutual", adjuster: "Noor Haddad", adjuster_email: "noor@example.com", open: ["Hall bath"], night: { room: "Living room", day: 2, note: "switched off for the noise" } });
  all.push(H);
  all.push(job("Corner bakery", "88 Alder Street", "Water heater", 6, [["Shop floor", 18, 12, [["Counter wall", "drywall", 8, 45, 1, -0.03, [0.2, 0.3]], ["Slab by oven", "concrete", 14, 34, 0.6, 0.14, [0.7, 0.6]]], { fan: 3, dehu: 1 }], ["Store room", 10, 9, [["Shelf wall", "drywall", 8, 39, 0.9], ["Sill plate", "framing", 11, 25, 0.9]], { fan: 2, dehu: 1 }]], { hour: 8, claim: "GM-5520", insurer: "Granite Mutual" }));
  all.push(job("Petrov duplex, unit 2", "403 Oriole Avenue", "Toilet supply line", 2, [["Bedroom", 13, 12, [["Wall by bath", "drywall", 8, 50, 1, -0.03, [0.15, 0.35]], ["Floor by closet", "subfloor", 9, 29, 1, -0.03, [0.62, 0.68]]], { fan: 3, dehu: 1 }], ["Bath", 8, 7, [["Floor by toilet", "subfloor", 9, 38, 1], ["Vanity side", "trim", 10, 30, 1.1]], { fan: 2 }]], { hour: 7 }));
  all.push(job("Lakeside library", "1 Harbor Square", "Sprinkler head", 1, [["Children's room", 26, 18, [["Wall under window", "drywall", 8, 54, 1, -0.03, [0.5, 0.1]], ["Reading nook floor", "subfloor", 9, 33, 1, -0.03, [0.22, 0.62]], ["Book stack plinth", "trim", 10, 28, 1, -0.03, [0.78, 0.66]]], { fan: 6, dehu: 2, scrubber: 1 }]], { hour: 7 }));
  const fresh = data.insert<JobRow>("job", { name: "Abara condo", address: "27 Tern Place, unit 5", cause: "Ice maker line", wet_on: day0 }), fr = data.insert<RoomRow>("room", { job_id: fresh.id, seq: 1, name: "Kitchen", length: 13, width: 10 }); [["Behind fridge", "drywall", 8, 13], ["Floor by fridge", "subfloor", 9, 13]].forEach(([label, material, dry, goal], i) => data.insert("spot", { room_id: fr.id, seq: i + 1, label, material, dry, goal, x: PLACES[i][0], y: PLACES[i][1] })); for (let i = 0; i < 2; i++) data.insert("machine", { room_id: fr.id, kind: "fan", label: `A-${41 + i}`, in_at: now, in_by: TECH[1] });
  // each forecast is worked out with what was known at that time, job by job
  for (const j of all) { const full = jobWith(data, j.J.id); if (j.old) for (const s of full.rooms.flatMap(r => r.spots)) j.touched.set(s.row.id, new Set(s.readings.length > 2 ? [local(s.readings[2].at, zone).slice(0, 10)] : [])); keep({ id, data }, full, j.touched, true); }
  db().prepare("update said set later = 0 where workspace_id = ? and on_day >= ?").run(id, addDays(day0, -45));
  clock = new Date(Date.parse(now) - 26 * 3600_000).toISOString(); const n = atMoment(new Date(Date.parse(now) - 26 * 3600_000).toISOString(), () => makeReport(ws, H.J.id, { note: "The kitchen subfloor is slow. We will open the cabinet base and look." })), asked = new Date(Date.parse(now) - 22 * 3600_000).toISOString(); data.update("report", n.id, { sent_to: "noor@example.com", sent_at: new Date(Date.parse(now) - 25 * 3600_000).toISOString() });
  data.insert("question", { report_id: n.id, name: "Noor Haddad", text: "Why is a second dehumidifier needed in the kitchen?", created_at: asked, reply: "The cabinet base holds water and the subfloor there has hardly moved since the second day. The living room unit can't reach it.", reply_by: BOSS, reply_at: new Date(Date.parse(now) - 20 * 3600_000).toISOString() }); data.insert("question", { report_id: n.id, name: "Noor Haddad", text: "Thank you. When do you expect to open the cabinet?", created_at: new Date(Date.parse(now) - 3 * 3600_000).toISOString() }); for (const h of [22, 3]) dated(new Date(Date.parse(now) - h * 3600_000).toISOString(), "Noor Haddad (by link)", "report.asked", `Hollis house, report ${n.number}`);
  clock = now; as(TECH[0]).record("readings.saved", "Hollis house", undefined, "Kitchen, Under sink and 7 more");
}
