// Morph copy pill: a compact split share/copy pill that morphs between idle,
// copied confirmation, and an inline strip of quick-share formats inside the
// same continuous surface.
// Accessibility: real buttons with aria-expanded and aria-label, Escape to
// collapse the format drawer, and a polite live region announcing copies.

import { useEffect, useId, useRef, useState } from "react";
import { AnimatePresence, LayoutGroup, motion, useReducedMotion, type Transition } from "motion/react";
import { Check, ChevronDown, Code2, Copy, FileText, Link2, Mail } from "lucide-react";

import { cn } from "@/lib/cn";
import { playSound } from "@/lib/sound";

export type CopyFormat = "link" | "email" | "markdown" | "embed";

export type MorphCopyPillProps = {
  /** Text copied for the default link format. */
  value?: string;
  /** Label shown on the idle primary button. */
  label?: string;
  onCopy?: (format: CopyFormat, payload: string) => void;
  /** Spring liveliness, 0 (calm) to 100 (bouncy). */
  bounce?: number;
  /** Corner radius in px of the pill surface. */
  corner?: number;
  sound?: boolean;
  className?: string;
};

const FORMATS: { id: CopyFormat; label: string; icon: typeof Link2 }[] = [
  { id: "link", label: "Link", icon: Link2 },
  { id: "email", label: "Email", icon: Mail },
  { id: "markdown", label: "Markdown", icon: FileText },
  { id: "embed", label: "Embed", icon: Code2 },
];

function formatPayload(format: CopyFormat, value: string) {
  switch (format) {
    case "email":
      return `Take a look at this: ${value}`;
    case "markdown":
      return `[Motion Blocks](${value})`;
    case "embed":
      return `<iframe src="${value}" title="Preview" />`;
    default:
      return value;
  }
}

export function MorphCopyPill({
  value = "https://motion-blocks.example/morph-copy-pill",
  label = "Copy link",
  onCopy,
  bounce = 30,
  corner = 22,
  sound = true,
  className,
}: MorphCopyPillProps) {
  const reduced = useReducedMotion();
  const groupId = useId();
  const timerRef = useRef<number | null>(null);
  const [expanded, setExpanded] = useState(false);
  const [copied, setCopied] = useState<CopyFormat | null>(null);

  const spring: Transition = reduced
    ? { duration: 0.08 }
    : { type: "spring", stiffness: 460 + bounce * 1.4, damping: Math.max(18, 34 - bounce * 0.16) };

  useEffect(() => {
    return () => {
      if (timerRef.current !== null) window.clearTimeout(timerRef.current);
    };
  }, []);

  const triggerCopy = async (format: CopyFormat) => {
    const payload = formatPayload(format, value);
    try {
      if (navigator.clipboard?.writeText) await navigator.clipboard.writeText(payload);
    } catch {
      // Demo environments may block clipboard writes; visual feedback still confirms.
    }
    onCopy?.(format, payload);
    setCopied(format);
    setExpanded(false);
    if (sound) playSound("success");
    if (timerRef.current !== null) window.clearTimeout(timerRef.current);
    timerRef.current = window.setTimeout(() => setCopied(null), 1800);
  };

  const toggleExpanded = () => {
    setExpanded((current) => {
      const next = !current;
      if (sound) playSound(next ? "open" : "close");
      return next;
    });
  };

  return (
    <div
      className={cn("flex min-h-[10rem] w-full flex-col items-center justify-center gap-3", className)}
      onKeyDown={(event) => {
        if (event.key === "Escape" && expanded) {
          setExpanded(false);
          if (sound) playSound("close");
        }
      }}
    >
      <LayoutGroup id={groupId}>
        <motion.div
          layout
          transition={spring}
          style={{ borderRadius: corner }}
          className={cn(
            "relative inline-flex items-center overflow-hidden border shadow-card transition-colors",
            copied ? "border-success/40 bg-success/10 text-success" : "bg-card text-card-foreground",
          )}
        >
          <AnimatePresence mode="popLayout" initial={false}>
            {expanded ? (
              <motion.div
                key="formats"
                layout
                initial={{ opacity: 0, scale: 0.96 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.96 }}
                transition={spring}
                className="flex flex-wrap items-center gap-1 p-1"
              >
                {FORMATS.map(({ id, label: itemLabel, icon: Icon }) => (
                  <button
                    key={id}
                    type="button"
                    onClick={() => void triggerCopy(id)}
                    className="flex h-10 items-center gap-1.5 rounded-full px-3 text-xs font-medium text-foreground transition-colors hover:bg-muted focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50"
                  >
                    <Icon className="size-3.5 text-muted-foreground" />
                    {itemLabel}
                  </button>
                ))}
                <button
                  type="button"
                  onClick={toggleExpanded}
                  aria-label="Close share options"
                  className="flex size-10 items-center justify-center rounded-full text-muted-foreground hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50"
                >
                  <ChevronDown className="size-4 rotate-180" />
                </button>
              </motion.div>
            ) : (
              <motion.div
                key="primary"
                layout
                initial={{ opacity: 0, scale: 0.96 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.96 }}
                transition={spring}
                className="flex items-center"
              >
                <button
                  type="button"
                  onClick={() => void triggerCopy("link")}
                  className="flex h-11 items-center gap-2 ps-4 pe-3 text-sm font-medium focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50"
                >
                  <AnimatePresence mode="wait" initial={false}>
                    {copied ? (
                      <motion.span
                        key="check"
                        initial={{ scale: 0.5, opacity: 0 }}
                        animate={{ scale: 1, opacity: 1 }}
                        exit={{ scale: 0.5, opacity: 0 }}
                        transition={{ duration: reduced ? 0 : 0.16 }}
                        className="flex"
                      >
                        <Check className="size-4" />
                      </motion.span>
                    ) : (
                      <motion.span
                        key="copy"
                        initial={{ scale: 0.8, opacity: 0 }}
                        animate={{ scale: 1, opacity: 1 }}
                        exit={{ scale: 0.8, opacity: 0 }}
                        transition={{ duration: reduced ? 0 : 0.16 }}
                        className="flex text-muted-foreground"
                      >
                        <Copy className="size-4" />
                      </motion.span>
                    )}
                  </AnimatePresence>
                  <span className="whitespace-nowrap">
                    {copied ? `Copied ${copied === "link" ? "link" : copied}` : label}
                  </span>
                </button>

                <span aria-hidden className="h-5 w-px bg-border" />

                <button
                  type="button"
                  onClick={toggleExpanded}
                  aria-label="More copy formats"
                  aria-expanded={expanded}
                  className="flex size-11 items-center justify-center text-muted-foreground transition-colors hover:bg-muted/70 hover:text-foreground focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50"
                >
                  <ChevronDown className="size-4" />
                </button>
              </motion.div>
            )}
          </AnimatePresence>
        </motion.div>
      </LayoutGroup>

      <p aria-live="polite" className="min-h-4 text-xs text-muted-foreground">
        {copied ? `Ready to paste (${copied})` : expanded ? "Choose a format to copy" : "Tap chevron for more formats"}
      </p>
    </div>
  );
}
