import type { Metadata } from "next";
import { PasteLog } from "@/client/drying";
import { BACK } from "@/product/log";
import { pageWorkspace } from "@/server/page";
export const metadata: Metadata = { title: "Paste a drying log" };
export default async function Page() {
  await pageWorkspace();
  return <div className="narrow"><div><h1>Paste a drying log</h1><p>Finished jobs teach us how fast each material dries for your crew. They don&apos;t count towards your plan. Paste the same sheet again later: only new readings are added.</p></div><PasteLog example={"Job\tRoom\tSpot\tMaterial\tDry standard\tDate\tTime\tReading\nHollis house\tKitchen\tUnder sink\tSubfloor\t9\t1/4/2027\t9:10 AM\t33.4\nHollis house\tKitchen\tUnder sink\tSubfloor\t9\t1/5/2027\t9:05 AM\t27.1"} />
    <section><h2>Good to know</h2><ul className="plainlist"><li>No time in your sheet? We take noon.</li><li>A material we don&apos;t know is kept as &quot;Something else&quot;.</li><li>A job whose last readings are all at the goal goes to the closed jobs. The rooms are not marked as signed, because nobody signed them here.</li><li>For the first {BACK} spots or fewer we also work out what we would have said after the third reading, for your score. Those are kept apart from forecasts made on the day.</li><li>You can take the whole log out again: <a href="/api/log" download>download it as a spreadsheet</a>.</li></ul></section></div>;
}
