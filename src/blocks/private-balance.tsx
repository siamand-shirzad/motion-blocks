// Private balance: a balance card that keeps the figures hidden until you
// ask. Press the eye and each digit scrambles through random numbers before
// locking in, left to right, like a safe dial finding its combination;
// press again (or wait for the auto-hide ring to run out) and the figures
// fold back into dots or blur. The eye is a toggle button with
// aria-pressed; hidden amounts are announced as "hidden", never read out.
// Amounts stay left-to-right digits in RTL; the card follows the page.
// With reduced motion the figures appear at once and the ring is still.

import { useEffect, useRef, useState } from "react";
import { motion, useReducedMotion } from "motion/react";
import { Eye, EyeOff } from "lucide-react";

import { cn } from "@/lib/cn";

export type PrivateAccount = { name: string; last4: string; amount: number };

export type PrivateBalanceProps = {
  balance?: number;
  accounts?: PrivateAccount[];
  currency?: string;
  /** Hide again after this many seconds; 0 keeps it shown. */
  autoHide?: number;
  /** How long the scramble runs, ms. */
  scramble?: number;
  /** How hidden figures look. */
  mask?: "dots" | "blur";
  className?: string;
};

const DEFAULT_ACCOUNTS: PrivateAccount[] = [
  { name: "Everyday", last4: "4821", amount: 12480.22 },
  { name: "Savings", last4: "0937", amount: 26113.4 },
];

const fmt = (n: number, currency: string) => `${currency}${n.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

/** Text that scrambles into place when `shown` turns on. */
function Secret({ text, shown, scramble, mask, className }: { text: string; shown: boolean; scramble: number; mask: "dots" | "blur"; className?: string }) {
  const reduce = useReducedMotion();
  const [display, setDisplay] = useState(text);
  useEffect(() => {
    if (!shown || reduce || scramble <= 0) {
      setDisplay(text);
      return;
    }
    const start = performance.now();
    const digits = [...text].map((c, i) => ({ c, i })).filter(({ c }) => /\d/.test(c));
    const timer = window.setInterval(() => {
      const t = performance.now() - start;
      let done = true;
      const chars = [...text];
      digits.forEach(({ i }, k) => {
        // Each digit locks a little after the one before it.
        const lockAt = (scramble * (k + 1)) / digits.length;
        if (t < lockAt) {
          chars[i] = String(Math.floor(Math.random() * 10));
          done = false;
        }
      });
      setDisplay(chars.join(""));
      if (done) window.clearInterval(timer);
    }, 45);
    return () => window.clearInterval(timer);
  }, [shown, text, scramble, reduce]);

  const hidden = mask === "dots" ? text.replace(/\d/g, "•") : text;
  return (
    <span dir="ltr" className={cn("relative inline-block tabular-nums", className)}>
      <span aria-hidden className={cn("transition-[filter,opacity] duration-300", !shown && mask === "blur" && "opacity-70 blur-md select-none")}>
        {shown ? display : hidden}
      </span>
      <span className="sr-only">{shown ? text : "hidden"}</span>
    </span>
  );
}

export function PrivateBalance({ balance = 38593.62, accounts = DEFAULT_ACCOUNTS, currency = "$", autoHide = 6, scramble = 700, mask = "dots", className }: PrivateBalanceProps) {
  const [shown, setShown] = useState(false);
  const [round, setRound] = useState(0); // restarts the auto-hide ring
  const reduce = useReducedMotion();
  const timer = useRef(0);

  useEffect(() => {
    window.clearTimeout(timer.current);
    if (shown && autoHide > 0) timer.current = window.setTimeout(() => setShown(false), autoHide * 1000);
    return () => window.clearTimeout(timer.current);
  }, [shown, autoHide, round]);

  const toggle = () => {
    setShown((s) => !s);
    setRound((r) => r + 1);
  };
  const C = 2 * Math.PI * 18;

  return (
    <div className={cn("w-80 max-w-full rounded-2xl border bg-card p-4 shadow-card", className)}>
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-xs text-muted-foreground">Total balance</p>
          <Secret text={fmt(balance, currency)} shown={shown} scramble={scramble} mask={mask} className="mt-1 text-3xl font-semibold tracking-tight" />
        </div>
        <motion.button
          type="button"
          aria-pressed={shown}
          aria-label={shown ? "Hide balances" : "Show balances"}
          onClick={toggle}
          whileTap={{ scale: 0.88 }}
          transition={{ type: "spring", stiffness: 600, damping: 24 }}
          className="relative flex size-11 shrink-0 items-center justify-center rounded-full bg-muted text-foreground outline-none hover:bg-accent focus-visible:ring-[3px] focus-visible:ring-ring/50"
        >
          <svg viewBox="0 0 44 44" className="absolute inset-0 size-full -rotate-90" aria-hidden>
            {shown && autoHide > 0 && (
              <motion.circle
                key={round}
                cx="22"
                cy="22"
                r="18"
                fill="none"
                stroke="var(--primary)"
                strokeWidth="2.5"
                strokeLinecap="round"
                strokeDasharray={C}
                initial={{ strokeDashoffset: 0 }}
                animate={{ strokeDashoffset: reduce ? 0 : C }}
                transition={{ duration: autoHide, ease: "linear" }}
              />
            )}
          </svg>
          <motion.span key={String(shown)} initial={{ scale: 0.5, opacity: 0, rotate: -30 }} animate={{ scale: 1, opacity: 1, rotate: 0 }} transition={{ type: "spring", stiffness: 500, damping: 22 }}>
            {shown ? <EyeOff className="size-4.5" aria-hidden /> : <Eye className="size-4.5" aria-hidden />}
          </motion.span>
        </motion.button>
      </div>

      <ul className="mt-4 divide-y rounded-xl border">
        {accounts.map((a) => (
          <li key={a.last4} className="flex items-center justify-between gap-3 px-3 py-2.5">
            <div className="min-w-0">
              <p className="truncate text-sm font-medium">{a.name}</p>
              <p dir="ltr" className="text-start text-[11px] text-muted-foreground">•• {a.last4}</p>
            </div>
            <Secret text={fmt(a.amount, currency)} shown={shown} scramble={scramble * 0.8} mask={mask} className="text-sm font-semibold" />
          </li>
        ))}
      </ul>
    </div>
  );
}
