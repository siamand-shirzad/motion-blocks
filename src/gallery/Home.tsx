import { useCallback, useEffect, useMemo, useRef, useState, type KeyboardEvent as ReactKeyboardEvent, type RefObject } from "react";
import { LayoutGroup, motion } from "motion/react";
import {
  Bookmark,
  Check,
  ChevronLeft,
  ChevronRight,
  LayoutGrid,
  NotebookPen,
  Search,
  X,
} from "lucide-react";

import { cn } from "@/lib/cn";
import { BLOCKS, chunksFor, countByCategory, searchText } from "./catalog";
import { CATEGORIES, CATEGORY_IDS, getCategory, type CategoryId } from "./categories";

const PAGE_SIZE = 36;
import { homeQueryString, parseHomeQuery, rememberListing, type Scope } from "./route";
import { useNotes, useSaved } from "./store";
import { FilterPill, LazyDemo, NoteMarker, SaveButton, defaultValues } from "./ui";
import { useCategorySwipe } from "./useCategorySwipe";
import type { BlockMeta } from "./types";

const CATEGORY_TABS: (CategoryId | null)[] = [null, ...CATEGORY_IDS];

function neighborCategory(current: CategoryId | null, dir: -1 | 1) {
  const index = Math.max(0, CATEGORY_TABS.indexOf(current));
  const next = index + dir;
  if (next < 0 || next >= CATEGORY_TABS.length) return current;
  return CATEGORY_TABS[next] ?? null;
}

function categoryLabel(category: CategoryId | null) {
  return category ? getCategory(category).label : "All blocks";
}

function useNarrow() {
  const [narrow, setNarrow] = useState(() => window.matchMedia("(max-width: 767px)").matches);
  useEffect(() => {
    const mq = window.matchMedia("(max-width: 767px)");
    const onChange = () => setNarrow(mq.matches);
    mq.addEventListener("change", onChange);
    return () => mq.removeEventListener("change", onChange);
  }, []);
  return narrow;
}

type NavProps = {
  cat: CategoryId | null;
  counts: Map<CategoryId, number>;
  total: number;
  onChange: (next: CategoryId | null) => void;
};

/** One row of categories stuck under the header on phones. Swiping the page moves the selection. */
function PhoneCategoryBar({ cat, counts, total, onChange, onBrowse, browseRef }: NavProps & { onBrowse: () => void; browseRef: RefObject<HTMLButtonElement | null> }) {
  const scroller = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = scroller.current?.querySelector<HTMLElement>("[aria-selected=true]");
    if (!el) return;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    el.scrollIntoView({ inline: "center", block: "nearest", behavior: reduce ? "auto" : "smooth" });
  }, [cat]);

  const onKeyDown = (event: ReactKeyboardEvent) => {
    const rtl = document.documentElement.dir === "rtl";
    const keyDir = event.key === "ArrowRight" ? 1 : event.key === "ArrowLeft" ? -1 : 0;
    if (event.key === "Home") {
      event.preventDefault();
      onChange(null);
      return;
    }
    if (event.key === "End") {
      event.preventDefault();
      onChange(CATEGORY_IDS[CATEGORY_IDS.length - 1] ?? null);
      return;
    }
    if (!keyDir) return;
    event.preventDefault();
    onChange(neighborCategory(cat, (rtl ? -keyDir : keyDir) as -1 | 1));
  };

  return (
    <div className="sticky top-[calc(6rem+1px)] z-30 -mx-4 mb-6 flex items-center gap-1 border-b bg-background/85 ps-2 pe-3 backdrop-blur-xl md:hidden">
      <div
        ref={scroller}
        role="tablist"
        aria-label="Category"
        onKeyDown={onKeyDown}
        className="flex min-w-0 flex-1 touch-pan-x gap-1 overflow-x-auto py-2 [scrollbar-width:none] [mask-image:linear-gradient(to_right,black_calc(100%-24px),transparent)] rtl:[mask-image:linear-gradient(to_left,black_calc(100%-24px),transparent)] [&::-webkit-scrollbar]:hidden"
      >
        {CATEGORY_TABS.map((name) => {
          const selected = cat === name;
          const label = name ? getCategory(name).label : "Any";
          return (
            <button
              key={label}
              type="button"
              role="tab"
              aria-selected={selected}
              tabIndex={selected ? 0 : -1}
              onClick={() => onChange(name)}
              className={cn(
                "relative h-9 shrink-0 rounded-full px-3 text-sm font-medium focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50",
                selected ? "text-background" : "text-muted-foreground",
              )}
            >
              {selected && (
                <motion.span
                  layoutId="phone-cat-tab"
                  className="absolute inset-0 rounded-full bg-foreground shadow-card"
                  style={{ borderRadius: 999 }}
                  transition={{ type: "spring", stiffness: 480, damping: 36 }}
                />
              )}
              <span className="relative flex items-center gap-1">
                {label}
                {name && counts.get(name) === 0 ? <span className="text-[10px] opacity-60">0</span> : null}
              </span>
            </button>
          );
        })}
      </div>
      <button
        ref={browseRef}
        type="button"
        aria-label={`Open all categories (${CATEGORIES.length})`}
        title="All categories"
        onClick={onBrowse}
        className="flex size-9 shrink-0 items-center justify-center rounded-full border bg-card text-muted-foreground shadow-card hover:text-foreground focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50"
      >
        <LayoutGrid className="size-4" />
      </button>
      <span className="sr-only">{total} blocks</span>
    </div>
  );
}

function CategorySidebar({ cat, counts, total, onChange }: NavProps) {
  const rows: { id: CategoryId | null; label: string; count: number }[] = [
    { id: null, label: "All blocks", count: total },
    ...CATEGORIES.map((category) => ({ id: category.id, label: category.label, count: counts.get(category.id) ?? 0 })),
  ];
  return (
    <aside aria-label="Categories" className="hidden md:block">
      <nav className="sticky top-20 flex max-h-[calc(100dvh-6rem)] flex-col gap-1 overflow-y-auto rounded-2xl border bg-card p-2 shadow-card [scrollbar-width:thin]">
        <p className="px-2.5 pt-1.5 pb-1 text-[11px] font-medium tracking-wide text-muted-foreground uppercase">Browse</p>
        {rows.map((row, index) => {
          const active = cat === row.id;
          return (
            <button
              key={row.label}
              type="button"
              aria-current={active ? "true" : undefined}
              title={row.id ? getCategory(row.id).description : "Every block in the gallery"}
              onClick={() => onChange(row.id)}
              className={cn(
                "flex min-h-9 items-center justify-between gap-2 rounded-xl px-2.5 py-1.5 text-start text-[13px] font-medium transition-colors focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50",
                active ? "bg-foreground text-background shadow-card" : "text-muted-foreground hover:bg-muted hover:text-foreground",
                index === 1 && "mt-1 border-t pt-2.5",
              )}
            >
              <span className="min-w-0 leading-tight">{row.label}</span>
              <span className={cn("shrink-0 text-[11px] tabular-nums", active ? "opacity-75" : "opacity-60")}>{row.count}</span>
            </button>
          );
        })}
      </nav>
    </aside>
  );
}

function CategorySheet({
  open,
  cat,
  counts,
  total,
  onSelect,
  onClose,
  triggerRef,
}: {
  open: boolean;
  cat: CategoryId | null;
  counts: Map<CategoryId, number>;
  total: number;
  onSelect: (next: CategoryId | null) => void;
  onClose: () => void;
  triggerRef: RefObject<HTMLButtonElement | null>;
}) {
  const closeRef = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (!open) return;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    closeRef.current?.focus();
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener("keydown", onKey);
      triggerRef.current?.focus();
    };
  }, [open, onClose, triggerRef]);

  if (!open) return null;
  const rows: { id: CategoryId | null; label: string; description: string; count: number }[] = [
    { id: null, label: "All blocks", description: "Every block in the gallery", count: total },
    ...CATEGORIES.map((category) => ({
      id: category.id,
      label: category.label,
      description: category.description,
      count: counts.get(category.id) ?? 0,
    })),
  ];
  return (
    <div className="fixed inset-0 z-[60] md:hidden">
      <button type="button" aria-label="Close categories" tabIndex={-1} onClick={onClose} className="absolute inset-0 bg-background/60 backdrop-blur-sm" />
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="category-sheet-title"
        className="absolute inset-x-0 bottom-0 flex max-h-[82dvh] flex-col rounded-t-3xl border-t bg-card shadow-raised"
      >
        <div className="flex items-center justify-between gap-3 border-b px-4 py-3">
          <div>
            <h2 id="category-sheet-title" className="text-sm font-semibold">Categories</h2>
            <p className="text-xs text-muted-foreground">Pick a shelf, or swipe the page left and right.</p>
          </div>
          <button
            ref={closeRef}
            type="button"
            aria-label="Close categories"
            onClick={onClose}
            className="flex size-10 shrink-0 items-center justify-center rounded-full border bg-background text-muted-foreground hover:text-foreground focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50"
          >
            <X className="size-4" />
          </button>
        </div>
        <div className="grid gap-1.5 overflow-y-auto p-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] min-[420px]:grid-cols-2">
          {rows.map((row) => {
            const active = cat === row.id;
            return (
              <button
                key={row.label}
                type="button"
                aria-pressed={active}
                onClick={() => onSelect(row.id)}
                className={cn(
                  "flex min-h-12 items-center justify-between gap-3 rounded-xl border px-3 py-2 text-start transition-colors focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50",
                  active ? "border-foreground bg-foreground text-background shadow-card" : "bg-background hover:bg-muted",
                )}
              >
                <span className="min-w-0">
                  <span className="block text-sm font-medium leading-tight">{row.label}</span>
                  <span className={cn("block truncate text-[11px]", active ? "text-background/70" : "text-muted-foreground")}>{row.description}</span>
                </span>
                <span className={cn("flex shrink-0 items-center gap-1 text-xs tabular-nums", active ? "opacity-85" : "text-muted-foreground")}>
                  {row.count}
                  {active ? <Check className="size-3.5" /> : null}
                </span>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}

type HomeProps = { params: URLSearchParams };

export function Home({ params }: HomeProps) {
  const initial = parseHomeQuery(params);
  const [q, setQ] = useState(initial.q);
  const [scope, setScope] = useState<Scope>(initial.show);
  const [cat, setCat] = useState<CategoryId | null>(initial.category);
  const [sheetOpen, setSheetOpen] = useState(false);
  const closeSheet = useCallback(() => setSheetOpen(false), []);
  const [limit, setLimit] = useState(PAGE_SIZE);
  const [announcement, setAnnouncement] = useState("");
  const saved = useSaved();
  const notes = useNotes();
  const narrow = useNarrow();
  const mainRef = useRef<HTMLElement>(null);
  const browseRef = useRef<HTMLButtonElement>(null);

  // The listing lives in the URL: reload, sharing and Back all restore the same view.
  useEffect(() => {
    const queryString = homeQueryString({ category: cat, show: scope, q });
    const hash = queryString ? `#/?${queryString}` : "#/";
    if (location.hash !== hash) history.replaceState(history.state, "", hash);
    rememberListing(hash);
  }, [cat, scope, q]);

  const searched = useMemo(() => {
    const needle = q.trim().toLowerCase();
    return BLOCKS.filter((meta) => {
      const slug = meta.slug;
      const inScope = scope === "all" || (scope === "saved" ? saved.includes(slug) : Boolean(notes[slug]));
      return inScope && (!needle || searchText(meta, notes[slug]?.text).includes(needle));
    });
  }, [q, scope, saved, notes]);

  useEffect(() => {
    setLimit(PAGE_SIZE);
  }, [cat, scope, q]);

  const counts = useMemo(() => countByCategory(searched), [searched]);
  const list = useMemo(() => (cat ? searched.filter((meta) => meta.category === cat) : searched), [cat, searched]);

  // Walk the real reading order first, then mount only the next page of cards.
  const ordered = useMemo(() => {
    const byCategory = new Map<CategoryId, BlockMeta[]>();
    for (const meta of list) {
      const group = byCategory.get(meta.category);
      if (group) group.push(meta);
      else byCategory.set(meta.category, [meta]);
    }
    return [...byCategory.entries()]
      .sort(([a], [b]) => CATEGORY_IDS.indexOf(a) - CATEGORY_IDS.indexOf(b))
      .flatMap(([category, items]) => chunksFor(category, items).flatMap((chunk) => chunk.items));
  }, [list]);

  const groups = useMemo(() => {
    const byCategory = new Map<CategoryId, BlockMeta[]>();
    for (const meta of ordered.slice(0, limit)) {
      const group = byCategory.get(meta.category);
      if (group) group.push(meta);
      else byCategory.set(meta.category, [meta]);
    }
    return [...byCategory.entries()].sort(
      ([a], [b]) => CATEGORY_IDS.indexOf(a) - CATEGORY_IDS.indexOf(b),
    );
  }, [ordered, limit]);
  const noteCount = Object.keys(notes).length;

  const selectCategory = (next: CategoryId | null) => {
    setSheetOpen(false);
    if (next === cat) return;
    setCat(next);
    const count = next ? (counts.get(next) ?? 0) : searched.length;
    setAnnouncement(`${categoryLabel(next)}, ${count} ${count === 1 ? "block" : "blocks"}`);
    if (narrow) {
      const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      window.scrollTo({ top: 0, behavior: reduce ? "auto" : "smooth" });
    }
  };

  const moveCategory = (direction: -1 | 1) => {
    const next = neighborCategory(cat, direction);
    if (next !== cat) selectCategory(next);
  };

  const canPrev = CATEGORY_TABS.indexOf(cat) > 0;
  const canNext = CATEGORY_TABS.indexOf(cat) < CATEGORY_TABS.length - 1;
  const swipePreview = useCategorySwipe({
    enabled: narrow,
    rootRef: mainRef,
    canNext,
    canPrev,
    onNext: () => moveCategory(1),
    onPrev: () => moveCategory(-1),
  });
  const previewCat = swipePreview ? neighborCategory(cat, swipePreview === "next" ? 1 : -1) : cat;

  return (
    <main ref={mainRef} className="mx-auto max-w-7xl px-4 py-6 md:py-8">
      <section className="mb-6 max-w-2xl md:mb-8">
        <h1 className="text-3xl font-semibold tracking-tight sm:text-4xl">Interfaces that feel alive.</h1>
        <p className="mt-2 text-muted-foreground">Copy-paste React components with motion. One file each, Tailwind v4 tokens, keyboard and screen-reader friendly, reduced-motion aware, and they work right-to-left.</p>
      </section>

      <div className="md:grid md:grid-cols-[13.5rem_minmax(0,1fr)] md:items-start md:gap-6 lg:grid-cols-[15rem_minmax(0,1fr)] lg:gap-8">
        <CategorySidebar cat={cat} counts={counts} total={searched.length} onChange={selectCategory} />

        <div className="min-w-0">
          <PhoneCategoryBar
            cat={cat}
            counts={counts}
            total={searched.length}
            onChange={selectCategory}
            onBrowse={() => setSheetOpen(true)}
            browseRef={browseRef}
          />

          <div className="mb-6 flex flex-col gap-3" data-no-category-swipe>
            <div className="flex items-center gap-3">
              <label className="flex h-10 min-w-0 flex-1 items-center gap-2 rounded-xl border bg-card px-3 shadow-card sm:max-w-xs">
                <Search className="size-4 shrink-0 text-muted-foreground" />
                <input
                  value={q}
                  onChange={(event) => setQ(event.target.value)}
                  placeholder="Search blocks, tags and notes"
                  aria-label="Search blocks, tags and notes"
                  className="h-full min-w-0 flex-1 bg-transparent text-sm outline-none"
                />
              </label>
              <span aria-live="polite" className="ms-auto shrink-0 text-xs text-muted-foreground tabular-nums">
                {list.length} shown
              </span>
            </div>
            <LayoutGroup id="gallery-filters">
              <div className="flex flex-col gap-3 rounded-2xl border bg-card p-3 shadow-card">
                <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
                  <span id="filter-show" className="w-20 shrink-0 text-xs font-medium text-muted-foreground">Show</span>
                  <div role="group" aria-labelledby="filter-show" className="inline-flex flex-wrap items-center gap-0.5 rounded-full bg-muted/70 p-1">
                    {([
                      ["all", "All blocks"],
                      ["saved", "Saved"],
                      ["noted", "Has note"],
                    ] as const).map(([id, label]) => (
                      <FilterPill key={id} active={scope === id} layoutId="show-pill" onClick={() => setScope(id)}>
                        {id === "saved" && <Bookmark className="size-3.5" />}
                        {id === "noted" && <NotebookPen className="size-3.5" />}
                        {label}
                        {id === "saved" && saved.length > 0 && <span className="tabular-nums opacity-70">{saved.length}</span>}
                        {id === "noted" && noteCount > 0 && <span className="tabular-nums opacity-70">{noteCount}</span>}
                      </FilterPill>
                    ))}
                  </div>
                </div>
                <p className="text-xs text-muted-foreground md:hidden">Pick a category above, or swipe sideways on the page to move to the next one.</p>
              </div>
            </LayoutGroup>
          </div>

          {groups.length ? (
            <>
              <div className="flex flex-col gap-10">
                {groups.map(([category, items]) => {
                const headingId = `category-${category}`;
                return (
                  <section key={category} aria-labelledby={headingId}>
                    <div className="sticky top-[calc(6rem+1px+3.3125rem)] z-20 -mx-4 mb-4 flex items-baseline justify-between gap-3 border-b bg-background/90 px-4 py-2.5 backdrop-blur-md md:top-16">
                      <h2 id={headingId} className="text-base font-semibold tracking-tight md:text-lg">{getCategory(category).label}</h2>
                      <span className="text-xs text-muted-foreground tabular-nums">{items.length}</span>
                    </div>
                    <div className="flex flex-col gap-8">
                      {chunksFor(category, items).map((chunk) => (
                        <div key={chunk.label ?? category}>
                          {chunk.label && (
                            <h3 className="mb-3 flex items-center gap-2 text-sm font-medium tracking-tight text-foreground">
                              {chunk.label}
                              <span className="text-xs font-normal text-muted-foreground tabular-nums">{chunk.items.length}</span>
                            </h3>
                          )}
                          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                            {chunk.items.map((meta) => <Card key={meta.slug} meta={meta} />)}
                          </div>
                        </div>
                      ))}
                    </div>
                  </section>
                );
                })}
              </div>
              {limit < list.length ? (
                <div className="mt-8 flex flex-col items-center gap-2">
                  <p aria-live="polite" className="text-xs text-muted-foreground tabular-nums">
                    Showing {Math.min(limit, list.length)} of {list.length}
                  </p>
                  <button
                    type="button"
                    onClick={() => setLimit((current) => current + PAGE_SIZE)}
                    className="flex h-10 items-center rounded-full border bg-card px-4 text-sm font-medium shadow-card hover:bg-muted focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50"
                  >
                    Show {Math.min(PAGE_SIZE, list.length - limit)} more
                  </button>
                </div>
              ) : null}
            </>
          ) : (
            <p className="rounded-2xl border border-dashed p-8 text-center text-sm text-muted-foreground">
              No blocks match your filters yet.
            </p>
          )}
        </div>
      </div>

      <CategorySheet
        open={sheetOpen}
        cat={cat}
        counts={counts}
        total={searched.length}
        triggerRef={browseRef}
        onSelect={selectCategory}
        onClose={closeSheet}
      />

      <p aria-live="polite" className="sr-only">{announcement}</p>
      {swipePreview && narrow ? (
        <div className="pointer-events-none fixed inset-x-0 bottom-20 z-50 flex justify-center px-4 md:hidden">
          <div className="flex items-center gap-1.5 rounded-full border bg-card/95 px-3 py-2 text-xs font-medium shadow-raised backdrop-blur">
            {swipePreview === "next" ? <ChevronRight className="size-4 rtl:hidden" /> : <ChevronLeft className="size-4 rtl:hidden" />}
            {swipePreview === "next" ? <ChevronLeft className="hidden size-4 rtl:block" /> : <ChevronRight className="hidden size-4 rtl:block" />}
            <span>{swipePreview === "next" ? "Next" : "Previous"}: {categoryLabel(previewCat)}</span>
          </div>
        </div>
      ) : null}
    </main>
  );
}

/** Mounts its demo only once scrolled near, and its code only after that. */
function Card({ meta }: { meta: BlockMeta }) {
  const ref = useRef<HTMLDivElement>(null);
  const [seen, setSeen] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const observer = new IntersectionObserver(([entry]) => setSeen(entry.isIntersecting), { rootMargin: "200px" });
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  const values = defaultValues(meta.controls);
  const fitWidth = meta.preview?.mode === "fit" ? meta.preview.minWidth : undefined;
  const isSpecial = Boolean(meta.layout && meta.layout !== "default");

  return (
    <div
      ref={ref}
      className={cn(
        "group flex flex-col overflow-hidden rounded-2xl border bg-card shadow-card transition-shadow hover:shadow-raised",
        isSpecial && "sm:col-span-2",
      )}
    >
      <div
        data-card-stage
        className={cn(
          "relative flex items-center justify-center overflow-hidden bg-[radial-gradient(var(--border)_1px,transparent_1px)] [background-size:16px_16px] p-4",
          isSpecial ? "h-[26rem]" : "h-80",
        )}
      >
        <div className="absolute end-3 top-3 z-20"><SaveButton slug={meta.slug} compact /></div>
        <div className="flex size-full items-center justify-center">
          {!seen ? (
            <span aria-hidden className="size-6 animate-pulse rounded-full bg-muted motion-reduce:animate-none" />
          ) : meta.layout === "screen" ? (
            // A whole screen rendered at 1280×800 and scaled to fit the card: live but not interactive.
            <div aria-hidden className="pointer-events-none relative size-full overflow-hidden rounded-xl border bg-background shadow-raised [container-type:size]">
              <div
                className="@container absolute start-0 top-0 h-[800px] w-[1280px] origin-top-left scale-[var(--s)] rtl:origin-top-right"
                style={{ ["--s" as string]: "min(calc(100cqw / 1280px), calc(100cqh / 800px))" }}
              >
                <LazyDemo slug={meta.slug} values={values} />
              </div>
            </div>
          ) : fitWidth ? (
            <div className="relative size-full overflow-hidden [container-type:inline-size]">
              <div
                className="absolute start-0 top-0 origin-top-left scale-[var(--s)] rtl:origin-top-right"
                style={{
                  width: fitWidth,
                  ["--s" as string]: `min(calc(100cqw / ${fitWidth}px), 1)`,
                }}
              >
                <LazyDemo slug={meta.slug} values={values} />
              </div>
            </div>
          ) : (
            <LazyDemo slug={meta.slug} values={values} />
          )}
        </div>
      </div>
      <a
        href={`#/${meta.slug}`}
        className="flex items-center justify-between gap-2 border-t px-4 py-3 hover:bg-muted/50 focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-inset focus-visible:ring-ring/50"
      >
        <div className="min-w-0">
          <p className="flex items-center gap-1.5 truncate text-sm font-medium">{meta.title}<NoteMarker slug={meta.slug} /></p>
          <p className="truncate text-xs text-muted-foreground">{getCategory(meta.category).label}</p>
        </div>
        <span className="flex shrink-0 items-center gap-2">
          <span className="rounded-full bg-muted px-2 py-0.5 text-[11px] font-medium text-muted-foreground">{meta.interaction}</span>
          <ChevronRight className="size-4 text-muted-foreground transition-transform group-hover:translate-x-0.5 rtl:rotate-180 rtl:group-hover:-translate-x-0.5" />
        </span>
      </a>
    </div>
  );
}
