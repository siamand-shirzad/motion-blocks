// Toasts: a small notification system. Call `push()` from the hook (or press
// the demo buttons) and a toast springs in at the top or bottom edge of its
// container, with a thin progress line that drains until it dismisses itself.
// Hovering or focusing a toast pauses its timer; the × closes it at once.
// New toasts push older ones along with a layout animation, and the oldest
// leaves when the limit is reached. The region is an aria-live "status" list
// (errors are announced assertively), so screen readers hear every message.

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { AnimatePresence, animate, motion, useMotionValue, type Transition } from "motion/react";
import { CircleCheck, CircleExclamationPoint, Info, X } from "lucide-react";

import { cn } from "@/lib/cn";

export type ToastTone = "success" | "error" | "info";

export type ToastInput = { title: string; description?: string; tone?: ToastTone };
type Toast = Required<Pick<ToastInput, "title" | "tone">> & { id: number; description?: string };

export type ToasterProps = {
  children?: ReactNode;
  /** Which edge toasts appear from. */
  position?: "top" | "bottom";
  /** How long a toast stays, in ms. */
  duration?: number;
  /** How many toasts show at once. */
  limit?: number;
  /** How lively a toast lands, 0 (none) to 100. */
  bounce?: number;
  className?: string;
};

type ToastApi = { push: (toast: ToastInput) => void; dismiss: (id: number) => void };
const ToastContext = createContext<ToastApi | null>(null);

/** Use inside a <Toaster>: returns `push` and `dismiss`. */
export function useToast() {
  const api = useContext(ToastContext);
  if (!api) throw new Error("useToast must be used inside <Toaster>");
  return api;
}

const TONES: Record<ToastTone, { icon: typeof Info; className: string; bar: string }> = {
  success: { icon: CircleCheck, className: "text-success", bar: "bg-success" },
  error: { icon: CircleExclamationPoint, className: "text-destructive", bar: "bg-destructive" },
  info: { icon: Info, className: "text-primary", bar: "bg-primary" },
};

function ToastCard({ toast, duration, from, spring, onClose }: { toast: Toast; duration: number; from: number; spring: Transition; onClose: () => void }) {
  // The progress line is the timer: when it drains, the toast closes. Pausing it pauses both.
  const progress = useMotionValue(1);
  const close = useRef(onClose);
  close.current = onClose;
  const run = useRef<ReturnType<typeof animate> | null>(null);

  useEffect(() => {
    const controls = animate(progress, 0, { duration: duration / 1000, ease: "linear" });
    run.current = controls;
    let live = true;
    controls.then(() => live && close.current());
    return () => {
      live = false;
      controls.stop();
    };
  }, [duration, progress]);
  const pause = () => run.current?.pause();
  const resume = () => run.current?.play();

  const tone = TONES[toast.tone];
  const Icon = tone.icon;
  return (
    <motion.li
      layout
      role={toast.tone === "error" ? "alert" : "status"}
      initial={{ opacity: 0, y: from * 24, scale: 0.94 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      exit={{ opacity: 0, scale: 0.92, transition: { duration: 0.18 } }}
      transition={spring}
      onPointerEnter={pause}
      onPointerLeave={resume}
      onFocus={pause}
      onBlur={resume}
      className="pointer-events-auto relative flex w-full items-start gap-3 overflow-hidden rounded-xl border bg-popover p-3 pe-10 text-sm text-popover-foreground shadow-raised"
    >
      <Icon className={cn("mt-0.5 size-4 shrink-0", tone.className)} aria-hidden />
      <div className="min-w-0">
        <p className="font-medium leading-5">{toast.title}</p>
        {toast.description && <p className="mt-0.5 text-xs leading-4 text-muted-foreground">{toast.description}</p>}
      </div>
      <button
        type="button"
        aria-label="Dismiss notification"
        onClick={onClose}
        className="absolute end-1 top-1 flex size-10 items-center justify-center rounded-lg text-muted-foreground transition-colors hover:text-foreground focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50"
      >
        <X className="size-3.5" />
      </button>
      {/* Remaining time, draining toward the inline start. */}
      <motion.span
        aria-hidden
        style={{ scaleX: progress }}
        className={cn("absolute bottom-0 start-0 h-0.5 w-full origin-[0%_50%] opacity-60 rtl:origin-[100%_50%]", tone.bar)}
      />
    </motion.li>
  );
}

/** The toast region. Put the parts of your UI that push toasts inside it; it fills its positioned parent. */
export function Toaster({ children, position = "bottom", duration = 4000, limit = 3, bounce = 35, className }: ToasterProps) {
  const [toasts, setToasts] = useState<Toast[]>([]);
  const nextId = useRef(1);

  const dismiss = useCallback((id: number) => setToasts((list) => list.filter((t) => t.id !== id)), []);
  const push = useCallback(
    ({ title, description, tone = "info" }: ToastInput) => {
      const toast: Toast = { id: nextId.current++, title, description, tone };
      setToasts((list) => [...list, toast].slice(-limit));
    },
    [limit],
  );
  const api = useMemo(() => ({ push, dismiss }), [push, dismiss]);

  const spring: Transition = { type: "spring", stiffness: 420, damping: 32 - bounce * 0.2, mass: 0.9 };
  const fromBottom = position === "bottom";
  // Newest toast sits nearest the edge it comes from.
  const ordered = fromBottom ? toasts : [...toasts].reverse();

  return (
    <ToastContext.Provider value={api}>
      {children}
      <ol
        aria-label="Notifications"
        className={cn(
          "pointer-events-none absolute inset-x-0 z-50 mx-auto flex w-full max-w-sm flex-col gap-2 p-3",
          fromBottom ? "bottom-0" : "top-0",
          className,
        )}
      >
        <AnimatePresence initial={false} mode="popLayout">
          {ordered.map((t) => (
            <ToastCard key={t.id} toast={t} duration={duration} from={fromBottom ? 1 : -1} spring={spring} onClose={() => dismiss(t.id)} />
          ))}
        </AnimatePresence>
      </ol>
    </ToastContext.Provider>
  );
}
