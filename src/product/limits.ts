import { db } from "../server/db.ts";

/** How to count each limit of your own in product.config.ts. "members" and "storageMb" are counted by the kit. */
export const counters: Record<string, (workspaceId: string) => number> = {
  /** Jobs started in the last 30 days. Old jobs that come in with a pasted log are free. */
  jobs: (id) => (db().prepare("select count(*) n from job where workspace_id = ? and imported = 0 and created_at > strftime('%Y-%m-%dT%H:%M:%fZ', 'now', '-30 days')").get(id) as { n: number }).n,
};
