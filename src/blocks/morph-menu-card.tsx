// Morph menu card: a compact workspace trigger chip that smoothly reshapes its
// own surface into an action menu card with shared-element avatar and title,
// plus inline view switching between the main menu and status picker.
// Accessibility: real buttons, aria-expanded, Escape to step back or close,
// focus returns to the trigger when dismissed. Logical classes mirror in RTL.

import { useEffect, useId, useRef, useState } from "react";
import { AnimatePresence, LayoutGroup, motion, useReducedMotion, type Transition } from "motion/react";
import { ArrowLeft, Bell, Check, ChevronRight, CircleDot, LogOut, Settings, User } from "lucide-react";

import { cn } from "@/lib/cn";
import { playSound } from "@/lib/sound";

export type PresenceStatus = "online" | "busy" | "away" | "offline";

export type MorphMenuCardProps = {
  name?: string;
  role?: string;
  initials?: string;
  defaultStatus?: PresenceStatus;
  onAction?: (action: string) => void;
  bounce?: number;
  corner?: number;
  sound?: boolean;
  className?: string;
};

const STATUSES: { id: PresenceStatus; label: string; dot: string }[] = [
  { id: "online", label: "Online", dot: "bg-success" },
  { id: "busy", label: "In focus", dot: "bg-destructive" },
  { id: "away", label: "Away", dot: "bg-warning" },
  { id: "offline", label: "Appear offline", dot: "bg-muted-foreground" },
];

export function MorphMenuCard({
  name = "Nadia Haddad",
  role = "Product design",
  initials = "NH",
  defaultStatus = "online",
  onAction,
  bounce = 26,
  corner = 20,
  sound = true,
  className,
}: MorphMenuCardProps) {
  const reduced = useReducedMotion();
  const groupId = useId();
  const triggerRef = useRef<HTMLButtonElement>(null);
  const [open, setOpen] = useState(false);
  const [view, setView] = useState<"menu" | "status">("menu");
  const [status, setStatus] = useState<PresenceStatus>(defaultStatus);
  const [note, setNote] = useState("");

  const spring: Transition = reduced
    ? { duration: 0.08 }
    : { type: "spring", stiffness: 420 + bounce * 1.4, damping: Math.max(18, 34 - bounce * 0.16) };

  const currentStatus = STATUSES.find((item) => item.id === status) ?? STATUSES[0];

  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      if (view === "status") {
        setView("menu");
        if (sound) playSound("click");
      } else {
        setOpen(false);
        if (sound) playSound("close");
        window.setTimeout(() => triggerRef.current?.focus(), 0);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, view, sound]);

  const toggle = () => {
    if (open) {
      setOpen(false);
      setView("menu");
      if (sound) playSound("close");
    } else {
      setOpen(true);
      setView("menu");
      if (sound) playSound("open");
    }
  };

  const runAction = (label: string) => {
    setNote(label);
    onAction?.(label);
    setOpen(false);
    setView("menu");
    if (sound) playSound("select");
    window.setTimeout(() => triggerRef.current?.focus(), 0);
  };

  return (
    <div className={cn("flex min-h-[16rem] w-full max-w-[19rem] flex-col items-center justify-center gap-3", className)}>
      <LayoutGroup id={groupId}>
        <motion.div
          layout
          transition={spring}
          style={{ borderRadius: open ? corner : 9999 }}
          className={cn(
            "overflow-hidden border bg-card text-card-foreground",
            open ? "w-full shadow-raised" : "shadow-card",
          )}
        >
          {!open ? (
            <button
              ref={triggerRef}
              type="button"
              onClick={toggle}
              aria-expanded={false}
              className="flex h-12 items-center gap-2.5 rounded-full ps-2 pe-3.5 text-start transition-colors hover:bg-muted/70 focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50"
            >
              <motion.span
                layoutId={`${groupId}-avatar`}
                transition={spring}
                className="relative flex size-8 shrink-0 items-center justify-center rounded-full bg-primary text-xs font-semibold text-primary-foreground"
              >
                {initials}
                <span className={cn("absolute -end-0.5 -bottom-0.5 size-2.5 rounded-full ring-2 ring-card", currentStatus.dot)} />
              </motion.span>
              <motion.span layoutId={`${groupId}-name`} transition={spring} className="truncate text-sm font-medium">
                {name}
              </motion.span>
            </button>
          ) : (
            <div className="flex flex-col">
              <div className="flex items-center justify-between gap-2 border-b p-3">
                <div className="flex min-w-0 items-center gap-2.5">
                  <motion.span
                    layoutId={`${groupId}-avatar`}
                    transition={spring}
                    className="relative flex size-10 shrink-0 items-center justify-center rounded-full bg-primary text-sm font-semibold text-primary-foreground"
                  >
                    {initials}
                    <span className={cn("absolute -end-0.5 -bottom-0.5 size-3 rounded-full ring-2 ring-card", currentStatus.dot)} />
                  </motion.span>
                  <div className="min-w-0">
                    <motion.p layoutId={`${groupId}-name`} transition={spring} className="truncate text-sm font-semibold">
                      {name}
                    </motion.p>
                    <p className="truncate text-xs text-muted-foreground">
                      {role} · {currentStatus.label}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={toggle}
                  className="flex h-8 shrink-0 items-center rounded-full px-2.5 text-xs font-medium text-muted-foreground hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50"
                >
                  Done
                </button>
              </div>

              <AnimatePresence mode="wait" initial={false}>
                {view === "menu" ? (
                  <motion.div
                    key="menu"
                    initial={{ opacity: 0, x: -8 }}
                    animate={{ opacity: 1, x: 0 }}
                    exit={{ opacity: 0, x: -8 }}
                    transition={{ duration: reduced ? 0 : 0.14 }}
                    className="flex flex-col p-1.5"
                  >
                    <button
                      type="button"
                      onClick={() => {
                        setView("status");
                        if (sound) playSound("click");
                      }}
                      className="flex h-10 items-center justify-between gap-2 rounded-xl px-2.5 text-start text-sm hover:bg-muted focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50"
                    >
                      <span className="flex items-center gap-2.5">
                        <CircleDot className="size-4 text-muted-foreground" />
                        <span>Set status</span>
                      </span>
                      <ChevronRight className="size-4 text-muted-foreground rtl:rotate-180" />
                    </button>
                    <button
                      type="button"
                      onClick={() => runAction("Profile opened")}
                      className="flex h-10 items-center gap-2.5 rounded-xl px-2.5 text-start text-sm hover:bg-muted focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50"
                    >
                      <User className="size-4 text-muted-foreground" />
                      <span>Profile</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => runAction("Notifications opened")}
                      className="flex h-10 items-center gap-2.5 rounded-xl px-2.5 text-start text-sm hover:bg-muted focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50"
                    >
                      <Bell className="size-4 text-muted-foreground" />
                      <span>Notifications</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => runAction("Settings opened")}
                      className="flex h-10 items-center gap-2.5 rounded-xl px-2.5 text-start text-sm hover:bg-muted focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50"
                    >
                      <Settings className="size-4 text-muted-foreground" />
                      <span>Preferences</span>
                    </button>
                    <span aria-hidden className="my-1 h-px bg-border" />
                    <button
                      type="button"
                      onClick={() => runAction("Signed out")}
                      className="flex h-10 items-center gap-2.5 rounded-xl px-2.5 text-start text-sm text-destructive hover:bg-destructive/10 focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50"
                    >
                      <LogOut className="size-4 rtl:rotate-180" />
                      <span>Sign out</span>
                    </button>
                  </motion.div>
                ) : (
                  <motion.div
                    key="status"
                    initial={{ opacity: 0, x: 8 }}
                    animate={{ opacity: 1, x: 0 }}
                    exit={{ opacity: 0, x: 8 }}
                    transition={{ duration: reduced ? 0 : 0.14 }}
                    className="flex flex-col p-1.5"
                  >
                    <button
                      type="button"
                      onClick={() => {
                        setView("menu");
                        if (sound) playSound("click");
                      }}
                      className="mb-1 flex h-9 items-center gap-1.5 rounded-xl px-2.5 text-start text-xs font-medium text-muted-foreground hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50"
                    >
                      <ArrowLeft className="size-3.5 rtl:rotate-180" />
                      Back to menu
                    </button>
                    {STATUSES.map((item) => (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => {
                          setStatus(item.id);
                          setNote(`Status set to ${item.label}`);
                          setView("menu");
                          if (sound) playSound("toggle-on");
                        }}
                        className="flex h-10 items-center justify-between gap-2 rounded-xl px-2.5 text-start text-sm hover:bg-muted focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50"
                      >
                        <span className="flex items-center gap-2.5">
                          <span className={cn("size-2.5 rounded-full", item.dot)} />
                          <span>{item.label}</span>
                        </span>
                        {status === item.id ? <Check className="size-4 text-primary" /> : null}
                      </button>
                    ))}
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          )}
        </motion.div>
      </LayoutGroup>

      <p aria-live="polite" className="min-h-4 text-xs text-muted-foreground">
        {note || (open ? "Press Escape to step back" : "Tap chip to open menu")}
      </p>
    </div>
  );
}
