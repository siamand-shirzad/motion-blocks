// Gesture pattern lock: draw a pattern across a 3×3 grid of dots with one
// finger, or build it with the dot buttons and Finish for keyboard and
// screen-reader users. The first pattern is saved; drawing it again unlocks.
// Lines are drawn in an SVG overlay and every dot has a real button target.

import { useEffect, useRef, useState } from "react";
import { motion, useReducedMotion } from "motion/react";
import { Check, RotateCcw, ShieldCheck } from "lucide-react";

import { cn } from "@/lib/cn";
import { playSound } from "@/lib/sound";

export type GesturePatternLockProps = {
  /** Minimum number of dots in a pattern. */
  minDots?: number;
  onSave?: (pattern: number[]) => void;
  onUnlock?: (pattern: number[]) => void;
  corner?: number;
  sound?: boolean;
  className?: string;
};

const CENTERS = [20, 50, 80];

function centerOf(index: number) {
  return { x: CENTERS[index % 3], y: CENTERS[Math.floor(index / 3)] };
}

function pathFor(pattern: number[]) {
  return pattern.map((index) => {
    const point = centerOf(index);
    return `${point.x},${point.y}`;
  }).join(" ");
}

function samePattern(a: number[], b: number[]) {
  return a.length === b.length && a.every((value, index) => value === b[index]);
}

export function GesturePatternLock({
  minDots = 4,
  onSave,
  onUnlock,
  corner = 22,
  sound = true,
  className,
}: GesturePatternLockProps) {
  const reduced = useReducedMotion();
  const boardRef = useRef<HTMLDivElement>(null);
  const drawingRef = useRef(false);
  const clearTimerRef = useRef<number | null>(null);
  const [pattern, setPattern] = useState<number[]>([]);
  const [saved, setSaved] = useState<number[] | null>(null);
  const [status, setStatus] = useState<"idle" | "drawing" | "success" | "error">("idle");
  const [message, setMessage] = useState("Draw a pattern with at least four dots.");

  useEffect(() => {
    return () => {
      if (clearTimerRef.current !== null) window.clearTimeout(clearTimerRef.current);
    };
  }, []);

  const nearestDot = (clientX: number, clientY: number) => {
    const board = boardRef.current;
    if (!board) return null;
    const rect = board.getBoundingClientRect();
    const x = ((clientX - rect.left) / rect.width) * 100;
    const y = ((clientY - rect.top) / rect.height) * 100;
    let best: number | null = null;
    let bestDistance = Infinity;
    for (let index = 0; index < 9; index++) {
      const point = centerOf(index);
      const distance = Math.hypot(x - point.x, y - point.y);
      if (distance < bestDistance) {
        bestDistance = distance;
        best = index;
      }
    }
    return bestDistance <= 13 ? best : null;
  };

  const addDot = (index: number) => {
    setPattern((current) => {
      if (current.includes(index)) return current;
      if (sound) playSound("tick", index / 8);
      return [...current, index];
    });
  };

  const start = (clientX: number, clientY: number) => {
    const index = nearestDot(clientX, clientY);
    if (index === null) return;
    drawingRef.current = true;
    setPattern([index]);
    setStatus("drawing");
    setMessage("Keep drawing, then lift to finish.");
    if (sound) playSound("tick", index / 8);
  };

  const move = (clientX: number, clientY: number) => {
    if (!drawingRef.current) return;
    const index = nearestDot(clientX, clientY);
    if (index !== null) addDot(index);
  };

  const finish = () => {
    if (!drawingRef.current && !pattern.length) return;
    drawingRef.current = false;
    if (pattern.length < minDots) {
      setStatus("error");
      setMessage(`Use at least ${minDots} dots.`);
      if (sound) playSound("error");
      return;
    }
    if (!saved) {
      setSaved(pattern);
      setStatus("success");
      setMessage("Pattern saved. Draw it again to unlock.");
      onSave?.(pattern);
      if (sound) playSound("success");
      if (clearTimerRef.current !== null) window.clearTimeout(clearTimerRef.current);
      clearTimerRef.current = window.setTimeout(() => {
        setPattern([]);
        setStatus("idle");
      }, 900);
      return;
    }
    if (samePattern(saved, pattern)) {
      setStatus("success");
      setMessage("Unlocked.");
      onUnlock?.(pattern);
      if (sound) playSound("unlock");
    } else {
      setStatus("error");
      setMessage("That pattern does not match. Try again.");
      if (sound) playSound("error");
    }
  };

  const reset = () => {
    drawingRef.current = false;
    setPattern([]);
    setStatus("idle");
    setMessage(saved ? "Draw your pattern to unlock." : "Draw a pattern with at least four dots.");
    if (sound) playSound("refresh");
  };

  const changePattern = () => {
    drawingRef.current = false;
    setPattern([]);
    setSaved(null);
    setStatus("idle");
    setMessage("Draw a new pattern with at least four dots.");
    if (sound) playSound("refresh");
  };

  const stroke = status === "error" ? "var(--destructive)" : status === "success" ? "var(--success)" : "var(--primary)";

  return (
    <div className={cn("flex w-full max-w-[18rem] flex-col items-center gap-2.5", className)}>
      <div className="flex w-full items-center justify-between px-1">
        <span className="flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
          <ShieldCheck className="size-3.5" />
          {saved ? "Pattern set" : "Set a pattern"}
        </span>
        <button
          type="button"
          onClick={saved ? changePattern : reset}
          className="flex h-7 items-center gap-1 rounded-full px-2 text-xs font-medium text-muted-foreground hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50"
        >
          <RotateCcw className="size-3" />
          {saved ? "Change" : "Clear"}
        </button>
      </div>

      <div
        ref={boardRef}
        style={{ borderRadius: corner, touchAction: "none" }}
        className={cn(
          "relative aspect-square w-full overflow-hidden border bg-muted/30 p-3 shadow-card transition-colors",
          status === "error" && "border-destructive/50",
          status === "success" && "border-success/50",
        )}
        onPointerDown={(event) => {
          if (event.button !== 0 && event.pointerType === "mouse") return;
          event.currentTarget.setPointerCapture(event.pointerId);
          start(event.clientX, event.clientY);
        }}
        onPointerMove={(event) => move(event.clientX, event.clientY)}
        onPointerUp={finish}
        onPointerCancel={() => {
          drawingRef.current = false;
          setPattern([]);
          setStatus("idle");
        }}
      >
        <svg aria-hidden viewBox="0 0 100 100" className="pointer-events-none absolute inset-0 size-full">
          {pattern.length > 1 ? (
            <motion.polyline
              initial={{ pathLength: 0 }}
              animate={{ pathLength: 1 }}
              transition={{ duration: reduced ? 0 : 0.18 }}
              points={pathFor(pattern)}
              fill="none"
              stroke={stroke}
              strokeWidth={3.5}
              strokeLinecap="round"
              strokeLinejoin="round"
              opacity={0.9}
            />
          ) : null}
        </svg>

        <div className="grid size-full grid-cols-3 grid-rows-3">
          {Array.from({ length: 9 }, (_, index) => {
            const selected = pattern.includes(index);
            const order = pattern.indexOf(index) + 1;
            return (
              <div key={index} className="flex items-center justify-center">
                <button
                  type="button"
                  aria-label={`Dot ${index + 1}${selected ? `, position ${order}` : ""}`}
                  aria-pressed={selected}
                  onClick={(event) => {
                    // Keyboard and assistive clicks have detail 0; pointer drags are handled above.
                    if (event.detail !== 0) return;
                    if (status === "drawing") {
                      if (!pattern.includes(index)) addDot(index);
                    } else {
                      setPattern([index]);
                      setStatus("drawing");
                      setMessage("Press Finish pattern when ready.");
                      if (sound) playSound("tick", index / 8);
                    }
                  }}
                  className={cn(
                    "relative flex size-10 items-center justify-center rounded-full transition-transform focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50",
                    selected ? "scale-105" : "hover:scale-105",
                  )}
                >
                  <span
                    className={cn(
                      "flex size-7 items-center justify-center rounded-full border-2 text-[10px] font-semibold tabular-nums transition-colors",
                      selected ? "border-transparent text-primary-foreground" : "border-muted-foreground/40 bg-background text-transparent",
                    )}
                    style={selected ? { backgroundColor: stroke } : undefined}
                  >
                    {selected ? order : "•"}
                  </span>
                </button>
              </div>
            );
          })}
        </div>
      </div>

      <div className="flex w-full items-center gap-2">
        <p aria-live="polite" className={cn("min-h-4 flex-1 text-xs", status === "error" ? "text-destructive" : status === "success" ? "text-success" : "text-muted-foreground")}>
          {message}
        </p>
        {pattern.length ? (
          <button
            type="button"
            onClick={finish}
            className="flex h-8 shrink-0 items-center gap-1 rounded-full bg-primary px-2.5 text-xs font-medium text-primary-foreground focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50"
          >
            <Check className="size-3" />
            Finish
          </button>
        ) : null}
      </div>
    </div>
  );
}
