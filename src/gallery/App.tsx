import { Component, Suspense, useEffect, useMemo, useRef, useState, useSyncExternalStore, type ReactNode } from "react";
import { ArrowLeft, Bookmark, Monitor, Smartphone, Tablet, BookmarkCheck, Check, Code2, Copy, Download, Eye, Languages, Moon, NotebookPen, Volume2, VolumeX, RotateCcw, Search, Sun } from "lucide-react";

import { cn } from "@/lib/cn";
import { SOUND_NAMES, playSound, setSoundEnabled, setSoundVolume, soundState, type SoundName } from "@/lib/sound";
import { exportMarkdown, setNote, setNotebook, toggleSaved, useNotebook, useNotes, useSaved } from "./store";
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

const titleOf = (slug: string) => DEMOS.find((m) => m.meta.slug === slug)?.meta.title ?? slug;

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
            <SoundControl active={slug === "sounds"} />
            <MyNotesLink active={slug === "notes"} />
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
      {slug === "sounds" ? <SoundsPage /> : slug === "notes" ? <NotesPage /> : current ? <Detail mod={current} /> : <Home />}
    </div>
  );
}

function useSound() {
  const on = useSyncExternalStore(soundState.subscribe, soundState.enabled);
  const volume = useSyncExternalStore(soundState.subscribe, soundState.volume);
  return { on, volume };
}

function SoundControl({ active }: { active: boolean }) {
  const { on } = useSound();
  return (
    <div className="flex items-center">
      <button
        type="button"
        aria-pressed={on}
        aria-label={on ? "Mute sounds" : "Turn sounds on"}
        title={on ? "Sounds on" : "Sounds off"}
        onClick={() => { setSoundEnabled(!on); if (!on) window.setTimeout(() => playSound("toggle-on"), 30); }}
        className="flex h-9 items-center gap-1.5 rounded-lg px-2.5 text-muted-foreground hover:bg-muted hover:text-foreground"
      >
        {on ? <Volume2 className="size-4" /> : <VolumeX className="size-4" />}
      </button>
      <a href="#/sounds" aria-current={active ? "page" : undefined} className={cn("hidden h-9 items-center rounded-lg px-2 text-sm font-medium text-muted-foreground hover:bg-muted hover:text-foreground sm:flex", active && "bg-muted text-foreground")}>Sounds</a>
    </div>
  );
}

function SoundsPage() {
  const { on, volume } = useSound();
  const [last, setLast] = useState<SoundName | null>(null);
  return (
    <main className="mx-auto max-w-4xl px-4 py-8">
      <h1 className="text-2xl font-semibold tracking-tight">Sounds</h1>
      <p className="mt-1 max-w-2xl text-muted-foreground">Click, toggle, tick, success and more, generated live with the Web Audio API: no audio files to download. Copy <code className="font-mono text-sm">src/lib/sound.ts</code> and call <code className="font-mono text-sm">playSound(&quot;click&quot;)</code>. The blocks in this gallery use them too; mute them with the speaker in the header.</p>
      <div className="my-6 flex flex-wrap items-center gap-4 rounded-2xl border bg-card p-4 shadow-card">
        <button type="button" aria-pressed={on} onClick={() => { setSoundEnabled(!on); if (!on) window.setTimeout(() => playSound("toggle-on"), 30); }} className="flex h-10 items-center gap-2 rounded-xl border px-3 text-sm font-medium">
          {on ? <Volume2 className="size-4" /> : <VolumeX className="size-4" />} {on ? "Sounds on" : "Sounds off"}
        </button>
        <label className="flex flex-1 items-center gap-3 text-sm">
          <span className="font-medium">Volume</span>
          <input type="range" min={0} max={1} step={0.05} value={volume} onChange={(e) => setSoundVolume(Number(e.target.value))} onPointerUp={() => playSound("click")} className="min-w-40 flex-1 accent-[var(--primary)]" />
          <span className="w-10 text-end text-muted-foreground tabular-nums">{Math.round(volume * 100)}%</span>
        </label>
      </div>
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-4">
        {SOUND_NAMES.map((n) => (
          <button
            key={n}
            type="button"
            onPointerDown={() => { if (!on) setSoundEnabled(true); setLast(n); playSound(n, Math.random()); }}
            onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { setLast(n); playSound(n, Math.random()); } }}
            className={cn("flex h-14 items-center justify-between gap-2 rounded-xl border bg-card px-3 text-start text-sm font-medium shadow-card transition-transform active:scale-[0.97] focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50", last === n && "border-primary/50")}
          >
            {n}
            <Volume2 className="size-4 text-muted-foreground" />
          </button>
        ))}
      </div>
    </main>
  );
}

function MyNotesLink({ active }: { active: boolean }) {
  const saved = useSaved();
  const notes = useNotes();
  const count = saved.length + Object.keys(notes).length;
  return (
    <a href="#/notes" aria-current={active ? "page" : undefined} className={cn("flex h-9 items-center gap-1.5 rounded-lg px-2.5 text-sm text-muted-foreground hover:bg-muted hover:text-foreground", active && "bg-muted text-foreground")}>
      <NotebookPen className="size-4" />
      <span className="hidden font-medium sm:inline">My notes</span>
      {count > 0 && <span className="rounded-full bg-primary px-1.5 text-[11px] font-semibold text-primary-foreground tabular-nums">{count}</span>}
    </a>
  );
}

/** Bookmark toggle; `compact` is the round icon used on cards. */
function SaveButton({ slug, compact }: { slug: string; compact?: boolean }) {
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
  const saved = useSaved();
  const notes = useNotes();
  const list = useMemo(() => {
    const needle = q.trim().toLowerCase();
    return DEMOS.filter((m) => {
      const s = m.meta.slug;
      const inCat = cat === "All" || (cat === "Saved" ? saved.includes(s) : cat === "Has note" ? Boolean(notes[s]) : m.meta.category === cat);
      return inCat && (!needle || `${m.meta.title} ${m.meta.description} ${m.meta.interaction} ${notes[s]?.text ?? ""}`.toLowerCase().includes(needle));
    });
  }, [q, cat, saved, notes]);
  const noteCount = Object.keys(notes).length;
  return (
    <main className="mx-auto max-w-7xl px-4 py-8">
      <section className="mb-8 max-w-2xl">
        <h1 className="text-3xl font-semibold tracking-tight sm:text-4xl">Interfaces that feel alive.</h1>
        <p className="mt-2 text-muted-foreground">Copy-paste React components with motion. One file each, Tailwind v4 tokens, keyboard and screen-reader friendly, reduced-motion aware, and they work right-to-left.</p>
      </section>
      <div className="mb-6 flex flex-wrap items-center gap-2">
        <label className="flex h-10 min-w-56 flex-1 items-center gap-2 rounded-xl border bg-card px-3 shadow-card sm:max-w-xs">
          <Search className="size-4 text-muted-foreground" />
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search blocks and notes" className="h-full flex-1 bg-transparent text-sm outline-none" />
        </label>
        <div className="flex flex-wrap gap-1.5">
          {["All", "Saved", "Has note", ...CATEGORIES].map((c) => (
            <button key={c} type="button" aria-pressed={cat === c} onClick={() => setCat(c)} className={cn("flex h-8 items-center gap-1 rounded-full border px-3 text-xs font-medium transition-colors", cat === c ? "border-transparent bg-foreground text-background" : "bg-card text-muted-foreground hover:text-foreground")}>
              {c === "Saved" && <Bookmark className="size-3.5" />}
              {c === "Has note" && <NotebookPen className="size-3.5" />}
              {c}
              {c === "Saved" && saved.length > 0 && <span className="tabular-nums opacity-70">{saved.length}</span>}
              {c === "Has note" && noteCount > 0 && <span className="tabular-nums opacity-70">{noteCount}</span>}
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
        <div className="absolute end-3 top-3 z-20"><SaveButton slug={meta.slug} compact /></div>
        <div className="flex size-full items-center justify-center">
          {seen && (meta.layout === "screen" ? (
            // A whole screen rendered at 1280×800 and scaled to fit the card: live but not interactive.
            <div aria-hidden className="pointer-events-none relative size-full overflow-hidden rounded-xl border bg-background shadow-raised [container-type:size]">
              <div className="@container absolute start-0 top-0 h-[800px] w-[1280px] origin-top-left scale-[var(--s)] rtl:origin-top-right" style={{ ["--s" as string]: "min(calc(100cqw / 1280px), calc(100cqh / 800px))" }}>
                <Boundary name={meta.title}><Suspense fallback={null}><Demo {...defaults(meta.controls)} /></Suspense></Boundary>
              </div>
            </div>
          ) : <Boundary name={meta.title}><Suspense fallback={null}><Demo {...defaults(meta.controls)} /></Suspense></Boundary>)}
        </div>
      </div>
      <a href={`#/${meta.slug}`} className="flex items-center justify-between gap-2 border-t px-4 py-3 hover:bg-muted/50 focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-inset focus-visible:ring-ring/50">
        <div className="min-w-0">
          <p className="flex items-center gap-1.5 truncate text-sm font-medium">{meta.title}<NoteMarker slug={meta.slug} /></p>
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
  const [device, setDevice] = useState<keyof typeof DEVICES>("Desktop");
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
        <div className="flex items-center gap-2">
        <SaveButton slug={meta.slug} />
        <div className="flex rounded-xl border bg-card p-1 shadow-card">
          {(["preview", "code"] as const).map((t) => (
            <button key={t} type="button" onClick={() => setTab(t)} className={cn("flex h-8 items-center gap-1.5 rounded-lg px-3 text-sm capitalize", tab === t ? "bg-muted font-medium" : "text-muted-foreground")}>
              {t === "preview" ? <Eye className="size-4" /> : <Code2 className="size-4" />}{t}
            </button>
          ))}
        </div>
        </div>
      </div>
      <div className={cn("grid gap-4", meta.layout && meta.layout !== "default" ? "" : "lg:grid-cols-[1fr_18rem]")}>
        {tab === "preview" ? (
          <div
            data-detail-stage
            className={cn(
              "relative flex items-center justify-center overflow-hidden rounded-2xl border bg-card bg-[radial-gradient(var(--border)_1px,transparent_1px)] [background-size:18px_18px] shadow-card",
              meta.layout === "full" ? "h-[min(48rem,calc(100dvh-12rem))] min-h-[32rem] p-0" : meta.layout === "screen" ? "flex-col justify-start p-4 pt-14" : "min-h-[28rem] p-6",
            )}
          >
            <button type="button" aria-label="Replay" title="Replay" onClick={() => setKey((k) => k + 1)} className="absolute end-3 top-3 z-10 flex size-8 items-center justify-center rounded-lg text-muted-foreground hover:bg-muted hover:text-foreground"><RotateCcw className="size-4" /></button>
            {meta.layout === "screen" ? (
              <ScreenFrame device={device} onDevice={setDevice}>
                <Boundary name={meta.title} key={key}><Demo key={key} {...(values)} /></Boundary>
              </ScreenFrame>
            ) : (
              <Boundary name={meta.title} key={key}><Demo key={key} {...(values)} /></Boundary>
            )}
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
      <NotePanel slug={meta.slug} />
      <nav className="mt-6 flex justify-between text-sm">
        <a href={`#/${prev.slug}`} className="text-muted-foreground hover:text-foreground">← {prev.title}</a>
        <a href={`#/${next.slug}`} className="text-muted-foreground hover:text-foreground">{next.title} →</a>
      </nav>
    </main>
  );
}

const DEVICES = {
  Desktop: { w: 1280, h: 800, icon: Monitor },
  Tablet: { w: 834, h: 1000, icon: Tablet },
  Phone: { w: 390, h: 800, icon: Smartphone },
} as const;

/**
 * A screen block at a real device width. Screens size themselves with container queries
 * (@container on this frame), so Tablet and Phone show their true layouts inside a wide window.
 */
function ScreenFrame({ device, onDevice, children }: { device: keyof typeof DEVICES; onDevice: (d: keyof typeof DEVICES) => void; children: ReactNode }) {
  const d = DEVICES[device];
  return (
    <>
      <div role="radiogroup" aria-label="Device width" className="absolute start-3 top-3 z-10 flex rounded-xl border bg-background p-1 shadow-card">
        {(Object.keys(DEVICES) as (keyof typeof DEVICES)[]).map((name) => {
          const Icon = DEVICES[name].icon;
          return (
            <button key={name} type="button" role="radio" aria-checked={device === name} onClick={() => onDevice(name)} className={cn("flex h-8 items-center gap-1.5 rounded-lg px-2.5 text-xs font-medium", device === name ? "bg-muted text-foreground" : "text-muted-foreground hover:text-foreground")}>
              <Icon className="size-4" /> {name} <span className="hidden tabular-nums text-muted-foreground sm:inline">{DEVICES[name].w}</span>
            </button>
          );
        })}
      </div>
      <div className="w-full overflow-x-auto">
        <div
          className={cn("@container relative mx-auto overflow-hidden border bg-background shadow-raised transition-[width] duration-300", device === "Phone" ? "rounded-[2.25rem]" : "rounded-xl")}
          style={{ width: d.w, height: d.h }}
        >
          <div className="size-full overflow-auto">{children}</div>
        </div>
      </div>
    </>
  );
}

function NoteMarker({ slug }: { slug: string }) {
  const note = useNotes()[slug];
  if (!note) return null;
  return (
    <span title={note.text.slice(0, 140)} className="inline-flex shrink-0 items-center text-primary">
      <NotebookPen className="size-3.5" />
      <span className="sr-only">Has a note</span>
    </span>
  );
}

/** A textarea that saves itself (debounced) and says when it last did. */
function AutoSaveText({ value, onSave, placeholder, label, rows = 5 }: { value: string; onSave: (text: string) => void; placeholder: string; label: string; rows?: number }) {
  const [text, setText] = useState(value);
  const [status, setStatus] = useState<"idle" | "saving" | "saved">("idle");
  const timer = useRef<number | undefined>(undefined);
  const latest = useRef(text);
  latest.current = text;
  // Flush a pending save when leaving the page.
  useEffect(() => () => {
    if (timer.current !== undefined) {
      window.clearTimeout(timer.current);
      onSave(latest.current);
    }
  }, [onSave]);
  return (
    <div className="flex flex-col gap-1.5">
      <textarea
        aria-label={label}
        value={text}
        rows={rows}
        placeholder={placeholder}
        onChange={(e) => {
          const next = e.target.value;
          setText(next);
          setStatus("saving");
          window.clearTimeout(timer.current);
          timer.current = window.setTimeout(() => {
            timer.current = undefined;
            onSave(next);
            setStatus("saved");
          }, 450);
        }}
        className="w-full resize-y rounded-xl border bg-background px-3 py-2.5 text-sm leading-relaxed outline-none placeholder:text-muted-foreground focus-visible:ring-[3px] focus-visible:ring-ring/40"
      />
      <p aria-live="polite" className="flex items-center gap-1 text-xs text-muted-foreground">
        {status === "saving" ? "Saving…" : status === "saved" ? <><Check className="size-3.5 text-success" /> Saved in this browser</> : "Notes are kept in this browser. Export them from My notes."}
      </p>
    </div>
  );
}

function NotePanel({ slug }: { slug: string }) {
  const note = useNotes()[slug];
  const save = useMemo(() => (text: string) => setNote(slug, text), [slug]);
  return (
    <section className="mt-4 rounded-2xl border bg-card p-4 shadow-card">
      <div className="mb-3 flex items-center justify-between gap-2">
        <h2 className="flex items-center gap-2 text-sm font-medium"><NotebookPen className="size-4 text-primary" /> My note on this block</h2>
        {note && <span className="text-xs text-muted-foreground">Edited {new Date(note.updated).toLocaleString("en-US", { dateStyle: "medium", timeStyle: "short" })}</span>}
      </div>
      <AutoSaveText key={slug} value={note?.text ?? ""} onSave={save} label={`Note on ${titleOf(slug)}`} placeholder="Where would this fit? What to change before using it? Ideas, props to tweak, links…" />
    </section>
  );
}

function NotesPage() {
  const saved = useSaved();
  const notes = useNotes();
  const notebook = useNotebook();
  const noted = Object.entries(notes).sort((a, b) => b[1].updated - a[1].updated);
  const empty = !saved.length && !noted.length && !notebook.text.trim();
  return (
    <main className="mx-auto max-w-4xl px-4 py-8">
      <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">My notes</h1>
          <p className="mt-1 text-muted-foreground">Your notebook, saved blocks and every note you left on a block. Kept in this browser.</p>
        </div>
        <button type="button" disabled={empty} onClick={() => exportMarkdown(titleOf)} className="flex h-10 items-center gap-2 rounded-xl border bg-card px-3 text-sm font-medium shadow-card disabled:opacity-50">
          <Download className="size-4" /> Export as Markdown
        </button>
      </div>
      <section className="mb-6 rounded-2xl border bg-card p-4 shadow-card">
        <h2 className="mb-3 flex items-center gap-2 text-sm font-medium"><NotebookPen className="size-4 text-primary" /> Notebook</h2>
        <AutoSaveText value={notebook.text} onSave={setNotebook} rows={8} label="Notebook" placeholder="Anything for yourself: plans, which blocks go where in your apps, what to build next…" />
      </section>
      <section className="mb-6">
        <h2 className="mb-3 flex items-center gap-2 text-sm font-medium"><BookmarkCheck className="size-4 text-primary" /> Saved blocks <span className="text-muted-foreground tabular-nums">{saved.length}</span></h2>
        {saved.length ? (
          <ul className="grid gap-2 sm:grid-cols-2">
            {saved.map((s) => (
              <li key={s} className="flex items-center justify-between gap-2 rounded-xl border bg-card px-3 py-2 shadow-card">
                <a href={`#/${s}`} className="flex min-w-0 items-center gap-1.5 truncate text-sm font-medium hover:underline">{titleOf(s)}<NoteMarker slug={s} /></a>
                <SaveButton slug={s} compact />
              </li>
            ))}
          </ul>
        ) : <p className="text-sm text-muted-foreground">Nothing saved yet. Use the bookmark on any card or block page.</p>}
      </section>
      <section>
        <h2 className="mb-3 flex items-center gap-2 text-sm font-medium"><NotebookPen className="size-4 text-primary" /> Block notes <span className="text-muted-foreground tabular-nums">{noted.length}</span></h2>
        {noted.length ? (
          <ul className="flex flex-col gap-2">
            {noted.map(([s, n]) => (
              <li key={s} className="rounded-xl border bg-card p-3 shadow-card">
                <div className="mb-1 flex items-center justify-between gap-2">
                  <a href={`#/${s}`} className="text-sm font-medium hover:underline">{titleOf(s)}</a>
                  <span className="text-xs text-muted-foreground">{new Date(n.updated).toLocaleDateString("en-US", { dateStyle: "medium" })}</span>
                </div>
                <p className="whitespace-pre-wrap text-sm text-muted-foreground">{n.text}</p>
              </li>
            ))}
          </ul>
        ) : <p className="text-sm text-muted-foreground">No notes yet. Every block page has a note box under the demo.</p>}
      </section>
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
