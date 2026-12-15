// AI command search: a search field that opens a popover of grouped results.
// Typing filters live (every word must match, in any order), matched letters
// are highlighted, groups with no hits disappear and an empty state explains
// itself. Combobox semantics: focus stays in the input, Up/Down move the active
// row (wrapping, scrolled into view), Enter runs it, Escape closes. The
// active row has a highlight that glides between rows (shared layoutId).

import { Fragment, useEffect, useId, useMemo, useRef, useState } from "react";
import { AnimatePresence, LayoutGroup, motion } from "motion/react";
import { Bot, CornerDownLeft, FileText, Search, SearchX, Settings, Sparkles, Users, Zap } from "lucide-react";

import { cn } from "@/lib/cn";
import { playSound } from "@/lib/sound";

export type CommandItem = { id: string; label: string; hint?: string; group: string; icon?: "bot" | "file" | "people" | "zap" | "settings" | "spark" };

export const SAMPLE_COMMANDS: CommandItem[] = [
  { id: "c1", group: "Agents", label: "Ask the research agent", hint: "Agent", icon: "bot" },
  { id: "c2", group: "Agents", label: "Pause all running agents", hint: "Action", icon: "zap" },
  { id: "c3", group: "Agents", label: "Create agent from template", hint: "Action", icon: "spark" },
  { id: "c4", group: "Documents", label: "Q3 board update", hint: "Doc", icon: "file" },
  { id: "c5", group: "Documents", label: "Onboarding checklist", hint: "Doc", icon: "file" },
  { id: "c6", group: "Documents", label: "Pricing experiments log", hint: "Doc", icon: "file" },
  { id: "c7", group: "People", label: "Maya Okafor", hint: "Product", icon: "people" },
  { id: "c8", group: "People", label: "Leo Brandt", hint: "Engineering", icon: "people" },
  { id: "c9", group: "Settings", label: "Workspace permissions", hint: "Settings", icon: "settings" },
  { id: "c10", group: "Settings", label: "Connect a new integration", hint: "Settings", icon: "settings" },
];

const ICONS = { bot: Bot, file: FileText, people: Users, zap: Zap, settings: Settings, spark: Sparkles };

function Highlight({ text, words }: { text: string; words: string[] }) {
  if (!words.length) return <>{text}</>;
  const re = new RegExp(`(${words.map((w) => w.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")).join("|")})`, "ig");
  return (
    <>
      {text.split(re).map((part, i) =>
        i % 2 ? <mark key={i} className="rounded-[3px] bg-primary/15 px-px text-foreground">{part}</mark> : <Fragment key={i}>{part}</Fragment>,
      )}
    </>
  );
}

export type AiCommandSearchProps = {
  items?: CommandItem[];
  placeholder?: string;
  defaultOpen?: boolean;
  /** Called when a result is chosen. */
  onSelect?: (item: CommandItem) => void;
  corner?: number;
  sound?: boolean;
  className?: string;
};

export function AiCommandSearch({ items = SAMPLE_COMMANDS, placeholder = "Search agents, docs, people…", defaultOpen = false, onSelect, corner = 16, sound = true, className }: AiCommandSearchProps) {
  const [open, setOpen] = useState(defaultOpen);
  const [q, setQ] = useState("");
  const [active, setActive] = useState(0);
  const [picked, setPicked] = useState<string | null>(null);
  const root = useRef<HTMLDivElement>(null);
  const list = useRef<HTMLUListElement>(null);
  const uid = useId();
  const play = (n: Parameters<typeof playSound>[0]) => sound && playSound(n);

  const words = useMemo(() => q.toLowerCase().split(/\s+/).filter(Boolean), [q]);
  const results = useMemo(() => items.filter((it) => words.every((w) => `${it.label} ${it.group}`.toLowerCase().includes(w))), [items, words]);
  const groups = useMemo(() => {
    const m = new Map<string, CommandItem[]>();
    results.forEach((r) => m.set(r.group, [...(m.get(r.group) ?? []), r]));
    return [...m.entries()];
  }, [results]);
  const flat = groups.flatMap(([, g]) => g);
  const idx = Math.min(active, Math.max(0, flat.length - 1));

  useEffect(() => {
    if (!open) return;
    const away = (e: PointerEvent) => !root.current?.contains(e.target as Node) && setOpen(false);
    document.addEventListener("pointerdown", away);
    return () => document.removeEventListener("pointerdown", away);
  }, [open]);
  useEffect(() => {
    list.current?.querySelector(`[data-idx="${idx}"]`)?.scrollIntoView({ block: "nearest" });
  }, [idx, open]);

  const choose = (it: CommandItem) => {
    play("select");
    setPicked(it.label);
    onSelect?.(it);
    setOpen(false);
    setQ("");
  };
  const onKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      e.preventDefault();
      if (!flat.length) return;
      play("tick");
      setActive((idx + (e.key === "ArrowDown" ? 1 : -1) + flat.length) % flat.length);
    } else if (e.key === "Enter" && flat[idx]) {
      e.preventDefault();
      choose(flat[idx]);
    } else if (e.key === "Escape") {
      setOpen(false);
      play("close");
    }
  };

  let n = -1;
  return (
    <div ref={root} className={cn("relative w-full max-w-sm", className)}>
      <div
        style={{ borderRadius: corner }}
        className="flex h-11 items-center gap-2 border bg-card px-3 shadow-card transition-shadow focus-within:ring-[3px] focus-within:ring-ring/50"
      >
        <Search aria-hidden className="size-4 shrink-0 text-muted-foreground" />
        <input
          role="combobox"
          aria-expanded={open}
          aria-controls={`${uid}-list`}
          aria-activedescendant={open && flat[idx] ? `${uid}-${flat[idx].id}` : undefined}
          aria-autocomplete="list"
          aria-label="Search"
          value={q}
          placeholder={picked ? `Opened: ${picked}` : placeholder}
          onFocus={() => {
            if (!open) play("open");
            setOpen(true);
          }}
          onChange={(e) => {
            setQ(e.target.value);
            setActive(0);
            setOpen(true);
            play("type");
          }}
          onKeyDown={onKeyDown}
          className="min-w-0 flex-1 bg-transparent text-sm outline-none placeholder:text-muted-foreground"
        />
        <kbd className="hidden rounded-md border bg-muted px-1.5 py-0.5 text-[10px] font-medium text-muted-foreground sm:block">Esc</kbd>
      </div>
      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ opacity: 0, y: -6, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -4, scale: 0.98 }}
            transition={{ type: "spring", stiffness: 520, damping: 34 }}
            style={{ borderRadius: corner, transformOrigin: "top" }}
            className="absolute inset-x-0 top-full z-30 mt-2 overflow-hidden border bg-popover shadow-raised"
          >
            <LayoutGroup id={uid}>
              <ul ref={list} id={`${uid}-list`} role="listbox" aria-label="Results" className="max-h-64 overflow-y-auto p-1.5">
                {groups.map(([name, g]) => (
                  <li key={name} role="presentation">
                    <div className="px-2.5 pb-1 pt-2 text-[11px] font-medium uppercase tracking-wide text-muted-foreground">{name}</div>
                    <ul role="group" aria-label={name}>
                      {g.map((it) => {
                        n++;
                        const i = n;
                        const on = i === idx;
                        const Icon = ICONS[it.icon ?? "file"];
                        return (
                          <li
                            key={it.id}
                            id={`${uid}-${it.id}`}
                            role="option"
                            aria-selected={on}
                            data-idx={i}
                            onPointerMove={() => i !== idx && setActive(i)}
                            onPointerDown={(e) => e.preventDefault()}
                            onClick={() => choose(it)}
                            className="relative flex min-h-10 cursor-pointer items-center gap-2.5 rounded-xl px-2.5 text-sm"
                          >
                            {on && <motion.span layoutId="cmd-active" transition={{ type: "spring", stiffness: 600, damping: 40 }} className="absolute inset-0 rounded-xl bg-accent" />}
                            <Icon aria-hidden className="relative size-4 shrink-0 text-muted-foreground" />
                            <span className="relative min-w-0 flex-1 truncate"><Highlight text={it.label} words={words} /></span>
                            {on ? <CornerDownLeft aria-hidden className="relative size-3.5 text-muted-foreground rtl:-scale-x-100" /> : it.hint && <span className="relative text-xs text-muted-foreground">{it.hint}</span>}
                          </li>
                        );
                      })}
                    </ul>
                  </li>
                ))}
              </ul>
            </LayoutGroup>
            {flat.length === 0 && (
              <div className="flex flex-col items-center gap-1.5 px-4 py-8 text-center">
                <SearchX aria-hidden className="size-5 text-muted-foreground" />
                <p className="text-sm font-medium">No results for “{q}”</p>
                <p className="text-xs text-muted-foreground">Try a person, a document or an agent name.</p>
              </div>
            )}
            <div className="flex items-center justify-between border-t px-3 py-1.5 text-[11px] text-muted-foreground">
              <span>↑↓ to move</span>
              <span className="tabular-nums">{flat.length} results</span>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
