import { Component, Suspense, useEffect, useMemo, useRef, useState, useSyncExternalStore, type KeyboardEvent as ReactKeyboardEvent, type ReactNode } from "react";
import { LayoutGroup, motion } from "motion/react";
import { ArrowLeft, ArrowUp, AudioLines, Bookmark, LayoutGrid, Monitor, Smartphone, Tablet, BookmarkCheck, Check, Code2, Copy, Download, Eye, Languages, Moon, NotebookPen, Palette, Volume2, VolumeX, RotateCcw, Search, Sun } from "lucide-react";

import { cn } from "@/lib/cn";
import { SOUND_NAMES, playSound, setSoundEnabled, setSoundVolume, soundState, type SoundName } from "@/lib/sound";
import { exportMarkdown, setNote, setNotebook, toggleSaved, useNotebook, useNotes, useSaved } from "./store";
import type { Category, Control, DemoModule } from "./types";

// Categories follow the order the block types are introduced in, so related ideas sit together.
const CATEGORY_ORDER: Category[] = [
  "Inputs & controls",
  "Lists & gestures",
  "Feedback & status",
  "Navigation & layout",
  "Data & charts",
  "Media & players",
  "Text & effects",
  "Cards & surfaces",
  "iOS & Liquid Glass",
  "Steppers & morphing",
  "App components",
  "Whiteboard & diagrams",
  "App screens",
  "AI interfaces",
];
const categoryRank = (category: string) => {
  const index = CATEGORY_ORDER.indexOf(category as Category);
  return index === -1 ? CATEGORY_ORDER.length : index;
};

// Every demo registers itself: src/demos/<slug>.demo.tsx exports `meta` and a default component.
// The gallery never lists blocks by hand, so parallel work never edits one shared file.
const demoModules = import.meta.glob<DemoModule>("../demos/*.demo.tsx", { eager: true });
const sources = import.meta.glob<string>("../blocks/*.tsx", { query: "?raw", import: "default", eager: true });

const DEMOS = Object.values(demoModules)
  .filter((m) => m?.meta?.slug)
  .sort((a, b) => categoryRank(a.meta.category) - categoryRank(b.meta.category) || a.meta.title.localeCompare(b.meta.title));
const CATEGORIES = [...new Set(DEMOS.map((m) => m.meta.category))].sort((a, b) => categoryRank(a) - categoryRank(b));

// A crowded category is not one A–Z list. Related blocks share a row group;
// the first pattern that matches the title or slug wins, so specific rules come first.
const WITHIN: Partial<Record<Category, { label: string; match: RegExp; order?: RegExp[] }[]>> = {
  "Inputs & controls": [
    { label: "Text entry", match: /autocomplete|chat input|copy field|expanding search|floating label|format bar|one-time code|password reveal|tag input|upload dropzone/i },
    { label: "Pickers", match: /country wheel|date range|date reel|file wheel|magnet select|option wheel|picker|palette|status picker|seat map|sleep/i },
    { label: "Sliders & dials", match: /slider|gauge|humidity|range|tape|time scrubber|segment timer|slosh/i },
    { label: "Toggles", match: /liquid toggle|check key|vpn|like|escape/i },
    { label: "Actions", match: /confirm send|hold to delete|pay button|slide to confirm|sweep button|signature/i },
    { label: "Play", match: /coin|dice|emoji reactions|ink bloom|asset swap|path panel|peek rating|rolling counter|sound/i },
  ],
  "Lists & gestures": [
    { label: "Tasks", match: /checklist|todo|roster|priority queue/i },
    { label: "Swipe & drag", match: /crumple|drag ball|dust delete|edge back|liquid arrange|slingshot|swipe deck|pull to refresh/i },
  ],
  "Feedback & status": [
    { label: "Loaders", match: /loader|loading state|load cards|thinking|generate/i },
    { label: "Progress & meters", match: /progress|context meter|password strength|uptime|live vote/i },
    { label: "Notifications", match: /island|toast|feedback bar|form error|confirm|glide tip|activity stack/i },
    { label: "Celebration", match: /confetti|milestone badge|streak counter/i },
  ],
  "Navigation & layout": [
    { label: "Sidebars & panels", match: /sidebar|resizable|resize frame|split view|icon bar|toolbar|dock/i },
    { label: "Tabs & menus", match: /tabs|tab bar|command|dropdown|accordion|faq|tree view|radial/i },
    { label: "Flow & actions", match: /carousel|orbit cards|progress tracker|stepper|share pill|liquid create/i },
  ],
  "Data & charts": [
    { label: "Charts", match: /composed chart|market chart|price chart|stacked bars|race bars|pillars|radar|heart rate|expenses|odds/i },
    { label: "Flows", match: /blast radius|hub diagram|income flow|money flow|route covered|roadmap/i },
    { label: "Globes & time", match: /globe|line sphere|world clock/i },
    { label: "Tables", match: /data grid|sparkline table|comparison matrix/i },
  ],
  "Media & players": [
    { label: "Players", match: /cover player|goo record|listen|music island|step player|vinyl player|piano/i },
    { label: "Images & stories", match: /album shelf|aspect|image compare|image gen|image shimmer|image trail|stories/i },
    { label: "Voice & editing", match: /huddle|voice chat|voice note|scrubber|wave trim|wake slider/i },
  ],
  "Text & effects": [
    { label: "Reveals", match: /ascii wake|code reveal|falling text|flap board|foggy word|heat word|shimmer text|text blur|text fade|text rise/i },
    { label: "Physics", match: /dot swarm|gravity tags|magnetic|metaballs|particles|smudge/i },
    { label: "Cursor & ambient", match: /eye tracker|selection actions|glass bubble|page ripple/i },
  ],
  "Cards & surfaces": [
    { label: "Cards", match: /avatar group|billing card|card fan|card stack|card swap|dot cards|profile card|tilt/i },
    { label: "Surfaces", match: /access request|action node|connect sources|image accordion|spec inspector|progressive blur|skeleton morph|private balance|price flow|grip note/i },
    { label: "Paper & depth", match: /edge light|folder|folding bill|genie|light|page peel|standing calendar|ticket/i },
  ],
  "iOS & Liquid Glass": [
    { label: "Glass", match: /glass/i },
    { label: "Sheets & menus", match: /action sheet|alert dialog|bottom sheet|context menu|notification stack|page stack|swipe actions/i },
    { label: "Controls", match: /control center|ios picker|ios stepper|volume hud|large title/i },
    { label: "Motion", match: /app jiggle|fluid hover|rubber list|spring detent/i },
  ],
  "Steppers & morphing": [
    { label: "Morph", match: /morph/i },
    { label: "Steppers", match: /stepper|invoice steps|timeline/i },
  ],
  // App components follow the job, and `order` is the sequence inside that job.
  // A wide card plus the next card share a row, so the neighbor is the related tool.
  "App components": [
    { label: "Navigation", match: /sidebar|tab shell|command menu|segmented/i, order: [/app sidebar/i, /command menu/i, /sidebar layouts/i, /segmented/i, /tab shell/i] },
    { label: "Tasks", match: /task table|todo list|task checklist|triage inbox|work timer/i, order: [/task table/i, /todo list/i, /task checklist/i, /triage/i, /work timer/i] },
    { label: "Boards", match: /kanban|sales flow|workflow strip|swipe row/i, order: [/kanban/i, /workflow strip/i, /sales flow/i, /swipe row/i] },
    { label: "Schedule", match: /date|calendar|agenda|week planner/i, order: [/month calendar/i, /date range/i, /week planner/i, /date picker/i, /day agenda/i] },
    { label: "People", match: /assignee|entity|customer categor|online strip|workload|avatar/i, order: [/assignee/i, /entity/i, /customer categor/i, /workload/i, /online strip/i, /avatar/i] },
    { label: "Messages", match: /chat|voice message|notification|announcement/i, order: [/chat thread/i, /chat poll/i, /chat gallery/i, /voice message/i, /notification bell/i, /notification dropdown/i, /announcement/i] },
    { label: "Tables", match: /data table|expand table|expandable invoices|line items/i, order: [/data table/i, /expand/i, /line items/i] },
    { label: "Money", match: /invoice paper|cheque|payment|aging|document total|receivables|profit table/i, order: [/invoice paper/i, /document total/i, /payment/i, /receivables/i, /aging/i, /cheque board/i, /cheque timeline/i, /profit/i] },
    { label: "Stock", match: /count sheet|stock level|warehouse stock|reorder planner/i, order: [/count sheet/i, /stock level/i, /warehouse/i, /reorder/i] },
    { label: "Metrics", match: /heatmap|area chart|pipeline|leaderboard|stat card|status badge/i, order: [/stat card/i, /status badge/i, /area chart/i, /pipeline/i, /leaderboard/i, /heatmap/i] },
    { label: "Controls", match: /theme picker|number input|form dialog|shortcut recorder/i, order: [/number input/i, /form dialog/i, /shortcut recorder/i, /theme picker/i] },
  ],
  "Whiteboard & diagrams": [
    { label: "Sketching", match: /drawing pad|vector pen|bezier editor|image annotator/i },
    { label: "Diagrams", match: /flowchart|diagram nodes|mind map|org chart|node editor|whiteboard/i },
  ],
  "App screens": [
    { label: "Dashboards", match: /analytics|sales dashboard|warehouse ops|support desk/i },
    { label: "Settings", match: /settings|profile/i },
    { label: "Auth", match: /sign in|sign up|reset password|verify code/i },
    { label: "Onboarding", match: /onboarding|welcome tour|paywall/i },
    { label: "System", match: /command search|empty states|error pages|notifications centre/i },
  ],
  "AI interfaces": [
    { label: "Chat", match: /agent ask|agent avatar|agent screen|chat panel|prompt bar|streaming text|tool chips|selection actions|code block/i },
    { label: "Agents & tasks", match: /automation sentence|task plan|task rows|thinking trace|loading state/i },
    { label: "Cards", match: /approval card|expired approval|context cards|insight cards|recommendation card|credential setup/i },
    { label: "Tables & data", match: /diff table|filter table|records table|finetune inspector/i },
    { label: "Navigation", match: /sidebar nav|command search|flowchart canvas|model switcher/i },
  ],
};

function chunksFor(category: string, items: DemoModule[]) {
  const rules = WITHIN[category as Category];
  if (!rules) return [{ label: null as string | null, items }];
  const hayOf = (item: DemoModule) => `${item.meta.title} ${item.meta.slug.replace(/-/g, " ")}`;
  const buckets = rules.map((rule) => ({ label: rule.label, order: rule.order, items: [] as DemoModule[] }));
  const rest: DemoModule[] = [];
  for (const item of items) {
    const index = rules.findIndex((rule) => rule.match.test(hayOf(item)));
    if (index === -1) rest.push(item);
    else buckets[index]!.items.push(item);
  }
  const rank = (order: RegExp[] | undefined, item: DemoModule) => {
    if (!order) return 0;
    const index = order.findIndex((rule) => rule.test(hayOf(item)));
    return index === -1 ? order.length : index;
  };
  for (const bucket of buckets) {
    bucket.items.sort((a, b) => rank(bucket.order, a) - rank(bucket.order, b) || a.meta.title.localeCompare(b.meta.title));
  }
  const chunks = buckets.filter((bucket) => bucket.items.length > 0).map(({ label, items: bucketItems }) => ({ label, items: bucketItems }));
  if (rest.length) chunks.push({ label: "More", items: rest });
  return chunks;
}

// The order a person meets the blocks: category, then job, then the sequence inside that job.
const READING = CATEGORIES.flatMap((category) =>
  chunksFor(category, DEMOS.filter((m) => m.meta.category === category)).flatMap((chunk) => chunk.items),
);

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

type ColorTheme = "minimalist" | "neutral";
const COLOR_THEME_LABEL: Record<ColorTheme, string> = { minimalist: "Minimalist", neutral: "Neutral" };

export function App() {
  const slug = useHash();
  const [dark, setDark] = useState(() => document.documentElement.classList.contains("dark"));
  const [rtl, setRtl] = useState(() => document.documentElement.dir === "rtl");
  const [colorTheme, setColorTheme] = useState<ColorTheme>(() => document.documentElement.dataset.theme === "neutral" ? "neutral" : "minimalist");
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
  const current = DEMOS.find((m) => m.meta.slug === slug);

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
      {slug === "sounds" ? <SoundsPage /> : slug === "notes" ? <NotesPage /> : current ? <Detail key={current.meta.slug} mod={current} /> : <Home />}
      <PageTools slug={slug} />
    </div>
  );
}

function earlierBlock(slug: string) {
  const index = READING.findIndex((m) => m.meta.slug === slug);
  return index > 0 ? READING[index - 1].meta : null;
}

function PageTools({ slug }: { slug: string }) {
  const [showTop, setShowTop] = useState(false);
  const earlier = earlierBlock(slug);
  useEffect(() => {
    const update = () => {
      const next = window.scrollY > 480;
      setShowTop((current) => (current === next ? current : next));
    };
    update();
    window.addEventListener("scroll", update, { passive: true });
    return () => window.removeEventListener("scroll", update);
  }, [slug]);
  const showBack = slug !== "";
  if (!showBack && !showTop) return null;
  const goTop = () => {
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    window.scrollTo({ top: 0, behavior: reduce ? "auto" : "smooth" });
  };
  return (
    <div className="fixed bottom-4 end-4 z-40 flex items-center gap-2">
      {showBack && (
        <button
          type="button"
          aria-label={earlier ? `Back to ${earlier.title}` : "Back to all blocks"}
          onClick={() => { location.hash = earlier ? `#/${earlier.slug}` : "#/"; }}
          className="flex h-10 items-center gap-1.5 rounded-full border bg-card px-3 text-sm font-medium shadow-raised hover:bg-muted focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50"
        >
          <ArrowLeft className="size-4 rtl:rotate-180" />
          Back
        </button>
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
            <span className="hidden text-[11px] leading-4 text-muted-foreground sm:block">{DEMOS.length} blocks</span>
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

type Scope = "all" | "saved" | "noted";

/** One option in a filter group. The shared pill morphs to whichever option is pressed. */
function FilterPill({ active, layoutId, onClick, children }: { active: boolean; layoutId: string; onClick: () => void; children: ReactNode }) {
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
      {active && <motion.span layoutId={layoutId} className="absolute inset-0 rounded-full bg-foreground shadow-card" style={{ borderRadius: 999 }} transition={{ type: "spring", stiffness: 480, damping: 36 }} />}
      <span className="relative z-10 flex items-center gap-1">{children}</span>
    </button>
  );
}


const CATEGORY_TABS: (string | null)[] = [null, ...CATEGORIES];

function neighborCategory(current: string | null, dir: -1 | 1) {
  const index = Math.max(0, CATEGORY_TABS.indexOf(current));
  const next = index + dir;
  if (next < 0 || next >= CATEGORY_TABS.length) return current;
  return CATEGORY_TABS[next] ?? null;
}

function useNarrow() {
  const [narrow, setNarrow] = useState(() => window.matchMedia("(max-width: 767px)").matches);
  useEffect(() => {
    const mq = window.matchMedia("(max-width: 767px)");
    const on = () => setNarrow(mq.matches);
    mq.addEventListener("change", on);
    return () => mq.removeEventListener("change", on);
  }, []);
  return narrow;
}

/** One row of categories stuck under the header. Drag the row to see the rest; a sideways swipe on the page moves the selection. */
function PhoneCategoryBar({ cat, onChange }: { cat: string | null; onChange: (next: string | null) => void }) {
  const scroller = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = scroller.current?.querySelector<HTMLElement>("[aria-selected=true]");
    if (!el) return;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    el.scrollIntoView({ inline: "center", block: "nearest", behavior: reduce ? "auto" : "smooth" });
  }, [cat]);
  const onKeyDown = (e: ReactKeyboardEvent) => {
    const rtl = document.documentElement.dir === "rtl";
    const keyDir = e.key === "ArrowRight" ? 1 : e.key === "ArrowLeft" ? -1 : 0;
    if (e.key === "Home") {
      e.preventDefault();
      onChange(null);
      return;
    }
    if (e.key === "End") {
      e.preventDefault();
      onChange(CATEGORIES[CATEGORIES.length - 1] ?? null);
      return;
    }
    if (!keyDir) return;
    e.preventDefault();
    onChange(neighborCategory(cat, rtl ? -keyDir as -1 | 1 : keyDir as -1 | 1));
  };
  return (
    <div className="sticky top-[calc(6rem+1px)] z-30 -mx-4 mb-6 border-b bg-background/85 backdrop-blur-xl md:hidden">
      <div
        ref={scroller}
        role="tablist"
        aria-label="Category"
        onKeyDown={onKeyDown}
        className="flex touch-pan-x gap-1 overflow-x-auto px-3 py-2 [scrollbar-width:none] [mask-image:linear-gradient(to_right,transparent,black_16px,black_calc(100%-32px),transparent)] rtl:[mask-image:linear-gradient(to_left,transparent,black_16px,black_calc(100%-32px),transparent)] [&::-webkit-scrollbar]:hidden"
      >
        {CATEGORY_TABS.map((name) => {
          const selected = cat === name;
          const label = name ?? "Any";
          return (
            <button
              key={label}
              type="button"
              role="tab"
              aria-selected={selected}
              tabIndex={selected ? 0 : -1}
              onClick={() => onChange(name)}
              className={cn("relative h-9 shrink-0 rounded-full px-3 text-sm font-medium focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50", selected ? "text-background" : "text-muted-foreground")}
            >
              {selected && <motion.span layoutId="phone-cat-tab" className="absolute inset-0 rounded-full bg-foreground shadow-card" style={{ borderRadius: 999 }} transition={{ type: "spring", stiffness: 480, damping: 36 }} />}
              <span className="relative">{label}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}

function Home() {
  const [q, setQ] = useState("");
  const [scope, setScope] = useState<Scope>("all");
  const [cat, setCat] = useState<string | null>(null);
  const saved = useSaved();
  const notes = useNotes();
  const list = useMemo(() => {
    const needle = q.trim().toLowerCase();
    return DEMOS.filter((m) => {
      const s = m.meta.slug;
      const inScope = scope === "all" || (scope === "saved" ? saved.includes(s) : Boolean(notes[s]));
      const inCat = cat === null || m.meta.category === cat;
      return inScope && inCat && (!needle || `${m.meta.title} ${m.meta.description} ${m.meta.interaction} ${notes[s]?.text ?? ""}`.toLowerCase().includes(needle));
    });
  }, [q, scope, cat, saved, notes]);
  const groups = useMemo(() => {
    const byCategory = new Map<string, DemoModule[]>();
    for (const m of list) {
      const group = byCategory.get(m.meta.category);
      if (group) group.push(m);
      else byCategory.set(m.meta.category, [m]);
    }
    return [...byCategory.entries()].sort(([a], [b]) => categoryRank(a) - categoryRank(b));
  }, [list]);
  const noteCount = Object.keys(notes).length;
  const narrow = useNarrow();
  const mainRef = useRef<HTMLElement>(null);
  const skipCatScroll = useRef(true);
  useEffect(() => {
    if (skipCatScroll.current) {
      skipCatScroll.current = false;
      return;
    }
    if (!narrow) return;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    window.scrollTo({ top: 0, behavior: reduce ? "auto" : "smooth" });
  }, [cat, narrow]);
  const swipe = useRef<{ x: number; y: number; horizontal: boolean | null } | null>(null);
  useEffect(() => {
    const root = mainRef.current;
    if (!root || !narrow) return;
    const down = (e: PointerEvent) => {
      if (e.button !== 0) return;
      const target = e.target as HTMLElement | null;
      if (target?.closest("input, textarea, button, a, [role=tablist], [role=slider], [data-card-stage]")) return;
      swipe.current = { x: e.clientX, y: e.clientY, horizontal: null };
    };
    const move = (e: PointerEvent) => {
      const g = swipe.current;
      if (!g || g.horizontal !== null) return;
      const dx = e.clientX - g.x;
      const dy = e.clientY - g.y;
      if (Math.hypot(dx, dy) < 12) return;
      g.horizontal = Math.abs(dx) > Math.abs(dy);
    };
    const up = (e: PointerEvent) => {
      const g = swipe.current;
      swipe.current = null;
      if (!g?.horizontal) return;
      const dx = e.clientX - g.x;
      if (Math.abs(dx) < 64) return;
      const rtl = document.documentElement.dir === "rtl";
      const towardNext = rtl ? dx > 0 : dx < 0;
      setCat((current) => neighborCategory(current, towardNext ? 1 : -1));
    };
    root.addEventListener("pointerdown", down);
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", up);
    return () => {
      root.removeEventListener("pointerdown", down);
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", up);
    };
  }, [narrow]);
  return (
    <main ref={mainRef} className="mx-auto max-w-7xl px-4 py-6 md:py-8">
      <section className="mb-6 max-w-2xl md:mb-8">
        <h1 className="text-3xl font-semibold tracking-tight sm:text-4xl">Interfaces that feel alive.</h1>
        <p className="mt-2 text-muted-foreground">Copy-paste React components with motion. One file each, Tailwind v4 tokens, keyboard and screen-reader friendly, reduced-motion aware, and they work right-to-left.</p>
      </section>
      <PhoneCategoryBar cat={cat} onChange={setCat} />
      <div className="mb-6 flex flex-col gap-3">
        <div className="flex items-center gap-3">
          <label className="flex h-10 min-w-0 flex-1 items-center gap-2 rounded-xl border bg-card px-3 shadow-card sm:max-w-xs">
            <Search className="size-4 shrink-0 text-muted-foreground" />
            <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search blocks and notes" className="h-full min-w-0 flex-1 bg-transparent text-sm outline-none" />
          </label>
          <span className="ms-auto shrink-0 text-xs text-muted-foreground tabular-nums">{list.length} shown</span>
        </div>
        <LayoutGroup id="gallery-filters">
          <div className="flex flex-col gap-3 rounded-2xl border bg-card p-3 shadow-card">
            <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
              <span id="filter-show" className="w-20 shrink-0 text-xs font-medium text-muted-foreground">Show</span>
              <div role="group" aria-labelledby="filter-show" className="inline-flex items-center gap-0.5 rounded-full bg-muted/70 p-1">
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
            <div className="hidden flex-wrap items-start gap-x-3 gap-y-2 md:flex">
              <span id="filter-category" className="w-20 shrink-0 pt-1.5 text-xs font-medium text-muted-foreground">Category</span>
              <div role="group" aria-labelledby="filter-category" className="flex min-w-0 flex-1 flex-wrap gap-1">
                <FilterPill active={cat === null} layoutId="category-pill" onClick={() => setCat(null)}>Any</FilterPill>
                {CATEGORIES.map((name) => (
                  <FilterPill key={name} active={cat === name} layoutId="category-pill" onClick={() => setCat((current) => (current === name ? null : name))}>
                    {name}
                  </FilterPill>
                ))}
              </div>
            </div>
          </div>
        </LayoutGroup>
      </div>
      {groups.length ? (
        <div className="flex flex-col gap-10">
          {groups.map(([category, items]) => {
            const headingId = `category-${category.replace(/[^a-z0-9]+/gi, "-").toLowerCase()}`;
            return (
              <section key={category} aria-labelledby={headingId}>
                <div className="sticky top-[calc(6rem+1px+3.3125rem)] z-20 -mx-4 mb-4 flex items-baseline justify-between gap-3 border-b bg-background/90 px-4 py-2.5 backdrop-blur-md md:top-16">
                  <h2 id={headingId} className="text-base font-semibold tracking-tight md:text-lg">{category}</h2>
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
                        {chunk.items.map((m) => <Card key={m.meta.slug} mod={m} />)}
                      </div>
                    </div>
                  ))}
                </div>
              </section>
            );
          })}
        </div>
      ) : (
        <p className="rounded-2xl border border-dashed p-8 text-center text-sm text-muted-foreground">No blocks match your filters yet.</p>
      )}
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
  const index = READING.indexOf(mod);
  const prev = READING[(index - 1 + READING.length) % READING.length].meta;
  const next = READING[(index + 1) % READING.length].meta;
  return (
    <main className="mx-auto max-w-7xl px-4 pt-6 pb-24">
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
      <nav className="relative z-50 mt-6 flex justify-between gap-4 text-sm">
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
