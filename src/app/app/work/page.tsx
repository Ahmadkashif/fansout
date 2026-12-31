import type { Metadata } from "next";
import { FirmForm } from "@/client/drying";
import { ZONES } from "@/product/clock";
import { firmOf, show } from "@/product/store";
import { pageWorkspace } from "@/server/page";
export const metadata: Metadata = { title: "How we work" };
export default async function Page() {
  const ws = await pageWorkspace(), f = firmOf(ws.data), firm = { timezone: f.timezone, address: f.address, phone: f.phone, email: f.email, wood: f.wood, other: f.other }, t = (v: number | null) => (v === null ? "Not set yet" : `${show(v)} over the dry standard`);
  return <div className="narrow"><h1>How we work</h1>{ws.role === "owner" ? <FirmForm firm={firm} zones={ZONES.map(z => [z[0], z[1]])} /> : <><p>Only owners can change this.</p><dl className="facts"><div><dt>Wood counts as dry at</dt><dd>{t(f.wood)}</dd></div><div><dt>Other materials count as dry at</dt><dd>{t(f.other)}</dd></div><div><dt>Time zone</dt><dd>{ZONES.find(z => z[0] === f.timezone)?.[1]}</dd></div></dl></>}</div>;
}
