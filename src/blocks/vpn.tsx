// VPN: the one big button of a VPN app. Press it and rings ripple out while
// it connects; once through, the button fills green, a shield settles in and
// a session clock starts. Press again to disconnect. The server row below
// switches location (and reconnects if you were online). The power button
// is a real <button role="switch"> with aria-checked, the status line is a
// polite live region, and ripples are skipped under reduced motion.

import { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { ChevronRight, Globe, Power, ShieldCheck } from "lucide-react";

import { cn } from "@/lib/cn";

export type VpnServer = { city: string; country: string; ping: number };

export type VpnProps = {
  servers?: VpnServer[];
  /** Seconds the handshake takes. */
  connectTime?: number;
  /** Ripples while connecting, 0 to 4. */
  rings?: number;
  /** How lively the button is, 0 (none) to 100. */
  bounce?: number;
  className?: string;
};

type Status = "off" | "connecting" | "on";

const DEFAULT_SERVERS: VpnServer[] = [
  { city: "Frankfurt", country: "DE", ping: 24 },
  { city: "Amsterdam", country: "NL", ping: 31 },
  { city: "Toronto", country: "CA", ping: 92 },
  { city: "Singapore", country: "SG", ping: 148 },
];

const fmt = (s: number) => `${String(Math.floor(s / 3600)).padStart(2, "0")}:${String(Math.floor((s % 3600) / 60)).padStart(2, "0")}:${String(s % 60).padStart(2, "0")}`;

export function Vpn({ servers = DEFAULT_SERVERS, connectTime = 1.8, rings = 3, bounce = 45, className }: VpnProps) {
  const [status, setStatus] = useState<Status>("off");
  const [server, setServer] = useState(0);
  const [elapsed, setElapsed] = useState(0);
  const reduce = useReducedMotion();
  const timer = useRef(0);
  useEffect(() => () => window.clearTimeout(timer.current), []);

  useEffect(() => {
    if (status !== "on") return;
    const id = window.setInterval(() => setElapsed((e) => e + 1), 1000);
    return () => window.clearInterval(id);
  }, [status]);

  const connect = () => {
    window.clearTimeout(timer.current);
    setStatus("connecting");
    setElapsed(0);
    timer.current = window.setTimeout(() => setStatus("on"), connectTime * 1000);
  };
  const toggle = () => {
    if (status === "off") connect();
    else {
      window.clearTimeout(timer.current);
      setStatus("off");
    }
  };

  const s = servers[server];
  const on = status === "on";
  const spring = { type: "spring" as const, stiffness: 320, damping: 22 - bounce * 0.12 };
  const count = Math.max(0, Math.min(4, Math.round(rings)));

  return (
    <div className={cn("flex w-64 flex-col items-center gap-3", className)}>
      <div className="relative flex size-28 items-center justify-center">
        {/* Ripples while connecting. */}
        {status === "connecting" &&
          !reduce &&
          Array.from({ length: count }, (_, i) => (
            <motion.span
              key={i}
              aria-hidden
              className="absolute inset-3 rounded-full border-2 border-primary"
              initial={{ scale: 0.9, opacity: 0.7 }}
              animate={{ scale: 1.6, opacity: 0 }}
              transition={{ duration: 1.6, delay: (i * 1.6) / Math.max(1, count), repeat: Infinity, ease: "easeOut" }}
            />
          ))}
        {/* Glow once connected. */}
        <motion.span aria-hidden className="absolute inset-2 rounded-full bg-success blur-xl" initial={false} animate={{ opacity: on ? 0.35 : 0, scale: on ? 1 : 0.6 }} transition={spring} />

        <motion.button
          type="button"
          role="switch"
          aria-checked={on}
          aria-label="VPN"
          onClick={toggle}
          whileTap={{ scale: 0.92 }}
          initial={false}
          animate={{
            backgroundColor: on ? "var(--success)" : "var(--card)",
            color: on ? "var(--primary-foreground)" : status === "connecting" ? "var(--primary)" : "var(--foreground)",
            scale: status === "connecting" && !reduce ? [1, 0.96, 1] : 1,
          }}
          transition={status === "connecting" ? { scale: { duration: 1, repeat: Infinity }, default: spring } : spring}
          className="relative flex size-[5.5rem] items-center justify-center rounded-full border shadow-raised focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50"
        >
          <AnimatePresence mode="popLayout" initial={false}>
            <motion.span
              key={on ? "shield" : "power"}
              initial={{ scale: 0.3, opacity: 0, rotate: on ? -30 : 30 }}
              animate={{ scale: 1, opacity: 1, rotate: 0 }}
              exit={{ scale: 0.3, opacity: 0 }}
              transition={spring}
            >
              {on ? <ShieldCheck className="size-9" strokeWidth={1.8} /> : <Power className="size-8" strokeWidth={2.2} />}
            </motion.span>
          </AnimatePresence>
        </motion.button>
      </div>

      <div className="flex h-10 flex-col items-center" aria-live="polite">
        <span className={cn("text-sm font-semibold", on && "text-success")}>{status === "off" ? "Not protected" : status === "connecting" ? "Connecting…" : "Protected"}</span>
        <span dir="ltr" className="text-xs tabular-nums text-muted-foreground">
          {on ? fmt(elapsed) : status === "connecting" ? `Handshake with ${s.city}` : "Tap to connect"}
        </span>
      </div>

      <motion.button
        type="button"
        whileTap={{ scale: 0.97 }}
        onClick={() => {
          setServer((i) => (i + 1) % servers.length);
          if (status !== "off") connect();
        }}
        aria-label={`Server ${s.city}, ${s.country}. Change server`}
        className="flex h-11 w-full items-center gap-2.5 rounded-xl border bg-card px-3 text-start shadow-card transition-colors hover:bg-muted focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50"
      >
        <Globe className="size-4 shrink-0 text-muted-foreground" />
        <span className="relative min-w-0 flex-1 overflow-hidden">
          <AnimatePresence mode="popLayout" initial={false}>
            <motion.span key={server} className="block truncate text-sm font-medium" initial={{ y: 14, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: -14, opacity: 0 }} transition={spring}>
              {s.city}, {s.country}
            </motion.span>
          </AnimatePresence>
        </span>
        <span className={cn("text-xs tabular-nums", s.ping < 60 ? "text-success" : s.ping < 120 ? "text-warning" : "text-destructive")}>{s.ping} ms</span>
        <ChevronRight className="size-4 shrink-0 text-muted-foreground rtl:-scale-x-100" />
      </motion.button>
    </div>
  );
}
