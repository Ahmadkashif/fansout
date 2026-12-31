/** Everything a product changes first. Safe to import anywhere: no secrets here. */
export type Limits = { members: number; storageMb: number } & Record<string, number>;
export type Plan = {
  id: string;
  name: string;
  /** Shown to buyers. The amount charged is set in Stripe under the price id. */
  monthly: number;
  currency: string;
  /** Name of the environment variable that holds the Stripe price id. */
  stripePriceEnv?: string;
  limits: Limits;
};

export const product = {
  name: "Fansout",
  /** Short, lower case. Used for cookies and file names. */
  slug: "fansout",
  port: 5242,
  trialDays: 30,
  /** What a new workspace gets during its trial, and what a sample workspace gets. */
  trial: { id: "trial", name: "Free trial", monthly: 0, currency: "USD", limits: { members: 25, storageMb: 200, jobs: 60 } } as Plan,
  plans: [
    { id: "van", name: "One van", monthly: 49, currency: "USD", stripePriceEnv: "STRIPE_PRICE_VAN", limits: { members: 4, storageMb: 500, jobs: 8 } },
    { id: "crew", name: "Crew", monthly: 99, currency: "USD", stripePriceEnv: "STRIPE_PRICE_CREW", limits: { members: 20, storageMb: 2000, jobs: 30 } },
    { id: "fleet", name: "Fleet", monthly: 199, currency: "USD", stripePriceEnv: "STRIPE_PRICE_FLEET", limits: { members: 100, storageMb: 5000, jobs: 120 } },
  ] as Plan[],
  uploads: {
    maxMb: 10,
    /** Checked against the bytes of the file, not its name. */
    types: ["application/pdf", "image/png", "image/jpeg", "image/webp", "text/csv", "text/plain"],
  },
};
