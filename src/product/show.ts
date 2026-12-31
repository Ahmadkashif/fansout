import { type Material, WOOD } from "./words.ts";
export const isWood = (m: Material) => WOOD.includes(m);
/** Wood is read in percent moisture. Other materials have the meter's own scale. */
export const unit = (m: Material) => (isWood(m) ? "%" : "");
export const show = (v: number) => (Math.round(v * 10) / 10).toLocaleString("en-US");
