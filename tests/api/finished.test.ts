import { expect, test } from "vitest";
import { detail } from "@/product/history";
import { db } from "@/server/db";
import { house, jobOf, link, read, reported, roomOf, spotOf, ZONE } from "./house";
import { join, type Person, signUp } from "./helpers";

type Made = Awaited<ReturnType<typeof house>>;
const PATHS = (h: Made) => [`/api/readings/${h.reading}`, `/api/air/${h.air}`, `/api/machines/${h.machine}`, `/api/rooms/${h.room}`, `/api/jobs/${h.job}`];
const team = async () => { const o = await signUp(); return { o, m: await join(o) }; };
const sign = async (p: Person, h: Made) => { await read(p, h.job, h.spots[0], 12, 0); await read(p, h.job, h.spots[1], 13, 0); await p.ok("PATCH", `/api/rooms/${h.room}`, { dry: true, dry_note: "Checked behind the fridge" }); };
const close = async (p: Person, h: Made) => { await p.ok("PATCH", `/api/machines/${h.machine}`, { do: "out", why: "asked", note: "They called" }); await p.ok("PATCH", `/api/jobs/${h.job}`, { closed: true }); };
const report = async (p: Person, h: Made) => (await p.ok("POST", `/api/jobs/${h.job}/reports`, {})).report.id as string;
const line = (p: Person, action: string) => db().prepare("select before, after from audit where workspace_id = ? and action = ? order by id desc").get(p.ws, action) as { before: string | null; after: string | null };
/** A member is refused and told whom to ask. Nothing is gone. */
async function refused(o: Person, m: Person, paths: string[]) {
  const all = () => ["job", "room", "spot", "reading", "air", "machine", "off_time", "report"].map(t => (db().prepare(`select count(*) n from ${t} where workspace_id = ?`).get(o.ws) as { n: number }).n), before = all();
  for (const path of paths) { const r = await m.call("DELETE", path), { error } = await r.json(); expect([path, r.status]).toEqual([path, 403]); expect(error).toMatch(/Only an owner can delete it\. Ask person\d+\.$/); }
  expect(all()).toEqual(before);
}

test("work that is not finished stays free: a member can delete every part of it", async () => {
  const { o, m } = await team(), h = await house(o); await report(m, h);
  for (const path of PATHS(h)) await m.ok("DELETE", path);
});
test("a signed room, and the job that holds it, can only be deleted by an owner, also after the signature is taken back", async () => {
  const { o, m } = await team(), h = await house(o); await sign(m, h); await refused(o, m, PATHS(h));
  await m.ok("PATCH", `/api/rooms/${h.room}`, { dry: false }); await refused(o, m, PATHS(h));
  for (const path of PATHS(h)) await o.ok("DELETE", path);
});
test("a closed job can only be deleted by an owner, also after it is opened again", async () => {
  const { o, m } = await team(), h = await house(o); await close(m, h); await refused(o, m, PATHS(h)); await m.ok("PATCH", `/api/jobs/${h.job}`, { closed: false }); await refused(o, m, PATHS(h)); await o.ok("DELETE", `/api/jobs/${h.job}`);
});
test("a report that went out by email or by link keeps its job, also after it is withdrawn", async () => {
  for (const out of [(p: Person, id: string) => p.ok("PATCH", `/api/reports/${id}`, { do: "send", to: "noor@example.com" }), (p: Person, id: string) => link(p, id)]) {
    const { o, m } = await team(), h = await house(o), id = await report(m, h); await out(m, id); await m.ok("PATCH", `/api/reports/${id}`, { do: "withdraw" }); await refused(o, m, PATHS(h));
  }
});
test("what comes after a report is as free as before, until the next one goes out", async () => {
  const { o, m } = await team(), h = await house(o); await link(m, await report(m, h));
  const room = await roomOf(m, h.job, "Hall"), spot = await spotOf(m, room), { ids } = await read(m, h.job, h.spots[0], 91, 0); await m.ok("DELETE", `/api/readings/${Object.values(ids)[0]}`); await m.ok("DELETE", `/api/spots/${spot}`); await m.ok("DELETE", `/api/rooms/${room}`);
  const next = await roomOf(m, h.job, "Bath"), empty = await spotOf(m, next); await link(m, await report(m, h)); await refused(o, m, [`/api/spots/${empty}`, `/api/rooms/${next}`]);
});
test("one signed room does not lock the others", async () => {
  const { o, m } = await team(), h = await house(o), room = await roomOf(m, h.job, "Hall"); await sign(m, h); await m.ok("DELETE", `/api/rooms/${room}`);
});
test("a wrong import can be taken out, and an old job that was opened and closed here can't", async () => {
  const { o, m } = await team(), add = (name: string) => db().prepare("insert into job (id, workspace_id, name, wet_on, imported, closed) values (?, ?, ?, '2026-11-01', 1, 1)").run(name, o.ws, name); add("old-job-1"); add("old-job-2");
  await m.ok("DELETE", "/api/jobs/old-job-1"); await m.ok("PATCH", "/api/jobs/old-job-2", { closed: false }); await m.ok("PATCH", "/api/jobs/old-job-2", { closed: true }); await refused(o, m, ["/api/jobs/old-job-2"]);
});
test("a signature on a closed job is not taken back before the job is opened", async () => {
  const { o, m } = await team(), h = await house(o); await sign(m, h); await close(m, h); const r = await m.call("PATCH", `/api/rooms/${h.room}`, { dry: false }); expect([r.status, (await r.json()).error]).toEqual([409, "This job is closed. Open it again first."]);
  await m.ok("PATCH", `/api/jobs/${h.job}`, { closed: false }); await m.ok("PATCH", `/api/rooms/${h.room}`, { dry: false });
});
test("the history keeps the signature, the note, the machine's days and the answer that were replaced", async () => {
  const { o, m } = await team(), h = await house(o); await sign(m, h); await m.ok("PATCH", `/api/rooms/${h.room}`, { dry: false }); const undone = line(o, "room.undone"); expect(JSON.parse(undone.before!)).toMatchObject({ dry_by: expect.stringMatching(/^person/), dry_at: expect.any(String), dry_note: "Checked behind the fridge" }); expect(detail(undone.after, undone.before, ZONE)).toMatch(/^Before: signed by person\d+, signed at \d{4}-.+, note Checked behind the fridge$/);
  await m.ok("PATCH", `/api/rooms/${h.room}`, { dry: true, dry_note: "Second look" }); await read(m, h.job, h.spots[0], 30, 0); const wet = line(o, "room.reopened"); expect(detail(wet.after, wet.before, ZONE)).toMatch(/^Wall by fridge is over its goal\. Before: signed by .+note Second look$/);
  await m.ok("PATCH", `/api/machines/${h.machine}`, { do: "out", why: "asked", note: "They called" }); await m.ok("PATCH", `/api/machines/${h.machine}`, { do: "back" }); expect(JSON.parse(line(o, "machine.back").before!)).toMatchObject({ out_why: "asked", note: "They called", out_at: expect.any(String) }); await o.ok("DELETE", `/api/machines/${h.machine}`); expect(JSON.parse(line(o, "machine.deleted").before!)).toHaveProperty("in_at");
  const r = await reported(o, "Asked"); await o.ok("PATCH", `/api/questions/${(db().prepare("insert into question (id, workspace_id, report_id, name, text) values ('question-1', ?, ?, 'Noor', 'Why?') returning id").get(o.ws, r.id) as { id: string }).id}`, { reply: "First answer" }); await m.ok("PATCH", "/api/questions/question-1", { reply: "Second answer" }); expect(line(o, "report.replied")).toEqual({ before: "First answer", after: "Second answer" });
});
test("jobs from before this change get the mark too", async () => {
  const { o, m } = await team(), signed = await house(o, "Signed"), sent = await house(o, "Sent"), free = await jobOf(o, "Free"); await sign(m, signed); await link(m, await report(m, sent));
  const d = db(), tables = ["job", "room", "spot", "reading", "air", "machine", "off_time", "report"]; for (const t of ["room_finished", "room_signed", "job_closed", "report_finished", "report_sent", "report_linked"]) d.exec(`drop trigger ${t}`); for (const t of tables) d.exec(`alter table ${t} drop column finished_at`);
  const { readFileSync } = await import("node:fs"); d.exec(readFileSync("migrations/0102_finished.sql", "utf8")); await refused(o, m, [...PATHS(signed), ...PATHS(sent)]); await m.ok("DELETE", `/api/jobs/${free}`);
});
