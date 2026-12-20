import { useEffect, useState, useSyncExternalStore, type ReactNode } from "react";
import {
  ArrowLeft,
  ArrowUp,
  AudioLines,
  BookmarkCheck,
  Download,
  Languages,
  LayoutGrid,
  Moon,
  NotebookPen,
  Palette,
  Sun,
  Volume2,
  VolumeX,
} from "lucide-react";

import { cn } from "@/lib/cn";
import { SOUND_NAMES, playSound, setSoundEnabled, setSoundVolume, soundState, type SoundName } from "@/lib/sound";
import { BLOCKS, metaFor, titleOf } from "./catalog";
import { Detail } from "./Detail";
import { Home } from "./Home";
import { AutoSaveText } from "./NotePanel";
import { lastListingHash, listingLabel, parseRoute } from "./route";
import { exportMarkdown, setNotebook, useNotebook, useNotes, useSaved } from "./store";
import { NoteMarker, SaveButton } from "./ui";

// Every demo registers itself through its metadata. The gallery never lists blocks
// by hand, and demo code is loaded on demand rather than in the initial bundle.
type ColorTheme = "minimalist" | "neutral";
const COLOR_THEME_LABEL: Record<ColorTheme, string> = { minimalist: "Minimalist", neutral: "Neutral" };

function useLocationHash() {
  const [hash, setHash] = useState(() => location.hash);
  useEffect(() => {
    const onHashChange = () => {
      setHash(location.hash);
      window.scrollTo(0, 0);
    };
    window.addEventListener("hashchange", onHashChange);
    return () => window.removeEventListener("hashchange", onHashChange);
  }, []);
  return hash;
}

export function App() {
  const hash = useLocationHash();
  const route = parseRoute(hash);
  const slug = route.kind === "page" ? route.slug : "";
  const current = route.kind === "page" ? metaFor(route.slug) : undefined;
  const [dark, setDark] = useState(() => document.documentElement.classList.contains("dark"));
  const [rtl, setRtl] = useState(() => document.documentElement.dir === "rtl");
  const [colorTheme, setColorTheme] = useState<ColorTheme>(() =>
    document.documentElement.dataset.theme === "neutral" ? "neutral" : "minimalist",
  );
  useEffect(() => {
    document.documentElement.classList.toggle("dark", dark);
    localStorage.setItem("mb-theme", dark ? "dark" : "light");
  }, [dark]);
  useEffect(() => {
    document.documentElement.dir = rtl ? "rtl" : "ltr";
    localStorage.setItem("mb-dir", rtl ? "rtl" : "ltr");
  }, [rtl]);
  useEffect(() => {
    document.documentElement.dataset.theme = colorTheme;
    localStorage.setItem("mb-color-theme", colorTheme);
  }, [colorTheme]);

  const isSpecial = slug === "sounds" || slug === "notes";
  return (
    <div className="min-h-dvh">
      <Header
        slug={slug}
        dark={dark}
        rtl={rtl}
        colorTheme={colorTheme}
        onToggleTheme={() => setColorTheme(colorTheme === "minimalist" ? "neutral" : "minimalist")}
        onToggleRtl={() => setRtl(!rtl)}
        onToggleDark={() => setDark(!dark)}
      />
      {slug === "sounds" ? (
        <SoundsPage />
      ) : slug === "notes" ? (
        <NotesPage />
      ) : current ? (
        <Detail key={current.slug} meta={current} />
      ) : (
        // A new key lets browser Back / header navigation reset the URL-backed filters.
        <Home key={route.kind === "page" ? `page:${route.slug}` : `home:${route.params.toString()}`} params={route.kind === "home" ? route.params : new URLSearchParams()} />
      )}
      <PageTools showBack={route.kind === "page" && !isSpecial} />
    </div>
  );
}

function PageTools({ showBack }: { showBack: boolean }) {
  const [showTop, setShowTop] = useState(false);
  useEffect(() => {
    const update = () => {
      const next = window.scrollY > 480;
      setShowTop((current) => (current === next ? current : next));
    };
    update();
    window.addEventListener("scroll", update, { passive: true });
    return () => window.removeEventListener("scroll", update);
  }, []);
  const goTop = () => {
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    window.scrollTo({ top: 0, behavior: reduce ? "auto" : "smooth" });
  };
  if (!showBack && !showTop) return null;
  const backHref = lastListingHash();
  return (
    <div className="fixed bottom-4 end-4 z-40 flex items-center gap-2">
      {showBack && (
        <a
          href={backHref}
          aria-label={`Back to ${listingLabel(backHref)}`}
          className="flex h-10 items-center gap-1.5 rounded-full border bg-card px-3 text-sm font-medium shadow-raised hover:bg-muted focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50"
        >
          <ArrowLeft className="size-4 rtl:rotate-180" />
          Back
        </a>
      )}
      {showTop && (
        <button
          type="button"
          onClick={goTop}
          className="flex h-10 items-center gap-1.5 rounded-full border bg-card px-3 text-sm font-medium shadow-raised hover:bg-muted focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50"
        >
          <ArrowUp className="size-4" />
          Top
        </button>
      )}
    </div>
  );
}

type HeaderProps = {
  slug: string;
  dark: boolean;
  rtl: boolean;
  colorTheme: ColorTheme;
  onToggleTheme: () => void;
  onToggleRtl: () => void;
  onToggleDark: () => void;
};

function Header({ slug, dark, rtl, colorTheme, onToggleTheme, onToggleRtl, onToggleDark }: HeaderProps) {
  const { on: soundOn } = useSound();
  const saved = useSaved();
  const notes = useNotes();
  const noteCount = saved.length + Object.keys(notes).length;
  const isSounds = slug === "sounds";
  const isNotes = slug === "notes";
  const isBlocks = !isSounds && !isNotes;
  return (
    <header className="sticky top-0 z-40 border-b bg-background/80 backdrop-blur-xl">
      <div className="mx-auto flex h-14 max-w-7xl items-center gap-2 px-4 md:h-16 md:gap-3">
        <a href="#/" aria-label="Motion Blocks home" className="group flex min-w-0 items-center gap-2 rounded-xl focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/40 md:gap-2.5">
          <span className="relative flex size-9 shrink-0 items-center justify-center overflow-hidden rounded-xl bg-primary text-primary-foreground shadow-card ring-1 ring-foreground/10 transition-transform duration-200 group-hover:-translate-y-0.5 motion-reduce:transition-none">
            <span aria-hidden className="pointer-events-none absolute inset-0 bg-linear-to-br from-primary-foreground/20 to-transparent" />
            <svg viewBox="0 0 16 16" className="relative size-4" fill="currentColor"><rect x="2" y="2" width="5" height="5" rx="1.5" /><rect x="9" y="2" width="5" height="5" rx="2.5" /><rect x="2" y="9" width="5" height="5" rx="2.5" /><rect x="9" y="9" width="5" height="5" rx="1.5" /></svg>
          </span>
          <span className="flex min-w-0 flex-col">
            <span className="truncate text-sm font-semibold leading-5 tracking-tight md:text-[15px]">Motion Blocks</span>
            <span className="hidden text-[11px] leading-4 text-muted-foreground sm:block">{BLOCKS.length} blocks</span>
          </span>
        </a>

        <nav aria-label="Primary" className="ms-2 hidden items-center gap-0.5 rounded-full border bg-card/60 p-1 shadow-card md:flex">
          <HeaderNavLink href="#/" active={isBlocks} icon={<LayoutGrid className="size-4" />}>Blocks</HeaderNavLink>
          <HeaderNavLink href="#/sounds" active={isSounds} icon={<AudioLines className="size-4" />}>Sounds</HeaderNavLink>
          <HeaderNavLink href="#/notes" active={isNotes} icon={<NotebookPen className="size-4" />} badge={noteCount}>My notes</HeaderNavLink>
        </nav>

        <div className="ms-auto flex shrink-0 items-center">
          <div className="flex items-center gap-0.5 rounded-full border bg-card/70 p-1 shadow-card">
            <HeaderIconButton
              label={soundOn ? "Mute sounds" : "Turn sounds on"}
              title={soundOn ? "Sounds on" : "Sounds off"}
              pressed={soundOn}
              onClick={() => { setSoundEnabled(!soundOn); if (!soundOn) window.setTimeout(() => playSound("toggle-on"), 30); }}
            >
              {soundOn ? <Volume2 className="size-4" /> : <VolumeX className="size-4" />}
            </HeaderIconButton>
            <span aria-hidden className="mx-0.5 h-5 w-px bg-border" />
            <HeaderIconButton
              label={`${COLOR_THEME_LABEL[colorTheme]} theme. Switch to ${COLOR_THEME_LABEL[colorTheme === "minimalist" ? "neutral" : "minimalist"]}`}
              title={`${COLOR_THEME_LABEL[colorTheme]} theme`}
              onClick={onToggleTheme}
            >
              <Palette className="size-4" />
            </HeaderIconButton>
            <HeaderIconButton label={rtl ? "Switch to LTR" : "Switch to RTL"} title={rtl ? "RTL layout" : "LTR layout"} onClick={onToggleRtl} className="md:w-auto md:gap-1 md:px-2.5">
              <Languages className="size-4" />
              <span className="hidden text-xs font-medium md:inline">{rtl ? "RTL" : "LTR"}</span>
            </HeaderIconButton>
            <HeaderIconButton label={dark ? "Switch to light theme" : "Switch to dark theme"} title={dark ? "Light mode" : "Dark mode"} onClick={onToggleDark}>
              {dark ? <Sun className="size-4" /> : <Moon className="size-4" />}
            </HeaderIconButton>
          </div>
        </div>
      </div>
      <nav aria-label="Sections" className="mx-auto flex max-w-7xl gap-1 px-3 pb-2 md:hidden">
        <HeaderNavLink href="#/" active={isBlocks} icon={<LayoutGrid className="size-4" />}>Blocks</HeaderNavLink>
        <HeaderNavLink href="#/sounds" active={isSounds} icon={<AudioLines className="size-4" />}>Sounds</HeaderNavLink>
        <HeaderNavLink href="#/notes" active={isNotes} icon={<NotebookPen className="size-4" />} badge={noteCount}>My notes</HeaderNavLink>
      </nav>
    </header>
  );
}

function HeaderNavLink({ href, active, icon, children, label, badge, compact, className }: { href: string; active: boolean; icon: ReactNode; children?: string; label?: string; badge?: number; compact?: boolean; className?: string }) {
  return (
    <a
      href={href}
      aria-current={active ? "page" : undefined}
      aria-label={compact ? label : undefined}
      title={compact ? label : undefined}
      className={cn(
        "relative flex h-8 items-center justify-center gap-1.5 rounded-full text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/40",
        compact ? "size-8" : "px-3",
        active ? "bg-foreground text-background shadow-card" : "text-muted-foreground hover:bg-muted hover:text-foreground",
        className,
      )}
    >
      {icon}
      {!compact && <span>{children}</span>}
      {!compact && badge ? <span className={cn("rounded-full px-1.5 text-[10px] font-semibold tabular-nums", active ? "bg-background/20 text-background" : "bg-primary text-primary-foreground")}>{badge}</span> : null}
      {compact && badge ? <span className="absolute -end-0.5 -top-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-primary px-1 text-[10px] font-semibold leading-none text-primary-foreground">{badge > 9 ? "9+" : badge}</span> : null}
    </a>
  );
}

function HeaderIconButton({ label, title, onClick, pressed, className, children }: { label: string; title?: string; onClick: () => void; pressed?: boolean; className?: string; children: ReactNode }) {
  return (
    <button
      type="button"
      aria-label={label}
      title={title ?? label}
      aria-pressed={pressed}
      onClick={onClick}
      className={cn(
        "flex size-8 items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/40",
        pressed && "bg-muted text-foreground",
        className,
      )}
    >
      {children}
    </button>
  );
}

function useSound() {
  const on = useSyncExternalStore(soundState.subscribe, soundState.enabled);
  const volume = useSyncExternalStore(soundState.subscribe, soundState.volume);
  return { on, volume };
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
          <input type="range" min={0} max={1} step={0.05} value={volume} onChange={(event) => setSoundVolume(Number(event.target.value))} onPointerUp={() => playSound("click")} className="min-w-40 flex-1 accent-[var(--primary)]" />
          <span className="w-10 text-end text-muted-foreground tabular-nums">{Math.round(volume * 100)}%</span>
        </label>
      </div>
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-4">
        {SOUND_NAMES.map((name) => (
          <button
            key={name}
            type="button"
            onPointerDown={() => { if (!on) setSoundEnabled(true); setLast(name); playSound(name, Math.random()); }}
            onKeyDown={(event) => { if (event.key === "Enter" || event.key === " ") { setLast(name); playSound(name, Math.random()); } }}
            className={cn("flex h-14 items-center justify-between gap-2 rounded-xl border bg-card px-3 text-start text-sm font-medium shadow-card transition-transform active:scale-[0.97] focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50", last === name && "border-primary/50")}
          >
            {name}
            <Volume2 className="size-4 text-muted-foreground" />
          </button>
        ))}
      </div>
    </main>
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
            {saved.map((savedSlug) => (
              <li key={savedSlug} className="flex items-center justify-between gap-2 rounded-xl border bg-card px-3 py-2 shadow-card">
                <a href={`#/${savedSlug}`} className="flex min-w-0 items-center gap-1.5 truncate text-sm font-medium hover:underline">{titleOf(savedSlug)}<NoteMarker slug={savedSlug} /></a>
                <SaveButton slug={savedSlug} compact />
              </li>
            ))}
          </ul>
        ) : <p className="text-sm text-muted-foreground">Nothing saved yet. Use the bookmark on any card or block page.</p>}
      </section>
      <section>
        <h2 className="mb-3 flex items-center gap-2 text-sm font-medium"><NotebookPen className="size-4 text-primary" /> Block notes <span className="text-muted-foreground tabular-nums">{noted.length}</span></h2>
        {noted.length ? (
          <ul className="flex flex-col gap-2">
            {noted.map(([savedSlug, note]) => (
              <li key={savedSlug} className="rounded-xl border bg-card p-3 shadow-card">
                <div className="mb-1 flex items-center justify-between gap-2">
                  <a href={`#/${savedSlug}`} className="text-sm font-medium hover:underline">{titleOf(savedSlug)}</a>
                  <span className="text-xs text-muted-foreground">{new Date(note.updated).toLocaleDateString("en-US", { dateStyle: "medium" })}</span>
                </div>
                <p className="whitespace-pre-wrap text-sm text-muted-foreground">{note.text}</p>
              </li>
            ))}
          </ul>
        ) : <p className="text-sm text-muted-foreground">No notes yet. Every block page has a note box under the demo.</p>}
      </section>
    </main>
  );
}
