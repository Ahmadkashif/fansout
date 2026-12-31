import { readFileSync } from "node:fs";
import { expect, type Page, test } from "@playwright/test";
import { pdfText } from "../pdf";
import { checkPage, lastMail, linkIn, newEmail, openMenu, password, signIn, signUp } from "./helpers";

// Each run has its own address, so the sign-up limit does not stop the tests.
test.beforeEach(async ({ context }, info) => {
  await context.setExtraHTTPHeaders({ "x-forwarded-for": `10.1.${info.workerIndex}.${info.parallelIndex + info.testId.charCodeAt(0) + info.testId.charCodeAt(5)}` });
});

const APP = ["/app", "/app/new", "/app/paste", "/app/round", "/app/machines", "/app/score", "/app/work", "/app/history", "/app/settings", "/app/account"];
const sample = async (page: Page) => { await page.goto("/"); await page.getByRole("button", { name: "Open a sample firm" }).first().click(); await page.waitForURL("**/app"); };
const openAll = (page: Page) => page.evaluate(() => document.querySelectorAll("main details").forEach(d => { (d as HTMLDetailsElement).open = true; }));
const saved = async (page: Page, name: string) => { const d = page.waitForEvent("download"); await page.getByRole("link", { name, exact: true }).click(); return readFileSync(await (await d).path()); };
const ago = (n: number) => new Date(Date.now() - n * 864e5).toISOString().slice(0, 10);
/** An old log: five finished jobs of one spot, one that still dries, and a row nobody can read. */
const LOG = ["Job\tRoom\tSpot\tMaterial\tDry standard\tDate\tTime\tReading", ...Array.from({ length: 5 }, (_, i) => [45, 32, 23.5, 17, 12].map((v, d) => `Old job ${i + 1}\tDen\tWall\tSheetrock\t8\t${ago(60 - i * 9 - d)}\t9:00 AM\t${(v + i / 5).toFixed(1)}`)).flat(), ...[33, 27].map((v, d) => `Elm Street\tBath\tFloor\tPlywood\t9\t${ago(3 - d)}\t9:00 AM\t${v}`), `Elm Street\tBath\tFloor\tPlywood\t9\tsoon\t\t20`].join("\n");
/** Types the day's readings on the phone page, for a morning some days back or for now. */
async function round(page: Page, path: string, values: Record<string, string>, back = 0) {
  await page.goto(path); if (back) { await page.getByText("These readings were taken earlier").click(); await page.getByLabel("Taken at").fill(await page.evaluate(n => { const d = new Date(Date.now() - n * 864e5 - 3600_000); return new Date(+d - d.getTimezoneOffset() * 60_000).toISOString().slice(0, 16); }, back)); }
  for (const [spot, v] of Object.entries(values)) { await page.getByRole("textbox", { name: `Reading of ${spot}`, exact: true }).fill(v); await page.getByRole("button", { name: `Save ${spot.split(",")[0]}`, exact: true }).click(); } await expect(page.getByText("All saved")).toBeVisible();
}

test("a crew's job: the old log, a wet kitchen, readings without signal, the adjuster's question, the last measurement and the signature", async ({ page, browser, context }) => {
  test.setTimeout(300_000);
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => { if (m.type() === "error" && !/ERR_INTERNET_DISCONNECTED/.test(m.text())) errors.push(m.text()); });
  const email = await signUp(page, "Owner", "Harrow Drying");

  // the firm's own rule, then the old log
  await expect(page.getByRole("heading", { name: "Two ways to begin" })).toBeVisible(); await page.getByRole("link", { name: "how close to the dry standard counts as dry" }).click();
  await page.getByLabel("Wood, points over the dry standard").fill("4"); await page.getByLabel("Other materials, points over the dry standard").fill("5"); await page.getByRole("button", { name: "Save", exact: true }).click(); await expect(page.getByText("Saved. New spots use it from now on.")).toBeVisible();
  await page.goto("/app/paste"); await page.getByLabel("Paste from your spreadsheet").fill(LOG); await page.getByRole("button", { name: "Look at the list" }).click(); await expect(page.getByText(/6 jobs understood/)).toBeVisible(); await expect(page.locator(".wrong li").first()).toContainText("Row 29"); await checkPage(page);
  await page.getByRole("button", { name: "Add 6 jobs" }).click(); await page.waitForURL("**/app"); await expect(page.getByRole("link", { name: "Elm Street" })).toBeVisible(); await expect(page.getByRole("link", { name: "Old job 5" })).toBeVisible();
  await page.goto("/app/score"); await expect(page.getByRole("heading", { name: "Worked out afterwards: 5 spots" })).toBeVisible(); await expect(page.getByText(/^Said at the time/)).toHaveCount(0); await expect(page.locator(".paces")).toContainText("Drywall");

  // a new job by hand
  await page.goto("/app/new"); await page.getByLabel("Customer or building").fill("Reed house"); await page.getByLabel("The water came on").fill(ago(3)); await page.getByLabel("Wet rooms").fill("Kitchen, Hall"); await page.getByText("Insurance claim").click(); await page.getByLabel("Claim number").fill("C-77"); await page.getByLabel("Adjuster", { exact: true }).fill("Lee Marsh"); await page.getByLabel("Adjuster's email").fill("lee@example.com"); await page.getByRole("button", { name: "Start this job" }).click(); await page.waitForURL("**/app/j/*"); const job = page.url().split("#")[0], read = `${job}/read`, kitchen = page.getByRole("region", { name: "Kitchen", exact: true });
  const add = async (label: string, material: string, dry: string) => { if (!(await kitchen.getByLabel("Where is it").last().isVisible())) await kitchen.getByText("Add a spot to Kitchen").click(); const f = kitchen.locator("form").filter({ hasText: "Add spot" }); await f.getByLabel("Where is it").fill(label); await f.getByLabel("Material").selectOption({ label: material }); await f.getByLabel("Dry standard").fill(dry); await f.getByRole("button", { name: "Add spot" }).click(); await expect(kitchen.getByRole("heading", { name: label })).toBeVisible(); };
  await add("Wall by fridge", "Drywall", "8"); await add("Under sink", "Subfloor", "9"); await expect(kitchen).toContainText("Dry standard 9%, goal 13%");
  await kitchen.getByText("Set machines in Kitchen").click(); await kitchen.getByLabel("How many").fill("2"); await kitchen.getByLabel("Your number for it").fill("A"); await kitchen.getByRole("button", { name: "Set machines" }).click(); await expect(kitchen.getByRole("button", { name: "Take out Air mover A 2" })).toBeVisible();
  await page.getByText("Air log, and changes to Hall").click(); await page.getByRole("region", { name: "Hall", exact: true }).getByRole("button", { name: "Delete room" }).click(); await page.getByRole("button", { name: /^Yes/ }).click(); await expect(page.getByRole("region", { name: "Hall", exact: true })).toHaveCount(0);

  // three mornings, then one without signal
  const W = "Wall by fridge, Kitchen", U = "Under sink, Kitchen"; await round(page, read, { [W]: "46", [U]: "33" }, 3); await round(page, read, { [W]: "33", [U]: "27.5" }, 2); await round(page, read, { [W]: "24.5", [U]: "23" }, 1); await checkPage(page);
  await page.goto(job); await expect(page.locator(".stands h2")).toContainText("Probably"); await expect(kitchen).toContainText("Before anyone can sign"); await expect(kitchen.getByRole("button", { name: "Sign off as dry" })).toHaveCount(0); const slide = page.getByRole("slider").first(); await slide.focus(); await page.keyboard.press("End"); await expect(slide).toHaveAttribute("aria-valuetext", /expected$/); await expect(page.getByText(/^expected, \d+ days ahead$/)).toBeVisible(); await openAll(page); await checkPage(page);
  await kitchen.getByLabel("Machines off from").fill(`${ago(2)}T20:00`); await kitchen.getByLabel("On again at").fill(`${ago(1)}T06:00`); await kitchen.getByLabel("What happened").fill("Breaker tripped"); await kitchen.getByRole("button", { name: "Mark these hours as off" }).click(); await expect(kitchen.getByRole("heading", { name: "Machines were off for 10 hours" })).toBeVisible();
  await page.goto(read); await context.setOffline(true); await page.getByRole("textbox", { name: `Reading of ${W}`, exact: true }).fill("81"); await page.getByRole("button", { name: "Save Wall by fridge" }).click(); await expect(page.getByText(/^No signal\. Your readings are kept/)).toBeVisible(); await page.getByRole("button", { name: "Undo Wall by fridge" }).click(); await page.getByRole("textbox", { name: `Reading of ${W}`, exact: true }).fill("18"); await page.getByRole("button", { name: "Save Wall by fridge" }).click(); await context.setOffline(false); await expect(page.getByText("All saved")).toBeVisible();
  await page.getByRole("textbox", { name: `Reading of ${U}`, exact: true }).fill("wet"); await page.getByRole("button", { name: "Save Under sink" }).click(); await expect(page.getByRole("alert").filter({ hasText: "Write the number on the meter." })).toBeVisible(); await page.getByRole("textbox", { name: `Reading of ${U}`, exact: true }).fill("19.5"); await page.getByRole("button", { name: "Save Under sink" }).click(); await expect(page.getByText("All saved")).toBeVisible(); await expect(page.locator(".then").last()).toContainText("Probably"); await page.reload(); await expect(page.locator(".done").first()).toContainText("18");

  // the adjuster
  await page.goto(job); await page.getByLabel("What you want to tell the adjuster").fill("The subfloor is the slow one."); await page.getByRole("button", { name: "Write the report" }).click(); await page.waitForURL("**/app/r/*"); await expect(page.getByRole("heading", { name: "Why machines were there each day" })).toBeVisible(); await page.getByRole("button", { name: "Send by email" }).click(); await expect(page.getByText(/^Sent\.|kept in the outbox/)).toBeVisible(); const mail = lastMail("lee@example.com"); expect(mail).toContain("never a clearance");
  const other = await browser.newContext(), adj = await other.newPage(), res = await adj.goto(linkIn(mail)); expect(res!.headers()["x-robots-tag"]).toContain("noindex"); await expect(adj.getByRole("heading", { level: 1 })).toHaveText("Reed house"); await expect(adj.getByText("The subfloor is the slow one.")).toBeVisible(); await openAll(adj); await checkPage(adj);
  await adj.getByLabel("Your name").fill("Lee Marsh"); await adj.getByLabel("Your question").fill("Why two air movers?"); await adj.getByRole("button", { name: "Send question" }).click(); await expect(adj.getByText("No answer yet.")).toBeVisible();
  await page.goto("/app"); await expect(page.locator(".heard")).toContainText("Why two air movers?"); await page.locator(".heard a").click(); await page.getByLabel("Your answer to Lee Marsh").fill("One on the wall, one on the floor."); await page.getByRole("button", { name: "Send answer" }).click(); await expect(page.locator("blockquote")).toContainText("One on the wall"); await adj.reload(); await expect(adj.locator("blockquote")).toContainText("One on the wall"); expect((await pdfText(new Uint8Array(await saved(page, "Download the PDF")))).join(" ")).toMatch(/Reed house[\s\S]*Breaker tripped/);
  await page.getByRole("button", { name: "Withdraw" }).click(); await page.getByRole("button", { name: /^Yes/ }).click(); await expect(page.getByText(/It was withdrawn/)).toBeVisible(); expect((await adj.goto(linkIn(mail)))!.status()).toBe(404); await other.close();

  // the last measurement: a person signs, and only then the machines leave as dry
  await page.goto(job); await kitchen.getByRole("button", { name: "Take out Air mover A 1" }).click(); await expect(kitchen.getByLabel("Why", { exact: true })).toBeVisible(); await expect(kitchen.locator("option", { hasText: "The room is dry" })).toHaveCount(0); await page.goto(read); for (const [n, v] of [["Wall by fridge", "12"], ["Under sink", "12.5"]]) { await page.getByRole("button", { name: `Undo ${n}`, exact: true }).click(); await page.getByRole("textbox", { name: `Reading of ${n}, Kitchen`, exact: true }).fill(v); await page.getByRole("button", { name: `Save ${n}`, exact: true }).click(); await expect(page.locator("li").filter({ hasText: n }).locator(".then")).toContainText("At its goal."); }
  await page.getByRole("button", { name: "Sign off as dry" }).click(); await expect(page.getByRole("alert").filter({ hasText: "Tick the box" })).toBeVisible(); await page.getByLabel(/I put the meter on these spots/).check(); await page.getByLabel("Note", { exact: true }).fill("Looked behind the fridge."); await checkPage(page); await page.getByRole("button", { name: "Sign off as dry" }).click(); await page.waitForURL("**/app/j/*"); await expect(kitchen.locator(".sign")).toContainText("Owner"); await expect(kitchen).toContainText("Looked behind the fridge.");
  await kitchen.getByRole("button", { name: "Take all 2 machines out of Kitchen" }).click(); await expect(page.getByText("All machines are out.")).toBeVisible(); await page.goto("/app/history"); await expect(page.getByText(/signed a room off as dry/).first()).toBeVisible(); const csv = (await (async () => { await page.goto("/app/paste"); return saved(page, "download it as a spreadsheet"); })()).toString(); expect(csv).toContain("Reed house,Kitchen,Under sink,Subfloor,9,13");

  // a colleague joins from the link in the message
  const guest = newEmail("guest");
  await page.goto("/app/settings");
  await page.getByLabel("Email of the person to invite").fill(guest); await page.getByRole("button", { name: "Invite", exact: true }).click(); await expect(page.getByText(guest)).toBeVisible();
  const theirs = await (await browser.newContext()).newPage(); await theirs.goto(linkIn(lastMail(guest)));
  await expect(theirs.getByRole("heading", { name: "Join Harrow Drying" })).toBeVisible(); await checkPage(theirs);
  await theirs.getByLabel("Your name").fill("Guest"); await theirs.getByLabel("Password").fill(password); await theirs.getByRole("button", { name: "Create account and join" }).click();
  await theirs.waitForURL("**/app"); await expect(theirs.getByRole("link", { name: "Reed house" }).first()).toBeVisible();
  await theirs.goto("/app/work"); await expect(theirs.getByText("Only owners can change this.")).toBeVisible(); await theirs.goto("/app/settings"); await expect(theirs.getByRole("button", { name: "Delete workspace" })).toHaveCount(0); await theirs.context().close();

  // forget the password, come back, and the work is still there
  await openMenu(page); const more = page.locator("header summary"); if (await more.count()) await more.first().click();
  await page.getByRole("button", { name: "Sign out" }).click(); await page.waitForURL("**/");
  await page.goto("/forgot"); await page.getByLabel("Email").fill(email); await page.getByRole("button", { name: "Send me a link" }).click(); await expect(page.getByText("a link is on its way")).toBeVisible();
  await page.goto(linkIn(lastMail(email))); await page.getByLabel("New password").fill("a brand new password"); await page.getByRole("button", { name: "Save new password" }).click(); await page.waitForURL("**/sign-in?reset=1");
  await signIn(page, email, "a brand new password"); await expect(page.getByRole("link", { name: "Reed house" }).first()).toBeVisible();
  await page.goto("/app/settings"); const zip = page.waitForEvent("download"); await page.getByRole("link", { name: "Download everything" }).click(); expect((await zip).suggestedFilename()).toMatch(/\.zip$/);
  await page.getByRole("button", { name: "Delete workspace" }).click(); await page.getByRole("button", { name: "Yes, delete workspace" }).click(); await page.waitForURL("**/welcome");
  expect(errors).toEqual([]);
});

test("the house on the home page dries day by day with the real sums, by keyboard", async ({ page }) => {
  await page.goto("/"); const day = page.getByRole("slider").first(), says = page.locator(".says"); await expect(says).toContainText("Probably"); await day.focus(); await page.keyboard.press("End"); await expect(says).toContainText("Signed"); await checkPage(page); await page.keyboard.press("Home"); await expect(says).not.toContainText("Signed"); await checkPage(page);
  const answer = page.locator(".answer-now"); await expect(answer).toContainText("Probably day"); for (const m of await page.getByLabel("Material", { exact: true }).locator("option").allTextContents()) { await page.getByLabel("Material", { exact: true }).selectOption({ label: m }); await expect(answer).toContainText(/Probably day \d+/); }
  await page.getByLabel("Day 3").fill("12"); await expect(answer).toContainText("At its goal."); await page.getByLabel("Goal", { exact: true }).fill("5"); await expect(answer).toContainText("The goal is the dry standard or a little over it."); await checkPage(page);
  await page.goto("/pricing"); for (const [n, plan] of [["1", "One van, $49"], ["5", "Crew, $99"], ["20", "Fleet, $199"], ["35", "Write to us"]]) { await page.getByRole("slider").fill(n); await expect(page.locator(".fit [role=status]")).toContainText(plan); }
});

test("on a phone the links are behind one Menu button", async ({ page }, info) => {
  await page.goto("/");
  const button = page.getByRole("button", { name: "Menu", exact: true }), link = page.locator("header").getByRole("link", { name: "Help" });
  if (info.project.name !== "phone") { await expect(button).toBeHidden(); await expect(link).toBeVisible(); return; }
  await expect(link).toBeHidden();
  expect((await page.locator("header").first().boundingBox())!.height).toBeLessThan(80);
  await button.click(); await checkPage(page);
  await page.keyboard.press("Escape"); await expect(link).toBeHidden(); await expect(button).toBeFocused();
  await button.click(); await link.click();
  await page.waitForURL("**/help");
  await page.goto("/contact");
  await page.getByLabel("Your name").fill("Sam");
  await page.getByLabel("Email").fill("sam@example.com");
  await page.getByLabel("Message").fill("Hello there");
  await page.getByRole("button", { name: "Send message" }).click();
  await expect(page.getByText("Your message is saved")).toBeVisible();
});

test("wrong password says so", async ({ page }) => {
  await page.goto("/sign-in");
  await page.getByLabel("Email").fill("nobody@example.com");
  await page.getByLabel("Password").fill("not the password");
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page.getByRole("alert").filter({ hasText: "Invalid email or password" })).toBeVisible();
});

test("every page is accessible and fits the screen", async ({ page }) => {
  test.setTimeout(180_000);
  for (const path of ["/", "/how-it-works", "/pricing", "/method", "/help", "/contact", "/privacy", "/terms", "/sign-up", "/sign-in", "/forgot", "/reset", "/no-such-page"]) { await page.goto(path); await openAll(page); await checkPage(page); }
  await signUp(page);
  for (const path of APP) { await page.goto(path); await openAll(page); await checkPage(page); }
});

test("every page of the sample is full, accessible and fits the screen", async ({ page }) => {
  test.setTimeout(240_000);
  await sample(page);
  for (const path of APP.slice(0, -1)) { await page.goto(path); await openAll(page); await checkPage(page); await expect(page.locator("main .empty")).toHaveCount(0); }
  const visit = async (from: string, link: string) => { await page.goto(from); const to = await page.locator(link).first().getAttribute("href"); await page.goto(to!); await openAll(page); await checkPage(page); await expect(page.locator("main .empty")).toHaveCount(0); };
  await visit("/app", ".jobrows h3 a"); await visit("/app", ".closed a"); await visit("/app", ".heard a"); await visit("/app/round", 'main a[href$="/read"]');
});
