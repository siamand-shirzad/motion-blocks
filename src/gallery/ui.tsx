import { Component, lazy, Suspense, type ComponentType, type LazyExoticComponent, type ReactNode } from "react";
import { motion } from "motion/react";
import { Bookmark, BookmarkCheck, NotebookPen } from "lucide-react";

import { cn } from "@/lib/cn";
import { toggleSaved, useNotes, useSaved } from "./store";
import { demoLoader, titleOf } from "./catalog";
import type { Control } from "./types";

/** Starting prop values for a demo, from the metadata's control definitions. */
export function defaultValues(controls: Control[] = []) {
  return Object.fromEntries(controls.map((control) => [control.name, control.default]));
}

/** Keep a lazy component per slug so cards, detail and HMR reuse the same definition. */
const lazyDemos = new Map<string, LazyExoticComponent<ComponentType<Record<string, unknown>>>>();

export function demoComponent(slug: string) {
  const existing = lazyDemos.get(slug);
  if (existing) return existing;
  const loader = demoLoader(slug);
  if (!loader) return null;
  const Demo = lazy(async () => {
    const module = await loader();
    return { default: module.default as ComponentType<Record<string, unknown>> };
  });
  lazyDemos.set(slug, Demo);
  return Demo;
}

export function PreviewFallback({ label = "Loading preview" }: { label?: string }) {
  return (
    <div role="status" aria-label={label} className="flex size-full min-h-24 items-center justify-center">
      <span className="size-6 animate-pulse rounded-full bg-muted motion-reduce:animate-none" />
    </div>
  );
}

/** Error boundary that keeps one broken demo from taking down the gallery. */
export class DemoBoundary extends Component<{ children: ReactNode; name: string }, { error?: Error }> {
  state: { error?: Error } = {};
  static getDerivedStateFromError(error: Error) {
    return { error };
  }
  render() {
    if (this.state.error) {
      return <p className="p-4 text-center text-sm text-destructive">{this.props.name} crashed: {this.state.error.message}</p>;
    }
    return this.props.children;
  }
}

/** Render a block's demo code, which is loaded only when this wrapper mounts. */
export function LazyDemo({ slug, values, fallback }: { slug: string; values: Record<string, unknown>; fallback?: ReactNode }) {
  const Demo = demoComponent(slug);
  if (!Demo) return <p className="p-4 text-sm text-destructive">Demo for {slug} was not found.</p>;
  return (
    <DemoBoundary name={titleOf(slug)}>
      <Suspense fallback={fallback ?? <PreviewFallback />}>
        <Demo {...values} />
      </Suspense>
    </DemoBoundary>
  );
}

/** Bookmark toggle; `compact` is the round icon used on cards. */
export function SaveButton({ slug, compact }: { slug: string; compact?: boolean }) {
  const saved = useSaved().includes(slug);
  const Icon = saved ? BookmarkCheck : Bookmark;
  return (
    <button
      type="button"
      aria-pressed={saved}
      aria-label={saved ? `Remove ${titleOf(slug)} from saved` : `Save ${titleOf(slug)}`}
      title={saved ? "Saved" : "Save"}
      onClick={() => toggleSaved(slug)}
      className={cn(
        "flex items-center justify-center gap-1.5 transition-colors focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50",
        compact ? "size-8 rounded-full border bg-card/90 shadow-card backdrop-blur" : "h-10 rounded-xl border bg-card px-3 text-sm font-medium shadow-card",
        saved ? "border-primary/40 text-primary" : "text-muted-foreground hover:text-foreground",
      )}
    >
      <Icon className={cn("size-4", saved && "fill-primary/15")} />
      {!compact && (saved ? "Saved" : "Save")}
    </button>
  );
}

export function NoteMarker({ slug }: { slug: string }) {
  const note = useNotes()[slug];
  if (!note) return null;
  return (
    <span title={note.text.slice(0, 140)} className="inline-flex shrink-0 items-center text-primary">
      <NotebookPen className="size-3.5" />
      <span className="sr-only">Has a note</span>
    </span>
  );
}

/** One option in a filter group. The shared pill morphs to whichever option is pressed. */
export function FilterPill({ active, layoutId, onClick, children }: { active: boolean; layoutId: string; onClick: () => void; children: ReactNode }) {
  return (
    <button
      type="button"
      aria-pressed={active}
      onClick={onClick}
      className={cn(
        "relative flex h-8 items-center gap-1 whitespace-nowrap rounded-full px-3 text-xs font-medium focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50",
        active ? "text-background" : "text-muted-foreground hover:bg-muted hover:text-foreground",
      )}
    >
      {active && (
        <motion.span
          layoutId={layoutId}
          className="absolute inset-0 rounded-full bg-foreground shadow-card"
          style={{ borderRadius: 999 }}
          transition={{ type: "spring", stiffness: 480, damping: 36 }}
        />
      )}
      <span className="relative z-10 flex items-center gap-1">{children}</span>
    </button>
  );
}
