// Morph icon: toggle icons that turn into their other state by interpolating
// the SVG geometry itself, not by cross-fading two glyphs. Each pair is drawn
// with the same commands in both states (menu ↔ close, play ↔ pause,
// plus ↔ check, heart outline ↔ filled, chevron ↔ close), so every point
// travels on a spring to its new place. The heart also pops and throws a
// small ring of sparks when filled.
// Every icon is a real <button aria-pressed> with a label for both states.

import { motion, useReducedMotion, type Transition } from "motion/react";
import { useState } from "react";

import { cn } from "@/lib/cn";

export type MorphIconKind = "menu" | "play" | "plus" | "heart" | "chevron";

export type MorphIconProps = {
  icon?: MorphIconKind;
  pressed?: boolean;
  defaultPressed?: boolean;
  onPressedChange?: (pressed: boolean) => void;
  /** Icon size in px (the button is at least 40px). */
  size?: number;
  strokeWidth?: number;
  /** How lively the morph lands, 0 (none) to 100. */
  bounce?: number;
  className?: string;
};

type Shape = { d: [string, string]; fill?: boolean; fade?: boolean };

// Each icon: a list of paths, each with an "off" and "on" d string of identical structure.
const ICONS: Record<MorphIconKind, { labels: [string, string]; paths: Shape[]; rotate?: number }> = {
  menu: {
    labels: ["Menu", "Close menu"],
    paths: [
      { d: ["M4 6 L20 6", "M6 6 L18 18"] },
      { d: ["M4 12 L20 12", "M12 12 L12 12"], fade: true },
      { d: ["M4 18 L20 18", "M6 18 L18 6"] },
    ],
  },
  play: {
    labels: ["Play", "Pause"],
    paths: [
      { d: ["M7 4.5 L12.5 8 L12.5 16 L7 19.5 Z", "M6.5 5 L10 5 L10 19 L6.5 19 Z"], fill: true },
      { d: ["M12.5 8 L18.5 12 L18.5 12 L12.5 16 Z", "M14 5 L17.5 5 L17.5 19 L14 19 Z"], fill: true },
    ],
  },
  plus: {
    labels: ["Add", "Added"],
    paths: [
      { d: ["M12 5 L12 19", "M9.5 17 L19 7.5"] },
      { d: ["M5 12 L19 12", "M5 12.5 L9.5 17"] },
    ],
  },
  heart: {
    labels: ["Like", "Unlike"],
    paths: [
      {
        d: [
          "M12 20 C12 20 3.5 14.8 3.5 9.2 C3.5 6.4 5.6 4.5 8 4.5 C9.8 4.5 11.2 5.5 12 7 C12.8 5.5 14.2 4.5 16 4.5 C18.4 4.5 20.5 6.4 20.5 9.2 C20.5 14.8 12 20 12 20 Z",
          "M12 20 C12 20 3.5 14.8 3.5 9.2 C3.5 6.4 5.6 4.5 8 4.5 C9.8 4.5 11.2 5.5 12 7 C12.8 5.5 14.2 4.5 16 4.5 C18.4 4.5 20.5 6.4 20.5 9.2 C20.5 14.8 12 20 12 20 Z",
        ],
        fill: true,
      },
    ],
  },
  chevron: {
    labels: ["Details", "Hide details"],
    paths: [
      { d: ["M6 9 L12 15", "M6 6 L18 18"] },
      { d: ["M18 9 L12 15", "M18 6 L6 18"] },
    ],
  },
};

const SPARKS = 8;

export function MorphIcon({
  icon = "menu",
  pressed: controlled,
  defaultPressed = false,
  onPressedChange,
  size = 24,
  strokeWidth = 2,
  bounce = 40,
  className,
}: MorphIconProps) {
  const [inner, setInner] = useState(defaultPressed);
  const on = controlled ?? inner;
  const reduced = useReducedMotion();
  const def = ICONS[icon];
  const spring: Transition = reduced ? { duration: 0 } : { type: "spring", stiffness: 380, damping: 30 - bounce * 0.2 };
  const toggle = () => {
    setInner(!on);
    onPressedChange?.(!on);
  };
  const heart = icon === "heart";

  return (
    <button
      type="button"
      aria-pressed={on}
      aria-label={def.labels[0]}
      title={def.labels[on ? 1 : 0]}
      onClick={toggle}
      className={cn(
        "relative inline-flex min-h-10 min-w-10 items-center justify-center rounded-xl text-foreground transition-colors hover:bg-muted focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50",
        heart && on && "text-destructive",
        className,
      )}
      style={{ padding: 8 }}
    >
      <motion.svg
        width={size}
        height={size}
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth={strokeWidth}
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden
        initial={false}
        animate={heart ? { scale: on ? [1, 1.28, 0.94, 1] : 1 } : { rotate: icon === "plus" && on ? 360 : 0 }}
        transition={heart ? { duration: reduced ? 0 : 0.45 } : spring}
      >
        {def.paths.map((p, i) => (
          <motion.path
            key={i}
            initial={false}
            animate={{
              d: p.d[on ? 1 : 0],
              opacity: p.fade && on ? 0 : 1,
              fillOpacity: p.fill ? (heart ? (on ? 1 : 0) : 1) : 0,
            }}
            fill={p.fill ? "currentColor" : "none"}
            strokeWidth={p.fill && !heart ? strokeWidth * 0.6 : strokeWidth}
            transition={spring}
          />
        ))}
      </motion.svg>
      {heart &&
        on &&
        !reduced &&
        Array.from({ length: SPARKS }, (_, i) => {
          const a = (i / SPARKS) * Math.PI * 2;
          return (
            <motion.span
              key={i}
              aria-hidden
              className={cn("pointer-events-none absolute size-1 rounded-full", i % 2 ? "bg-destructive" : "bg-chart-3")}
              initial={{ x: 0, y: 0, opacity: 1, scale: 1 }}
              animate={{ x: Math.cos(a) * size * 0.95, y: Math.sin(a) * size * 0.95, opacity: 0, scale: 0.4 }}
              transition={{ duration: 0.55, ease: [0.2, 0.8, 0.3, 1] }}
            />
          );
        })}
    </button>
  );
}

export type MorphIconSetProps = Omit<MorphIconProps, "icon" | "pressed" | "defaultPressed" | "onPressedChange"> & {
  icons?: MorphIconKind[];
};

/** All the morphs side by side, each its own toggle. */
export function MorphIconSet({ icons = ["menu", "play", "plus", "heart", "chevron"], className, ...rest }: MorphIconSetProps) {
  return (
    <div role="group" aria-label="Icon toggles" className={cn("flex flex-wrap items-center justify-center gap-1 rounded-2xl border bg-card p-1.5 shadow-card", className)}>
      {icons.map((k) => (
        <MorphIcon key={k} icon={k} {...rest} />
      ))}
    </div>
  );
}
