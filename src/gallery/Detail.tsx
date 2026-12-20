import { useEffect, useState, type ReactNode } from "react";
import { ArrowLeft, Check, Code2, Copy, Eye, Maximize2, Monitor, RotateCcw, Smartphone, Tablet } from "lucide-react";

import { cn } from "@/lib/cn";
import { READING } from "./catalog";
import { getCategory } from "./categories";
import { NotePanel } from "./NotePanel";
import { lastListingHash, listingLabel } from "./route";
import { LazyDemo, SaveButton, defaultValues } from "./ui";
import type { BlockMeta, Control } from "./types";

// Source code is fetched only when the Code tab is opened.
const sources = import.meta.glob<string>("../blocks/*.tsx", {
  query: "?raw",
  import: "default",
});

const WIDTHS = {
  Phone: { w: 390, h: 760, icon: Smartphone },
  Tablet: { w: 834, h: 820, icon: Tablet },
  Desktop: { w: 1280, h: 800, icon: Monitor },
} as const;

const SCREEN_DEVICES = ["Desktop", "Tablet", "Phone"] as const;
type WidthDevice = keyof typeof WIDTHS | "Auto";
type ScreenDevice = keyof typeof WIDTHS;

function FrameSwitch<T extends string>({
  value,
  options,
  onChange,
  includeAuto = false,
}: {
  value: T;
  options: readonly T[];
  onChange: (next: T) => void;
  includeAuto?: boolean;
}) {
  const all = includeAuto ? (["Auto", ...options] as const) : options;
  return (
    <div role="radiogroup" aria-label="Preview width" className="flex rounded-xl border bg-background/95 p-1 shadow-card backdrop-blur">
      {all.map((name) => {
        const device = name === "Auto" ? null : WIDTHS[name as keyof typeof WIDTHS];
        const Icon = device?.icon ?? Maximize2;
        const checked = value === name;
        return (
          <button
            key={name}
            type="button"
            role="radio"
            aria-checked={checked}
            aria-label={device ? `${name} width, ${device.w} pixels` : "Automatic width"}
            title={device ? `${name} · ${device.w}px` : "Fit the stage width"}
            onClick={() => onChange(name as T)}
            className={cn(
              "flex h-8 items-center gap-1.5 rounded-lg px-2 text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50",
              checked ? "bg-muted text-foreground" : "text-muted-foreground hover:text-foreground",
            )}
          >
            <Icon className="size-4" />
            <span className="hidden sm:inline">{name}</span>
          </button>
        );
      })}
    </div>
  );
}

function ReplayButton({ onReplay }: { onReplay: () => void }) {
  return (
    <button
      type="button"
      aria-label="Replay"
      title="Replay"
      onClick={onReplay}
      className="absolute end-3 top-3 z-20 flex size-8 items-center justify-center rounded-lg border bg-background/95 text-muted-foreground shadow-card backdrop-blur hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50"
    >
      <RotateCcw className="size-4" />
    </button>
  );
}

/** Screen blocks are shown at a real viewport size, with their own internal scrolling. */
function ScreenFrame({
  device,
  onDevice,
  onReplay,
  children,
}: {
  device: ScreenDevice;
  onDevice: (next: ScreenDevice) => void;
  onReplay: () => void;
  children: ReactNode;
}) {
  const d = WIDTHS[device];
  return (
    <div
      data-detail-stage
      className="relative flex flex-col justify-start overflow-hidden rounded-2xl border bg-card bg-[radial-gradient(var(--border)_1px,transparent_1px)] [background-size:18px_18px] p-4 pt-16 shadow-card"
    >
      <div className="absolute start-3 top-3 z-20">
        <FrameSwitch value={device} options={SCREEN_DEVICES} onChange={onDevice} />
      </div>
      <ReplayButton onReplay={onReplay} />
      <p className="mb-3 text-xs text-muted-foreground">
        Width preview only — touch, hover and pointer behaviour need a real device. The frame scrolls inside.
      </p>
      <div className="w-full overflow-x-auto">
        <div
          className={cn(
            "@container relative mx-auto overflow-hidden border bg-background shadow-raised transition-[width] duration-300 motion-reduce:transition-none",
            device === "Phone" ? "rounded-[2.25rem]" : "rounded-xl",
          )}
          style={{ width: d.w, height: d.h }}
        >
          <div className="size-full overflow-auto">{children}</div>
        </div>
      </div>
    </div>
  );
}

function ComponentFrame({
  meta,
  values,
  demoKey,
  onReplay,
}: {
  meta: BlockMeta;
  values: Record<string, unknown>;
  demoKey: number;
  onReplay: () => void;
}) {
  const [device, setDevice] = useState<WidthDevice>("Auto");
  const frame = device === "Auto" ? null : WIDTHS[device];
  const full = meta.layout === "full";

  return (
    <div
      data-detail-stage
      className={cn(
        "relative flex flex-col overflow-hidden rounded-2xl border bg-card bg-[radial-gradient(var(--border)_1px,transparent_1px)] [background-size:18px_18px] shadow-card",
      )}
    >
      <div className="absolute start-3 top-3 z-20">
        <FrameSwitch value={device} options={["Phone", "Tablet", "Desktop"] as const} includeAuto onChange={setDevice} />
      </div>
      <ReplayButton onReplay={onReplay} />
      {frame ? (
        <div className="w-full overflow-x-auto px-4 pb-6 pt-16">
          <p className="mx-auto mb-3 w-fit rounded-full border bg-background/90 px-2.5 py-1 text-[11px] text-muted-foreground shadow-card">
            {device} · {frame.w}px — layout width preview, scroll sideways if the frame is wider than the page
          </p>
          <div
            className="@container mx-auto overflow-hidden rounded-2xl border bg-background shadow-raised transition-[width] duration-300 motion-reduce:transition-none"
            style={{ width: frame.w, height: frame.h }}
          >
            <div className="size-full overflow-auto p-5">
              <div className="flex min-h-full items-center justify-center">
                <LazyDemo key={demoKey} slug={meta.slug} values={values} />
              </div>
            </div>
          </div>
        </div>
      ) : (
        <div
          className={cn(
            "@container flex w-full items-center justify-center",
            full ? "h-[min(48rem,calc(100dvh-12rem))] min-h-[32rem] pt-14" : "min-h-[28rem] p-6 pt-16",
          )}
        >
          <LazyDemo key={demoKey} slug={meta.slug} values={values} />
        </div>
      )}
    </div>
  );
}

export function Detail({ meta }: { meta: BlockMeta }) {
  const [values, setValues] = useState<Record<string, unknown>>(() => defaultValues(meta.controls));
  const [demoKey, setDemoKey] = useState(0);
  const [tab, setTab] = useState<"preview" | "code">("preview");
  const [copied, setCopied] = useState(false);
  const [code, setCode] = useState<string | null>(null);
  const [screenDevice, setScreenDevice] = useState<ScreenDevice>("Desktop");

  const index = READING.findIndex((item) => item.slug === meta.slug);
  const prev = READING[(index - 1 + READING.length) % READING.length];
  const next = READING[(index + 1) % READING.length];
  const backHref = lastListingHash();
  const backLabel = listingLabel(backHref);
  const isScreen = meta.layout === "screen";

  useEffect(() => {
    if (tab !== "code" || code !== null) return;
    const load = sources[`../blocks/${meta.slug}.tsx`];
    if (!load) {
      setCode("// Source file not found");
      return;
    }
    let alive = true;
    load()
      .then((source) => {
        if (alive) setCode(source);
      })
      .catch(() => {
        if (alive) setCode("// Could not load source for this block");
      });
    return () => {
      alive = false;
    };
  }, [tab, code, meta.slug]);

  return (
    <main className="mx-auto max-w-7xl px-4 pt-6 pb-24">
      <a href={backHref} className="mb-4 inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground">
        <ArrowLeft className="size-4 rtl:rotate-180" /> Back to {backLabel}
      </a>
      <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
        <div className="max-w-2xl">
          <div className="mb-1 flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
            <span>{getCategory(meta.category).label}</span>
            <span>·</span>
            <span>{meta.interaction}</span>
          </div>
          <h1 className="text-2xl font-semibold tracking-tight">{meta.title}</h1>
          <p className="mt-1 text-muted-foreground">{meta.description}</p>
          {meta.tags?.length ? (
            <div className="mt-2 flex flex-wrap gap-1.5">
              {meta.tags.map((tag) => (
                <span key={tag} className="rounded-full bg-muted px-2 py-0.5 text-[11px] text-muted-foreground">{tag}</span>
              ))}
            </div>
          ) : null}
        </div>
        <div className="flex items-center gap-2">
          <SaveButton slug={meta.slug} />
          <div className="flex rounded-xl border bg-card p-1 shadow-card">
            {(["preview", "code"] as const).map((item) => (
              <button
                key={item}
                type="button"
                onClick={() => setTab(item)}
                className={cn(
                  "flex h-8 items-center gap-1.5 rounded-lg px-3 text-sm capitalize focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50",
                  tab === item ? "bg-muted font-medium" : "text-muted-foreground",
                )}
              >
                {item === "preview" ? <Eye className="size-4" /> : <Code2 className="size-4" />}
                {item}
              </button>
            ))}
          </div>
        </div>
      </div>

      <div className={cn("grid gap-4", meta.layout && meta.layout !== "default" ? "" : "lg:grid-cols-[minmax(0,1fr)_18rem]")}>
        {tab === "preview" ? (
          isScreen ? (
            <ScreenFrame device={screenDevice} onDevice={setScreenDevice} onReplay={() => setDemoKey((key) => key + 1)}>
              <LazyDemo key={demoKey} slug={meta.slug} values={values} />
            </ScreenFrame>
          ) : (
            <ComponentFrame meta={meta} values={values} demoKey={demoKey} onReplay={() => setDemoKey((key) => key + 1)} />
          )
        ) : (
          <div className="relative self-start overflow-hidden rounded-2xl border bg-card shadow-card">
            <button
              type="button"
              disabled={code === null}
              onClick={() => {
                if (code === null) return;
                void navigator.clipboard.writeText(code);
                setCopied(true);
                window.setTimeout(() => setCopied(false), 1400);
              }}
              className="absolute end-3 top-3 flex h-8 items-center gap-1.5 rounded-lg border bg-background px-2.5 text-xs font-medium disabled:opacity-60"
            >
              {copied ? <Check className="size-3.5 text-success" /> : <Copy className="size-3.5" />}
              {copied ? "Copied" : "Copy"}
            </button>
            <p className="border-b px-4 py-2.5 font-mono text-xs text-muted-foreground" dir="ltr">src/blocks/{meta.slug}.tsx</p>
            <pre dir="ltr" className="max-h-[36rem] overflow-auto p-4 text-[12.5px] leading-relaxed">
              <code>{code ?? "// Loading source…"}</code>
            </pre>
          </div>
        )}

        <aside className="flex flex-col gap-4 self-start rounded-2xl border bg-card p-4 shadow-card">
          <div className="flex items-center justify-between">
            <p className="text-sm font-medium">Props</p>
            {meta.controls?.length ? (
              <button type="button" onClick={() => setValues(defaultValues(meta.controls))} className="text-xs text-muted-foreground hover:text-foreground">
                Reset
              </button>
            ) : null}
          </div>
          {meta.controls?.length ? (
            meta.controls.map((control) => (
              <ControlField
                key={control.name}
                control={control}
                value={values[control.name]}
                onChange={(value) => setValues((current) => ({ ...current, [control.name]: value }))}
              />
            ))
          ) : (
            <p className="text-xs text-muted-foreground">No adjustable props.</p>
          )}
          <div className="mt-auto rounded-xl bg-muted/60 p-3 text-xs text-muted-foreground">
            Needs <code className="font-mono">react</code>, <code className="font-mono">motion</code>, <code className="font-mono">lucide-react</code> and a <code className="font-mono">cn()</code> helper (clsx + tailwind-merge).
          </div>
        </aside>
      </div>

      <NotePanel slug={meta.slug} />

      <nav aria-label="Previous and next block" className="relative z-10 mt-6 flex justify-between gap-4 text-sm">
        <a href={`#/${prev.slug}`} className="text-muted-foreground hover:text-foreground">← {prev.title}</a>
        <a href={`#/${next.slug}`} className="text-end text-muted-foreground hover:text-foreground">{next.title} →</a>
      </nav>
    </main>
  );
}

function ControlField({
  control: c,
  value,
  onChange,
}: {
  control: Control;
  value: unknown;
  onChange: (value: unknown) => void;
}) {
  if (c.type === "range") {
    return (
      <label className="flex flex-col gap-1.5 text-xs">
        <span className="flex justify-between">
          <span className="font-medium">{c.label}</span>
          <span className="text-muted-foreground tabular-nums">{String(value)}{c.unit ?? ""}</span>
        </span>
        <input type="range" min={c.min} max={c.max} step={c.step ?? 1} value={Number(value)} onChange={(event) => onChange(Number(event.target.value))} className="accent-[var(--primary)]" />
      </label>
    );
  }
  if (c.type === "select") {
    return (
      <div className="flex flex-col gap-1.5 text-xs">
        <span className="font-medium">{c.label}</span>
        <div className="flex flex-wrap gap-1">
          {c.options.map((option) => (
            <button
              key={option}
              type="button"
              onClick={() => onChange(option)}
              className={cn("h-7 rounded-lg border px-2.5 focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50", value === option ? "border-transparent bg-foreground text-background" : "text-muted-foreground")}
            >
              {option}
            </button>
          ))}
        </div>
      </div>
    );
  }
  if (c.type === "boolean") {
    return (
      <label className="flex items-center justify-between text-xs">
        <span className="font-medium">{c.label}</span>
        <input type="checkbox" checked={Boolean(value)} onChange={(event) => onChange(event.target.checked)} className="size-4 accent-[var(--primary)]" />
      </label>
    );
  }
  return (
    <label className="flex flex-col gap-1.5 text-xs">
      <span className="font-medium">{c.label}</span>
      <input value={String(value)} onChange={(event) => onChange(event.target.value)} className="h-8 rounded-lg border bg-background px-2" />
    </label>
  );
}
