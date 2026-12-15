// Tree view: a file tree whose folders open with a springy height change, the
// chevron turning and the folder icon opening as the children slide in under
// faint indent guides. A highlight glides to the selected row. Fully
// keyboard-driven as an ARIA tree: Up/Down move, Right opens or steps in,
// Left closes or steps out (both mirrored in RTL), Home/End jump, Enter or
// Space selects or toggles, and typing a letter jumps to the next match.

import { useId, useMemo, useRef, useState, type KeyboardEvent } from "react";
import { AnimatePresence, motion } from "motion/react";
import { ChevronRight, FileCode, FileText, Folder, FolderOpen, Image } from "lucide-react";

import { cn } from "@/lib/cn";

export type TreeNode = { id: string; name: string; children?: TreeNode[] };

export type TreeViewProps = {
  data?: TreeNode[];
  defaultExpanded?: string[];
  defaultSelected?: string;
  onSelect?: (node: TreeNode) => void;
  /** Indent per level in px. */
  indent?: number;
  showGuides?: boolean;
  /** Spring liveliness, 0 to 100. */
  bounce?: number;
  label?: string;
  className?: string;
};

const DEFAULT_DATA: TreeNode[] = [
  {
    id: "src",
    name: "src",
    children: [
      { id: "components", name: "components", children: [{ id: "button", name: "Button.tsx" }, { id: "dialog", name: "Dialog.tsx" }, { id: "tooltip", name: "Tooltip.tsx" }] },
      { id: "hooks", name: "hooks", children: [{ id: "theme", name: "useTheme.ts" }] },
      { id: "app", name: "App.tsx" },
    ],
  },
  { id: "public", name: "public", children: [{ id: "logo", name: "logo.svg" }] },
  { id: "pkg", name: "package.json" },
];

type Flat = { node: TreeNode; level: number; parent: string | null };

function fileIcon(name: string) {
  if (/\.(tsx?|jsx?)$/.test(name)) return FileCode;
  if (/\.(svg|png|jpe?g)$/.test(name)) return Image;
  return FileText;
}

export function TreeView({
  data = DEFAULT_DATA,
  defaultExpanded = ["src"],
  defaultSelected = "app",
  onSelect,
  indent = 16,
  showGuides = true,
  bounce = 25,
  label = "Project files",
  className,
}: TreeViewProps) {
  const base = useId();
  const [expanded, setExpanded] = useState(() => new Set(defaultExpanded));
  const [selected, setSelected] = useState(defaultSelected);
  const [focused, setFocused] = useState(defaultSelected);
  const rows = useRef(new Map<string, HTMLDivElement>());
  const spring = { type: "spring" as const, bounce: bounce / 200, visualDuration: 0.32 };

  // The rows a keyboard can reach right now, in order.
  const visible = useMemo(() => {
    const out: Flat[] = [];
    const walk = (nodes: TreeNode[], level: number, parent: string | null) => {
      for (const node of nodes) {
        out.push({ node, level, parent });
        if (node.children && expanded.has(node.id)) walk(node.children, level + 1, node.id);
      }
    };
    walk(data, 1, null);
    return out;
  }, [data, expanded]);

  const toggle = (id: string, open?: boolean) =>
    setExpanded((cur) => {
      const next = new Set(cur);
      if (open ?? !cur.has(id)) next.add(id);
      else next.delete(id);
      return next;
    });

  const focus = (id: string) => {
    setFocused(id);
    rows.current.get(id)?.focus();
  };
  const choose = (node: TreeNode) => {
    setSelected(node.id);
    setFocused(node.id);
    if (node.children) toggle(node.id);
    onSelect?.(node);
  };

  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    const i = visible.findIndex((f) => f.node.id === focused);
    const cur = visible[i];
    if (!cur) return;
    const rtl = getComputedStyle(e.currentTarget).direction === "rtl";
    const inward = rtl ? "ArrowLeft" : "ArrowRight";
    const outward = rtl ? "ArrowRight" : "ArrowLeft";
    const { node } = cur;
    let handled = true;
    if (e.key === "ArrowDown") visible[i + 1] && focus(visible[i + 1].node.id);
    else if (e.key === "ArrowUp") visible[i - 1] && focus(visible[i - 1].node.id);
    else if (e.key === "Home") focus(visible[0].node.id);
    else if (e.key === "End") focus(visible[visible.length - 1].node.id);
    else if (e.key === inward) {
      if (node.children && !expanded.has(node.id)) toggle(node.id, true);
      else if (node.children?.[0]) focus(node.children[0].id);
    } else if (e.key === outward) {
      if (node.children && expanded.has(node.id)) toggle(node.id, false);
      else if (cur.parent) focus(cur.parent);
    } else if (e.key === "Enter" || e.key === " ") choose(node);
    else if (e.key.length === 1 && /\S/.test(e.key)) {
      const k = e.key.toLowerCase();
      const order = [...visible.slice(i + 1), ...visible.slice(0, i + 1)];
      const hit = order.find((f) => f.node.name.toLowerCase().startsWith(k));
      if (hit) focus(hit.node.id);
    } else handled = false;
    if (handled) e.preventDefault();
  };

  const renderNodes = (nodes: TreeNode[], level: number) =>
    nodes.map((node) => {
      const isFolder = !!node.children;
      const open = expanded.has(node.id);
      const isSel = selected === node.id;
      const Icon = isFolder ? (open ? FolderOpen : Folder) : fileIcon(node.name);
      return (
        <div key={node.id} role="none">
          <div
            ref={(el) => {
              if (el) rows.current.set(node.id, el);
              else rows.current.delete(node.id);
            }}
            role="treeitem"
            aria-level={level}
            aria-expanded={isFolder ? open : undefined}
            aria-selected={isSel}
            tabIndex={focused === node.id ? 0 : -1}
            onClick={() => choose(node)}
            onFocus={() => setFocused(node.id)}
            style={{ paddingInlineStart: 8 + (level - 1) * indent }}
            className={cn(
              "relative flex h-10 cursor-default select-none items-center gap-1.5 rounded-lg pe-2 text-sm outline-none",
              "focus-visible:ring-[3px] focus-visible:ring-ring/50",
              isSel ? "text-foreground" : "text-muted-foreground hover:bg-muted/60 hover:text-foreground",
            )}
          >
            {isSel && <motion.span layoutId={`${base}-sel`} transition={spring} className="absolute inset-0 rounded-lg bg-accent" />}
            <span className="relative flex size-4 shrink-0 items-center justify-center">
              {isFolder && (
                <motion.span initial={false} animate={{ rotate: open ? 90 : 0 }} transition={spring} className="flex">
                  <ChevronRight className="size-3.5 rtl:-scale-x-100" />
                </motion.span>
              )}
            </span>
            <Icon className={cn("relative size-4 shrink-0", isFolder ? "text-primary" : isSel ? "text-accent-foreground" : "")} />
            <span className={cn("relative truncate", isSel && "font-medium text-accent-foreground")}>{node.name}</span>
          </div>
          <AnimatePresence initial={false}>
            {isFolder && open && (
              <motion.div
                key="kids"
                role="group"
                initial={{ height: 0, opacity: 0 }}
                animate={{ height: "auto", opacity: 1 }}
                exit={{ height: 0, opacity: 0 }}
                transition={spring}
                className="relative overflow-hidden"
              >
                {showGuides && (
                  <span aria-hidden className="absolute inset-y-1 w-px bg-border" style={{ insetInlineStart: 8 + (level - 1) * indent + 7.5 }} />
                )}
                {renderNodes(node.children ?? [], level + 1)}
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      );
    });

  return (
    <div role="tree" aria-label={label} onKeyDown={onKeyDown} className={cn("w-64 rounded-xl border bg-card p-1.5 shadow-card", className)}>
      {renderNodes(data, 1)}
    </div>
  );
}
