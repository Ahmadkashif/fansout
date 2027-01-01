import { api } from "@/server/api";
import { db } from "@/server/db";
import { local } from "@/product/clock";
import { assertCanDelete } from "@/product/finished";
import { PART } from "@/product/kept";
import { again, jobOf } from "@/product/readings";
import { checkTime, firmOf, type JobRow, ReadingChange, type ReadingRow, recheck } from "@/product/store";
export const PATCH = api(async ({ ws, params, body }) => {
  const old = ws.data.get<ReadingRow>("reading", params.id, "That reading"), v = await body(ReadingChange), at = jobOf(ws, old), zone = firmOf(ws.data).timezone, D = (x: string) => local(x, zone).slice(0, 10); if (v.at) checkTime(v.at, ws.data.get<JobRow>("job", at.job));
  return db().transaction(() => { const reading = ws.data.update<ReadingRow>("reading", old.id, v); again(ws, at.job, old.spot_id, [D(old.at), D(reading.at)]); recheck(ws, [at.room]); ws.record("reading.changed", `${at.name}, ${at.label}`, Object.fromEntries(Object.keys(v).map(k => [k, old[k as keyof ReadingRow]])), v); return { reading }; })();
});
export const DELETE = api(({ ws, params }) => { const old = ws.data.get<ReadingRow>("reading", params.id, "That reading"), at = jobOf(ws, old), zone = firmOf(ws.data).timezone; assertCanDelete(ws, old, `${PART} You can still change it on the job's page.`); db().transaction(() => { ws.data.remove("reading", old.id); again(ws, at.job, old.spot_id, [local(old.at, zone).slice(0, 10)]); recheck(ws, [at.room]); ws.record("reading.deleted", `${at.name}, ${at.label}`, undefined, String(old.value)); })(); });
