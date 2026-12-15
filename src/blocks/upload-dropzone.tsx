// Upload dropzone: drag files onto the zone and it wakes up: the border firms
// up, the zone swells, and the cloud icon lifts and leans toward your cursor
// as if reaching for the files. Drop them and each one slides into the list
// with its own progress bar, then a tick. Files over the size limit shake and
// are refused. The zone wraps a real file input, so a click, Enter or Space
// opens the file picker, and progress is exposed with role="progressbar".
// This demo only simulates the upload; nothing leaves the browser.

import { useEffect, useRef, useState, type DragEvent } from "react";
import { AnimatePresence, motion, useMotionValue, useSpring } from "motion/react";
import { CircleCheck, CloudUpload, File as FileIcon, FileImage, FileText, X } from "lucide-react";

import { cn } from "@/lib/cn";

export type UploadItem = { id: string; name: string; size: number; type: string; progress: number; error?: string };

export type UploadDropzoneProps = {
  /** Largest file accepted, in MB. */
  maxSizeMb?: number;
  /** Simulated upload speed, in MB per second. */
  speed?: number;
  /** Corner radius in px. */
  corner?: number;
  /** Show a button that adds sample files, for demos. */
  samples?: boolean;
  onUpload?: (item: UploadItem) => void;
  className?: string;
};

const SAMPLES = [
  { name: "Q3-board-deck.pdf", size: 4.2e6, type: "application/pdf" },
  { name: "storefront-hero.jpg", size: 2.6e6, type: "image/jpeg" },
  { name: "raw-footage-final.mov", size: 48e6, type: "video/quicktime" },
];

const fmt = (b: number) => (b >= 1e6 ? `${(b / 1e6).toFixed(1)} MB` : `${Math.max(1, Math.round(b / 1e3))} KB`);
const iconFor = (type: string) => (type.startsWith("image/") ? FileImage : type.includes("pdf") || type.startsWith("text/") ? FileText : FileIcon);

export function UploadDropzone({ maxSizeMb = 25, speed = 6, corner = 16, samples = true, onUpload, className }: UploadDropzoneProps) {
  const [items, setItems] = useState<UploadItem[]>([]);
  const [over, setOver] = useState(false);
  const depth = useRef(0);
  const zone = useRef<HTMLLabelElement>(null);
  const seq = useRef(0);
  const cfg = useRef({ speed, onUpload });
  cfg.current = { speed, onUpload };

  // The icon leans toward the cursor while files hover over the zone.
  const lx = useMotionValue(0);
  const ly = useMotionValue(0);
  const iconX = useSpring(lx, { stiffness: 300, damping: 20 });
  const iconY = useSpring(ly, { stiffness: 300, damping: 20 });

  const add = (files: { name: string; size: number; type: string }[]) => {
    const next = files.map((f) => ({
      id: `u${++seq.current}`,
      name: f.name,
      size: f.size,
      type: f.type,
      progress: 0,
      error: f.size > maxSizeMb * 1e6 ? `Over the ${maxSizeMb} MB limit` : undefined,
    }));
    setItems((list) => [...next, ...list].slice(0, 8));
  };

  // Simulated upload: advance every unfinished item a little each tick.
  const uploading = items.some((i) => !i.error && i.progress < 1);
  useEffect(() => {
    if (!uploading) return;
    const t = window.setInterval(() => {
      setItems((list) =>
        list.map((i) => {
          if (i.error || i.progress >= 1) return i;
          const step = (cfg.current.speed * 1e6 * 0.08) / Math.max(i.size, 2e5);
          return { ...i, progress: Math.min(1, i.progress + step * (0.6 + Math.random() * 0.8)) };
        }),
      );
    }, 80);
    return () => window.clearInterval(t);
  }, [uploading]);

  // Report each finished upload once.
  const notified = useRef(new Set<string>());
  useEffect(() => {
    for (const i of items) {
      if (i.progress >= 1 && !notified.current.has(i.id)) {
        notified.current.add(i.id);
        cfg.current.onUpload?.(i);
      }
    }
  }, [items]);

  const hasFiles = (e: DragEvent) => Array.from(e.dataTransfer.types).includes("Files");
  const onDragEnter = (e: DragEvent<HTMLLabelElement>) => {
    if (!hasFiles(e)) return;
    e.preventDefault();
    depth.current += 1;
    setOver(true);
  };
  const onDragOver = (e: DragEvent<HTMLLabelElement>) => {
    if (!hasFiles(e)) return;
    e.preventDefault();
    e.dataTransfer.dropEffect = "copy";
    const r = e.currentTarget.getBoundingClientRect();
    lx.set(((e.clientX - r.left) / r.width - 0.5) * 24);
    ly.set(((e.clientY - r.top) / r.height - 0.5) * 16 - 6);
  };
  const reset = () => {
    depth.current = 0;
    setOver(false);
    lx.set(0);
    ly.set(0);
  };
  const onDragLeave = () => {
    depth.current = Math.max(0, depth.current - 1);
    if (depth.current === 0) reset();
  };
  const onDrop = (e: DragEvent<HTMLLabelElement>) => {
    e.preventDefault();
    reset();
    add(Array.from(e.dataTransfer.files));
  };

  const done = items.filter((i) => i.progress >= 1).length;
  return (
    <div className={cn("flex w-80 max-w-full flex-col gap-2", className)}>
      <motion.label
        ref={zone}
        onDragEnter={onDragEnter}
        onDragOver={onDragOver}
        onDragLeave={onDragLeave}
        onDrop={onDrop}
        animate={{ scale: over ? 1.03 : 1 }}
        transition={{ type: "spring", stiffness: 400, damping: 22 }}
        style={{ borderRadius: corner }}
        className={cn(
          "relative flex cursor-pointer flex-col items-center justify-center gap-0.5 border-2 border-dashed px-4 py-3.5 text-center transition-colors focus-within:ring-[3px] focus-within:ring-ring/50",
          over ? "border-solid border-primary bg-accent" : "border-input bg-card hover:bg-muted/60",
        )}
      >
        <input
          type="file"
          multiple
          className="sr-only"
          onChange={(e) => {
            add(Array.from(e.target.files ?? []));
            e.target.value = "";
          }}
        />
        <motion.span style={{ x: iconX, y: iconY }} animate={{ scale: over ? 1.18 : 1 }} transition={{ type: "spring", stiffness: 400, damping: 15 }} className={cn("flex size-10 items-center justify-center rounded-full", over ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground")}>
          <CloudUpload className={cn("size-5", over && "motion-safe:animate-bounce")} aria-hidden />
        </motion.span>
        <span className="mt-1 text-sm font-medium">{over ? "Release to upload" : "Drop files here or browse"}</span>
        <span className="text-xs text-muted-foreground">Up to {maxSizeMb} MB each</span>
      </motion.label>

      <ul className="-m-1 flex max-h-[6.25rem] flex-col gap-1.5 overflow-y-auto p-1 empty:hidden" aria-label="Uploads">
        <AnimatePresence initial={false}>
          {items.map((item) => {
            const Icon = iconFor(item.type);
            const complete = item.progress >= 1;
            return (
              <motion.li
                key={item.id}
                layout
                initial={{ opacity: 0, y: -10, scale: 0.97 }}
                animate={item.error ? { opacity: 1, y: 0, scale: 1, x: [0, -6, 6, -4, 4, 0] } : { opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, scale: 0.95, transition: { duration: 0.15 } }}
                transition={{ type: "spring", stiffness: 420, damping: 30, x: { duration: 0.4 } }}
                className={cn("flex items-center gap-2.5 rounded-lg border bg-card py-1.5 ps-2.5 pe-1 shadow-card", item.error && "border-destructive/50")}
              >
                <Icon className={cn("size-4 shrink-0", item.error ? "text-destructive" : "text-muted-foreground")} aria-hidden />
                <div className="min-w-0 flex-1">
                  <div className="flex items-baseline justify-between gap-2">
                    <span className="truncate text-xs font-medium">{item.name}</span>
                    <span dir="ltr" className="shrink-0 text-[10px] tabular-nums text-muted-foreground">{item.error ? fmt(item.size) : complete ? fmt(item.size) : `${Math.round(item.progress * 100)}%`}</span>
                  </div>
                  {item.error ? (
                    <p className="text-[10px] text-destructive">{item.error}</p>
                  ) : (
                    <div role="progressbar" aria-label={`Uploading ${item.name}`} aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(item.progress * 100)} className="mt-1 h-1 overflow-hidden rounded-full bg-muted">
                      <motion.div className={cn("h-full rounded-full", complete ? "bg-success" : "bg-primary")} initial={false} animate={{ width: `${item.progress * 100}%` }} transition={{ type: "spring", stiffness: 200, damping: 30 }} />
                    </div>
                  )}
                </div>
                <AnimatePresence mode="popLayout" initial={false}>
                  {complete ? (
                    <motion.span key="ok" initial={{ scale: 0, rotate: -40 }} animate={{ scale: 1, rotate: 0 }} transition={{ type: "spring", stiffness: 500, damping: 18 }} className="flex size-8 items-center justify-center text-success">
                      <CircleCheck className="size-4" aria-label="Uploaded" />
                    </motion.span>
                  ) : (
                    <motion.button
                      key="x"
                      type="button"
                      aria-label={`Remove ${item.name}`}
                      onClick={() => setItems((l) => l.filter((i) => i.id !== item.id))}
                      className="relative flex size-8 items-center justify-center rounded-full text-muted-foreground before:absolute before:-inset-1 before:content-[''] hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50"
                    >
                      <X className="size-3.5" aria-hidden />
                    </motion.button>
                  )}
                </AnimatePresence>
              </motion.li>
            );
          })}
        </AnimatePresence>
      </ul>
      <div className="flex items-center justify-between text-xs text-muted-foreground">
        <span aria-live="polite">{items.length ? `${done} of ${items.length} uploaded` : "No files yet"}</span>
        {samples && (
          <button type="button" onClick={() => add(SAMPLES)} className="inline-flex h-10 items-center rounded-full px-3 font-medium hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50">
            Try sample files
          </button>
        )}
      </div>
    </div>
  );
}
