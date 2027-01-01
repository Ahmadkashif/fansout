import { expect, test } from "vitest";
import { forecast, learn } from "@/engine/dry";
import { crossed } from "@/product/outlook";
import type { OneSpot } from "@/product/store";
import { db } from "@/server/db";
import { jobOf, read, roomOf, spotOf, when } from "./house";
import { signUp } from "./helpers";

// Two readings of a spot for the same minute: the one that was added last is the last one.
// By id it is a coin toss for each spot, so with 20 spots a wrong order gets through once in a million runs.
const SPOTS = Array.from({ length: 20 }, (_, i) => i);
async function twice(first: number, second: number, apart = true) {
  const p = await signUp(), job = await jobOf(p), room = await roomOf(p, job), ids: string[] = [], at = when(0);
  for (const i of SPOTS) ids.push(await spotOf(p, room, `Wall ${i}`));
  for (const spot of ids) await read(p, job, spot, 30, 2);
  const put = (rows: { spot: string; value: number }[]) => p.ok("PUT", `/api/jobs/${job}/readings`, { save: rows.map((r, i) => ({ key: `${r.value}-${i}-${r.spot}`.slice(0, 64), spot_id: r.spot, at, value: r.value })) });
  // In two rounds, or together as from a phone that had no signal.
  if (apart) { await put(ids.map(spot => ({ spot, value: first }))); await put(ids.map(spot => ({ spot, value: second }))); } else await put(ids.flatMap(spot => [{ spot, value: first }, { spot, value: second }]));
  const spots = async () => (await p.ok("GET", `/api/jobs/${job}`)).rooms[0].spots as { last: { value: number }; state: string }[];
  return { p, job, room, spots, sign: async () => (await p.call("PATCH", `/api/rooms/${room}`, { dry: true })).status };
}

test.each([["in two rounds", true], ["in one round", false]])("a spot that was typed wet and then dry for the same minute, %s, is dry", async (_, apart) => {
  const { spots, sign } = await twice(25, 12, apart);
  expect((await spots()).map(s => [s.last.value, s.state])).toEqual(SPOTS.map(() => [12, "ok"]));
  expect(await sign()).toBe(200);
});

test.each([["in two rounds", true], ["in one round", false]])("a spot that was typed dry and then wet for the same minute, %s, is wet, and the room can't be signed", async (_, apart) => {
  const { spots, sign } = await twice(12, 25, apart);
  expect((await spots()).map(s => [s.last.value, s.state !== "ok"])).toEqual(SPOTS.map(() => [25, true]));
  expect(await sign()).toBe(409);
});

test("a correction for the same minute opens a signed room again", async () => {
  const { p, job, room, sign } = await twice(25, 12); expect(await sign()).toBe(200);
  const { id } = db().prepare("select id from spot where room_id = ? order by seq").get(room) as { id: string }, { at } = db().prepare("select max(at) at from reading where spot_id = ?").get(id) as { at: string };
  await p.ok("PUT", `/api/jobs/${job}/readings`, { save: [{ key: "correction", spot_id: id, at, value: 25 }] });
  expect(db().prepare("select dry_at from room where id = ?").get(room)).toEqual({ dry_at: null });
});

test("the forecast and the drying time count the later of two readings at the same hour", () => {
  const spot = (v: number[][]) => ({ material: "drywall" as const, goal: 13, dry: 8, readings: v.map(([h, v]) => ({ h, v })) }), prior = learn([])("drywall");
  // Still wet after the last reading, so no day before it can be meant.
  expect(forecast(spot([[0, 30], [24, 20], [24, 14]]), prior).low).toBeGreaterThanOrEqual(25);
  expect(forecast(spot([[0, 30], [24, 12], [24, 14]]), prior).low).toBeGreaterThanOrEqual(25);
  const one = (v: number[][]) => ({ row: { material: "drywall", goal: 13, dry: 8 }, readings: v.map(([h, value]) => ({ at: new Date(Date.UTC(2026, 10, 1, h)).toISOString(), value })), off: [] }) as unknown as OneSpot;
  expect(crossed(one([[0, 33], [24, 25], [24, 12]]))).toBe(24);
});
