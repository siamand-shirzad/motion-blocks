import { useEffect, useMemo, useRef, useState } from "react";
import { Check, NotebookPen } from "lucide-react";

import { setNote, useNotes } from "./store";
import { titleOf } from "./catalog";

/** A textarea that saves itself (debounced) and says when it last did. */
export function AutoSaveText({
  value,
  onSave,
  placeholder,
  label,
  rows = 5,
}: {
  value: string;
  onSave: (text: string) => void;
  placeholder: string;
  label: string;
  rows?: number;
}) {
  const [text, setText] = useState(value);
  const [status, setStatus] = useState<"idle" | "saving" | "saved">("idle");
  const timer = useRef<number | undefined>(undefined);
  const latest = useRef(text);
  latest.current = text;

  // Flush a pending save when leaving the page or switching blocks.
  useEffect(
    () => () => {
      if (timer.current !== undefined) {
        window.clearTimeout(timer.current);
        timer.current = undefined;
        onSave(latest.current);
      }
    },
    [onSave],
  );

  return (
    <div className="flex flex-col gap-1.5">
      <textarea
        aria-label={label}
        value={text}
        rows={rows}
        placeholder={placeholder}
        onChange={(event) => {
          const next = event.target.value;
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
        {status === "saving" ? (
          "Saving…"
        ) : status === "saved" ? (
          <>
            <Check className="size-3.5 text-success" /> Saved in this browser
          </>
        ) : (
          "Notes are kept in this browser. Export them from My notes."
        )}
      </p>
    </div>
  );
}

export function NotePanel({ slug }: { slug: string }) {
  const note = useNotes()[slug];
  const save = useMemo(() => (text: string) => setNote(slug, text), [slug]);
  return (
    <section className="mt-4 rounded-2xl border bg-card p-4 shadow-card">
      <div className="mb-3 flex items-center justify-between gap-2">
        <h2 className="flex items-center gap-2 text-sm font-medium">
          <NotebookPen className="size-4 text-primary" /> My note on this block
        </h2>
        {note && (
          <span className="text-xs text-muted-foreground">
            Edited {new Date(note.updated).toLocaleString("en-US", { dateStyle: "medium", timeStyle: "short" })}
          </span>
        )}
      </div>
      <AutoSaveText
        key={slug}
        value={note?.text ?? ""}
        onSave={save}
        label={`Note on ${titleOf(slug)}`}
        placeholder="Where would this fit? What to change before using it? Ideas, props to tweak, links…"
      />
    </section>
  );
}
