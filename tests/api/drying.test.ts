import { expect, test } from "vitest";
import { local, ZONES } from "@/product/clock";
import { allSaid, lastSaid, sayOn, score, view } from "@/product/outlook";
import { machineDays, shownOf, STATEMENT } from "@/product/report";
import { clock, ran, spans } from "@/product/off";
import { says } from "@/product/when";
import { engineSpot, every, jobWith, open, type ReportRow, type SaidRow } from "@/product/store";
import { MACHINES, MATERIALS, WHY } from "@/product/words";
import { db } from "@/server/db";
import { scoped } from "@/server/scoped";
import { pdfText } from "../pdf";
import { ago, asked, house, jobOf, link, read, reported, roomOf, spotOf, when, ZONE } from "./house";
import { Browser, join, lastMail, signUp } from "./helpers";

const why = async (r: Response) => [r.status, (await r.json()).error];
const paper = async (r: Response) => (await pdfText(new Uint8Array(await r.arrayBuffer()))).join(" ").replace(/\s+/g, " ");

test("three readings give a likely day and a range for each spot, and the room waits for its slowest", async () => {
  const p = await signUp(), h = await house(p), j = await p.ok("GET", `/api/jobs/${h.job}`), [r] = j.rooms; expect(j.state).toBe("drying");
  for (const s of r.spots) { expect(s.said.n).toBe(3); expect(s.said.low <= s.said.mid && s.said.mid <= s.said.high).toBe(true); expect(s.said.mid > s.last.at).toBe(true); expect(s.said.stalled).toBe(0); }
  expect(r.expect.mid).toBe([...r.spots.map((s: { said: SaidRow }) => s.said.mid)].sort().at(-1)); expect(j.expect).toEqual(r.expect);
});
test("a phone that sends its readings twice saves them once, and says what each number means", async () => {
  const p = await signUp(), job = await jobOf(p), room = await roomOf(p, job), spot = await spotOf(p, room), body = { save: [{ key: "phone-1", spot_id: spot, at: when(1), value: "41.5" }], air: [{ key: "phone-2", room_id: room, at: when(1), temp: 75, rh: 50 }] };
  const a = await p.ok("PUT", `/api/jobs/${job}/readings`, body), b = await p.ok("PUT", `/api/jobs/${job}/readings`, body); expect([a.saved, a.air, b.saved, b.air]).toEqual([1, 1, 0, 0]); expect(b.ids).toEqual(a.ids); expect(a.rooms[0].spots[0].say).toMatch(/^Probably /);
  expect(await why(await p.call("PUT", `/api/jobs/${job}/readings`, { save: [{ key: "phone-3", spot_id: spot, at: new Date(Date.now() + 3600_000).toISOString(), value: 30 }] }))).toEqual([400, "That time has not come yet."]);
  expect(await why(await p.call("PUT", `/api/jobs/${job}/readings`, { save: [{ key: "phone-4", spot_id: spot, at: when(40), value: 30 }] }))).toEqual([400, "That is before the water came."]);
  const other = await house(p, "Elsewhere"); expect((await p.call("PUT", `/api/jobs/${job}/readings`, { save: [{ key: "phone-5", spot_id: other.spots[0], at: when(1), value: 30 }] })).status).toBe(404);
});
test("no forecast opens the door: a room is signed only when a person has measured every spot at its goal today", async () => {
  const p = await signUp(), { job, room, spots, machine } = await house(p), sign = () => p.call("PATCH", `/api/rooms/${room}`, { dry: true, dry_note: "Checked behind the fridge" }), out = (w: string) => p.call("PATCH", `/api/machines/${machine}`, { do: "out", why: w });
  expect(await why(await sign())).toEqual([409, expect.stringContaining("Wall by fridge reads 25, over its goal of 13")]); expect(await why(await out("dry"))).toEqual([409, expect.stringContaining("not signed off as dry")]);
  await read(p, job, spots[0], 12, 0); expect(await why(await sign())).toEqual([409, "Not yet. Under sink reads 22.5, over its goal of 13."]);
  await read(p, job, spots[1], 13, 0); expect((await p.ok("GET", `/api/jobs/${job}`)).state).toBe("ready"); expect((await out("dry")).status).toBe(409);
  const { room: signed } = await (await sign()).json(); expect(signed).toMatchObject({ dry_by: expect.any(String), dry_note: "Checked behind the fridge" }); expect(db().prepare("select user_id, after from audit where workspace_id = ? and action = 'room.dry'").get(p.ws)).toEqual({ user_id: p.userId, after: "Wall by fridge 12, Under sink 13" });
  expect((await out("dry")).status).toBe(200); expect((await p.ok("PATCH", `/api/machines/${machine}`, { do: "back" })).machine.out_at).toBeNull();
  // a later reading over the goal takes the signature back
  await p.ok("PATCH", `/api/readings/${(db().prepare("select id from reading where spot_id = ? order by at desc").get(spots[1]) as { id: string }).id}`, { value: 16 }); expect((await p.ok("GET", `/api/jobs/${job}`)).rooms[0].dry_at).toBeNull(); expect((await out("dry")).status).toBe(409); expect(db().prepare("select after from audit where workspace_id = ? and action = 'room.reopened'").get(p.ws)).toEqual({ after: "Under sink is over its goal" });
});
test("yesterday's dry reading is not enough to sign today", async () => {
  const p = await signUp(), job = await jobOf(p), room = await roomOf(p, job), spot = await spotOf(p, room, "Wall"); expect(await why(await p.call("PATCH", `/api/rooms/${room}`, { dry: true }))).toEqual([409, "Not yet. Wall was never measured."]); await read(p, job, spot, 40, 3); await read(p, job, spot, 11, 1);
  expect(await why(await p.call("PATCH", `/api/rooms/${room}`, { dry: true }))).toEqual([409, "Not yet. Wall was not measured today."]); const empty = await roomOf(p, job, "Hall"); expect((await p.call("PATCH", `/api/rooms/${empty}`, { dry: true })).status).toBe(409);
});
test("a spot that nearly stops far above its goal is called stalled, with the numbers", async () => {
  const p = await signUp(), job = await jobOf(p, "Stuck", 5), room = await roomOf(p, job), spot = await spotOf(p, room, "Under sink", { material: "subfloor", dry: 9 }); for (const [d, v] of [[5, 33], [4, 30], [3, 29.2], [2, 28.9], [1, 28.8], [0, 28.7]]) await read(p, job, spot, v, d);
  const j = await p.ok("GET", `/api/jobs/${job}`); expect(j.state).toBe("stalled"); expect(j.rooms[0].spots[0].why).toBe("It fell 0.2 in 2 days and is 15.7 over its goal of 13%.");
});
test("every material and every time zone on offer gives a forecast, and every machine and reason is kept", async () => {
  const p = await signUp(), job = await jobOf(p, "All of it", 4), room = await roomOf(p, job);
  for (const m of Object.keys(MATERIALS)) { const s = await spotOf(p, room, m, { material: m, dry: 10, goal: 14 }); for (const [d, v] of [[3, 40], [2, 31], [1, 25]]) await read(p, job, s, v, d); }
  for (const s of (await p.ok("GET", `/api/jobs/${job}`)).rooms[0].spots) expect([s.material, s.said?.mid > s.last.at, s.said?.high === null || s.said?.low <= s.said?.high]).toEqual([s.material, true, true]);
  for (const [zone] of ZONES) { expect((await p.ok("PATCH", "/api/firm", { timezone: zone })).firm.timezone).toBe(zone); const s = await spotOf(p, room, zone); const got = await read(p, job, s, 30, 1); expect([zone, got.rooms[0].spots.at(-1).say]).toEqual([zone, expect.stringMatching(/^Probably /)]); const said = scoped(p.ws).list<SaidRow>("said", { where: { spot_id: s } })[0]; expect(said.on_day).toBe(local(when(1), zone).slice(0, 10)); }
  await p.ok("PATCH", "/api/firm", { timezone: ZONE }); expect((await p.call("PATCH", "/api/firm", { timezone: "Mars/Base" })).status).toBe(400);
  for (const kind of Object.keys(MACHINES)) expect((await p.ok("POST", `/api/rooms/${room}/machines`, { kind, count: 2, label: "N" })).machines.map((m: { kind: string; label: string }) => [m.kind, m.label])).toEqual([[kind, "N 1"], [kind, "N 2"]]);
  const ready = await roomOf(p, job, "Ready"), spot = await spotOf(p, ready), to = await roomOf(p, job, "Next"); await read(p, job, spot, 9, 0); await p.ok("PATCH", `/api/rooms/${ready}`, { dry: true });
  for (const w of Object.keys(WHY)) { const id = (await p.ok("POST", `/api/rooms/${ready}/machines`, { kind: "fan" })).machines[0].id, m = (await p.ok("PATCH", `/api/machines/${id}`, { do: "out", why: w, note: "n" })).machine; expect([m.out_why, m.out_by !== null]).toEqual([w, true]); }
  const id = (await p.ok("POST", `/api/rooms/${ready}/machines`, { kind: "dehu", label: "D-1" })).machines[0].id, m = (await p.ok("PATCH", `/api/machines/${id}`, { do: "move", room_id: to })).machine; expect([m.room_id, m.label, m.out_at]).toEqual([to, "D-1", null]); expect(scoped(p.ws).find<{ out_why: string }>("machine", id)!.out_why).toBe("moved");
});
test("what was said uses only what was known that day", async () => {
  const p = await signUp(), h = await house(p), data = scoped(p.ws), full = jobWith(data, h.job), s = full.rooms[0].spots[0], day = local(s.readings[1].at, ZONE).slice(0, 10), then = sayOn([], full, s, day, ZONE)!;
  await p.ok("DELETE", `/api/readings/${s.readings[2].id}`); for (const x of full.rooms[0].spots.slice(1)) await p.ok("DELETE", `/api/readings/${x.readings[2].id}`); const less = jobWith(data, h.job); expect(sayOn([], less, less.rooms[0].spots[0], day, ZONE)).toEqual(then); expect(then.n).toBe(2);
});
test("the score sets the first forecast against the day it read dry, and undoing a reading takes it back", async () => {
  const p = await signUp(), job = await jobOf(p, "Scored", 5), room = await roomOf(p, job), spot = await spotOf(p, room); for (const [d, v] of [[4, 50], [3, 33], [2, 23], [1, 16.5], [0, 12]]) await read(p, job, spot, v, d);
  // typed today, so the forecasts of the past days are marked as worked out afterwards
  const data = scoped(p.ws), get = (later: boolean) => score(open(data), allSaid(data), later), s = get(true)!; expect([s.n, s.dropN, get(false)]).toEqual([1, 1, null]); expect(s.ours).toBeLessThan(1);
  // the line from 16.5 to 12 meets 13 after 3.5 of 4.5 points: 3 days and 0.78 of the last one
  const t = data.list<{ took: number }>("spot", { where: { id: spot } })[0].took / 24, last = (Date.parse(when(0)) - Date.parse(when(1))) / 864e5; expect(t).toBeCloseTo((Date.parse(when(1)) - Date.parse(when(4))) / 864e5 + (3.5 / 4.5) * last, 2);
  await p.ok("DELETE", `/api/readings/${(db().prepare("select id from reading where spot_id = ? and value = 12").get(spot) as { id: string }).id}`); expect(get(true)).toBeNull();
});
test("goals follow the firm's own rule, only owners set it, and nothing is suggested before", async () => {
  const p = await signUp(), room = await roomOf(p, await jobOf(p)), add = (v: object) => p.call("POST", `/api/rooms/${room}/spots`, { label: "S", dry: 9, ...v }); expect(await why(await add({ material: "framing" }))).toEqual([400, expect.stringContaining("Write the goal")]); await p.ok("PATCH", "/api/firm", { wood: 4, other: "" });
  expect((await (await add({ material: "framing" })).json()).spot.goal).toBe(13); expect((await add({ material: "drywall" })).status).toBe(400); expect(await why(await add({ material: "drywall", goal: 8 }))).toEqual([400, "The goal can't be lower than the dry standard."]);
  const guest = await join(p); expect((await guest.call("PATCH", "/api/firm", { wood: 9 })).status).toBe(403); expect((await guest.get("/api/firm")).status).toBe(200);
});
test("spots, machines and jobs can be put right, and the log keeps what was measured", async () => {
  const p = await signUp(), { job, room, spots, machine } = await house(p); expect((await p.call("DELETE", `/api/spots/${spots[0]}`)).status).toBe(409); await p.ok("PATCH", `/api/spots/${spots[0]}`, { gone: "Cut out and thrown away" }); const state = async () => (await p.ok("GET", `/api/jobs/${job}`)).rooms[0].spots[0].state; expect(await state()).toBe("gone"); await p.ok("PATCH", `/api/spots/${spots[0]}`, { gone: null }); expect(await state()).toBe("wet");
  await p.ok("PATCH", `/api/spots/${spots[0]}`, { goal: 26 }); expect(await state()).toBe("ok"); await p.ok("PATCH", `/api/spots/${spots[0]}`, { goal: 13 }); expect(await state()).toBe("wet");
  expect(await why(await p.call("PATCH", `/api/jobs/${job}`, { closed: true }))).toEqual([409, "1 machine is still on this job. Take it out first."]); await p.ok("PATCH", `/api/machines/${machine}`, { do: "out", why: "asked" }); await p.ok("PATCH", `/api/jobs/${job}`, { closed: true }); expect((await p.post(`/api/rooms/${room}/machines`, { kind: "fan" })).status).toBe(409); await p.ok("PATCH", `/api/jobs/${job}`, { closed: false });
  expect((await p.post("/api/jobs", { name: "Later", wet_on: ago(-2) })).status).toBe(400);
});
test("machine days: a day of 24 hours that has begun counts", () => {
  const d = (a: string, b: string | null, now = "2027-01-09T00:00:00.000Z") => machineDays({ in_at: a, out_at: b }, now); expect([d("2027-01-04T15:00:00.000Z", "2027-01-05T14:00:00.000Z"), d("2027-01-04T15:00:00.000Z", "2027-01-05T15:00:00.000Z"), d("2027-01-04T15:00:00.000Z", "2027-01-05T15:01:00.000Z"), d("2027-01-04T15:00:00.000Z", "2027-01-04T15:00:00.000Z"), d("2027-01-04T00:00:00.000Z", null)]).toEqual([1, 1, 2, 1, 5]);
});
test("the report is frozen, reads right on paper, goes by email, and a newer one closes the old link", async () => {
  const p = await signUp("Tidewell"), r = await reported(p, "Mill House"), text = await paper(await p.get(`/api/reports/${r.id}/file`)); for (const w of ["Mill House", "Tidewell", "Noor Haddad", "C-1", "Under sink", "22.5", "A-1", "SECRET-A", STATEMENT]) expect(text).toContain(w); expect(text).not.toMatch(/\?\d|\u{fffd}|undefined|NaN/u);
  await p.ok("PATCH", `/api/jobs/${r.job_id}`, { name: "Renamed" }); expect(await paper(await p.get(`/api/reports/${r.id}/file`))).toBe(text);
  await p.ok("PATCH", `/api/reports/${r.id}`, { do: "send", to: "noor@example.com" }); const mail = lastMail("noor@example.com")!; expect(mail.body).toContain("never a clearance"); const token = /\/s\/([\w-]+)/.exec(mail.body)![1], eng = new Browser(), file = await eng.get(`/api/shared/${token}`); expect(await paper(file)).toBe(text);
  await p.ok("POST", `/api/jobs/${r.job_id}/reports`, {}); expect(scoped(p.ws).find<ReportRow>("report", r.id)!.state).toBe("replaced"); expect((await eng.post(`/api/shared/${token}`, { name: "Noor", text: "Still?" })).status).toBe(409);
});
test("an adjuster asks by link, the answer has a name, and a withdrawn report is gone", async () => {
  const p = await signUp(), q = await asked(p), a = (await p.ok("PATCH", `/api/questions/${q}`, { reply: "Because it is wet." })).question; expect(a).toMatchObject({ reply: "Because it is wet.", reply_by: expect.any(String) }); const token = await link(p, a.report_id); await p.ok("PATCH", `/api/reports/${a.report_id}`, { do: "withdraw" }); expect((await new Browser().get(`/api/shared/${token}`)).status).toBe(404);
  const empty = await jobOf(p, "Empty"); expect(await why(await p.post(`/api/jobs/${empty}/reports`, {}))).toEqual([400, "Take the first readings before you write a report."]);
});
test("the sample fills every screen: each state, open and finished jobs, a report with an open question", async () => {
  const b = new Browser(); await b.ok("POST", "/api/sample"); const { jobs } = await b.ok("GET", "/api/jobs"), ws = (db().prepare("select workspace_id w from job where id = ?").get(jobs[0].id) as { w: string }).w, data = scoped(ws), said = lastSaid(ws), views = open(data, { closed: 0 }).map(j => view(j, said)), states = new Set(views.flatMap(v => v.rooms.map(r => r.state)));
  expect([...states].sort()).toEqual(["dry", "drying", "new", "ready", "stalled"]); expect(jobs.filter((j: { closed: number }) => j.closed).length).toBeGreaterThan(5); expect(score(open(data), allSaid(data), false)!.n).toBeGreaterThan(10); const rep = data.list<ReportRow>("report", every)[0]; expect(shownOf(rep).machineDays).toBeGreaterThan(0); expect(data.list<{ reply: string | null }>("question", every).map(q => q.reply === null).sort()).toEqual([false, true]); expect((await b.get(`/api/reports/${rep.id}/file`)).status).toBe(200);
  // nobody took a reading or came with a machine in the future, and machine numbers are not in two rooms at once
  const now = new Date().toISOString(); for (const t of ["reading", "air"]) expect((db().prepare(`select max(at) m from ${t} where workspace_id = ?`).get(ws) as { m: string }).m <= now).toBe(true); expect(db().prepare("select label from machine where workspace_id = ? and out_at is null group by label having count(*) > 1").all(ws)).toEqual([]);
});

const mark = (p: Awaited<ReturnType<typeof signUp>>, room: string, from: string, to: string, more: object = {}) => p.call("POST", `/api/rooms/${room}/off`, { do: "off", from_at: from, to_at: to, ...more }), plus = (at: string, h: number) => new Date(Date.parse(at) + h * 3600_000).toISOString();
test("hours when the machines were off are not drying time: the day moves by them, and the past stays as it was said", async () => {
  const p = await signUp(), h = await house(p), data = scoped(p.ws), said = () => data.list<SaidRow>("said", { where: { spot_id: h.spots[0] }, order: "on_day" }), took = async () => (await p.ok("GET", `/api/jobs/${h.job}`)).rooms[0].spots[0].said.mid as string, last = when(1);
  // both spots were read one after the other; a first change and its undo bring them to the same knowledge
  const first = await (await mark(p, h.room, plus(last, 1), plus(last, 2))).json(); await p.ok("DELETE", `/api/off/${first.offs[0].id}`); const before = said(), old = await took();
  // two hours off after the last reading: the same drying hours are left, so every moment is two hours later
  const r = await mark(p, h.room, plus(last, 1), plus(last, 3), { note: "Power cut" }); expect(r.status).toBe(200); expect(Date.parse(await took()) - Date.parse(old)).toBeCloseTo(2 * 3600_000, -2); expect(said().slice(0, -1)).toEqual(before.slice(0, -1));
  const id = (await r.json()).offs[0].id; expect((await p.ok("PATCH", `/api/off/${id}`, { to_at: plus(last, 2) })).off.note).toBe("Power cut"); expect(Date.parse(await took()) - Date.parse(old)).toBeCloseTo(3600_000, -2); await p.ok("DELETE", `/api/off/${id}`); expect(await took()).toBe(old);
  // between two readings: the same drop in fewer drying hours means a quicker spot
  await mark(p, h.room, plus(when(2), 2), plus(when(2), 14)); const spot = jobWith(data, h.job).rooms[0].spots[0]; expect(engineSpot(spot).readings.map(x => Math.round(x.h))[2]).toBe(Math.round((Date.parse(when(1)) - Date.parse(when(3))) / 3600_000) - 12);
});
test("times that can't be right are refused, a power cut marks every open room, and double hours count once", async () => {
  const p = await signUp(), { job, room } = await house(p), other = await roomOf(p, job, "Hall"), a = plus(when(2), 1), b = plus(when(2), 5); expect(await why(await mark(p, room, b, a))).toEqual([400, expect.stringContaining("went on again after")]); expect(await why(await mark(p, room, a, plus(new Date().toISOString(), 5)))).toEqual([400, expect.stringContaining("has not come yet")]); expect(await why(await mark(p, room, when(40), a))).toEqual([400, "That is before the water came."]);
  const { offs } = await (await mark(p, room, a, b, { all: true })).json(); expect(offs.map((o: { room_id: string }) => o.room_id).sort()).toEqual([room, other].sort()); expect((await mark(p, room, plus(a, 1), plus(b, 1))).status).toBe(409);
  expect(spans([{ from_at: a, to_at: b }, { from_at: plus(a, 2), to_at: plus(b, 1) }])).toHaveLength(1); const s = spans([{ from_at: a, to_at: b }]), t0 = Date.parse(when(3)); for (const h of [0, 10, 24.9, 25.1, 80]) expect(ran(t0, clock(t0, h, s), s)).toBeCloseTo(h, 6);
});
test("a spot that stops falling all at once brings the question, and either answer settles it", async () => {
  const start = async () => { const p = await signUp(), job = await jobOf(p, "Night", 4), room = await roomOf(p, job), spot = await spotOf(p, room, "Wall"); for (const [d, v] of [[3, 52], [2, 37], [1, 27]]) expect((await read(p, job, spot, v, d)).rooms[0].asks).toEqual([]); return { p, job, room, spot, got: await read(p, job, spot, 26.8, 0) }; };
  const a = await start(); expect(a.got.rooms[0].asks).toEqual(["Wall"]); const yes = await (await mark(a.p, a.room, plus(when(1), 0.5), plus(when(0), -0.1), { note: "Breaker" })).json(); expect(yes.rooms[0].asks).toEqual([]); expect(yes.rooms[0].spots[0].say).not.toContain("machines ran");
  const b = await start(), no = await b.p.ok("POST", `/api/rooms/${b.room}/off`, { do: "ran" }); expect(no.rooms[0].asks).toEqual([]); expect(no.rooms[0].spots[0].say).toContain("The machines ran, so look behind it."); expect(db().prepare("select after from audit where workspace_id = ? and action = 'off.no'").get(b.p.ws)).toEqual({ after: "Wall" });
});
test("a spot that levels off over its goal says beside the day that it may not get there", async () => {
  const p = await signUp(), job = await jobOf(p, "Leak", 5), room = await roomOf(p, job), wet = await spotOf(p, room, "Under sink"), dry = await spotOf(p, room, "Wall"); let say: string[] = []; for (const [d, a, b] of [[4, 40, 48], [3, 30, 33], [2, 25, 24.3], [1, 22.5, 18.9], [0, 21.2, 15.4]]) { await read(p, job, wet, a, d); say = (await read(p, job, dry, b, d)).rooms[0].spots.map((s: { say: string }) => s.say); }
  expect(say[0]).toMatch(/or it may not get there: look behind it|^Stalled/); expect(say[1]).toMatch(/^Probably /); expect(say[1]).not.toContain("may not get there"); const { expect: e } = (await p.ok("GET", `/api/jobs/${job}`)).rooms[0]; if (!say[0].startsWith("Stalled")) expect(e.doubt).toBe("Under sink");
  expect(says({ mid: "2027-01-08", low: "2027-01-07", high: "2027-01-11", late: false, doubt: "" }, "2027-01-04")).toBe("Probably Fri, Jan 8, or it may not get there: look behind it. Likely range Thu, Jan 7 to Mon, Jan 11."); expect(says({ mid: "2027-01-08", low: "2027-01-07", high: "2027-01-11", late: false, doubt: null }, "2027-01-04")).toBe("Probably Fri, Jan 8, likely range Thu, Jan 7 to Mon, Jan 11.");
});
test("a report on a spot that has stalled says that it may not get there", async () => {
  const p = await signUp(), job = await jobOf(p, "Stuck", 6), room = await roomOf(p, job), spot = await spotOf(p, room, "Under sink"); let last = ""; for (const [d, v] of [[5, 40], [4, 32], [3, 29], [2, 28.5], [1, 28.4], [0, 28.3]]) last = (await read(p, job, spot, v, d)).rooms[0].spots[0].say; expect(last).toMatch(/^Stalled/);
  const { report } = await p.ok("POST", `/api/jobs/${job}/reports`, {}); expect(shownOf(report).rooms[0].expect!.doubt).toBe("Under sink"); expect((await paper(await p.get(`/api/reports/${report.id}/file`))).replace(/\s+/g, " ")).toContain("Under sink may not get there");
});
test("the report lists the hours without machines, and a report from before they were recorded still opens", async () => {
  const p = await signUp(), h = await house(p); await mark(p, h.room, plus(when(2), 1), plus(when(2), 11), { note: "Power cut" }); const { report } = await p.ok("POST", `/api/jobs/${h.job}/reports`, {}), text = await paper(await p.get(`/api/reports/${report.id}/file`)); expect(text).toContain("10 hours, Power cut. Marked by"); expect(text).toContain("has not been tested on real rooms"); expect(text).not.toMatch(/out of 10|\?\d/);
  const s = shownOf(report); for (const r of s.rooms) { delete r.off; if (r.expect) delete r.expect.doubt; } db().prepare("update report set shown = ? where id = ?").run(JSON.stringify(s), report.id); const old = await paper(await p.get(`/api/reports/${report.id}/file`)); expect(old).toContain("Under sink"); expect(old).not.toMatch(/undefined|Power cut/);
});
