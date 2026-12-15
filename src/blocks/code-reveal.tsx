// Code reveal: a code card whose contents sit scrambled until you hover it.
// Then the snippet decodes line by line, each character flickering through
// random glyphs before it settles, and scrambles back when the pointer
// leaves. Focusing the card (it is a focusable region) reveals it too.
// Screen readers always get the real code from a visually hidden <pre>; the
// animated copy is aria-hidden. The code stays dir="ltr" in RTL pages. With
// reduced motion the code swaps in at once.

import { useLayoutEffect, useMemo, useRef, useState } from "react";
import { useReducedMotion } from "motion/react";
import { Eye, EyeOff, FileCode } from "lucide-react";

import { cn } from "@/lib/cn";

export type CodeRevealCharset = "symbols" | "binary" | "blocks";

export type CodeRevealProps = {
  code?: string;
  filename?: string;
  /** Time to decode the whole snippet, in ms. */
  duration?: number;
  /** Glyphs used while scrambled. */
  charset?: CodeRevealCharset;
  /** How long each character flickers before it settles, 0–100. */
  flicker?: number;
  className?: string;
};

const DEFAULT_CODE = `const key = await vault.unseal({
  project: "atlas",
  scope: ["deploy", "read:logs"],
  ttl: 60 * 15,
});
// rotates every 15 minutes
export default key;`;

const CHARSETS: Record<CodeRevealCharset, string> = {
  symbols: "!<>-_\\/[]{}=+*^?#%&$@~",
  binary: "01",
  blocks: "░▒▓█▚▞",
};

type Kind = "kw" | "str" | "com" | "num" | "fn" | "plain";
type Token = { text: string; kind: Kind; start: number };

const KEYWORDS = /^(const|let|var|await|async|return|export|default|import|from|function|if|else|new|true|false|null)$/;

/** A deliberately small highlighter: enough colour for a demo, no dependencies. */
function tokenize(line: string): Token[] {
  const out: Token[] = [];
  const re = /(\/\/.*$)|("[^"]*"|'[^']*'|`[^`]*`)|(\b\d+(?:\.\d+)?\b)|([A-Za-z_$][\w$]*)(?=\s*\()|([A-Za-z_$][\w$]*)|(\s+)|(.)/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(line))) {
    const text = m[0];
    const kind: Kind = m[1] ? "com" : m[2] ? "str" : m[3] ? "num" : m[4] ? "fn" : m[5] && KEYWORDS.test(text) ? "kw" : "plain";
    const prev = out[out.length - 1];
    if (prev && prev.kind === kind && kind === "plain") prev.text += text;
    else out.push({ text, kind, start: m.index });
  }
  return out;
}

const KIND_CLASS: Record<Kind, string> = {
  kw: "text-chart-4",
  str: "text-success",
  com: "text-muted-foreground italic",
  num: "text-chart-3",
  fn: "text-primary",
  plain: "text-foreground",
};

export function CodeReveal({ code = DEFAULT_CODE, filename = "vault.ts", duration = 1100, charset = "symbols", flicker = 50, className }: CodeRevealProps) {
  const lines = useMemo(() => code.split("\n").map(tokenize), [code]);
  const spans = useRef<(HTMLSpanElement | null)[][]>([]);
  const [open, setOpen] = useState(false);
  const progress = useRef(0);
  const reduce = useReducedMotion();

  // Layout effect, so the real code never flashes before the first scramble.
  useLayoutEffect(() => {
    const glyphs = CHARSETS[charset];
    const total = lines.reduce((n, l) => n + l.reduce((m, t) => m + t.text.length, 0), 0) || 1;
    const window_ = 0.04 + (flicker / 100) * 0.22; // share of the timeline a character flickers
    const seeded = (i: number) => glyphs[Math.floor(((Math.sin(i * 12.9898) * 43758.5453) % 1 + 1) % 1 * glyphs.length)];
    const random = () => glyphs[Math.floor(Math.random() * glyphs.length)];

    // Paint every token for progress p (0 hidden, 1 revealed).
    const paint = (p: number, live: boolean) => {
      let order = 0;
      lines.forEach((tokens, row) => {
        tokens.forEach((t, ti) => {
          const el = spans.current[row]?.[ti];
          if (!el) return;
          let s = "";
          for (let c = 0; c < t.text.length; c++, order++) {
            const ch = t.text[c];
            if (ch === " ") {
              s += " ";
              continue;
            }
            // Earlier lines (and earlier characters) settle first.
            const at = (order / total) * (1 - window_);
            if (p >= at + window_) s += ch;
            else if (p > at && live) s += random();
            else s += seeded(order + row * 7);
          }
          el.textContent = s;
        });
      });
    };

    const target = open ? 1 : 0;
    if (reduce) {
      progress.current = target;
      paint(target, false);
      return;
    }
    let raf = 0;
    let last = performance.now();
    const tick = (now: number) => {
      const dt = now - last;
      last = now;
      const dir = Math.sign(target - progress.current);
      // Hiding runs a little faster than revealing.
      progress.current = Math.max(0, Math.min(1, progress.current + (dir * dt) / (open ? duration : duration * 0.6)));
      const done = progress.current === target;
      paint(progress.current, !done);
      if (!done) raf = requestAnimationFrame(tick);
    };
    paint(progress.current, false);
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [open, lines, charset, flicker, duration, reduce]);

  return (
    <div
      tabIndex={0}
      role="group"
      aria-label={`${filename}, code sample`}
      onPointerEnter={() => setOpen(true)}
      onPointerLeave={() => setOpen(false)}
      onFocus={() => setOpen(true)}
      onBlur={() => setOpen(false)}
      className={cn("w-full overflow-hidden rounded-2xl border bg-card shadow-card outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50", className)}
    >
      <div className="flex items-center gap-2 border-b bg-muted/50 px-4 py-2.5 text-xs text-muted-foreground">
        <FileCode className="size-3.5" />
        <span className="font-medium text-foreground">{filename}</span>
        <span className="ms-auto flex items-center gap-1">
          {open ? <Eye className="size-3.5" /> : <EyeOff className="size-3.5" />}
          {open ? "Revealed" : "Hover to reveal"}
        </span>
      </div>
      <pre className="sr-only">{code}</pre>
      <pre aria-hidden dir="ltr" className="overflow-x-auto px-4 py-3 text-start font-mono text-[12.5px] leading-relaxed">
        {lines.map((tokens, row) => (
          <div key={row} className="min-h-[1lh] whitespace-pre">
            {tokens.map((t, ti) => (
              <span
                key={ti}
                ref={(el) => {
                  (spans.current[row] ??= [])[ti] = el;
                }}
                className={KIND_CLASS[t.kind]}
              >
                {t.text}
              </span>
            ))}
          </div>
        ))}
      </pre>
    </div>
  );
}
