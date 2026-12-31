import Link from "next/link";
import type { ReactNode } from "react";
import { Logo } from "./logo";
import { RoomPlan } from "./room";
/** The frame of the sign-in pages: a form beside a kitchen on its third day. */
export function Door({ children }: { children: ReactNode }) {
  return <div className="door"><div className="side"><Link href="/" aria-label="Fansout, home page"><Logo /></Link><RoomPlan length={15} width={12} fans={3} label="A kitchen from above with three wet spots and three air movers" patches={[{ n: 1, x: 0.27, y: 0.3, wet: 0.8, label: "" }, { n: 2, x: 0.72, y: 0.36, wet: 0.35, label: "" }, { n: 3, x: 0.52, y: 0.7, wet: 0, label: "" }]} /><p>Day three. One spot is down, two are on their way.</p></div><main>{children}</main></div>;
}
