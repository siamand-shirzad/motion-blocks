// Floating label input: the label sits inside the empty field like a
// placeholder and, on focus or once there is text, glides up and shrinks
// onto the top edge on a spring. The "outline" variant notches the border
// behind the floated label; the "filled" variant draws its underline outward
// from wherever you clicked. An optional counter ticks up to `maxLength` and
// warns near the end. It is a real <label for> + <input>, so clicking the
// label focuses the field and screen readers read it as usual. Logical
// positioning keeps the label at the inline start in RTL.

import { useId, useRef, useState, type InputHTMLAttributes, type PointerEvent as ReactPointerEvent } from "react";
import { motion } from "motion/react";

import { cn } from "@/lib/cn";

export type FloatingLabelInputProps = Omit<InputHTMLAttributes<HTMLInputElement>, "value" | "defaultValue" | "onChange" | "size"> & {
  label?: string;
  value?: string;
  defaultValue?: string;
  onChange?: (value: string) => void;
  variant?: "outline" | "filled";
  /** How lively the label lands, 0 (none) to 100. */
  bounce?: number;
  /** Show a character counter (needs maxLength). */
  counter?: boolean;
  hint?: string;
};

export function FloatingLabelInput({
  label = "Email",
  value: controlled,
  defaultValue = "",
  onChange,
  variant = "outline",
  bounce = 35,
  counter = false,
  hint,
  maxLength,
  className,
  id: idProp,
  onFocus,
  onBlur,
  ...rest
}: FloatingLabelInputProps) {
  const autoId = useId();
  const id = idProp ?? autoId;
  const hintId = `${id}-hint`;
  const [inner, setInner] = useState(defaultValue);
  const value = controlled ?? inner;
  const [focused, setFocused] = useState(false);
  const floated = focused || value !== "";
  const box = useRef<HTMLDivElement>(null);
  const [origin, setOrigin] = useState("50%");

  const spring = { type: "spring" as const, stiffness: 520, damping: 34 - bounce * 0.2 };
  const outline = variant === "outline";
  const near = maxLength ? value.length >= maxLength * 0.9 : false;

  const onPointerDown = (e: ReactPointerEvent<HTMLDivElement>) => {
    const r = box.current?.getBoundingClientRect();
    if (r) setOrigin(`${((e.clientX - r.left) / r.width) * 100}%`);
  };

  return (
    <div className={cn("flex w-full max-w-xs flex-col gap-1", className)}>
      <div
        ref={box}
        onPointerDown={onPointerDown}
        className={cn(
          "relative h-14 transition-[border-color,box-shadow,background-color] duration-200",
          outline ? "rounded-xl border bg-card shadow-card" : "rounded-t-xl bg-muted",
          outline && focused && "border-ring ring-[3px] ring-ring/25",
          !outline && focused && "bg-accent/60",
        )}
      >
        <motion.label
          htmlFor={id}
          initial={false}
          animate={floated ? { y: outline ? -28 : -11, scale: 0.78 } : { y: 0, scale: 1 }}
          transition={spring}
          className={cn(
            "pointer-events-none absolute start-3 top-1/2 -mt-2.5 h-5 origin-[0%_50%] px-1 text-[15px] leading-5 whitespace-nowrap transition-colors rtl:origin-[100%_50%]",
            focused ? "text-primary" : "text-muted-foreground",
            outline && floated && "bg-card",
          )}
        >
          {label}
        </motion.label>
        <input
          {...rest}
          id={id}
          value={value}
          maxLength={maxLength}
          aria-describedby={hint || counter ? hintId : undefined}
          onChange={(e) => {
            setInner(e.target.value);
            onChange?.(e.target.value);
          }}
          onFocus={(e) => {
            setFocused(true);
            onFocus?.(e);
          }}
          onBlur={(e) => {
            setFocused(false);
            onBlur?.(e);
          }}
          className={cn("size-full bg-transparent px-4 text-[15px] outline-none", outline ? "pt-0" : "pt-4")}
        />
        {!outline && (
          <>
            <span aria-hidden className="absolute inset-x-0 bottom-0 h-px bg-input" />
            <motion.span
              aria-hidden
              className="absolute inset-x-0 bottom-0 h-0.5 bg-primary"
              style={{ transformOrigin: `${origin} 50%` }}
              initial={false}
              animate={{ scaleX: focused ? 1 : 0 }}
              transition={{ type: "spring", stiffness: 380, damping: 34 }}
            />
          </>
        )}
      </div>
      {(hint || counter) && (
        <div id={hintId} className="flex justify-between gap-3 px-1 text-xs text-muted-foreground">
          <span>{hint}</span>
          {counter && maxLength && (
            <motion.span
              dir="ltr"
              key={near ? "near" : "ok"}
              initial={near ? { scale: 1.25 } : false}
              animate={{ scale: 1 }}
              transition={{ type: "spring", stiffness: 500, damping: 18 }}
              className={cn("tabular-nums", near && "text-warning")}
            >
              {value.length}/{maxLength}
            </motion.span>
          )}
        </div>
      )}
    </div>
  );
}
