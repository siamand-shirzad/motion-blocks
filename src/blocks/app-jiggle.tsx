// App jiggle: an iOS home-screen grid. Press an icon and it dips (~0.9);
// hold it and the whole grid enters edit mode: every icon starts to wiggle
// on its own slightly different rhythm and grows a remove badge. In edit
// mode, drag an icon: it lifts (scale up, deeper shadow) and follows your
// finger while the other icons spring out of the way into their new slots;
// let go and it springs into its place. Tap Done (or the wallpaper) to stop.
// Keyboard: the Edit/Done pill is a real button; in edit mode the arrow keys
// move the focused icon through the grid and Delete removes it; Escape
// leaves edit mode. Reduced motion drops the wiggle. Mirrors in RTL.

import { useEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from "react";
import { animate, motion, useMotionValue, useReducedMotion, type AnimationPlaybackControls } from "motion/react";
import { Calendar, Camera, Clock, CloudSun, EighthNotes, Images, Mail, Map, MessageCircle, Minus, NotebookPen, Settings, Wallet } from "lucide-react";

import { cn } from "@/lib/cn";

export type AppJiggleProps = {
  /** Wiggle angle in degrees. */
  wiggle?: number;
  /** How long to hold before edit mode, in ms. */
  holdMs?: number;
  /** Columns in the grid. */
  columns?: number;
  /** Spring stiffness for icons moving into place, 200–700. */
  stiffness?: number;
  className?: string;
};

type App = { id: string; name: string; icon: typeof Mail; bg: string };

const APPS: App[] = [
  { id: "messages", name: "Messages", icon: MessageCircle, bg: "linear-gradient(160deg, color-mix(in oklab, var(--success) 75%, var(--card)), var(--success))" },
  { id: "calendar", name: "Calendar", icon: Calendar, bg: "linear-gradient(160deg, var(--card), var(--muted))" },
  { id: "photos", name: "Photos", icon: Images, bg: "conic-gradient(from 45deg, var(--chart-3), var(--chart-5), var(--chart-4), var(--chart-1), var(--chart-2), var(--chart-3))" },
  { id: "camera", name: "Camera", icon: Camera, bg: "linear-gradient(160deg, var(--muted), var(--muted-foreground))" },
  { id: "maps", name: "Maps", icon: Map, bg: "linear-gradient(135deg, var(--chart-2), var(--success) 55%, var(--chart-3))" },
  { id: "weather", name: "Weather", icon: CloudSun, bg: "linear-gradient(180deg, var(--chart-1), var(--primary))" },
  { id: "clock", name: "Clock", icon: Clock, bg: "linear-gradient(160deg, var(--foreground), color-mix(in oklab, var(--foreground) 70%, var(--muted-foreground)))" },
  { id: "notes", name: "Notes", icon: NotebookPen, bg: "linear-gradient(180deg, var(--warning) 0 28%, var(--card) 28%)" },
  { id: "music", name: "Music", icon: EighthNotes, bg: "linear-gradient(160deg, var(--chart-4), var(--destructive))" },
  { id: "mail", name: "Mail", icon: Mail, bg: "linear-gradient(180deg, color-mix(in oklab, var(--primary) 70%, var(--card)), var(--primary))" },
  { id: "wallet", name: "Wallet", icon: Wallet, bg: "linear-gradient(160deg, var(--foreground), color-mix(in oklab, var(--foreground) 80%, var(--primary)))" },
  { id: "settings", name: "Settings", icon: Settings, bg: "linear-gradient(160deg, var(--muted-foreground), color-mix(in oklab, var(--muted-foreground) 60%, var(--foreground)))" },
];
const DARK_GLYPH = new Set(["calendar", "notes", "camera"]);

const CELL_H = 74;
const ICON = 50;

function Icon({
  app,
  slot,
  cellW,
  columns,
  editing,
  dragging,
  pressed,
  wiggle,
  stiffness,
  sign,
  onPressStart,
  onRemove,
}: {
  app: App;
  slot: number;
  cellW: number;
  columns: number;
  editing: boolean;
  dragging: { x: number; y: number } | null;
  pressed: boolean;
  wiggle: number;
  stiffness: number;
  sign: number;
  onPressStart: (e: ReactPointerEvent<HTMLButtonElement>) => void;
  onRemove: () => void;
}) {
  const reduce = useReducedMotion();
  const colX = (slot % columns) * cellW;
  const slotX = sign === 1 ? colX : (columns - 1) * cellW - colX;
  const slotY = Math.floor(slot / columns) * CELL_H;
  const x = useMotionValue(slotX);
  const y = useMotionValue(slotY);
  const anim = useRef<AnimationPlaybackControls[]>([]);
  // Each icon wiggles on its own rhythm so the grid never moves in lockstep.
  const [phase] = useState(() => ({ dur: 0.24 + Math.random() * 0.08, delay: Math.random() * 0.2 }));

  useEffect(() => {
    anim.current.forEach((a) => a.stop());
    if (dragging) {
      x.set(dragging.x);
      y.set(dragging.y);
      return;
    }
    const t = reduce ? { type: "spring" as const, stiffness: 500, damping: 55 } : { type: "spring" as const, stiffness, damping: 30 };
    anim.current = [animate(x, slotX, t), animate(y, slotY, t)];
  }, [dragging, slotX, slotY, stiffness, reduce, x, y]);
  useEffect(() => () => anim.current.forEach((a) => a.stop()), []);

  return (
    // Anchored physically at the left: slot positions are already mirrored for RTL.
    <motion.div className="absolute left-0 top-0 flex flex-col items-center" style={{ x, y, width: cellW, zIndex: dragging ? 20 : 1 }}>
      <motion.div
        className="relative"
        animate={editing && !reduce && !dragging ? { rotate: [-wiggle, wiggle] } : { rotate: 0 }}
        transition={editing && !reduce && !dragging ? { duration: phase.dur, delay: phase.delay, repeat: Infinity, repeatType: "mirror", ease: "easeInOut" } : { type: "spring", stiffness: 400, damping: 20 }}
      >
        <motion.button
          type="button"
          data-app={app.id}
          aria-label={editing ? `${app.name}, slot ${slot + 1}. Arrow keys move it, Delete removes it.` : app.name}
          onPointerDown={onPressStart}
          onContextMenu={(e) => e.preventDefault()}
          animate={{ scale: dragging ? 1.16 : pressed && !editing ? 0.9 : 1 }}
          transition={{ type: "spring", stiffness: 500, damping: dragging ? 18 : 26 }}
          className={cn(
            "relative flex touch-none select-none items-center justify-center rounded-[14px] focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50",
            dragging ? "shadow-[0_16px_28px_-8px_color-mix(in_oklab,var(--foreground)_55%,transparent)]" : "shadow-card",
            DARK_GLYPH.has(app.id) ? "text-foreground" : "text-background",
          )}
          style={{ width: ICON, height: ICON, background: app.bg }}
        >
          <span aria-hidden className="pointer-events-none absolute inset-0 rounded-[inherit] shadow-[inset_0_1px_0_color-mix(in_oklab,var(--card)_55%,transparent)]" />
          <app.icon className="size-6" strokeWidth={2.2} />
        </motion.button>
        <motion.button
          type="button"
          aria-label={`Remove ${app.name}`}
          tabIndex={editing ? 0 : -1}
          onClick={onRemove}
          initial={false}
          animate={{ scale: editing && !dragging ? 1 : 0, opacity: editing && !dragging ? 1 : 0 }}
          transition={{ type: "spring", stiffness: 600, damping: 24 }}
          className="absolute -top-1.5 -start-1.5 flex size-5 items-center justify-center rounded-full bg-[color-mix(in_oklab,var(--muted)_80%,transparent)] text-foreground shadow-card backdrop-blur before:absolute before:-inset-2.5 focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50"
          style={{ pointerEvents: editing ? "auto" : "none" }}
        >
          <Minus className="size-3" strokeWidth={3} />
        </motion.button>
      </motion.div>
      <span className="mt-1 max-w-full truncate text-[10px] font-medium text-primary-foreground [text-shadow:0_1px_2px_color-mix(in_oklab,var(--foreground)_50%,transparent)]">{app.name}</span>
    </motion.div>
  );
}

export function AppJiggle({ wiggle = 2.2, holdMs = 500, columns = 4, stiffness = 420, className }: AppJiggleProps) {
  const [apps, setApps] = useState(APPS);
  const [editing, setEditing] = useState(false);
  const [drag, setDrag] = useState<{ id: string; x: number; y: number } | null>(null);
  const [pressedId, setPressedId] = useState<string | null>(null);
  const [cellW, setCellW] = useState(70);
  const [sign, setSign] = useState(1);
  const grid = useRef<HTMLDivElement>(null);
  const press = useRef<{ id: string; pid: number; sx: number; sy: number; ox: number; oy: number; timer?: number; active: boolean } | null>(null);
  const live = useRef({ apps, editing });
  live.current = { apps, editing };

  useEffect(() => {
    const el = grid.current;
    if (!el) return;
    setSign(getComputedStyle(el).direction === "rtl" ? -1 : 1);
    const ro = new ResizeObserver(() => setCellW(el.clientWidth / columns));
    ro.observe(el);
    setCellW(el.clientWidth / columns);
    return () => ro.disconnect();
  }, [columns]);
  useEffect(() => () => window.clearTimeout(press.current?.timer), []);

  const slotAt = (px: number, py: number) => {
    const col = Math.max(0, Math.min(columns - 1, Math.floor(px / cellW)));
    const logicalCol = sign === 1 ? col : columns - 1 - col;
    const row = Math.max(0, Math.floor(py / CELL_H));
    return Math.min(live.current.apps.length - 1, row * columns + logicalCol);
  };
  const move = (id: string, to: number) =>
    setApps((list) => {
      const from = list.findIndex((a) => a.id === id);
      if (from < 0 || from === to) return list;
      const next = [...list];
      const [it] = next.splice(from, 1);
      next.splice(to, 0, it);
      return next;
    });

  const onPressStart = (id: string) => (e: ReactPointerEvent<HTMLButtonElement>) => {
    if (e.pointerType === "mouse" && e.button !== 0) return;
    const rect = grid.current?.getBoundingClientRect();
    if (!rect) return;
    const slot = live.current.apps.findIndex((a) => a.id === id);
    const colX = (slot % columns) * cellW;
    const ox = e.clientX - rect.left - (sign === 1 ? colX : (columns - 1) * cellW - colX);
    const oy = e.clientY - rect.top - Math.floor(slot / columns) * CELL_H;
    press.current = { id, pid: e.pointerId, sx: e.clientX, sy: e.clientY, ox, oy, active: false };
    setPressedId(id);
    if (!live.current.editing) {
      press.current.timer = window.setTimeout(() => {
        setEditing(true);
        navigator.vibrate?.(10);
      }, holdMs);
    }
    grid.current?.setPointerCapture(e.pointerId);
  };

  const onMove = (e: ReactPointerEvent<HTMLDivElement>) => {
    const p = press.current;
    if (!p || p.pid !== e.pointerId) return;
    const dist = Math.hypot(e.clientX - p.sx, e.clientY - p.sy);
    if (!live.current.editing) {
      if (dist > 8) {
        window.clearTimeout(p.timer); // a drag before the hold completes isn't a long press
        setPressedId(null);
      }
      return;
    }
    if (!p.active && dist < 4) return;
    p.active = true;
    const rect = grid.current!.getBoundingClientRect();
    const x = e.clientX - rect.left - p.ox;
    const y = e.clientY - rect.top - p.oy;
    setDrag({ id: p.id, x, y });
    move(p.id, slotAt(x + cellW / 2, y + CELL_H / 2));
  };
  const onUp = (e: ReactPointerEvent<HTMLDivElement>) => {
    const p = press.current;
    if (!p || p.pid !== e.pointerId) return;
    window.clearTimeout(p.timer);
    press.current = null;
    setDrag(null);
    setPressedId(null);
  };

  const focusApp = (id: string) => requestAnimationFrame(() => grid.current?.querySelector<HTMLElement>(`[data-app="${id}"]`)?.focus());

  return (
    <div
      className={cn("relative isolate h-72 w-[19rem] overflow-hidden rounded-[2rem] bg-[radial-gradient(circle_at_80%_15%,var(--chart-4),transparent_45%),radial-gradient(circle_at_10%_60%,var(--chart-2),transparent_50%),radial-gradient(circle_at_70%_95%,var(--chart-3),transparent_45%),var(--chart-1)] px-3 pt-2 shadow-raised", className)}
      onPointerDown={(e) => {
        if (editing && e.target === e.currentTarget) setEditing(false);
      }}
      onKeyDown={(e) => {
        if (e.key === "Escape" && editing) {
          setEditing(false);
          return;
        }
        const id = (e.target as HTMLElement).dataset.app;
        if (!editing || !id) return;
        const at = apps.findIndex((a) => a.id === id);
        const dir = getComputedStyle(e.currentTarget).direction === "rtl" ? -1 : 1;
        const k: Record<string, number> = { ArrowRight: dir, ArrowLeft: -dir, ArrowDown: columns, ArrowUp: -columns };
        if (e.key in k) {
          e.preventDefault();
          move(id, Math.max(0, Math.min(apps.length - 1, at + k[e.key])));
          focusApp(id);
        } else if (e.key === "Delete" || e.key === "Backspace") {
          e.preventDefault();
          setApps((list) => list.filter((a) => a.id !== id));
          const next = apps[at + 1] ?? apps[at - 1];
          if (next) focusApp(next.id);
        }
      }}
    >
      <div className="flex h-9 items-center justify-between">
        <button
          type="button"
          onClick={() => setApps(APPS)}
          className={cn("h-8 rounded-full px-3 text-xs font-medium text-primary-foreground transition-opacity focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50", editing && apps.length < APPS.length ? "opacity-100" : "pointer-events-none opacity-0")}
          tabIndex={editing && apps.length < APPS.length ? 0 : -1}
        >
          Restore
        </button>
        <motion.button
          type="button"
          layout
          onClick={() => setEditing((v) => !v)}
          whileTap={{ scale: 0.94 }}
          className="h-8 rounded-full bg-[color-mix(in_oklab,var(--card)_35%,transparent)] px-3.5 text-xs font-semibold text-primary-foreground shadow-[inset_0_1px_0_color-mix(in_oklab,var(--card)_60%,transparent)] backdrop-blur-xl backdrop-saturate-150 focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50"
        >
          {editing ? "Done" : "Edit"}
        </motion.button>
      </div>
      <div ref={grid} role="group" aria-label="Home Screen" className="relative mt-2" style={{ height: Math.ceil(apps.length / columns) * CELL_H }} onPointerMove={onMove} onPointerUp={onUp} onPointerCancel={onUp}
        onPointerDown={(e) => {
          if (editing && e.target === e.currentTarget) setEditing(false);
        }}
      >
        {apps.map((app, i) => (
          <Icon
            key={app.id}
            app={app}
            slot={i}
            cellW={cellW}
            columns={columns}
            editing={editing}
            dragging={drag?.id === app.id ? drag : null}
            pressed={pressedId === app.id}
            wiggle={wiggle}
            stiffness={stiffness}
            sign={sign}
            onPressStart={onPressStart(app.id)}
            onRemove={() => setApps((list) => list.filter((a) => a.id !== app.id))}
          />
        ))}
      </div>
    </div>
  );
}
