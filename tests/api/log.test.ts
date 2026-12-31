import { expect, test } from "vitest";
import { materialOf, readDate, readTime } from "@/product/log";
import { open } from "@/product/store";
import { scoped } from "@/server/scoped";
import { signUp } from "./helpers";
import { ago, house } from "./house";

const read = async (text: string) => { const p = await signUp(); await p.ok("PATCH", "/api/firm", { wood: 4, other: 5 }); return p.ok("POST", "/api/log", { text }); };
const LONG = (name: string, back = 20) => ["Job\tRoom\tSpot\tMaterial\tDry standard\tDate\tTime\tReading", ...[46, 33, 24, 17, 12].map((v, i) => `${name}\tKitchen\tWall\tDrywall\t8\t${ago(back - i)}\t9:10 AM\t${v}`)].join("\n");
test("dates, times and materials in the ways that crews write them", () => {
  for (const s of ["1/8/2027", "01/08/27", "2027-01-08", "Jan 8, 2027", "8-Jan-27", "Fri, Jan 8, 2027", "1/8/2027 14:05", "1/8"]) expect([s, readDate(s, "2027-02-01")]).toEqual([s, "2027-01-08"]); expect(readDate("12/30", "2027-02-01")).toBe("2026-12-30"); for (const s of ["2/30/2027", "13/1/2027", "soon", ""]) expect(readDate(s, "2027-02-01")).toBeNull();
  for (const [s, t] of [["2:30 PM", "14:30"], ["14:30", "14:30"], ["8am", "08:00"], ["12:05 AM", "00:05"], ["", "12:00"], ["25:00", null], ["soon", null]]) expect([s, readTime(s as string)]).toEqual([s, t]);
  for (const [s, m] of [["Sheetrock", "drywall"], ["Lath and plaster", "plaster"], ["3/4 plywood", "subfloor"], ["2x4 stud", "framing"], ["Oak", "hardwood"], ["Baseboard", "trim"], ["Slab", "concrete"], ["Batt", "insulation"], ["Marble", "other"], ["Hardwood floor", "hardwood"]]) expect([s, materialOf(s)]).toEqual([s, m]);
});
test("one row for each reading, and one column for each day, read the same", async () => {
  const wide = `Customer,Area,Location,Material,Dry std,Target,${[4, 3, 2].map(ago).join(",")}\nHill,Bath,Floor,Plywood,9%,13%,31.5,"24",n/a\nHill,Bath,Wall,Sheetrock,8,13,40,30,21`, got = await read(wide); expect(got.problems).toEqual([]); expect(got.rows).toHaveLength(1); expect(got.rows[0].spots.map((s: { label: string; material: string; goal: number; readings: { v: number }[] }) => [s.label, s.material, s.goal, s.readings.map(r => r.v)])).toEqual([["Floor", "subfloor", 13, [31.5, 24]], ["Wall", "drywall", 13, [40, 30, 21]]]);
  const long = await read(LONG("Hill")); expect(long.rows[0]).toMatchObject({ dry: true, known: "new" }); expect(long.rows[0].spots[0]).toMatchObject({ goal: 13, material: "drywall" });
});
test("a list is only read until it is saved; pasted again it adds nothing; finished jobs are closed, free, unsigned and teach", async () => {
  const p = await signUp(); await p.ok("PATCH", "/api/firm", { wood: 4, other: 5 }); await p.ok("POST", "/api/log", { text: LONG("Old") }); expect(scoped(p.ws).count("job")).toBe(0); expect((await p.ok("POST", "/api/log", { text: LONG("Old"), save: true })).made).toBe(1);
  const again = await p.ok("POST", "/api/log", { text: LONG("Old"), save: true }); expect([again.made, again.more, again.rows[0].known]).toEqual([0, 0, "same"]); const [j] = open(scoped(p.ws)), r = j.rooms[0]; expect([j.row.closed, j.row.imported, r.row.dry_at, r.spots[0].readings.length]).toEqual([1, 1, null, 5]); expect(r.spots[0].row.took).toBeGreaterThan(72); expect(r.spots[0].row.rate_x).not.toBeNull();
  const more = await p.ok("POST", "/api/log", { text: `${LONG("Old")}\nOld\tKitchen\tWall\tDrywall\t8\t${ago(10)}\t9:10 AM\t11`, save: true }); expect([more.made, more.more]).toEqual([0, 1]); expect(open(scoped(p.ws))[0].rooms[0].spots[0].readings).toHaveLength(6);
});
test("rows that can't be used are named, and the rest still come in", async () => {
  const got = await read(["Job,Room,Spot,Dry standard,Date,Reading", `A,K,W,8,${ago(3)},30`, `,K,W,8,${ago(3)},30`, `A,,W,8,${ago(3)},30`, `A,K,W,8,someday,30`, `A,K,W,8,${ago(2)},wet`, `A,K,X,,${ago(2)},30`, `A,K,W,8,${ago(-3)},30`, `A,K,W,8,${ago(3)},31`].join("\n"));
  expect(got.rows[0].spots[0].readings).toHaveLength(1); for (const w of ["Row 3: no job", "Row 4: no room", 'Row 5: "someday" is not a date', 'Row 6: "wet" is not a reading', "Row 7: no dry standard", "Row 8:", "has not come yet", "Row 9: two readings"]) expect(got.problems.join("\n")).toContain(w);
  expect((await read("Name,Thing\n1,2")).problems[0]).toContain("The first row must name the columns"); expect((await read("")).problems[0]).toContain("Paste the headings");
});
test("the log goes out as a spreadsheet and comes back whole, and no cell runs as a formula", async () => {
  const p = await signUp(); await house(p, "=cmd()"); await house(p, 'Say "hi", ok'); const csv = await (await p.get("/api/log")).text(); expect(csv).toContain("'=cmd()"); const q = await signUp(), got = await q.ok("POST", "/api/log", { text: csv, save: true }); expect(got.problems).toEqual([]); expect(got.made).toBe(2); const v = (ws: string) => scoped(ws).list<{ value: number; at: string }>("reading", { limit: 100 }).map(r => `${r.at.slice(0, 16)} ${r.value}`).sort(); expect(v(q.ws)).toEqual(v(p.ws));
});
