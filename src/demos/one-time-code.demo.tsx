import { useEffect, useRef, useState } from "react";
import { LoaderCircle } from "lucide-react";

import type { BlockMeta } from "@/gallery/types";
import { OneTimeCode, type OneTimeCodeStatus } from "@/blocks/one-time-code";

export const meta: BlockMeta = {
  slug: "one-time-code",
  title: "One-time code",
  category: "Inputs & controls",
  interaction: "Type",
  description: "A verification-code field drawn as boxes over one real input, so paste and SMS autofill just work. Digits pop in; a wrong code shakes, a right one ripples green.",
  controls: [
    { name: "length", label: "Length", type: "select", options: ["6", "4"], default: "6" },
    { name: "bounce", label: "Bounce", type: "range", min: 0, max: 100, default: 50 },
    { name: "corner", label: "Corner", type: "range", min: 0, max: 24, default: 12, unit: "px" },
  ],
};

export default function Demo({ length, bounce, corner }: { length: string; bounce: number; corner: number }) {
  const size = length === "4" ? 4 : 6;
  const answer = "246810".slice(0, size);
  const [code, setCode] = useState("");
  const [status, setStatus] = useState<OneTimeCodeStatus>("idle");
  const [checking, setChecking] = useState(false);
  const timer = useRef<number | undefined>(undefined);
  useEffect(() => () => window.clearTimeout(timer.current), []);
  // A new length starts over.
  useEffect(() => {
    setCode("");
    setStatus("idle");
  }, [size]);

  return (
    <div className="flex flex-col items-center gap-3">
      <div className="text-center">
        <p className="text-sm font-medium">Check your phone</p>
        <p className="text-xs text-muted-foreground">
          We sent a code to •••• 0192. Try <span dir="ltr" className="font-medium text-foreground tabular-nums">{answer}</span>.
        </p>
      </div>
      <OneTimeCode
        key={size}
        length={size}
        value={code}
        status={status}
        bounce={bounce}
        corner={corner}
        onChange={(v) => {
          setCode(v);
          if (status !== "idle") setStatus("idle");
        }}
        onComplete={(v) => {
          setChecking(true);
          timer.current = window.setTimeout(() => {
            setChecking(false);
            setStatus(v === answer ? "success" : "error");
          }, 650);
        }}
      />
      <p className="flex h-4 items-center gap-1.5 text-xs text-muted-foreground" aria-live="polite">
        {checking ? (
          <>
            <LoaderCircle className="size-3.5 motion-safe:animate-spin" /> Checking…
          </>
        ) : status === "success" ? (
          <span className="text-success">Verified</span>
        ) : status === "error" ? (
          <span className="text-destructive">That code didn't match</span>
        ) : (
          "Resend in 0:42"
        )}
      </p>
    </div>
  );
}
