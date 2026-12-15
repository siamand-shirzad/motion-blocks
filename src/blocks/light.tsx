// Light: a grid of feature cards lit by a soft lamp that follows the pointer.
// One light source is shared by the whole grid, so as it moves it washes over
// neighbouring cards and catches their borders at the same time, the way a
// real light would. Glow and border light fade in on enter and out on leave.
// Cards keep their content readable without the light; keyboard focus on a
// card (they are focusable articles) lights it from its centre. Colour comes
// from the chosen theme token. Opacity only, so reduced motion keeps it.

import { useRef, useState, type ComponentType } from "react";
import { Gauge, Globe, KeyRound, ShieldCheck } from "lucide-react";

import { cn } from "@/lib/cn";

export type LightTint = "primary" | "chart-2" | "chart-4" | "warning";

export type LightItem = { title: string; body: string; icon: ComponentType<{ className?: string }> };

export type LightProps = {
  items?: LightItem[];
  /** Size of the pool of light, in px. */
  radius?: number;
  /** Brightness of the glow, 0–100. */
  intensity?: number;
  tint?: LightTint;
  className?: string;
};

const DEFAULT_ITEMS: LightItem[] = [
  { title: "Edge cache", body: "Served from 42 regions.", icon: Globe },
  { title: "Single sign-on", body: "SAML and OIDC built in.", icon: KeyRound },
  { title: "Audit log", body: "Every change, signed.", icon: ShieldCheck },
  { title: "Instant builds", body: "Median deploy in 9s.", icon: Gauge },
];

export function Light({ items = DEFAULT_ITEMS, radius = 180, intensity = 60, tint = "primary", className }: LightProps) {
  const cards = useRef<(HTMLElement | null)[]>([]);
  const [lit, setLit] = useState(false);

  // Each card gets the light position in its own coordinates.
  const place = (x: number, y: number) => {
    cards.current.forEach((c) => {
      if (!c) return;
      const r = c.getBoundingClientRect();
      c.style.setProperty("--lx", `${x - r.left}px`);
      c.style.setProperty("--ly", `${y - r.top}px`);
    });
  };

  const color = `var(--${tint})`;
  const glow = Math.round(6 + intensity * 0.22);
  const edge = Math.round(30 + intensity * 0.7);

  return (
    <div
      className={cn("grid w-full grid-cols-2 gap-2.5", className)}
      onPointerEnter={(e) => {
        place(e.clientX, e.clientY);
        setLit(true);
      }}
      onPointerMove={(e) => place(e.clientX, e.clientY)}
      onPointerLeave={() => setLit(false)}
    >
      {items.map((item, i) => {
        const Icon = item.icon;
        return (
          <article
            key={item.title}
            tabIndex={0}
            ref={(el) => {
              cards.current[i] = el;
            }}
            onFocus={(e) => {
              const r = e.currentTarget.getBoundingClientRect();
              place(r.left + r.width / 2, r.top + r.height / 2);
              setLit(true);
            }}
            onBlur={() => setLit(false)}
            className="group relative isolate overflow-hidden rounded-xl border bg-card p-3.5 shadow-card outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50"
          >
            {/* Wash of light across the face of the card. */}
            <span
              aria-hidden
              className="pointer-events-none absolute inset-0 -z-10 transition-opacity duration-300"
              style={{
                opacity: lit ? 1 : 0,
                background: `radial-gradient(${radius}px circle at var(--lx, 50%) var(--ly, 50%), color-mix(in oklch, ${color} ${glow}%, transparent), transparent 70%)`,
              }}
            />
            {/* The border catches the same light: a 1px ring masked to the edge. */}
            <span
              aria-hidden
              className="pointer-events-none absolute inset-0 rounded-[inherit] p-px transition-opacity duration-300"
              style={{
                opacity: lit ? 1 : 0,
                background: `radial-gradient(${radius * 0.8}px circle at var(--lx, 50%) var(--ly, 50%), color-mix(in oklch, ${color} ${edge}%, transparent), transparent 70%)`,
                WebkitMask: "linear-gradient(black, black) content-box, linear-gradient(black, black)",
                WebkitMaskComposite: "xor",
                mask: "linear-gradient(black, black) content-box exclude, linear-gradient(black, black)",
              }}
            />
            <span className="mb-2.5 flex size-8 items-center justify-center rounded-lg border bg-background" style={{ color }}>
              <Icon className="size-4" />
            </span>
            <h3 className="text-sm font-semibold">{item.title}</h3>
            <p className="mt-0.5 text-xs text-muted-foreground">{item.body}</p>
          </article>
        );
      })}
    </div>
  );
}
