/** A page to print on: our letters, line breaks and new pages. */
import fontkit from "@pdf-lib/fontkit";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { PDFDocument, type PDFFont, type PDFPage, rgb } from "pdf-lib";

const INK = rgb(0.11, 0.106, 0.227), SOFT = rgb(0.32, 0.32, 0.45), LINE = rgb(0.8, 0.8, 0.86);
export const GABARITO = { INK, SOFT, LINE, WET: rgb(0.239, 0.275, 0.788), WET_L: rgb(0.86, 0.87, 0.97), PLY: rgb(0.953, 0.812, 0.58), BAD: rgb(0.66, 0.07, 0.24) };
const page: [number, number] = [612, 792], M = 48, W = page[0] - 2 * M;
type F = { r: PDFFont; b: PDFFont };
/** Letters that the printed font has; others lose their accent or become "?". */
const NEAR: Record<string, string> = { "€": "€", "Ł": "L", "ł": "l", "Đ": "D", "đ": "d", "ı": "i", "\u2013": "-", "\u2014": "-", "\u2018": "'", "\u2019": "'", "\u201c": '"', "\u201d": '"', "\u2022": "-" };
export const plain = (s: string) => [...s.replace(/\s+/g, " ")].map(c => NEAR[c] ?? ((c >= " " && c <= "~") || (c >= "\u00a1" && c <= "\u00ff" && c !== "\u00ad") ? c : c.normalize("NFKD").replace(/[^\x20-\x7e]/g, "") || "?")).join("");
export class Paper {
  W = W; M = M;
  p!: PDFPage; y = 0; n = 0; doc: PDFDocument; f: F; head: string;
  constructor(doc: PDFDocument, f: F, head: string) { this.doc = doc; this.f = f; this.head = head; }
  static async start(title: string, head: string) {
    const doc = await PDFDocument.create(); doc.registerFontkit(fontkit); const file = (n: string) => readFileSync(join(/* turbopackIgnore: true */ process.cwd(), "assets/fonts", n));
    const f = { r: await doc.embedFont(file("gabarito-400.ttf"), { subset: true }), b: await doc.embedFont(file("gabarito-700.ttf"), { subset: true }) }; doc.setTitle(title); doc.setProducer("Fansout"); doc.setCreator("Fansout"); const x = new Paper(doc, f, head); x.next(); return x;
  }
  next() { this.p = this.doc.addPage(page); this.n++; this.y = page[1] - M; this.p.drawText(this.fit(this.head, this.f.r, 9, W - 60), { x: M, y: this.y, size: 9, font: this.f.r, color: SOFT }); const s = `Page ${this.n}`; this.p.drawText(s, { x: M + W - this.f.r.widthOfTextAtSize(s, 9), y: this.y, size: 9, font: this.f.r, color: SOFT }); this.y -= 26; }
  room(h: number) { if (this.y - h < M) { this.next(); return true; } return false; }
  fit(s: string, font: PDFFont, pt: number, width: number) { let t = plain(s); if (font.widthOfTextAtSize(t, pt) <= width) return t; while (t.length > 1 && font.widthOfTextAtSize(`${t}...`, pt) > width) t = t.slice(0, -1); return `${t.trimEnd()}...`; }
  wrap(s: string, font: PDFFont, pt: number, width: number): string[] { const out: string[] = []; let line = ""; for (let w of plain(s).split(" ")) { while (font.widthOfTextAtSize(w, pt) > width) { let k = w.length - 1; while (k > 1 && font.widthOfTextAtSize(w.slice(0, k), pt) > width) k--; if (line) { out.push(line); line = ""; } out.push(w.slice(0, k)); w = w.slice(k); } const t = line ? `${line} ${w}` : w; if (font.widthOfTextAtSize(t, pt) > width) { out.push(line); line = w; } else line = t; } if (line) out.push(line); return out; }
  put(s: string, x: number, pt: number, { bold = false, width = W - x, color = INK, y = this.y } = {}) { const font = bold ? this.f.b : this.f.r; this.p.drawText(this.fit(s, font, pt, width), { x: M + x, y, size: pt, font, color }); }
  /** Text at a place on the page. */
  at(s: string, x: number, y: number, pt: number, { bold = false, width = W, color = INK } = {}) { const font = bold ? this.f.b : this.f.r; this.p.drawText(this.fit(s, font, pt, width), { x, y, size: pt, font, color }); }
  /** Text that takes as many lines, and pages, as it needs. */
  text(s: string, x = 0, pt = 10, { bold = false, width = W - x, color = INK } = {}) { const font = bold ? this.f.b : this.f.r; for (const l of this.wrap(s, font, pt, width)) { this.room(pt + 4); this.p.drawText(l, { x: M + x, y: this.y, size: pt, font, color }); this.y -= pt + 4; } }
  rule(color = LINE, thickness = 0.6) { this.p.drawLine({ start: { x: M, y: this.y }, end: { x: M + W, y: this.y }, color, thickness }); }
  async done() { return (await this.doc.save()) as Uint8Array<ArrayBuffer>; }
}

