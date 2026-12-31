import type { Metadata } from "next";
import { ContactForm } from "@/client/contact";
export const metadata: Metadata = { title: "Contact", description: "Ask about your firm, a fault, or a drying day that was wrong." };
export default function Page() { return <div className="wrap contact"><div><h1>Contact</h1><p className="lead">A question about your firm, a fault, or a day that was wrong: write it here.</p><p>For a wrong day, give the material, the goal and the readings with their times. Please leave out names and addresses of your customers.</p></div><ContactForm /></div>; }
