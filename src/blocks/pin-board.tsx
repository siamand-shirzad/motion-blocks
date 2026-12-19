// Pin board: a compact dot-grid sticky-note board for quick spatial thinking.
// Double-click the board (or press "Add note") to drop a new note. Drag notes freely
// with a subtle velocity-driven tilt, click their pushpin to link two related notes
// with a curved dashed thread, cycle theme tones, edit text inline, or peel a note
// away to remove it.
// Accessibility: every note is focusable with arrow-key nudging (Shift for larger steps),
// Enter edits inline, Escape finishes editing or cancels linking, and Delete removes the
// focused note. Changes are announced politely. Animations pause for reduced motion.

import { useEffect, useRef, useState, type KeyboardEvent as ReactKeyboardEvent, type PointerEvent as ReactPointerEvent } from "react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { Link2, Palette, Plus, Trash2 } from "lucide-react";

import { cn } from "@/lib/cn";
import { playSound } from "@/lib/sound";

export type PinTone = "warning" | "chart-1" | "chart-2" | "chart-3" | "success";

export type PinNote = {
  id: string;
  text: string;
  /** X position as percentage of board width (0–100). */
  x: number;
  /** Y position as percentage of board height (0–100). */
  y: number;
  /** Subtle resting rotation in degrees. */
  angle: number;
  tone: PinTone;
};

export type PinLink = { from: string; to: string };

export type PinBoardProps = {
  defaultNotes?: PinNote[];
  defaultLinks?: PinLink[];
  onChange?: (notes: PinNote[], links: PinLink[]) => void;
  /** Show the background dot grid. */
  showGrid?: boolean;
  /** Draw curved dashed threads between linked notes. */
  showLinks?: boolean;
  corner?: number;
  sound?: boolean;
  className?: string;
};

const TONES: PinTone[] = ["warning", "chart-2", "success", "chart-1", "chart-3"];

const TONE_COLOR: Record<PinTone, string> = {
  warning: "var(--warning)",
  "chart-1": "var(--chart-1)",
  "chart-2": "var(--chart-2)",
  "chart-3": "var(--chart-3)",
  success: "var(--success)",
};

const SEED_NOTES: PinNote[] = [
  { id: "n1", text: "Map onboarding drop-off", x: 14, y: 20, angle: -2.5, tone: "warning" },
  { id: "n2", text: "Test empty state copy", x: 56, y: 16, angle: 2, tone: "chart-2" },
  { id: "n3", text: "Ship keyboard shortcuts", x: 35, y: 56, angle: -1.2, tone: "success" },
];

const SEED_LINKS: PinLink[] = [
  { from: "n1", to: "n3" },
  { from: "n2", to: "n3" },
];

const NOTE_W = 140;
const NOTE_H = 92;
const clamp = (n: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, n));

let seq = 0;
const uid = () => `pn${Date.now().toString(36)}${(seq++).toString(36)}`;

export function PinBoard({
  defaultNotes = SEED_NOTES,
  defaultLinks = SEED_LINKS,
  onChange,
  showGrid = true,
  showLinks = true,
  corner = 20,
  sound = true,
  className,
}: PinBoardProps) {
  const reduced = useReducedMotion();
  const boardRef = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState({ w: 380, h: 256 });
  const [notes, setNotes] = useState<PinNote[]>(defaultNotes);
  const [links, setLinks] = useState<PinLink[]>(defaultLinks);
  const [order, setOrder] = useState<string[]>(() => defaultNotes.map((n) => n.id));
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [linkingFrom, setLinkingFrom] = useState<string | null>(null);
  const [dragTilt, setDragTilt] = useState<{ id: string; deg: number } | null>(null);
  const [announcement, setAnnouncement] = useState("");
  const notesRef = useRef<PinNote[]>(defaultNotes);
  const linksRef = useRef<PinLink[]>(defaultLinks);
  notesRef.current = notes;
  linksRef.current = links;
  const dragRef = useRef<{
    id: string;
    pointerId: number;
    startX: number;
    startY: number;
    originX: number;
    originY: number;
    lastX: number;
    lastT: number;
  } | null>(null);

  useEffect(() => {
    const el = boardRef.current;
    if (!el || typeof ResizeObserver === "undefined") return;
    const ro = new ResizeObserver((entries) => {
      const r = entries[0]?.contentRect;
      if (r && r.width > 0 && r.height > 0) setSize({ w: r.width, h: r.height });
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const maxPctX = Math.max(20, ((size.w - NOTE_W - 8) / Math.max(1, size.w)) * 100);
  const maxPctY = Math.max(20, ((size.h - NOTE_H - 8) / Math.max(1, size.h)) * 100);

  const commit = (nextNotes: PinNote[], nextLinks: PinLink[], msg?: string) => {
    setNotes(nextNotes);
    setLinks(nextLinks);
    onChange?.(nextNotes, nextLinks);
    if (msg) setAnnouncement(msg);
  };

  const bringToFront = (id: string) => {
    setOrder((prev) => [...prev.filter((item) => item !== id), id]);
  };

  const addNoteAt = (xPct?: number, yPct?: number) => {
    const id = uid();
    const angle = Number((((seq % 5) - 2) * 1.1).toFixed(1));
    const tone = TONES[seq % TONES.length]!;
    const x = clamp(xPct ?? 12 + ((notes.length * 19) % Math.max(24, maxPctX - 10)), 2, maxPctX);
    const y = clamp(yPct ?? 16 + ((notes.length * 23) % Math.max(24, maxPctY - 10)), 4, maxPctY);
    const next: PinNote = { id, text: "New idea", x, y, angle, tone };
    setOrder((prev) => [...prev, id]);
    setSelectedId(id);
    setEditingId(id);
    commit([...notes, next], links, "Added note");
    if (sound) playSound("pop");
  };

  const deleteNote = (id: string) => {
    const nextNotes = notes.filter((n) => n.id !== id);
    const nextLinks = links.filter((l) => l.from !== id && l.to !== id);
    setOrder((prev) => prev.filter((item) => item !== id));
    if (selectedId === id) setSelectedId(null);
    if (editingId === id) setEditingId(null);
    if (linkingFrom === id) setLinkingFrom(null);
    commit(nextNotes, nextLinks, "Removed note");
    if (sound) playSound("delete");
  };

  const cycleTone = (id: string) => {
    const nextNotes = notes.map((n) => {
      if (n.id !== id) return n;
      const idx = TONES.indexOf(n.tone);
      return { ...n, tone: TONES[(idx + 1) % TONES.length]! };
    });
    commit(nextNotes, links, "Changed note colour");
    if (sound) playSound("select");
  };

  const toggleLink = (id: string) => {
    if (!linkingFrom) {
      setLinkingFrom(id);
      setAnnouncement("Pick another note to connect");
      if (sound) playSound("open");
      return;
    }
    if (linkingFrom === id) {
      setLinkingFrom(null);
      setAnnouncement("Linking cancelled");
      if (sound) playSound("close");
      return;
    }
    const exists = links.some(
      (l) => (l.from === linkingFrom && l.to === id) || (l.from === id && l.to === linkingFrom),
    );
    const nextLinks = exists
      ? links.filter((l) => !((l.from === linkingFrom && l.to === id) || (l.from === id && l.to === linkingFrom)))
      : [...links, { from: linkingFrom, to: id }];
    setLinkingFrom(null);
    commit(notes, nextLinks, exists ? "Removed thread" : "Connected notes");
    if (sound) playSound(exists ? "uncheck" : "check");
  };

  const startDrag = (e: ReactPointerEvent<HTMLDivElement>, note: PinNote) => {
    if (e.button !== 0 || editingId === note.id) return;
    if ((e.target as HTMLElement).closest("button, textarea")) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    bringToFront(note.id);
    setSelectedId(note.id);
    dragRef.current = {
      id: note.id,
      pointerId: e.pointerId,
      startX: e.clientX,
      startY: e.clientY,
      originX: note.x,
      originY: note.y,
      lastX: e.clientX,
      lastT: performance.now(),
    };
  };

  const moveDrag = (e: ReactPointerEvent<HTMLDivElement>) => {
    const d = dragRef.current;
    if (!d || d.pointerId !== e.pointerId) return;
    const dxPx = e.clientX - d.startX;
    const dyPx = e.clientY - d.startY;
    const now = performance.now();
    const dt = Math.max(8, now - d.lastT);
    const vx = (e.clientX - d.lastX) / dt;
    d.lastX = e.clientX;
    d.lastT = now;

    if (!reduced) {
      setDragTilt({ id: d.id, deg: clamp(vx * 7, -7, 7) });
    }

    const nextX = clamp(d.originX + (dxPx / Math.max(1, size.w)) * 100, 2, maxPctX);
    const nextY = clamp(d.originY + (dyPx / Math.max(1, size.h)) * 100, 4, maxPctY);
    setNotes((prev) => prev.map((n) => (n.id === d.id ? { ...n, x: nextX, y: nextY } : n)));
  };

  const endDrag = (e: ReactPointerEvent<HTMLDivElement>) => {
    const d = dragRef.current;
    if (!d || d.pointerId !== e.pointerId) return;
    dragRef.current = null;
    setDragTilt(null);
    if (e.currentTarget.hasPointerCapture(e.pointerId)) e.currentTarget.releasePointerCapture(e.pointerId);
    onChange?.(notesRef.current, linksRef.current);
    if (Math.hypot(e.clientX - d.startX, e.clientY - d.startY) > 4 && sound) {
      playSound("drop");
    }
  };

  const onNoteKeyDown = (e: ReactKeyboardEvent<HTMLDivElement>, note: PinNote) => {
    if (editingId === note.id) {
      if (e.key === "Escape") {
        e.preventDefault();
        setEditingId(null);
      }
      return;
    }
    const step = ((e.shiftKey ? 28 : 10) / Math.max(1, size.w)) * 100;
    const stepY = ((e.shiftKey ? 28 : 10) / Math.max(1, size.h)) * 100;
    if (e.key === "ArrowLeft" || e.key === "ArrowRight" || e.key === "ArrowUp" || e.key === "ArrowDown") {
      e.preventDefault();
      bringToFront(note.id);
      const dx = e.key === "ArrowLeft" ? -step : e.key === "ArrowRight" ? step : 0;
      const dy = e.key === "ArrowUp" ? -stepY : e.key === "ArrowDown" ? stepY : 0;
      const nextNotes = notes.map((n) =>
        n.id === note.id ? { ...n, x: clamp(n.x + dx, 2, maxPctX), y: clamp(n.y + dy, 4, maxPctY) } : n,
      );
      commit(nextNotes, links);
    } else if (e.key === "Enter" || e.key === "F2") {
      e.preventDefault();
      setEditingId(note.id);
    } else if (e.key === "Delete" || e.key === "Backspace") {
      e.preventDefault();
      deleteNote(note.id);
    } else if (e.key === "Escape" && linkingFrom) {
      e.preventDefault();
      setLinkingFrom(null);
    }
  };

  const noteCenter = (n: PinNote) => ({
    x: (n.x / 100) * size.w + NOTE_W / 2,
    y: (n.y / 100) * size.h + 11,
  });

  return (
    <div
      style={{ borderRadius: corner }}
      className={cn("relative w-full max-w-md overflow-hidden border bg-muted/35 shadow-card select-none", className)}
    >
      <div className="flex items-center justify-between gap-2 border-b bg-card/80 px-3 py-2 backdrop-blur-sm">
        <div className="min-w-0">
          <p className="truncate text-xs font-semibold text-foreground">Pin board</p>
          <p className="truncate text-[10px] text-muted-foreground">
            {linkingFrom ? "Select another note to tie thread" : "Double-click board to add a note"}
          </p>
        </div>
        <button
          type="button"
          onClick={() => addNoteAt()}
          className="inline-flex min-h-8 items-center gap-1 rounded-lg bg-primary px-2.5 text-xs font-medium text-primary-foreground transition-opacity hover:opacity-90 focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50"
        >
          <Plus className="size-3.5" />
          Note
        </button>
      </div>

      <div
        ref={boardRef}
        onDoubleClick={(e) => {
          if ((e.target as HTMLElement).closest("[data-pin-note]")) return;
          const r = e.currentTarget.getBoundingClientRect();
          const xPct = ((e.clientX - r.left - NOTE_W / 2) / Math.max(1, r.width)) * 100;
          const yPct = ((e.clientY - r.top - 24) / Math.max(1, r.height)) * 100;
          addNoteAt(xPct, yPct);
        }}
        onPointerDown={(e) => {
          if (!(e.target as HTMLElement).closest("[data-pin-note]")) {
            setSelectedId(null);
            setEditingId(null);
          }
        }}
        className="relative h-64 w-full touch-none overflow-hidden bg-background/70"
        style={
          showGrid
            ? {
                backgroundImage: "radial-gradient(color-mix(in oklab, var(--muted-foreground) 28%, transparent) 1px, transparent 1px)",
                backgroundSize: "18px 18px",
              }
            : undefined
        }
      >
        {showLinks && (
          <svg aria-hidden className="pointer-events-none absolute inset-0 size-full">
            {links.map((l) => {
              const a = notes.find((n) => n.id === l.from);
              const b = notes.find((n) => n.id === l.to);
              if (!a || !b) return null;
              const p1 = noteCenter(a);
              const p2 = noteCenter(b);
              const mx = (p1.x + p2.x) / 2;
              const sag = Math.min(36, Math.max(12, Math.hypot(p2.x - p1.x, p2.y - p1.y) * 0.16));
              const d = `M ${p1.x} ${p1.y} Q ${mx} ${Math.max(p1.y, p2.y) + sag} ${p2.x} ${p2.y}`;
              return (
                <path
                  key={`${l.from}-${l.to}`}
                  d={d}
                  fill="none"
                  strokeWidth={1.75}
                  strokeDasharray="4 4"
                  style={{ stroke: "var(--muted-foreground)", opacity: 0.55 }}
                />
              );
            })}
          </svg>
        )}

        <AnimatePresence>
          {notes.map((note) => {
            const zIndex = Math.max(1, order.indexOf(note.id) + 1);
            const selected = selectedId === note.id;
            const isLinking = linkingFrom === note.id;
            const tilt = dragTilt?.id === note.id ? dragTilt.deg : note.angle;
            const px = (note.x / 100) * size.w;
            const py = (note.y / 100) * size.h;
            const color = TONE_COLOR[note.tone];

            return (
              <motion.div
                key={note.id}
                data-pin-note
                tabIndex={0}
                role="group"
                aria-label={`Sticky note: ${note.text}`}
                onKeyDown={(e) => onNoteKeyDown(e, note)}
                onPointerDown={(e) => {
                  if (linkingFrom && linkingFrom !== note.id && !(e.target as HTMLElement).closest("button")) {
                    e.stopPropagation();
                    toggleLink(note.id);
                    return;
                  }
                  startDrag(e, note);
                }}
                onPointerMove={moveDrag}
                onPointerUp={endDrag}
                onPointerCancel={endDrag}
                onFocus={() => {
                  setSelectedId(note.id);
                  bringToFront(note.id);
                }}
                initial={reduced ? { opacity: 0 } : { opacity: 0, scale: 0.82, rotate: note.angle - 5 }}
                animate={{
                  opacity: 1,
                  scale: isLinking ? 1.04 : 1,
                  rotate: reduced ? 0 : tilt,
                  x: px,
                  y: py,
                }}
                exit={reduced ? { opacity: 0 } : { opacity: 0, scale: 0.72, y: py + 18, rotate: note.angle + 9 }}
                transition={{ type: "spring", stiffness: 420, damping: 30 }}
                style={{ width: NOTE_W, zIndex, borderTopColor: color }}
                className={cn(
                  "group absolute left-0 top-0 flex min-h-[5.5rem] cursor-grab flex-col rounded-xl border border-t-[3px] bg-card p-2.5 pt-3 shadow-card active:cursor-grabbing focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50",
                  selected && "shadow-raised ring-1 ring-primary/30",
                  isLinking && "ring-2 ring-primary",
                )}
              >
                {/* Pushpin */}
                <button
                  type="button"
                  aria-label={isLinking ? "Cancel thread link" : `Link ${note.text}`}
                  onClick={(e) => {
                    e.stopPropagation();
                    toggleLink(note.id);
                  }}
                  style={{ backgroundColor: color }}
                  className="absolute -top-2 start-1/2 flex size-4 -translate-x-1/2 items-center justify-center rounded-full border border-card shadow-card transition-transform hover:scale-125 rtl:translate-x-1/2 focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50"
                />

                {editingId === note.id ? (
                  <textarea
                    autoFocus
                    aria-label="Edit note text"
                    value={note.text}
                    rows={3}
                    onChange={(e) =>
                      setNotes((prev) => prev.map((n) => (n.id === note.id ? { ...n, text: e.target.value } : n)))
                    }
                    onBlur={() => {
                      setEditingId(null);
                      onChange?.(notesRef.current, linksRef.current);
                    }}
                    className="w-full resize-none bg-transparent text-xs leading-snug text-foreground outline-none"
                  />
                ) : (
                  <p
                    onDoubleClick={(e) => {
                      e.stopPropagation();
                      setEditingId(note.id);
                    }}
                    className="flex-1 break-words text-xs leading-snug text-foreground"
                  >
                    {note.text || "Empty note"}
                  </p>
                )}

                <div className="mt-1.5 flex items-center justify-end gap-0.5 opacity-80 transition-opacity group-hover:opacity-100 group-focus-within:opacity-100">
                  <button
                    type="button"
                    aria-label="Change note colour"
                    onClick={(e) => {
                      e.stopPropagation();
                      cycleTone(note.id);
                    }}
                    className="flex size-6 items-center justify-center rounded-md text-muted-foreground hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50"
                  >
                    <Palette className="size-3" />
                  </button>
                  <button
                    type="button"
                    aria-label={isLinking ? "Cancel thread" : "Link note with thread"}
                    onClick={(e) => {
                      e.stopPropagation();
                      toggleLink(note.id);
                    }}
                    className={cn(
                      "flex size-6 items-center justify-center rounded-md hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50",
                      isLinking ? "bg-primary/15 text-primary" : "text-muted-foreground",
                    )}
                  >
                    <Link2 className="size-3" />
                  </button>
                  <button
                    type="button"
                    aria-label={`Delete ${note.text}`}
                    onClick={(e) => {
                      e.stopPropagation();
                      deleteNote(note.id);
                    }}
                    className="flex size-6 items-center justify-center rounded-md text-muted-foreground hover:bg-destructive/15 hover:text-destructive focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50"
                  >
                    <Trash2 className="size-3" />
                  </button>
                </div>
              </motion.div>
            );
          })}
        </AnimatePresence>

        {notes.length === 0 && (
          <p className="pointer-events-none absolute inset-0 flex items-center justify-center text-xs text-muted-foreground">
            Double-click anywhere to pin a note
          </p>
        )}
      </div>

      <p role="status" aria-live="polite" className="sr-only">
        {announcement}
      </p>
    </div>
  );
}
