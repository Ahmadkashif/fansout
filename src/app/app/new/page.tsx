import type { Metadata } from "next";
import Link from "next/link";
import { JobForm } from "@/client/drying";
import { today } from "@/product/clock";
import { firmOf } from "@/product/store";
import { pageWorkspace } from "@/server/page";
export const metadata: Metadata = { title: "Start a job" };
export default async function Page() { const ws = await pageWorkspace(), f = firmOf(ws.data); return <div className="narrow"><div><h1>Start a job</h1><p>Name it and list the wet rooms. Spots, machines and readings come next.</p>{(f.wood === null || f.other === null) && <p className="heard">Your firm has not said yet <Link href="/app/work">how close to the dry standard counts as dry</Link>. You can also type a goal for each spot.</p>}</div><JobForm today={today(f.timezone)} /></div>; }
