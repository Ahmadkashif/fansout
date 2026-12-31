import type { Metadata } from "next";
import type { ReactNode } from "react";
import { preload } from "react-dom";
import { product } from "@config";
import { env } from "@/server/env";
import "./globals.css";
import "./site.css";

export function generateMetadata(): Metadata {
  const description = "Fansout reads the moisture numbers your crew takes every day and says when each wet room will probably be down, with a range, so you can plan the last visit and the truck.";
  return { metadataBase: new URL(env.appUrl), title: { default: `${product.name}: know the day the fans come out`, template: `%s | ${product.name}` }, description, openGraph: { siteName: product.name, type: "website", images: [{ url: "/share.png", width: 1200, height: 630, alt: "A kitchen drawn from above with wet patches on a plywood floor and orange air movers along the walls" }] }, twitter: { card: "summary_large_image" } };
}
export default function Layout({ children }: { children: ReactNode }) {
  preload("/fonts/gabarito.woff2", { as: "font", type: "font/woff2", crossOrigin: "anonymous" });
  return <html lang="en"><body>{children}</body></html>;
}
