// Invoice paper: a printable A4 invoice sheet. The sheet is always laid out at
// 794 px wide (A4 at 96 dpi) so it looks the same everywhere, then scaled down
// to fit whatever container it sits in. It carries a header, seller and buyer
// blocks, the line table, totals and the amount in words. The Print button
// calls window.print() with a print-only stylesheet so only the sheet prints,
// at full size.
//
// Paper colours (white, near-black) are fixed on purpose: this block imitates
// a sheet of paper and must print the same in light and dark themes. The
// toolbar around it uses theme tokens. Layout of the sheet is direction-neutral;
// pass dir="rtl" for a right-to-left sheet.

import { useEffect, useId, useRef, useState } from "react";
import { motion, useReducedMotion } from "motion/react";
import { Minus, Plus, Printer } from "lucide-react";

import { cn } from "@/lib/cn";

export type PaperParty = { name: string; lines: string[] };
export type PaperLine = { description: string; qty: number; unit: string; unitPrice: number; discount?: number; taxRate?: number };

export type InvoicePaperProps = {
  number?: string;
  date?: string;
  dueDate?: string;
  seller?: PaperParty;
  buyer?: PaperParty;
  lines?: PaperLine[];
  notes?: string;
  currency?: string;
  /** Paper accent (ink) colour. */
  accent?: string;
  showToolbar?: boolean;
  dir?: "ltr" | "rtl";
  className?: string;
};

const PAPER_W = 794;

const SELLER: PaperParty = { name: "Northline Building Supply", lines: ["14 Foundry Road, Leeds LS11 5DD", "Tax ID GB 204 1186 77", "accounts@northline.example"] };
const BUYER: PaperParty = { name: "Halden & Moore Interiors", lines: ["Unit 6, Canal Wharf", "Manchester M3 4LZ", "Attn: Priya Raman"] };
const LINES: PaperLine[] = [
  { description: "Gypsum board 12.5 mm, 1200 × 2400", qty: 120, unit: "sheet", unitPrice: 9.8, discount: 40, taxRate: 20 },
  { description: "Steel stud 70 mm × 3 m", qty: 60, unit: "pc", unitPrice: 3.4, taxRate: 20 },
  { description: "Ceiling T-grid main tee 3.6 m", qty: 48, unit: "pc", unitPrice: 2.15, taxRate: 20 },
  { description: "Mineral fibre tile 600 × 600 (carton of 16)", qty: 20, unit: "carton", unitPrice: 28, taxRate: 20 },
  { description: "Joint compound 20 kg", qty: 8, unit: "bag", unitPrice: 12, taxRate: 20 },
  { description: "Drywall screws 25 mm (box of 1000)", qty: 6, unit: "box", unitPrice: 6.9, taxRate: 20 },
];

const round2 = (n: number) => Math.round((n + Number.EPSILON) * 100) / 100;

const ONES = ["zero", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten", "eleven", "twelve", "thirteen", "fourteen", "fifteen", "sixteen", "seventeen", "eighteen", "nineteen"];
const TENS = ["", "", "twenty", "thirty", "forty", "fifty", "sixty", "seventy", "eighty", "ninety"];
const SCALES = ["", "thousand", "million", "billion", "trillion"];

function below1000(n: number): string {
  const parts: string[] = [];
  if (n >= 100) {
    parts.push(`${ONES[Math.floor(n / 100)]} hundred`);
    n %= 100;
    if (n) parts.push("and");
  }
  if (n >= 20) parts.push(TENS[Math.floor(n / 10)] + (n % 10 ? `-${ONES[n % 10]}` : ""));
  else if (n > 0 || parts.length === 0) parts.push(ONES[n]);
  return parts.join(" ");
}

/** Whole number to English words ("one thousand two hundred and thirty-four"). */
export function numberToWords(n: number): string {
  n = Math.floor(Math.abs(n));
  if (n === 0) return "zero";
  const groups: string[] = [];
  for (let s = 0; n > 0 && s < SCALES.length; s++, n = Math.floor(n / 1000)) {
    const chunk = n % 1000;
    if (chunk) groups.unshift(`${below1000(chunk)}${SCALES[s] ? ` ${SCALES[s]}` : ""}`);
  }
  return groups.join(" ");
}

function amountInWords(total: number, major: string, minor: string) {
  const whole = Math.floor(total);
  const cents = Math.round((total - whole) * 100);
  const w = `${numberToWords(whole)} ${major}`;
  const text = cents ? `${w} and ${numberToWords(cents)} ${minor}` : w;
  return text.charAt(0).toUpperCase() + text.slice(1) + " only";
}

const NAMES: Record<string, [string, string]> = { USD: ["dollars", "cents"], EUR: ["euros", "cents"], GBP: ["pounds", "pence"] };

export function InvoicePaper({
  number = "INV-2026-0418",
  date = "16 Dec 2026",
  dueDate = "15 Jan 2027",
  seller = SELLER,
  buyer = BUYER,
  lines = LINES,
  notes = "Goods remain the property of the seller until paid in full. Please quote the invoice number with your transfer.",
  currency = "GBP",
  accent = "#1f3a5f",
  showToolbar = true,
  dir = "ltr",
  className,
}: InvoicePaperProps) {
  const reduce = useReducedMotion();
  const uid = useId().replace(/:/g, "");
  const box = useRef<HTMLDivElement>(null);
  const paper = useRef<HTMLDivElement>(null);
  const [scale, setScale] = useState(0.7);
  const [height, setHeight] = useState(1123);
  const [zoom, setZoom] = useState<number | null>(null); // null = fit to width

  useEffect(() => {
    const b = box.current;
    const p = paper.current;
    if (!b || !p) return;
    const measure = () => {
      setScale(Math.min(1.25, Math.max(0.25, b.clientWidth / PAPER_W)));
      setHeight(p.offsetHeight);
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(b);
    ro.observe(p);
    return () => ro.disconnect();
  }, []);

  const fmt = (n: number) => new Intl.NumberFormat("en-US", { style: "currency", currency }).format(n);
  const rows = lines.map((l) => {
    const gross = round2(l.qty * l.unitPrice);
    const net = Math.max(0, gross - (l.discount ?? 0));
    const tax = round2((net * (l.taxRate ?? 0)) / 100);
    return { ...l, gross, net, tax, total: round2(net + tax) };
  });
  const sub = rows.reduce((a, r) => a + r.gross, 0);
  const disc = rows.reduce((a, r) => a + (r.gross - r.net), 0);
  const tax = rows.reduce((a, r) => a + r.tax, 0);
  const total = round2(sub - disc + tax);
  const [major, minor] = NAMES[currency] ?? ["units", "cents"];

  const s = zoom ?? scale;
  const cell = "border-b border-[#d9dde3] px-2 py-2";

  return (
    <div className={cn("w-full", className)}>
      {/* print-only rules: hide the page, show the sheet at natural size */}
      <style>{`@media print{body *{visibility:hidden!important}.ip-${uid},.ip-${uid} *{visibility:visible!important}.ip-${uid}{position:fixed!important;inset:0 auto auto 0!important;transform:none!important;margin:0!important;box-shadow:none!important}@page{size:A4;margin:0}}`}</style>
      {showToolbar && (
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <div role="group" aria-label="Zoom" className="flex items-center gap-1 rounded-xl border bg-card p-1 shadow-card">
            <button type="button" aria-label="Zoom out" onClick={() => setZoom(Math.max(0.3, round2(s - 0.1)))} className="flex size-10 items-center justify-center rounded-lg text-muted-foreground outline-none hover:bg-muted focus-visible:ring-[3px] focus-visible:ring-ring/50">
              <Minus className="size-4" />
            </button>
            <button type="button" onClick={() => setZoom(null)} className="h-10 min-w-16 rounded-lg px-2 text-xs font-medium tabular-nums outline-none hover:bg-muted focus-visible:ring-[3px] focus-visible:ring-ring/50" aria-label="Fit to width">
              {Math.round(s * 100)}%
            </button>
            <button type="button" aria-label="Zoom in" onClick={() => setZoom(Math.min(1.25, round2(s + 0.1)))} className="flex size-10 items-center justify-center rounded-lg text-muted-foreground outline-none hover:bg-muted focus-visible:ring-[3px] focus-visible:ring-ring/50">
              <Plus className="size-4" />
            </button>
          </div>
          <motion.button
            type="button"
            whileTap={{ scale: 0.96 }}
            onClick={() => window.print()}
            className="flex h-10 items-center gap-2 rounded-xl bg-primary px-4 text-sm font-medium text-primary-foreground shadow-card outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50"
          >
            <Printer className="size-4" />
            Print
          </motion.button>
        </div>
      )}
      <div ref={box} className="w-full overflow-x-auto overflow-y-hidden rounded-xl bg-muted/60 p-0">
        <div style={{ width: PAPER_W * s, height: height * s, marginInline: "auto" }} className="relative">
          <div
            style={{ width: PAPER_W, transform: `scale(${s})`, transformOrigin: dir === "rtl" ? "top right" : "top left", [dir === "rtl" ? "right" : "left"]: 0 }}
            className={`ip-${uid} absolute top-0`}
          >
          <motion.div
            ref={paper}
            dir={dir}
            initial={reduce ? false : { opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ type: "spring", stiffness: 260, damping: 28 }}
            style={{ color: "#14181f", background: "#ffffff" }}
            className="min-h-[1123px] p-12 text-[13px] leading-snug shadow-raised"
          >
            <header className="flex items-start justify-between gap-6 border-b-2 pb-5" style={{ borderColor: accent }}>
              <div>
                <h1 className="text-3xl font-bold tracking-tight" style={{ color: accent }}>Invoice</h1>
                <p className="mt-1 text-[#5b6472]">No. {number}</p>
              </div>
              <dl className="grid grid-cols-[auto_auto] gap-x-4 gap-y-1 text-end">
                <dt className="text-[#5b6472]">Issued</dt><dd className="font-medium">{date}</dd>
                <dt className="text-[#5b6472]">Due</dt><dd className="font-medium">{dueDate}</dd>
                <dt className="text-[#5b6472]">Currency</dt><dd className="font-medium">{currency}</dd>
              </dl>
            </header>
            <section className="mt-6 grid grid-cols-2 gap-6">
              {[["From", seller], ["Bill to", buyer]].map(([label, p]) => {
                const party = p as PaperParty;
                return (
                  <div key={label as string} className="rounded-lg border border-[#d9dde3] p-4">
                    <p className="text-[11px] font-semibold uppercase tracking-wider text-[#5b6472]">{label as string}</p>
                    <p className="mt-1 text-base font-semibold">{party.name}</p>
                    {party.lines.map((ln) => <p key={ln} className="text-[#3c4450]">{ln}</p>)}
                  </div>
                );
              })}
            </section>
            <table className="mt-6 w-full border-collapse text-start">
              <thead>
                <tr className="text-[11px] uppercase tracking-wider text-white" style={{ background: accent }}>
                  <th className="w-8 px-2 py-2 text-start font-semibold">#</th>
                  <th className="px-2 py-2 text-start font-semibold">Description</th>
                  <th className="px-2 py-2 text-end font-semibold">Qty</th>
                  <th className="px-2 py-2 text-end font-semibold">Unit price</th>
                  <th className="px-2 py-2 text-end font-semibold">Discount</th>
                  <th className="px-2 py-2 text-end font-semibold">Tax</th>
                  <th className="px-2 py-2 text-end font-semibold">Amount</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((r, i) => (
                  <tr key={r.description} className="tabular-nums">
                    <td className={cn(cell, "text-[#5b6472]")}>{i + 1}</td>
                    <td className={cell}>{r.description}</td>
                    <td className={cn(cell, "text-end")}>{r.qty} {r.unit}</td>
                    <td className={cn(cell, "text-end")}>{fmt(r.unitPrice)}</td>
                    <td className={cn(cell, "text-end")}>{r.discount ? fmt(r.discount) : "–"}</td>
                    <td className={cn(cell, "text-end")}>{r.taxRate ?? 0}%</td>
                    <td className={cn(cell, "text-end font-medium")}>{fmt(r.total)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            <div className="mt-5 flex items-start justify-between gap-8">
              <div className="max-w-[360px]">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-[#5b6472]">Amount in words</p>
                <p className="mt-1 italic">{amountInWords(total, major, minor)}</p>
                <p className="mt-5 text-[11px] font-semibold uppercase tracking-wider text-[#5b6472]">Notes</p>
                <p className="mt-1 text-[#3c4450]">{notes}</p>
              </div>
              <dl className="grid min-w-[250px] grid-cols-[1fr_auto] gap-x-6 gap-y-1.5 tabular-nums">
                <dt className="text-[#5b6472]">Subtotal</dt><dd className="text-end">{fmt(sub)}</dd>
                <dt className="text-[#5b6472]">Discount</dt><dd className="text-end">−{fmt(disc)}</dd>
                <dt className="text-[#5b6472]">Tax</dt><dd className="text-end">{fmt(tax)}</dd>
                <dt className="mt-1 border-t-2 pt-2 text-base font-bold" style={{ borderColor: accent }}>Total due</dt>
                <dd className="mt-1 border-t-2 pt-2 text-end text-base font-bold" style={{ borderColor: accent, color: accent }}>{fmt(total)}</dd>
              </dl>
            </div>
            <footer className="mt-16 grid grid-cols-2 gap-12 text-center text-[#5b6472]">
              <div className="border-t border-[#9aa3b0] pt-2">Seller signature</div>
              <div className="border-t border-[#9aa3b0] pt-2">Received by</div>
            </footer>
          </motion.div>
          </div>
        </div>
      </div>
    </div>
  );
}
