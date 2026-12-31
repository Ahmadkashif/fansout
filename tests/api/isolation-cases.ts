import { pdf, type Person, upload } from "./helpers";
import { asked, house, reported, when } from "./house";

/**
 * One line for each address with an id in it. `make` creates the thing as its owner and returns its address.
 * The isolation test tries every method on it from another workspace. A route that is missing here fails the test.
 */
export const cases: Record<string, { make: (p: Person) => Promise<string>; change?: unknown }> = {
  "/api/files/[id]": { make: async (p) => `/api/files/${(await p.ok("POST", "/api/files", upload("secret.pdf", pdf))).file.id}` },
  "/api/jobs/[id]": { make: async (p) => `/api/jobs/${(await house(p, "SECRET-A")).job}`, change: { name: "stolen" } },
  "/api/jobs/[id]/rooms": { make: async (p) => `/api/jobs/${(await house(p, "SECRET-A")).job}/rooms`, change: { name: "stolen" } },
  "/api/jobs/[id]/readings": { make: async (p) => `/api/jobs/${(await house(p, "SECRET-A")).job}/readings`, change: { save: [] } },
  "/api/jobs/[id]/reports": { make: async (p) => `/api/jobs/${(await house(p, "SECRET-A")).job}/reports`, change: { note: "stolen" } },
  "/api/rooms/[id]": { make: async (p) => `/api/rooms/${(await house(p, "SECRET-A")).room}`, change: { name: "stolen" } },
  "/api/rooms/[id]/spots": { make: async (p) => `/api/rooms/${(await house(p, "SECRET-A")).room}/spots`, change: { label: "stolen", material: "drywall", dry: 8, goal: 12 } },
  "/api/rooms/[id]/machines": { make: async (p) => `/api/rooms/${(await house(p, "SECRET-A")).room}/machines`, change: { kind: "fan" } },
  "/api/spots/[id]": { make: async (p) => `/api/spots/${(await house(p, "SECRET-A")).spots[0]}`, change: { label: "stolen" } },
  "/api/readings/[id]": { make: async (p) => `/api/readings/${(await house(p, "SECRET-A")).reading}`, change: { value: 1 } },
  "/api/air/[id]": { make: async (p) => `/api/air/${(await house(p, "SECRET-A")).air}`, change: { temp: 70 } },
  "/api/machines/[id]": { make: async (p) => `/api/machines/${(await house(p, "SECRET-A")).machine}`, change: { do: "change", label: "stolen" } },
  "/api/rooms/[id]/off": { make: async (p) => `/api/rooms/${(await house(p, "SECRET-A")).room}/off`, change: { do: "off", from_at: when(2), to_at: when(1) } },
  "/api/off/[id]": { make: async (p) => `/api/off/${(await p.ok("POST", `/api/rooms/${(await house(p, "SECRET-A")).room}/off`, { do: "off", from_at: when(2), to_at: when(1), note: "SECRET-A" })).offs[0].id}`, change: { note: "stolen" } },
  "/api/reports/[id]": { make: async (p) => `/api/reports/${(await reported(p, "SECRET-A")).id}`, change: { do: "withdraw" } },
  "/api/reports/[id]/file": { make: async (p) => `/api/reports/${(await reported(p, "SECRET-A")).id}/file` },
  "/api/questions/[id]": { make: async (p) => `/api/questions/${await asked(p, "SECRET-A")}`, change: { reply: "stolen" } },
};

/** Routes that do not need a workspace. Everything else must answer 401 to a stranger. */
export const open = ["/api/auth/[...all]", "/api/health", "/api/sample", "/api/billing/webhook", "/api/shared/[token]", "/api/contact"];
