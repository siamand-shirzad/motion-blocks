import { useState } from "react";
import { Copy, Pencil, Share, Trash2 } from "lucide-react";

import type { BlockMeta } from "@/gallery/types";
import { FluidHoverHighlight, useFluidHover } from "@/blocks/fluid-hover-highlight";
import { cn } from "@/lib/cn";

export const meta: BlockMeta = {
  slug: "fluid-hover-highlight",
  title: "Fluid hover highlight",
  category: "iOS & Liquid Glass",
  interaction: "Hover",
  description: "One shared highlight that flows between items as the pointer or focus moves, stretching like liquid instead of blinking per item. A hook plus a component.",
  controls: [
    { name: "stretch", label: "Stretch", type: "range", min: 0, max: 100, default: 55 },
    { name: "bounce", label: "Bounce", type: "range", min: 0, max: 100, default: 30 },
    { name: "variant", label: "Style", type: "select", options: ["glass", "solid"], default: "glass" },
  ],
};

const NAV = ["Overview", "Projects", "Team", "Billing"];
const MENU = [
  { label: "Rename", Icon: Pencil, keys: "⌘R" },
  { label: "Duplicate", Icon: Copy, keys: "⌘D" },
  { label: "Share…", Icon: Share, keys: "⌘S" },
  { label: "Move to bin", Icon: Trash2, keys: "⌫" },
];

export default function Demo({ stretch, bounce, variant }: { stretch: number; bounce: number; variant: "glass" | "solid" }) {
  const nav = useFluidHover<HTMLElement>({ stretch, bounce });
  const menu = useFluidHover<HTMLDivElement>({ stretch, bounce });
  const [page, setPage] = useState("Overview");
  const [last, setLast] = useState<string | null>(null);
  const glassPanel = {
    background: "color-mix(in oklch, var(--card) 50%, transparent)",
    backdropFilter: "blur(18px) saturate(1.8)",
    WebkitBackdropFilter: "blur(18px) saturate(1.8)",
  };
  return (
    <div className="relative isolate flex h-64 w-80 max-w-full flex-col items-center gap-3 overflow-hidden rounded-3xl p-3">
      <div aria-hidden className="absolute inset-0 -z-10" style={{ background: "linear-gradient(135deg, var(--chart-2), var(--chart-1) 50%, var(--chart-4))" }}>
        <div className="absolute -end-10 bottom-0 size-48 rounded-full opacity-80" style={{ background: "radial-gradient(circle, var(--chart-3), transparent 65%)" }} />
      </div>

      <nav aria-label="Workspace" {...nav.containerProps} className="relative flex rounded-full p-1 shadow-raised" style={glassPanel}>
        <FluidHoverHighlight state={nav.state} variant={variant} corner={999} />
        {NAV.map((item) => (
          <button
            key={item}
            type="button"
            aria-current={page === item ? "page" : undefined}
            onClick={() => setPage(item)}
            {...nav.itemProps(item)}
            className={cn(
              "relative h-10 rounded-full px-3 text-xs outline-none transition-colors focus-visible:ring-[3px] focus-visible:ring-ring/50",
              page === item ? "font-semibold text-foreground" : "font-medium text-foreground/70 data-[fluid-active]:text-foreground",
            )}
          >
            {item}
          </button>
        ))}
      </nav>

      <div role="group" aria-label="File actions" {...menu.containerProps} className="relative w-56 rounded-2xl p-1.5 shadow-raised" style={glassPanel}>
        <FluidHoverHighlight state={menu.state} variant={variant} corner={10} />
        {MENU.map(({ label, Icon, keys }) => (
          <button
            key={label}
            type="button"
            onClick={() => setLast(label)}
            {...menu.itemProps(label)}
            className={cn(
              "relative flex h-10 w-full items-center gap-2.5 rounded-[10px] px-2.5 text-start text-sm outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50",
              label === "Move to bin" ? "text-destructive" : "text-foreground",
            )}
          >
            <Icon className="size-4 shrink-0 opacity-80" />
            <span className="flex-1">{label}</span>
            <kbd dir="ltr" className="font-sans text-xs text-muted-foreground">{keys}</kbd>
          </button>
        ))}
      </div>
      <p className="sr-only" aria-live="polite">{last ? `${last} chosen` : ""}</p>
    </div>
  );
}
