import type { Metadata } from "next";
import Link from "next/link";
import { Do } from "@/client/account-forms";
import { Tag } from "@/ui/bits";
import { ROOMS } from "@/ui/demo";
import { RoomPlan } from "@/ui/room";
export const metadata: Metadata = { title: "How it works", description: "One wet kitchen from the first reading to the signature: mark the spots, read them on your phone, see the day, look at what stalls, sign, and send the report." };
const K = ROOMS[0], wet = (i: number) => K.spots.map((s, k) => ({ n: k + 1, label: s.label, x: s.x / K.L, y: s.y / K.W, stalled: i === 4 && k === 0, wet: Math.max(0, (s.v[i] - s.goal) / (s.v[0] - s.goal)) }));
const Pic = ({ i, fans = 3 }: { i: number; fans?: number }) => <RoomPlan length={K.L} width={K.W} fans={fans} patches={wet(i)} label={`The kitchen on day ${i}: under the sink ${K.spots[0].v[i]}, wall by the fridge ${K.spots[1].v[i]}`} />;
export default function Page() {
  return <><div className="wrap how-top"><h1>One kitchen, from the first reading to the signature</h1><p className="lead">The same made-up kitchen as on the home page. Follow the two numbers.</p></div>
    <ol className="kitchen wrap">
      <li><Pic i={0} /><div><p className="when-is">Sunday afternoon</p><h2>Mark the spots</h2><p>Name the room, give its size and mark where you will put the meter. For each spot you type the material and its dry standard: what the same material reads where it never got wet. The goal follows your firm&apos;s own rule. We suggest no number.</p><p>Set the machines, with your numbers on them if you like.</p></div></li>
      <li><Pic i={2} /><div><p className="when-is">Tuesday morning</p><h2>Read them on the phone</h2><p>Every spot has one big box. Type, save, next. In a basement without signal the readings wait on the phone and go out when it is back.</p><p>After each number you see what it means. The wall will probably be down on Thursday. The floor gives no day yet.</p></div></li>
      <li className="hot"><Pic i={4} /><div><p className="when-is">Thursday morning</p><h2>It says what stalled</h2><p><Tag is="stalled">Under the sink has stalled</Tag></p><p>It fell 1.9 in two days and is 15.2 over its goal. More waiting will probably not fix that, so the job goes to the top of the list. The crew opens the cabinet base. What to do is their call. We only say that the numbers have nearly stopped.</p></div></li>
      <li><Pic i={7} /><div><p className="when-is">Next Sunday morning</p><h2>Something changed, so the day moves</h2><p>The floor falls fast now. The forecast still counts the slow days and says Wednesday. That is too late, as the next morning shows. After a change in the room, give it a few readings.</p><p>Each evening the Round page lists the rooms to measure for the last time and the machines that could then leave.</p></div></li>
      <li><Pic i={8} fans={0} /><div><p className="when-is">Next Monday morning</p><h2>Measure, sign, take the machines</h2><p>Both spots are under their goals. The person with the meter ticks that they checked and signs. Only now can a machine leave with the reason &quot;the room is dry&quot;. If a later reading is over the goal, the room opens again by itself.</p></div></li>
    </ol>
    <section className="after"><div className="wrap"><div><h2>Send the report</h2><p>One button puts the readings, curves, machines and the reason for each machine day on a page. Send the link or the PDF. The adjuster can ask a question there, and your answer appears on the same page.</p></div><div><h2>See how good we were</h2><p>When a spot is down, the Score page sets the real day against what we said after its third reading, and against the simple guess that the last drop goes on. Good or bad, it stays on file.</p></div></div></section>
    <section className="go"><div className="wrap"><div><h2>Walk through a sample firm</h2><p>Five open jobs, one of them stalled, and a question from an adjuster.</p></div><div className="acts"><Do path="/api/sample" then="/app">Open a sample firm</Do><Link href="/method" prefetch={false}>How the sums work</Link></div></div></section></>;
}
