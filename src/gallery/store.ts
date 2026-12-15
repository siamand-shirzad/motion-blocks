import { useSyncExternalStore } from "react";

// Personal gallery state kept in this browser: which blocks are saved, a note per
// block, and one general notebook. Every tab and component sees the same values
// (a custom event within the page, the storage event across tabs).

const SAVED = "mb-saved";
const NOTES = "mb-notes";
const NOTEBOOK = "mb-notebook";
const EVENT = "mb-store";

type Notes = Record<string, { text: string; updated: number }>;

function read<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

// Snapshots must be stable between changes for useSyncExternalStore, so they are cached and replaced on write.
let saved = read<string[]>(SAVED, []);
let notes = read<Notes>(NOTES, {});
let notebook = read<{ text: string; updated: number }>(NOTEBOOK, { text: "", updated: 0 });

function emit() {
  window.dispatchEvent(new Event(EVENT));
}
function subscribe(on: () => void) {
  const onStorage = (e: StorageEvent) => {
    if (e.key === SAVED) saved = read(SAVED, []);
    else if (e.key === NOTES) notes = read(NOTES, {});
    else if (e.key === NOTEBOOK) notebook = read(NOTEBOOK, { text: "", updated: 0 });
    else return;
    on();
  };
  window.addEventListener(EVENT, on);
  window.addEventListener("storage", onStorage);
  return () => {
    window.removeEventListener(EVENT, on);
    window.removeEventListener("storage", onStorage);
  };
}

export function useSaved() {
  return useSyncExternalStore(subscribe, () => saved);
}
export function useNotes() {
  return useSyncExternalStore(subscribe, () => notes);
}
export function useNotebook() {
  return useSyncExternalStore(subscribe, () => notebook);
}

export function toggleSaved(slug: string) {
  saved = saved.includes(slug) ? saved.filter((s) => s !== slug) : [...saved, slug];
  localStorage.setItem(SAVED, JSON.stringify(saved));
  emit();
}

export function setNote(slug: string, text: string) {
  const next = { ...notes };
  if (text.trim()) next[slug] = { text, updated: Date.now() };
  else delete next[slug];
  notes = next;
  localStorage.setItem(NOTES, JSON.stringify(notes));
  emit();
}

export function setNotebook(text: string) {
  notebook = { text, updated: Date.now() };
  localStorage.setItem(NOTEBOOK, JSON.stringify(notebook));
  emit();
}

/** Everything as one Markdown file: the notebook, saved blocks, then every block note. */
export function exportMarkdown(titleOf: (slug: string) => string) {
  const lines = ["# Motion Blocks — my notes", "", `Exported ${new Date().toLocaleString("en-US")}`, ""];
  if (notebook.text.trim()) lines.push("## Notebook", "", notebook.text.trim(), "");
  if (saved.length) lines.push("## Saved blocks", "", ...saved.map((s) => `- ${titleOf(s)} (\`${s}\`)${notes[s] ? " — has a note" : ""}`), "");
  const withNotes = Object.entries(notes).sort((a, b) => b[1].updated - a[1].updated);
  if (withNotes.length) {
    lines.push("## Block notes", "");
    for (const [slug, n] of withNotes) lines.push(`### ${titleOf(slug)} (\`${slug}\`)`, "", n.text.trim(), "");
  }
  const url = URL.createObjectURL(new Blob([lines.join("\n")], { type: "text/markdown" }));
  const a = document.createElement("a");
  a.href = url;
  a.download = `motion-blocks-notes-${new Date().toISOString().slice(0, 10)}.md`;
  a.click();
  URL.revokeObjectURL(url);
}
