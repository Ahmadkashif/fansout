import { api } from "@/server/api";
import { Oops } from "@/server/errors";
import { today } from "@/product/clock";
import { every, firmOf, type JobRow, NewJob, roomFor } from "@/product/store";
export const GET = api(({ ws }) => ({ jobs: ws.data.list<JobRow>("job", { order: "wet_on", desc: true, ...every }) }));
export const POST = api(async ({ ws, body }) => { const v = await body(NewJob); if (v.wet_on > today(firmOf(ws.data).timezone)) throw new Oops(400, "The water can't come tomorrow. Check the date."); roomFor(ws); const job = ws.data.insert<JobRow>("job", v); ws.record("job.added", job.name); return { job }; });
