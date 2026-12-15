import { Component, Suspense, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { ArrowLeft, Check, Code2, Copy, Eye, Languages, Moon, RotateCcw, Search, Sun } from "lucide-react";

import { cn } from "@/lib/cn";
import type { Control, DemoModule } from "./types";

// Every demo registers itself: src/demos/<slug>.demo.tsx exports `meta` and a default component.
// The gallery never lists blocks by hand, so parallel work never edits one shared file.
const demoModules = import.meta.glob<DemoModule>("../demos/*.demo.tsx", { eager: true });
const sources = import.meta.glob<string>("../blocks/*.tsx", { query: "?raw", import: "default", eager: true });

const DEMOS = Object.values(demoModules)
  .filter((m) => m?.meta?.slug)
  .sort((a, b) => a.meta.title.localeCompare(b.meta.title));
const CATEGORIES = [...new Set(DEMOS.map((m) => m.meta.category))].sort();

function sourceOf(slug: string) {
  return sources[`../blocks/${slug}.tsx`] ?? "// Source file not found";
}

function useHash() {
  const [hash, setHash] = useState(() => location.hash.slice(2));
  useEffect(() => {
    const on = () => {
      setHash(location.hash.slice(2));
      window.scrollTo(0, 0);
    };
    window.addEventListener("hashchange", on);
    return () => window.removeEventListener("hashchange", on);
  }, []);
  return hash;
}

class Boundary extends Component<{ children: ReactNode; name: string }, { error?: Error }> {
  state: { error?: Error } = {};
  static getDerivedStateFromError(error: Error) {
    return { error };
  }
  render() {
    if (this.state.error) return <p className="p-4 text-sm text-destructive">{this.props.name} crashed: {this.state.error.message}</p>;
    return this.props.children;
  }
}

const defaults = (controls: Control[] = []) => Object.fromEntries(controls.map((c) => [c.name, c.default]));

export function App() {
  const slug = useHash();
  const [dark, setDark] = useState(() => document.documentElement.classList.contains("dark"));
  const [rtl, setRtl] = useState(() => document.documentElement.dir === "rtl");
  useEffect(() => {
    document.documentElement.classList.toggle("dark", dark);
    localStorage.setItem("mb-theme", dark ? "dark" : "light");
  }, [dark]);
  useEffect(() => {
    document.documentElement.dir = rtl ? "rtl" : "ltr";
    localStorage.setItem("mb-dir", rtl ? "rtl" : "ltr");
  }, [rtl]);
  const current = DEMOS.find((m) => m.meta.slug === slug);

  return (
    <div className="min-h-dvh">
      <header className="sticky top-0 z-40 border-b bg-background/80 backdrop-blur">
        <div className="mx-auto flex h-14 max-w-7xl items-center gap-3 px-4">
          <a href="#/" className="flex items-center gap-2 font-semibold tracking-tight">
            <span className="flex size-7 items-center justify-center rounded-lg bg-primary text-primary-foreground">
              <svg viewBox="0 0 16 16" className="size-4" fill="currentColor"><rect x="2" y="2" width="5" height="5" rx="1.5" /><rect x="9" y="2" width="5" height="5" rx="2.5" /><rect x="2" y="9" width="5" height="5" rx="2.5" /><rect x="9" y="9" width="5" height="5" rx="1.5" /></svg>
            </span>
            Motion Blocks
          </a>
          <span className="rounded-full bg-muted px-2 py-0.5 text-xs text-muted-foreground tabular-nums">{DEMOS.length} blocks</span>
          <div className="ms-auto flex items-center gap-1">
            <IconToggle label={rtl ? "Switch to LTR" : "Switch to RTL"} onClick={() => setRtl(!rtl)}>
              <Languages className="size-4" />
              <span className="text-xs font-medium">{rtl ? "RTL" : "LTR"}</span>
            </IconToggle>
            <IconToggle label={dark ? "Light theme" : "Dark theme"} onClick={() => setDark(!dark)}>
              {dark ? <Sun className="size-4" /> : <Moon className="size-4" />}
            </IconToggle>
          </div>
        </div>
      </header>
      {current ? <Detail mod={current} /> : <Home />}
    </div>
  );
}

function IconToggle({ label, onClick, children }: { label: string; onClick: () => void; children: ReactNode }) {
  return (
    <button type="button" aria-label={label} title={label} onClick={onClick} className="flex h-9 items-center gap-1.5 rounded-lg px-2.5 text-muted-foreground hover:bg-muted hover:text-foreground">
      {children}
    </button>
  );
}

function Home() {
  const [q, setQ] = useState("");
  const [cat, setCat] = useState<string>("All");
  const list = useMemo(() => {
    const needle = q.trim().toLowerCase();
    return DEMOS.filter((m) => (cat === "All" || m.meta.category === cat) && (!needle || `${m.meta.title} ${m.meta.description} ${m.meta.interaction}`.toLowerCase().includes(needle)));
  }, [q, cat]);
  return (
    <main className="mx-auto max-w-7xl px-4 py-8">
      <section className="mb-8 max-w-2xl">
        <h1 className="text-3xl font-semibold tracking-tight sm:text-4xl">Interfaces that feel alive.</h1>
        <p className="mt-2 text-muted-foreground">Copy-paste React components with motion. One file each, Tailwind v4 tokens, keyboard and screen-reader friendly, reduced-motion aware, and they work right-to-left.</p>
      </section>
      <div className="mb-6 flex flex-wrap items-center gap-2">
        <label className="flex h-10 min-w-56 flex-1 items-center gap-2 rounded-xl border bg-card px-3 shadow-card sm:max-w-xs">
          <Search className="size-4 text-muted-foreground" />
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search blocks" className="h-full flex-1 bg-transparent text-sm outline-none" />
        </label>
        <div className="flex flex-wrap gap-1.5">
          {["All", ...CATEGORIES].map((c) => (
            <button key={c} type="button" onClick={() => setCat(c)} className={cn("h-8 rounded-full border px-3 text-xs font-medium transition-colors", cat === c ? "border-transparent bg-foreground text-background" : "bg-card text-muted-foreground hover:text-foreground")}>
              {c}
            </button>
          ))}
        </div>
        <span className="ms-auto text-xs text-muted-foreground tabular-nums">{list.length} shown</span>
      </div>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {list.map((m) => <Card key={m.meta.slug} mod={m} />)}
      </div>
    </main>
  );
}

/** Mounts its demo only once scrolled near, so two hundred live demos do not all run at once. */
function Card({ mod }: { mod: DemoModule }) {
  const ref = useRef<HTMLDivElement>(null);
  const [seen, setSeen] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const io = new IntersectionObserver(([e]) => setSeen(e.isIntersecting), { rootMargin: "200px" });
    io.observe(el);
    return () => io.disconnect();
  }, []);
  const Demo = mod.default;
  const { meta } = mod;
  // The demo is live and fully interactive, so only the title bar is a link (a link around
  // wheels, lists and buttons would steal their clicks and is invalid HTML anyway).
  return (
    <div ref={ref} className={cn("group flex flex-col overflow-hidden rounded-2xl border bg-card shadow-card transition-shadow hover:shadow-raised", meta.layout && meta.layout !== "default" && "sm:col-span-2")}>
      <div data-card-stage className={cn("relative flex items-center justify-center overflow-hidden bg-[radial-gradient(var(--border)_1px,transparent_1px)] [background-size:16px_16px] p-4", meta.layout && meta.layout !== "default" ? "h-[26rem]" : "h-80")}>
        <div className="flex size-full items-center justify-center">
          {seen && <Boundary name={meta.title}><Suspense fallback={null}><Demo {...defaults(meta.controls)} /></Suspense></Boundary>}
        </div>
      </div>
      <a href={`#/${meta.slug}`} className="flex items-center justify-between gap-2 border-t px-4 py-3 hover:bg-muted/50 focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-inset focus-visible:ring-ring/50">
        <div className="min-w-0">
          <p className="truncate text-sm font-medium">{meta.title}</p>
          <p className="truncate text-xs text-muted-foreground">{meta.category}</p>
        </div>
        <span className="flex shrink-0 items-center gap-2">
          <span className="rounded-full bg-muted px-2 py-0.5 text-[11px] font-medium text-muted-foreground">{meta.interaction}</span>
          <ArrowLeft className="size-4 rotate-180 text-muted-foreground transition-transform group-hover:translate-x-0.5 rtl:rotate-0" />
        </span>
      </a>
    </div>
  );
}

function Detail({ mod }: { mod: DemoModule }) {
  const { meta } = mod;
  const [values, setValues] = useState<Record<string, unknown>>(() => defaults(meta.controls));
  const [key, setKey] = useState(0);
  const [tab, setTab] = useState<"preview" | "code">("preview");
  const [copied, setCopied] = useState(false);
  const Demo = mod.default;
  const code = sourceOf(meta.slug);
  const index = DEMOS.indexOf(mod);
  const prev = DEMOS[(index - 1 + DEMOS.length) % DEMOS.length].meta;
  const next = DEMOS[(index + 1) % DEMOS.length].meta;
  return (
    <main className="mx-auto max-w-7xl px-4 py-6">
      <a href="#/" className="mb-4 inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground"><ArrowLeft className="size-4 rtl:rotate-180" /> All blocks</a>
      <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
        <div className="max-w-2xl">
          <div className="mb-1 flex items-center gap-2 text-xs text-muted-foreground"><span>{meta.category}</span><span>·</span><span>{meta.interaction}</span></div>
          <h1 className="text-2xl font-semibold tracking-tight">{meta.title}</h1>
          <p className="mt-1 text-muted-foreground">{meta.description}</p>
        </div>
        <div className="flex rounded-xl border bg-card p-1 shadow-card">
          {(["preview", "code"] as const).map((t) => (
            <button key={t} type="button" onClick={() => setTab(t)} className={cn("flex h-8 items-center gap-1.5 rounded-lg px-3 text-sm capitalize", tab === t ? "bg-muted font-medium" : "text-muted-foreground")}>
              {t === "preview" ? <Eye className="size-4" /> : <Code2 className="size-4" />}{t}
            </button>
          ))}
        </div>
      </div>
      <div className={cn("grid gap-4", meta.layout && meta.layout !== "default" ? "" : "lg:grid-cols-[1fr_18rem]")}>
        {tab === "preview" ? (
          <div
            data-detail-stage
            className={cn(
              "relative flex items-center justify-center overflow-hidden rounded-2xl border bg-card bg-[radial-gradient(var(--border)_1px,transparent_1px)] [background-size:18px_18px] shadow-card",
              meta.layout === "full" ? "h-[min(48rem,calc(100dvh-12rem))] min-h-[32rem] p-0" : "min-h-[28rem] p-6",
            )}
          >
            <button type="button" aria-label="Replay" title="Replay" onClick={() => setKey((k) => k + 1)} className="absolute end-3 top-3 z-10 flex size-8 items-center justify-center rounded-lg text-muted-foreground hover:bg-muted hover:text-foreground"><RotateCcw className="size-4" /></button>
            <Boundary name={meta.title} key={key}><Demo key={key} {...(values)} /></Boundary>
          </div>
        ) : (
          <div className="relative overflow-hidden rounded-2xl border bg-card shadow-card">
            <button type="button" onClick={() => { void navigator.clipboard.writeText(code); setCopied(true); setTimeout(() => setCopied(false), 1400); }} className="absolute end-3 top-3 flex h-8 items-center gap-1.5 rounded-lg border bg-background px-2.5 text-xs font-medium">
              {copied ? <Check className="size-3.5 text-success" /> : <Copy className="size-3.5" />}{copied ? "Copied" : "Copy"}
            </button>
            <p className="border-b px-4 py-2.5 font-mono text-xs text-muted-foreground" dir="ltr">src/blocks/{meta.slug}.tsx</p>
            <pre dir="ltr" className="max-h-[36rem] overflow-auto p-4 text-[12.5px] leading-relaxed"><code>{code}</code></pre>
          </div>
        )}
        <aside className="flex flex-col gap-4 rounded-2xl border bg-card p-4 shadow-card">
          <div className="flex items-center justify-between"><p className="text-sm font-medium">Props</p>
            {meta.controls?.length ? <button type="button" onClick={() => setValues(defaults(meta.controls))} className="text-xs text-muted-foreground hover:text-foreground">Reset</button> : null}
          </div>
          {meta.controls?.length ? meta.controls.map((c) => <ControlField key={c.name} control={c} value={values[c.name]} onChange={(v) => setValues((s) => ({ ...s, [c.name]: v }))} />) : <p className="text-xs text-muted-foreground">No adjustable props.</p>}
          <div className="mt-auto rounded-xl bg-muted/60 p-3 text-xs text-muted-foreground">
            Needs <code className="font-mono">react</code>, <code className="font-mono">motion</code>, <code className="font-mono">lucide-react</code> and a <code className="font-mono">cn()</code> helper (clsx + tailwind-merge).
          </div>
        </aside>
      </div>
      <nav className="mt-6 flex justify-between text-sm">
        <a href={`#/${prev.slug}`} className="text-muted-foreground hover:text-foreground">← {prev.title}</a>
        <a href={`#/${next.slug}`} className="text-muted-foreground hover:text-foreground">{next.title} →</a>
      </nav>
    </main>
  );
}

function ControlField({ control: c, value, onChange }: { control: Control; value: unknown; onChange: (v: unknown) => void }) {
  if (c.type === "range") {
    return (
      <label className="flex flex-col gap-1.5 text-xs">
        <span className="flex justify-between"><span className="font-medium">{c.label}</span><span className="text-muted-foreground tabular-nums">{String(value)}{c.unit ?? ""}</span></span>
        <input type="range" min={c.min} max={c.max} step={c.step ?? 1} value={Number(value)} onChange={(e) => onChange(Number(e.target.value))} className="accent-[var(--primary)]" />
      </label>
    );
  }
  if (c.type === "select") {
    return (
      <div className="flex flex-col gap-1.5 text-xs">
        <span className="font-medium">{c.label}</span>
        <div className="flex flex-wrap gap-1">
          {c.options.map((o) => <button key={o} type="button" onClick={() => onChange(o)} className={cn("h-7 rounded-lg border px-2.5", value === o ? "border-transparent bg-foreground text-background" : "text-muted-foreground")}>{o}</button>)}
        </div>
      </div>
    );
  }
  if (c.type === "boolean") {
    return (
      <label className="flex items-center justify-between text-xs">
        <span className="font-medium">{c.label}</span>
        <input type="checkbox" checked={Boolean(value)} onChange={(e) => onChange(e.target.checked)} className="size-4 accent-[var(--primary)]" />
      </label>
    );
  }
  return (
    <label className="flex flex-col gap-1.5 text-xs">
      <span className="font-medium">{c.label}</span>
      <input value={String(value)} onChange={(e) => onChange(e.target.value)} className="h-8 rounded-lg border bg-background px-2" />
    </label>
  );
}
