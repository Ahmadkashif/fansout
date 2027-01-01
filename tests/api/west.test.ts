import { afterEach, expect, test, vi } from "vitest";
import { signUp } from "./helpers";

afterEach(() => { vi.useRealTimers(); });
// It is already January 15 in New York, and still January 14 in Los Angeles. A workspace that moves there keeps the days it saved.
const SAVED = "2027-01-15", TODAY = "2027-01-14";
const at = (now: string) => vi.useFakeTimers({ toFake: ["Date"], now: new Date(now) });
const answer = async (r: Response) => [r.status, r.ok ? "" : (await r.json()).error];

test("after a move west, a job that started today can still be changed", async () => {
  at("2027-01-15T06:00:00Z");
  const p = await signUp(), move = (timezone: string) => p.ok("PATCH", "/api/firm", { timezone }); await move("America/New_York");
  const { job } = await p.ok("POST", "/api/jobs", { name: "Mill", wet_on: SAVED }), edit = async (x: object) => answer(await p.call("PATCH", `/api/jobs/${job.id}`, x));
  await move("America/Los_Angeles");
  // The form sends every box again, also the day.
  expect(await edit({ name: "Mill House", wet_on: SAVED })).toEqual([200, ""]);
  expect((await p.ok("GET", `/api/jobs/${job.id}`)).job).toMatchObject({ name: "Mill House", wet_on: SAVED });
  const AHEAD = [400, "The water can't come tomorrow. Check the date."];
  expect([await edit({ wet_on: "2027-01-16" }), await edit({ wet_on: TODAY }), await edit({ wet_on: SAVED })]).toEqual([AHEAD, [200, ""], AHEAD]);
  expect((await p.post("/api/jobs", { name: "Barn", wet_on: SAVED })).status).toBe(400);
});
