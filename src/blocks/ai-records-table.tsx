// AI records table: a CRM-style grid an agent keeps enriched. Columns sort on
// click (a third click clears the sort), rows select with real checkboxes (the
// header one is tri-state), tags are soft pills and the relationship strength
// is a row of five dots that fill in with a small stagger. The header stays
// pinned while the body scrolls. Rows reorder with a layout spring.
// Accessibility: a real <table> with aria-sort on headers, labelled checkboxes,
// sort controls are buttons. Reduced motion is handled by MotionConfig.

import { useMemo, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { ArrowDown, ArrowUp, ChevronsUpDown, Check, Minus } from "lucide-react";

import { cn } from "@/lib/cn";
import { playSound } from "@/lib/sound";

export type RecordRow = { id: string; name: string; company: string; role: string; tags: string[]; strength: number; lastTouch: string; touchDays: number };

export const SAMPLE_RECORDS: RecordRow[] = [
  { id: "r1", name: "Maya Okafor", company: "Northwind", role: "VP Product", tags: ["Champion", "Enterprise"], strength: 5, lastTouch: "2 days ago", touchDays: 2 },
  { id: "r2", name: "Leo Brandt", company: "Lumen Labs", role: "CTO", tags: ["Technical"], strength: 3, lastTouch: "1 week ago", touchDays: 7 },
  { id: "r3", name: "Priya Raman", company: "Fieldstone", role: "Head of Ops", tags: ["Renewal", "Mid-market"], strength: 4, lastTouch: "Yesterday", touchDays: 1 },
  { id: "r4", name: "Tomas Ruiz", company: "Halcyon", role: "Founder", tags: ["Investor", "Warm"], strength: 2, lastTouch: "3 weeks ago", touchDays: 21 },
  { id: "r5", name: "Ingrid Solheim", company: "Aurora Freight", role: "Director, IT", tags: ["Enterprise"], strength: 4, lastTouch: "4 days ago", touchDays: 4 },
  { id: "r6", name: "Kenji Mori", company: "Tidewater", role: "Product Lead", tags: ["Pilot", "Technical"], strength: 1, lastTouch: "2 months ago", touchDays: 60 },
  { id: "r7", name: "Amara Diallo", company: "Brightpath", role: "COO", tags: ["Champion"], strength: 5, lastTouch: "Today", touchDays: 0 },
];

type SortKey = "name" | "company" | "strength" | "touchDays";
type Sort = { key: SortKey; dir: "asc" | "desc" } | null;
const TAG_TONES = ["bg-accent text-accent-foreground", "bg-success/15 text-success", "bg-warning/20 text-foreground", "bg-chart-4/15 text-foreground"];
const toneFor = (tag: string) => TAG_TONES[[...tag].reduce((a, c) => a + c.charCodeAt(0), 0) % TAG_TONES.length];

function Dots({ value }: { value: number }) {
  return (
    <span role="img" aria-label={`Relationship strength ${value} of 5`} className="inline-flex items-center gap-1">
      {Array.from({ length: 5 }, (_, i) => (
        <motion.span
          key={i}
          initial={false}
          animate={{ scale: i < value ? 1 : 0.8, opacity: i < value ? 1 : 0.9 }}
          transition={{ type: "spring", stiffness: 500, damping: 26, delay: i * 0.03 }}
          className={cn("size-1.5 rounded-full", i < value ? "bg-primary" : "bg-border")}
        />
      ))}
    </span>
  );
}

function Box({ state, label, onChange }: { state: boolean | "mixed"; label: string; onChange: () => void }) {
  return (
    <button
      type="button"
      role="checkbox"
      aria-checked={state}
      aria-label={label}
      onClick={onChange}
      className="group -m-3 flex size-10 items-center justify-center focus-visible:outline-none"
    >
      <span
        className={cn(
          "flex size-4 items-center justify-center rounded-[5px] border transition-colors group-focus-visible:ring-[3px] group-focus-visible:ring-ring/50",
          state ? "border-primary bg-primary text-primary-foreground" : "bg-card",
        )}
      >
        {state === "mixed" ? <Minus className="size-3" strokeWidth={3} /> : state ? <Check className="size-3" strokeWidth={3} /> : null}
      </span>
    </button>
  );
}

export type AiRecordsTableProps = {
  rows?: RecordRow[];
  /** Height of the scrolling body in px. */
  height?: number;
  /** Row layout spring stiffness. */
  stiffness?: number;
  /** Corner radius in px. */
  corner?: number;
  sound?: boolean;
  className?: string;
};

export function AiRecordsTable({ rows = SAMPLE_RECORDS, height = 260, stiffness = 420, corner = 16, sound = true, className }: AiRecordsTableProps) {
  const [sort, setSort] = useState<Sort>(null);
  const [picked, setPicked] = useState<Set<string>>(new Set(["r1"]));
  const play = (n: Parameters<typeof playSound>[0]) => sound && playSound(n);

  const sorted = useMemo(() => {
    if (!sort) return rows;
    const k = sort.key;
    const out = [...rows].sort((a, b) => (typeof a[k] === "number" ? (a[k] as number) - (b[k] as number) : String(a[k]).localeCompare(String(b[k]))));
    return sort.dir === "desc" ? out.reverse() : out;
  }, [rows, sort]);

  const cycle = (key: SortKey) => {
    play("tap");
    setSort((s) => (s?.key !== key ? { key, dir: "asc" } : s.dir === "asc" ? { key, dir: "desc" } : null));
  };
  const all = rows.length > 0 && rows.every((r) => picked.has(r.id));
  const some = rows.some((r) => picked.has(r.id));
  const toggle = (id: string) => {
    const on = !picked.has(id);
    play(on ? "check" : "uncheck");
    setPicked((p) => {
      const n = new Set(p);
      if (on) n.add(id);
      else n.delete(id);
      return n;
    });
  };
  const toggleAll = () => {
    play(all ? "uncheck" : "check");
    setPicked(all ? new Set() : new Set(rows.map((r) => r.id)));
  };

  const th = (key: SortKey, label: string, cls?: string) => {
    const active = sort?.key === key;
    return (
      <th scope="col" aria-sort={active ? (sort!.dir === "asc" ? "ascending" : "descending") : "none"} className={cn("px-3 py-2 text-start font-medium", cls)}>
        <button
          type="button"
          onClick={() => cycle(key)}
          className={cn("-mx-1.5 flex min-h-8 items-center gap-1 rounded-md px-1.5 transition-colors hover:text-foreground focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50", active && "text-foreground")}
        >
          {label}
          {active ? (sort!.dir === "asc" ? <ArrowUp className="size-3" /> : <ArrowDown className="size-3" />) : <ChevronsUpDown className="size-3 opacity-50" />}
        </button>
      </th>
    );
  };

  return (
    <div style={{ borderRadius: corner }} className={cn("w-full max-w-2xl overflow-hidden border bg-card shadow-card", className)}>
      <div className="flex items-center justify-between border-b px-3 py-2 text-xs text-muted-foreground">
        <span className="font-medium text-foreground">People</span>
        <span className="tabular-nums">{picked.size ? `${picked.size} selected` : `${rows.length} records`}</span>
      </div>
      <div style={{ maxHeight: height }} className="overflow-auto">
        <table className="w-full min-w-[34rem] border-separate border-spacing-0 text-sm">
          <thead className="sticky top-0 z-10 bg-card/90 text-xs text-muted-foreground backdrop-blur">
            <tr>
              <th scope="col" className="w-10 border-b ps-3">
                <Box state={all ? true : some ? "mixed" : false} label="Select all rows" onChange={toggleAll} />
              </th>
              {th("name", "Name")}
              {th("company", "Company")}
              <th scope="col" className="border-b px-3 py-2 text-start font-medium">Tags</th>
              {th("strength", "Strength")}
              {th("touchDays", "Last touch")}
            </tr>
          </thead>
          <tbody>
            <AnimatePresence initial={false}>
              {sorted.map((r) => {
                const on = picked.has(r.id);
                return (
                  <motion.tr
                    key={r.id}
                    layout="position"
                    transition={{ type: "spring", stiffness, damping: 34 }}
                    data-selected={on}
                    className={cn("transition-colors hover:bg-muted/50", on && "bg-accent/50 hover:bg-accent/60")}
                  >
                    <td className="w-10 border-b ps-3"><Box state={on} label={`Select ${r.name}`} onChange={() => toggle(r.id)} /></td>
                    <td className="border-b px-3 py-2.5">
                      <div className="font-medium leading-tight">{r.name}</div>
                      <div className="text-xs text-muted-foreground">{r.role}</div>
                    </td>
                    <td className="border-b px-3 py-2.5 text-muted-foreground">{r.company}</td>
                    <td className="border-b px-3 py-2.5">
                      <div className="flex flex-wrap gap-1">
                        {r.tags.map((t) => (
                          <span key={t} className={cn("rounded-full px-2 py-0.5 text-[11px] font-medium", toneFor(t))}>{t}</span>
                        ))}
                      </div>
                    </td>
                    <td className="border-b px-3 py-2.5"><Dots value={r.strength} /></td>
                    <td className="whitespace-nowrap border-b px-3 py-2.5 text-xs tabular-nums text-muted-foreground">{r.lastTouch}</td>
                  </motion.tr>
                );
              })}
            </AnimatePresence>
          </tbody>
        </table>
      </div>
    </div>
  );
}
