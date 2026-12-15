// Image shimmer: a placeholder for an image that is still on its way. While
// loading, a band of light sweeps across a quiet tile; when the picture
// arrives it comes into focus from a soft blur and a slight zoom (or wipes in
// from the inline start). Pass `src` for a real image (it reveals on its load
// event), or pass `loaded` and your own artwork as children. The tile sets
// aria-busy while loading; give `alt` for real images. The sweep and the wipe
// follow the page direction, so both mirror in RTL.

import { useId, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { Image as ImageIcon } from "lucide-react";

import { cn } from "@/lib/cn";

export type ImageShimmerProps = {
  src?: string;
  alt?: string;
  /** For your own artwork: whether it is ready. Ignored when `src` is given. */
  loaded?: boolean;
  children?: ReactNode;
  /** CSS aspect ratio, e.g. "4 / 3". */
  aspect?: string;
  /** How the image arrives. */
  reveal?: "blur" | "wipe";
  /** Blur at the start of the reveal, in px. */
  blur?: number;
  /** Corner radius in px. */
  corner?: number;
  className?: string;
};

export function ImageShimmer({ src, alt = "", loaded: loadedProp = false, children, aspect = "4 / 3", reveal = "blur", blur = 16, corner = 16, className }: ImageShimmerProps) {
  const reduce = useReducedMotion();
  const [imgLoaded, setImgLoaded] = useState(false);
  const loaded = src ? imgLoaded : loadedProp;
  const box = useRef<HTMLDivElement>(null);
  const [rtl, setRtl] = useState(false);
  useLayoutEffect(() => {
    if (box.current) setRtl(getComputedStyle(box.current).direction === "rtl");
  }, []);

  const enter =
    reveal === "wipe"
      ? { initial: { clipPath: rtl ? "inset(0 0% 0 100%)" : "inset(0 100% 0 0%)" }, animate: { clipPath: "inset(0 0% 0 0%)" } }
      : { initial: { opacity: 0, filter: `blur(${blur}px)`, scale: 1.06 }, animate: { opacity: 1, filter: "blur(0px)", scale: 1 } };

  return (
    <div ref={box} aria-busy={!loaded} style={{ aspectRatio: aspect, borderRadius: corner }} className={cn("relative w-full overflow-hidden bg-muted", className)}>
      {/* The placeholder sits underneath and is uncovered only while loading. */}
      <AnimatePresence>
        {!loaded && (
          <motion.div key="placeholder" aria-hidden className="absolute inset-0 flex items-center justify-center" exit={{ opacity: 0, transition: { duration: 0.4, delay: 0.2 } }}>
            <ImageIcon className="size-7 text-muted-foreground/40" strokeWidth={1.5} />
            {!reduce && (
              <span className="absolute inset-0 rtl:-scale-x-100">
                <motion.span
                  className="absolute inset-y-0 left-0 w-1/2 bg-gradient-to-r from-transparent via-foreground/[0.08] to-transparent"
                  style={{ skewX: -12 }}
                  initial={{ x: "-120%" }}
                  animate={{ x: "260%" }}
                  transition={{ duration: 1.5, ease: "easeInOut", repeat: Infinity, repeatDelay: 0.2 }}
                />
              </span>
            )}
          </motion.div>
        )}
      </AnimatePresence>

      {src ? (
        <motion.img
          src={src}
          alt={alt}
          onLoad={() => setImgLoaded(true)}
          className="absolute inset-0 size-full object-cover"
          initial={enter.initial}
          animate={imgLoaded ? enter.animate : enter.initial}
          transition={{ duration: reveal === "wipe" ? 0.7 : 0.8, ease: [0.22, 1, 0.36, 1] }}
        />
      ) : (
        <AnimatePresence>
          {loaded && (
            <motion.div
              key="art"
              className="absolute inset-0"
              initial={enter.initial}
              animate={enter.animate}
              exit={{ opacity: 0, transition: { duration: 0.2 } }}
              transition={{ duration: reveal === "wipe" ? 0.7 : 0.8, ease: [0.22, 1, 0.36, 1] }}
            >
              {children ?? <Landscape />}
            </motion.div>
          )}
        </AnimatePresence>
      )}
    </div>
  );
}

/** A small landscape drawn with theme colours, used when no artwork is given. */
export function Landscape({ className }: { className?: string }) {
  const sky = `sky${useId().replace(/[^\w-]/g, "")}`;
  return (
    <svg viewBox="0 0 400 300" preserveAspectRatio="xMidYMid slice" className={cn("size-full", className)} role="img" aria-label="Mountains at sunset">
      <defs>
        <linearGradient id={sky} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="var(--chart-1)" />
          <stop offset="0.65" stopColor="var(--chart-4)" />
          <stop offset="1" stopColor="var(--chart-3)" />
        </linearGradient>
      </defs>
      <rect width="400" height="300" fill={`url(#${sky})`} />
      <circle cx="285" cy="150" r="42" fill="var(--chart-3)" opacity="0.9" />
      <path d="M0 200L70 130L120 170L190 95L265 175L320 135L400 190V300H0Z" fill="var(--primary)" opacity="0.55" />
      <path d="M0 235L60 195L130 230L210 170L290 225L350 200L400 220V300H0Z" fill="var(--primary)" opacity="0.8" />
      <path d="M0 265L90 240L170 262L260 238L330 258L400 248V300H0Z" fill="var(--foreground)" opacity="0.75" />
    </svg>
  );
}
