// Data grid: the flagship table. One typed component (DataGrid<T>) with column
// definitions that covers what a back-office list needs: multi-column sorting
// (click cycles asc, desc, off; shift-click adds a column with a priority
// badge), global search with highlighting that understands Persian and Arabic
// text, per-column filters (text, faceted multi-select, dual-handle number
// range, compact date-range calendar) with removable chips, column visibility,
// drag-to-reorder, resize (double-click fits), pin to either edge, row
// selection with shift-range and "select all N", a bulk bar, expandable detail
// rows, inline editing with validation and undo/redo, grouping with
// aggregates, a totals footer that follows filters and selection, pagination
// or load-more, density and stripes, saved views, CSV/TSV export and print,
// loading / empty / no-results / error states, and sound.
//
// Responsive by container, not viewport: below `cardBreakpoint` px the grid
// becomes a list of cards (title, badge, a few key fields, tap to expand) and
// filters open as a bottom sheet. Sticky header, pinned columns and the
// sticky shadows use logical properties, so everything mirrors in RTL; the
// resize and drag handles read the computed direction; numbers stay LTR.
//
// Accessibility: role="grid" with aria-rowcount/colcount/sort/selected/
// expanded, one roving tab stop (arrows, Home/End, Ctrl+Home/End, PageUp/Down,
// Space selects, Enter edits or expands, F2 edits, Escape leaves), a polite
// live region for sort/filter/page changes, popovers that trap focus, close on
// Escape and give focus back. Ctrl+Z / Ctrl+Shift+Z undo and redo edits,
// Ctrl+C copies the selected rows, "/" focuses the search box.
//
// Cost-like columns are marked `sensitive`: they are not shown, searched,
// filtered, totalled or exported unless `canSeeSensitive` is true.

import {
  useCallback,
  useEffect,
  useId,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type KeyboardEvent as ReactKeyboardEvent,
  type PointerEvent as ReactPointerEvent,
  type ReactNode,
} from "react";
import { AnimatePresence, animate, motion, useMotionValue, useReducedMotion, useTransform } from "motion/react";
import {
  ArrowDown,
  ArrowUp,
  Bookmark,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  ChevronsDownUp,
  ChevronsLeft,
  ChevronsRight,
  ChevronsUpDown,
  CircleAlert,
  Columns3,
  Copy,
  Download,
  Ellipsis,
  EyeOff,
  GripVertical,
  Inbox,
  ListFilter,
  Minus,
  MoveHorizontal,
  Pencil,
  Pin,
  PinOff,
  Printer,
  Redo2,
  RotateCcw,
  Save,
  Search,
  SearchX,
  SlidersHorizontal,
  Star,
  Trash2,
  TriangleAlert,
  Undo2,
  X,
} from "lucide-react";

import { cn } from "@/lib/cn";
import { playSound, type SoundName } from "@/lib/sound";

/* ============================================================================
   Public types
   ========================================================================== */

export type Tone = "neutral" | "info" | "success" | "warning" | "danger" | "accent";
export type CellValue = string | number | boolean | string[] | null | undefined;
export type ColumnType = "text" | "number" | "money" | "date" | "status" | "tag" | "boolean" | "progress";
export type EditorKind = "text" | "number" | "select" | "status" | "date";
export type Option = { value: string; label: string; tone?: Tone };
export type Aggregate = "sum" | "avg" | "count" | "min" | "max" | ((values: CellValue[]) => number | string | null);

export type EditableSpec<T> = {
  /** Defaults from the column type: number/money -> number, status -> status, date -> date, otherwise text. */
  editor?: EditorKind;
  options?: Option[];
  required?: boolean;
  min?: number;
  max?: number;
  /** Return a message to reject the value (the cell shakes and shows it). */
  validate?: (value: CellValue, row: T) => string | null | undefined;
};

export type CellContext = {
  /** The (debounced) global search text. */
  query: string;
  /** The value as plain text (what search, filters and export see). */
  text: string;
  /** Wrap a string so the global search match is highlighted. */
  highlight: (text: string) => ReactNode;
};

export type ColumnDef<T> = {
  id: string;
  header: string;
  /** The plain value: used for sort, filter, search, aggregate, export and the default cell. */
  accessor: (row: T) => CellValue;
  /** Custom cell. Dates are "YYYY-MM-DD" strings. */
  cell?: (row: T, ctx: CellContext) => ReactNode;
  type?: ColumnType;
  /** Labels and tones for status columns (also the select options when editing). */
  options?: Option[];
  currency?: string;
  align?: "start" | "center" | "end";
  width?: number;
  minWidth?: number;
  maxWidth?: number;
  /** Default true. */
  sortable?: boolean;
  /** Default follows the type: text, select (status, tag, boolean), range (number, money, progress), date. */
  filter?: "text" | "select" | "range" | "date" | "none";
  editable?: boolean | EditableSpec<T>;
  /** How an edited value is written back; default `{ ...row, [column.id]: value }`. */
  setValue?: (row: T, value: CellValue) => T;
  pin?: "start" | "end";
  aggregate?: Aggregate;
  defaultHidden?: boolean;
  /** Default true. */
  hideable?: boolean;
  /** Cost-like data: hidden everywhere unless `canSeeSensitive` is true. */
  sensitive?: boolean;
  /** Role in the card layout. Defaults: first text column is the title, first status column the badge, then three fields. */
  card?: "title" | "badge" | "field" | "detail" | "hide";
};

export type SortKey = { id: string; dir: "asc" | "desc" };
export type FilterValue =
  | { kind: "text"; query: string }
  | { kind: "select"; values: string[] }
  | { kind: "range"; min?: number; max?: number }
  | { kind: "date"; from?: string; to?: string };
export type Density = "compact" | "comfortable" | "spacious";
export type PinSide = "start" | "end" | "none";

export type GridState = {
  sort: SortKey[];
  filters: Record<string, FilterValue>;
  hidden: string[];
  order: string[];
  widths: Record<string, number>;
  pins: Record<string, PinSide>;
  density: Density;
  zebra: boolean;
  groupBy: string | null;
  pageSize: number;
  infinite: boolean;
  search: string;
};

export type ViewState = Pick<GridState, "sort" | "filters" | "hidden" | "order" | "widths" | "pins" | "density" | "zebra" | "groupBy">;
export type SavedView = { id: string; name: string; isDefault?: boolean; state: ViewState };

export type RowAction<T> = { id: string; label: string; icon?: ReactNode; destructive?: boolean; disabled?: boolean; onSelect: (row: T) => void };
export type BulkApi<T> = { clear: () => void; updateRows: (fn: (rows: T[]) => T[]) => void };
export type BulkAction<T> = { id: string; label: string; icon?: ReactNode; destructive?: boolean; onRun: (rows: T[], api: BulkApi<T>) => void };
export type GridChange<T> = { kind: "edit" | "undo" | "redo" | "bulk"; rowId?: string; columnId?: string; previous?: T; next?: T };

export type GridLabels = {
  gridLabel: string;
  searchPlaceholder: string;
  searchLabel: string;
  clearSearch: string;
  filters: string;
  filterBy: string;
  noFilterable: string;
  clearFilters: string;
  clearAll: string;
  back: string;
  contains: string;
  min: string;
  max: string;
  selectOptions: string;
  searchOptions: string;
  noOptions: string;
  yes: string;
  no: string;
  columns: string;
  searchColumns: string;
  showAll: string;
  reset: string;
  moveUp: string;
  moveDown: string;
  display: string;
  density: string;
  compact: string;
  comfortable: string;
  spacious: string;
  stripes: string;
  infinite: string;
  groupBy: string;
  none: string;
  expandAll: string;
  collapseAll: string;
  resetLayout: string;
  views: string;
  saveView: string;
  viewName: string;
  saveCurrent: string;
  setDefault: string;
  unsetDefault: string;
  rename: string;
  delete: string;
  defaultView: string;
  noViews: string;
  export: string;
  downloadCsv: string;
  copySelected: string;
  copyRow: string;
  print: string;
  sort: string;
  sortAsc: string;
  sortDesc: string;
  clearSort: string;
  pinStart: string;
  pinEnd: string;
  unpin: string;
  hide: string;
  moveLeft: string;
  moveRight: string;
  autoFit: string;
  widen: string;
  narrow: string;
  filterColumn: string;
  columnMenu: string;
  resizeColumn: string;
  selectAllRows: string;
  selectRow: string;
  clearSelection: string;
  rowActions: string;
  expandRow: string;
  collapseRow: string;
  totals: string;
  selectedTotals: string;
  rowsOnPage: (n: number) => string;
  selectAllMatching: (n: number) => string;
  allMatchingSelected: (n: number) => string;
  selectedCount: (n: number) => string;
  showing: (from: number, to: number, total: number) => string;
  filteredFrom: (total: number) => string;
  page: string;
  pageOf: (page: number, pages: number) => string;
  rowsPerPage: string;
  goToPage: string;
  first: string;
  previous: string;
  next: string;
  last: string;
  loadMore: string;
  showingAll: (n: number) => string;
  noDataTitle: string;
  noDataText: string;
  noResultsTitle: string;
  noResultsText: string;
  errorTitle: string;
  retry: string;
  loading: string;
  edited: (column: string) => string;
  undo: string;
  redo: string;
  undone: string;
  redone: string;
  required: string;
  invalidNumber: string;
  tooSmall: (min: number) => string;
  tooLarge: (max: number) => string;
  copied: (n: number) => string;
  exported: (n: number) => string;
  sortedBy: (column: string, dir: string) => string;
  sortCleared: string;
  matches: (n: number) => string;
  pageAnnounce: (page: number, pages: number) => string;
  more: (n: number) => string;
  empty: string;
};

export const DEFAULT_LABELS: GridLabels = {
  gridLabel: "Data grid",
  searchPlaceholder: "Search all columns",
  searchLabel: "Search the table",
  clearSearch: "Clear search",
  filters: "Filters",
  filterBy: "Filter by column",
  noFilterable: "No filterable columns",
  clearFilters: "Clear filters",
  clearAll: "Clear all",
  back: "Back",
  contains: "Contains…",
  min: "Min",
  max: "Max",
  selectOptions: "Select all",
  searchOptions: "Search options",
  noOptions: "No options",
  yes: "Yes",
  no: "No",
  columns: "Columns",
  searchColumns: "Find a column",
  showAll: "Show all",
  reset: "Reset",
  moveUp: "Move up",
  moveDown: "Move down",
  display: "Display",
  density: "Density",
  compact: "Compact",
  comfortable: "Comfortable",
  spacious: "Spacious",
  stripes: "Striped rows",
  infinite: "Load more instead of pages",
  groupBy: "Group by",
  none: "None",
  expandAll: "Expand all",
  collapseAll: "Collapse all",
  resetLayout: "Reset layout",
  views: "Views",
  saveView: "Save",
  viewName: "View name",
  saveCurrent: "Save current view",
  setDefault: "Make default",
  unsetDefault: "Remove default",
  rename: "Rename",
  delete: "Delete",
  defaultView: "Default",
  noViews: "No saved views yet",
  export: "Export",
  downloadCsv: "Download CSV",
  copySelected: "Copy selected rows",
  copyRow: "Copy row",
  print: "Print",
  sort: "Sort",
  sortAsc: "Sort ascending",
  sortDesc: "Sort descending",
  clearSort: "Clear sort",
  pinStart: "Pin to start",
  pinEnd: "Pin to end",
  unpin: "Unpin",
  hide: "Hide column",
  moveLeft: "Move left",
  moveRight: "Move right",
  autoFit: "Fit to content",
  widen: "Widen",
  narrow: "Narrow",
  filterColumn: "Filter this column",
  columnMenu: "Column menu",
  resizeColumn: "Resize column",
  selectAllRows: "Select all rows on this page",
  selectRow: "Select row",
  clearSelection: "Clear selection",
  rowActions: "Row actions",
  expandRow: "Show details",
  collapseRow: "Hide details",
  totals: "Total",
  selectedTotals: "Selected",
  rowsOnPage: (n) => `All ${n} rows on this page are selected.`,
  selectAllMatching: (n) => `Select all ${n}`,
  allMatchingSelected: (n) => `All ${n} rows are selected.`,
  selectedCount: (n) => `${n} selected`,
  showing: (from, to, total) => `Showing ${from}–${to} of ${total}`,
  filteredFrom: (total) => `filtered from ${total}`,
  page: "Page",
  pageOf: (page, pages) => `Page ${page} of ${pages}`,
  rowsPerPage: "Rows per page",
  goToPage: "Go to page",
  first: "First page",
  previous: "Previous page",
  next: "Next page",
  last: "Last page",
  loadMore: "Load more",
  showingAll: (n) => `Showing ${n}`,
  noDataTitle: "Nothing here yet",
  noDataText: "Records you add will show up in this table.",
  noResultsTitle: "No matching rows",
  noResultsText: "Nothing fits the current search and filters.",
  errorTitle: "Could not load the rows",
  retry: "Retry",
  loading: "Loading rows",
  edited: (c) => `Updated ${c}`,
  undo: "Undo",
  redo: "Redo",
  undone: "Change undone",
  redone: "Change redone",
  required: "This field is required",
  invalidNumber: "Enter a number",
  tooSmall: (min) => `Must be at least ${min}`,
  tooLarge: (max) => `Must be at most ${max}`,
  copied: (n) => (n === 1 ? "Copied 1 row" : `Copied ${n} rows`),
  exported: (n) => `Exported ${n} rows`,
  sortedBy: (c, d) => `Sorted by ${c}, ${d}`,
  sortCleared: "Sort cleared",
  matches: (n) => (n === 1 ? "1 row matches" : `${n} rows match`),
  pageAnnounce: (p, n) => `Page ${p} of ${n}`,
  more: (n) => `+${n}`,
  empty: "Empty",
};

export type DataGridProps<T extends { id: string }> = {
  rows: T[];
  columns: ColumnDef<T>[];
  getRowId?: (row: T) => string;
  /** Called with the next rows after an edit, undo, redo or bulk change. Leave out for an uncontrolled grid. */
  onRowsChange?: (rows: T[], change?: GridChange<T>) => void;
  rowActions?: RowAction<T>[] | ((row: T) => RowAction<T>[]);
  bulkActions?: BulkAction<T>[];
  renderExpanded?: (row: T) => ReactNode;
  onRowClick?: (row: T) => void;
  /** Column id to group by; null for none. */
  groupBy?: string | null;
  /** Column ids offered in the Display menu's "Group by" list. */
  groupable?: string[];
  pageSizeOptions?: number[];
  initialState?: Partial<GridState>;
  /** Controlled density / stripes (they follow the prop when it changes; the Display menu still works). */
  density?: Density;
  zebra?: boolean;
  onStateChange?: (state: GridState) => void;
  labels?: Partial<GridLabels>;
  /** Play UI sounds (sparse: sort, select, open/close, save, error, delete). */
  sound?: boolean;
  emptyState?: ReactNode;
  loading?: boolean;
  /** Shows an error row with a Retry button. */
  error?: string | null;
  onRetry?: () => void;
  /** Reveal `sensitive` columns (and let them into search, totals and exports). */
  canSeeSensitive?: boolean;
  selectable?: boolean;
  /** Saves named views to localStorage under this key. */
  persistKey?: string;
  initialViews?: SavedView[];
  locale?: string;
  currency?: string;
  /** Container width in px below which the grid becomes a list of cards. */
  cardBreakpoint?: number;
  /** Height of the scrolling body (the header stays sticky inside it). */
  maxHeight?: number | string;
  className?: string;
};

/* ============================================================================
   Small helpers
   ========================================================================== */

const ACTIONS_W = 52;
const DEFAULT_WIDTH: Record<ColumnType, number> = { text: 180, number: 110, money: 140, date: 124, status: 134, tag: 170, boolean: 96, progress: 150 };
const ROW_H: Record<Density, number> = { compact: 34, comfortable: 46, spacious: 60 };
const SPRING = { type: "spring", stiffness: 520, damping: 38 } as const;
const collator = new Intl.Collator(undefined, { numeric: true, sensitivity: "base" });

const TONE_DOT: Record<Tone, string> = {
  neutral: "bg-muted-foreground",
  info: "bg-primary",
  success: "bg-success",
  warning: "bg-warning",
  danger: "bg-destructive",
  accent: "bg-chart-4",
};
const TONE_BG: Record<Tone, string> = {
  neutral: "bg-muted",
  info: "bg-primary/10",
  success: "bg-success/12",
  warning: "bg-warning/18",
  danger: "bg-destructive/10",
  accent: "bg-chart-4/12",
};

/**
 * Search text as people type it: Persian and Arabic-Indic digits become Latin,
 * Arabic yeh and kaf become the Persian letters, ZWNJ becomes a space, case is
 * dropped. Every replacement is one character for one character, so match
 * positions in the normalised text line up with the original (for highlighting).
 */
export function normalizeSearch(s: string): string {
  return s
    .replace(/[٠-٩۰-۹يىك‌‍]/g, (ch) => {
      const c = ch.charCodeAt(0);
      if (c >= 0x0660 && c <= 0x0669) return String(c - 0x0660);
      if (c >= 0x06f0 && c <= 0x06f9) return String(c - 0x06f0);
      if (c === 0x064a || c === 0x0649) return "ی";
      if (c === 0x0643) return "ک";
      return " ";
    })
    .toLowerCase();
}

const toLatinDigits = (s: string) => normalizeSearch(s).replace(/[٫٬]/g, "");

const nfCache = new Map<string, Intl.NumberFormat>();
function nf(locale: string, opts: Intl.NumberFormatOptions) {
  const key = `${locale}|${JSON.stringify(opts)}`;
  let f = nfCache.get(key);
  if (!f) nfCache.set(key, (f = new Intl.NumberFormat(locale, opts)));
  return f;
}
const dfCache = new Map<string, Intl.DateTimeFormat>();
function df(locale: string, opts: Intl.DateTimeFormatOptions) {
  const key = `${locale}|${JSON.stringify(opts)}`;
  let f = dfCache.get(key);
  if (!f) dfCache.set(key, (f = new Intl.DateTimeFormat(locale, opts)));
  return f;
}

type Fmt = { locale: string; currency: string; labels: GridLabels };

const typeOf = (c: { type?: ColumnType }): ColumnType => c.type ?? "text";
const isoToDate = (iso: string) => new Date(`${iso}T00:00:00Z`);
const formatDate = (iso: string, f: Fmt) => {
  const d = isoToDate(iso);
  return Number.isNaN(d.getTime()) ? iso : df(f.locale, { month: "short", day: "numeric", year: "numeric", timeZone: "UTC" }).format(d);
};
const formatMoney = (v: number, currency: string, f: Fmt) => nf(f.locale, { style: "currency", currency }).format(v);
const formatNumber = (v: number, f: Fmt) => nf(f.locale, { maximumFractionDigits: 2 }).format(v);

function optionOf<T>(col: ColumnDef<T>, v: CellValue, spec?: EditableSpec<T>): Option | undefined {
  const list = col.options ?? spec?.options;
  return list?.find((o) => o.value === String(v));
}

/** The plain text of a value: what search, text filters, copy and export see. */
function textOf<T>(col: ColumnDef<T>, v: CellValue, f: Fmt): string {
  if (v == null || v === "") return "";
  switch (typeOf(col)) {
    case "money":
      return typeof v === "number" ? formatMoney(v, col.currency ?? f.currency, f) : String(v);
    case "number":
      return typeof v === "number" ? formatNumber(v, f) : String(v);
    case "date":
      return formatDate(String(v), f);
    case "boolean":
      return v ? f.labels.yes : f.labels.no;
    case "progress":
      return `${v}%`;
    case "tag":
      return Array.isArray(v) ? v.join(", ") : String(v);
    case "status":
      return optionOf(col, v)?.label ?? String(v);
    default:
      return Array.isArray(v) ? v.join(", ") : String(v);
  }
}

/** The raw text for CSV/TSV: plain numbers (no grouping or symbols) so spreadsheets can sum them. */
function exportText<T>(col: ColumnDef<T>, v: CellValue, f: Fmt): string {
  if (v == null) return "";
  const t = typeOf(col);
  if (t === "money" || t === "number" || t === "progress") return String(v);
  if (t === "date") return String(v);
  if (t === "boolean") return v ? "true" : "false";
  if (t === "tag" && Array.isArray(v)) return v.join("; ");
  return textOf(col, v, f);
}

function compareValues<T>(col: ColumnDef<T>, a: CellValue, b: CellValue): number {
  switch (typeOf(col)) {
    case "number":
    case "money":
    case "progress":
      return Number(a) - Number(b);
    case "boolean":
      return Number(Boolean(a)) - Number(Boolean(b));
    case "status": {
      const list = col.options;
      if (list) return list.findIndex((o) => o.value === String(a)) - list.findIndex((o) => o.value === String(b));
      return collator.compare(String(a), String(b));
    }
    case "date":
      return String(a) < String(b) ? -1 : String(a) > String(b) ? 1 : 0;
    case "tag":
      return collator.compare(Array.isArray(a) ? a.join(",") : String(a), Array.isArray(b) ? b.join(",") : String(b));
    default:
      return collator.compare(String(a), String(b));
  }
}

const isEmpty = (v: CellValue) => v == null || v === "" || (Array.isArray(v) && v.length === 0);

function aggregateOf(agg: Aggregate, values: CellValue[]): number | string | null {
  if (typeof agg === "function") return agg(values);
  if (agg === "count") return values.filter((v) => !isEmpty(v)).length;
  const nums = values.map((v) => (typeof v === "number" ? v : Number(v))).filter((n) => Number.isFinite(n) && !isEmpty(n));
  if (nums.length === 0) return null;
  if (agg === "sum") return nums.reduce((a, b) => a + b, 0);
  if (agg === "avg") return nums.reduce((a, b) => a + b, 0) / nums.length;
  return agg === "min" ? Math.min(...nums) : Math.max(...nums);
}

function formatAggregate<T>(col: ColumnDef<T>, agg: Aggregate, v: number | string, f: Fmt): string {
  if (typeof v === "string") return v;
  if (agg === "count") return nf(f.locale, { maximumFractionDigits: 0 }).format(v);
  const t = typeOf(col);
  if (t === "money") return formatMoney(v, col.currency ?? f.currency, f);
  if (t === "progress") return `${Math.round(v)}%`;
  return formatNumber(v, f);
}

function filterKindOf<T>(c: ColumnDef<T>): "text" | "select" | "range" | "date" | "none" {
  if (c.filter) return c.filter;
  switch (typeOf(c)) {
    case "number":
    case "money":
    case "progress":
      return "range";
    case "date":
      return "date";
    case "status":
    case "tag":
    case "boolean":
      return "select";
    default:
      return "text";
  }
}

const filterActive = (f: FilterValue | undefined): boolean => {
  if (!f) return false;
  if (f.kind === "text") return f.query.trim() !== "";
  if (f.kind === "select") return f.values.length > 0;
  if (f.kind === "range") return f.min != null || f.max != null;
  return Boolean(f.from || f.to);
};

/** The select-filter keys a value contributes (tags contribute one each). */
function facetKeys<T>(col: ColumnDef<T>, v: CellValue): string[] {
  if (isEmpty(v)) return [];
  if (typeOf(col) === "boolean") return [v ? "true" : "false"];
  if (Array.isArray(v)) return v;
  return [String(v)];
}

function passesFilter<T>(col: ColumnDef<T>, v: CellValue, f: FilterValue, fmt: Fmt): boolean {
  if (f.kind === "text") {
    const q = normalizeSearch(f.query).trim();
    return q === "" || normalizeSearch(textOf(col, v, fmt)).includes(q);
  }
  if (f.kind === "select") return f.values.length === 0 || facetKeys(col, v).some((k) => f.values.includes(k));
  if (f.kind === "range") {
    if (f.min == null && f.max == null) return true;
    if (isEmpty(v)) return false;
    const n = Number(v);
    return (f.min == null || n >= f.min) && (f.max == null || n <= f.max);
  }
  if (!f.from && !f.to) return true;
  if (isEmpty(v)) return false;
  const d = String(v);
  return (!f.from || d >= f.from) && (!f.to || d <= (f.to || "9999"));
}

function csvCell(s: string) {
  return /[",\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

function niceStep(span: number) {
  if (!(span > 0)) return 1;
  const raw = span / 200;
  const pow = 10 ** Math.floor(Math.log10(raw));
  return Math.max(0.01, raw / pow >= 5 ? pow * 5 : raw / pow >= 2 ? pow * 2 : pow);
}

function useUpdateEffect(effect: () => void | (() => void), deps: unknown[]) {
  const first = useRef(true);
  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    return effect();
    // The caller passes the dependency list; the effect itself is intentionally not one.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);
}

function useDebounced<V>(value: V, ms: number) {
  const [v, setV] = useState(value);
  useEffect(() => {
    const t = window.setTimeout(() => setV(value), ms);
    return () => window.clearTimeout(t);
  }, [value, ms]);
  return v;
}

/** Width of an element, kept current with a ResizeObserver. */
function useElementWidth(ref: React.RefObject<HTMLElement | null>, remountKey: unknown = null) {
  const [w, setW] = useState(0);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    setW(el.clientWidth);
    const ro = new ResizeObserver(() => setW(el.clientWidth));
    ro.observe(el);
    return () => ro.disconnect();
  }, [ref, remountKey]);
  return w;
}

/* ============================================================================
   Primitives: chips, highlight, rolling numbers, checkbox, switch, segmented
   ========================================================================== */

const FOCUS = "outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50";
const BTN = cn(
  "inline-flex h-9 shrink-0 select-none items-center justify-center gap-1.5 rounded-lg border bg-card px-3 text-sm font-medium text-foreground shadow-card transition-[background-color,transform] duration-150 hover:bg-muted active:scale-[0.97] disabled:pointer-events-none disabled:opacity-45 [&_svg]:size-4 [&_svg]:shrink-0",
  FOCUS,
);
const ICON_BTN = cn(
  "relative inline-flex size-8 shrink-0 select-none items-center justify-center rounded-md text-muted-foreground transition-[background-color,color,transform] duration-150 hover:bg-muted hover:text-foreground active:scale-90 disabled:pointer-events-none disabled:opacity-40 [&_svg]:size-4 [&_svg]:shrink-0",
  FOCUS,
);
const FIELD_INPUT = cn("h-9 w-full min-w-0 rounded-lg border bg-background px-2.5 text-sm text-foreground placeholder:text-muted-foreground", FOCUS);

function Chip({ tone = "neutral", children }: { tone?: Tone; children: ReactNode }) {
  return (
    <span data-fit className={cn("inline-flex max-w-full items-center gap-1.5 rounded-full px-2 py-0.5 text-xs font-medium text-foreground", TONE_BG[tone])}>
      <span aria-hidden className={cn("size-1.5 shrink-0 rounded-full", TONE_DOT[tone])} />
      <span className="truncate">{children}</span>
    </span>
  );
}

/** Wraps every match of the search words in <mark>. Falls back to plain text when normalising changed the length. */
function Highlight({ text, query }: { text: string; query: string }) {
  const words = useMemo(() => normalizeSearch(query).split(/\s+/).filter(Boolean), [query]);
  if (words.length === 0 || !text) return <>{text}</>;
  const hay = normalizeSearch(text);
  if (hay.length !== text.length) return <>{text}</>;
  const marks: [number, number][] = [];
  for (const w of words) {
    let i = hay.indexOf(w);
    while (i !== -1) {
      marks.push([i, i + w.length]);
      i = hay.indexOf(w, i + w.length);
    }
  }
  if (marks.length === 0) return <>{text}</>;
  marks.sort((a, b) => a[0] - b[0]);
  const merged: [number, number][] = [];
  for (const m of marks) {
    const last = merged[merged.length - 1];
    if (last && m[0] <= last[1]) last[1] = Math.max(last[1], m[1]);
    else merged.push([m[0], m[1]]);
  }
  const out: ReactNode[] = [];
  let at = 0;
  merged.forEach(([s, e], i) => {
    if (s > at) out.push(text.slice(at, s));
    out.push(
      <mark key={i} className="rounded-[3px] bg-warning/35 px-px text-inherit">
        {text.slice(s, e)}
      </mark>,
    );
    at = e;
  });
  if (at < text.length) out.push(text.slice(at));
  return <>{out}</>;
}

/** A number that eases to its new value (totals follow filters and selection). */
function RollingNumber({ value, format, className }: { value: number; format: (n: number) => string; className?: string }) {
  const reduce = useReducedMotion();
  const mv = useMotionValue(value);
  const text = useTransform(mv, (v) => format(v));
  const first = useRef(true);
  useEffect(() => {
    if (first.current || reduce) {
      first.current = false;
      mv.set(value);
      return;
    }
    const c = animate(mv, value, { type: "spring", stiffness: 170, damping: 26, restDelta: 0.01 });
    return () => c.stop();
  }, [value, reduce, mv]);
  return (
    <motion.span dir="ltr" className={cn("tabular-nums", className)}>
      {text}
    </motion.span>
  );
}

function Box({ checked, indeterminate, label, onToggle, tabbable, className }: { checked: boolean; indeterminate?: boolean; label: string; onToggle: (e: { shiftKey: boolean }) => void; tabbable?: boolean; className?: string }) {
  const on = checked || indeterminate;
  return (
    <button
      type="button"
      role="checkbox"
      aria-checked={indeterminate ? "mixed" : checked}
      aria-label={label}
      tabIndex={tabbable ? 0 : -1}
      onClick={(e) => {
        e.stopPropagation();
        onToggle({ shiftKey: e.shiftKey });
      }}
      onKeyDown={(e) => {
        if (e.key === " " || e.key === "Enter") e.stopPropagation();
      }}
      className={cn(
        "relative inline-grid size-[18px] shrink-0 place-items-center rounded-[5px] border text-primary-foreground transition-[background-color,border-color,transform] duration-150 active:scale-90 before:absolute before:-inset-3 before:content-['']",
        on ? "border-primary bg-primary" : "border-input bg-background hover:border-muted-foreground",
        FOCUS,
        className,
      )}
    >
      <motion.span initial={false} animate={{ scale: on ? 1 : 0.4, opacity: on ? 1 : 0 }} transition={SPRING} className="grid place-items-center">
        {indeterminate ? <Minus className="size-3" strokeWidth={3.5} /> : <Check className="size-3" strokeWidth={3.5} />}
      </motion.span>
    </button>
  );
}

function SwitchBtn({ checked, onChange, label, tabbable = true }: { checked: boolean; onChange: (v: boolean) => void; label: string; tabbable?: boolean }) {
  return (
    <button
      type="button"
      role="switch"
      dir="ltr"
      aria-checked={checked}
      aria-label={label}
      tabIndex={tabbable ? 0 : -1}
      onClick={(e) => {
        e.stopPropagation();
        onChange(!checked);
      }}
      className={cn("relative inline-flex h-5 w-9 shrink-0 items-center rounded-full border transition-colors duration-200 before:absolute before:-inset-2 before:content-['']", checked ? "border-primary bg-primary" : "border-input bg-muted", FOCUS)}
    >
      <motion.span
        aria-hidden
        initial={false}
        animate={{ x: checked ? 16 : 2 }}
        transition={SPRING}
        className="size-4 rounded-full bg-background shadow-card"
      />
    </button>
  );
}

function Segmented<V extends string>({ value, options, onChange, label, idPrefix }: { value: V; options: { value: V; label: string; icon?: ReactNode }[]; onChange: (v: V) => void; label: string; idPrefix: string }) {
  return (
    <div role="group" aria-label={label} className="relative inline-flex rounded-lg bg-muted p-0.5">
      {options.map((o) => {
        const active = o.value === value;
        return (
          <button key={o.value} type="button" aria-pressed={active} onClick={() => onChange(o.value)} className={cn("relative z-0 inline-flex h-8 items-center gap-1.5 rounded-md px-2.5 text-xs font-medium transition-colors", active ? "text-foreground" : "text-muted-foreground hover:text-foreground", FOCUS)}>
            {active && <motion.span layoutId={`${idPrefix}-seg`} transition={SPRING} className="absolute inset-0 -z-10 rounded-md bg-card shadow-card" />}
            {o.icon}
            {o.label}
          </button>
        );
      })}
    </div>
  );
}

/* ============================================================================
   Overlays: popover, bottom sheet, menu list (focus trap, Escape, focus return)
   ========================================================================== */

const FOCUSABLE = 'button:not(:disabled), [href], input:not(:disabled), select:not(:disabled), textarea:not(:disabled), [tabindex]:not([tabindex="-1"])';

type ShellProps = {
  anchor: HTMLElement;
  role: "dialog" | "menu";
  label: string;
  width?: number;
  align?: "start" | "end";
  sheet?: boolean;
  bounds: HTMLElement | null;
  onClose: (restoreFocus: boolean) => void;
  children: ReactNode;
};

function OverlayShell({ anchor, role, label, width = 300, align = "end", sheet, bounds, onClose, children }: ShellProps) {
  const ref = useRef<HTMLDivElement>(null);
  const [pos, setPos] = useState<CSSProperties>({ visibility: "hidden" });
  const [origin, setOrigin] = useState("top");

  const place = useCallback(() => {
    const el = ref.current;
    if (!el) return;
    if (sheet) {
      const b = bounds?.getBoundingClientRect();
      setPos({ left: b ? Math.max(0, b.left) : 0, width: b ? Math.min(b.width, window.innerWidth) : window.innerWidth, bottom: 0 });
      return;
    }
    const r = anchor.getBoundingClientRect();
    const w = Math.min(width, window.innerWidth - 16);
    const h = el.offsetHeight;
    const rtl = getComputedStyle(anchor).direction === "rtl";
    const physicalEnd = (align === "end") !== rtl;
    const left = Math.min(Math.max(8, physicalEnd ? r.right - w : r.left), window.innerWidth - w - 8);
    const fitsBelow = r.bottom + 6 + h <= window.innerHeight - 8;
    const fitsAbove = r.top - 6 - h >= 8;
    const below = fitsBelow || !fitsAbove;
    const top = below ? Math.max(8, Math.min(r.bottom + 6, window.innerHeight - h - 8)) : r.top - 6 - h;
    setOrigin(below ? "top" : "bottom");
    setPos({ left, top, width: w });
  }, [anchor, width, align, sheet, bounds]);

  useLayoutEffect(() => {
    place();
    const el = ref.current;
    const ro = el ? new ResizeObserver(place) : null;
    if (el) ro?.observe(el);
    window.addEventListener("resize", place);
    window.addEventListener("scroll", place, true);
    return () => {
      ro?.disconnect();
      window.removeEventListener("resize", place);
      window.removeEventListener("scroll", place, true);
    };
  }, [place]);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const target = role === "menu" ? el.querySelector<HTMLElement>("[role^=menuitem]:not(:disabled)") : (el.querySelector<HTMLElement>("[data-autofocus]") ?? el.querySelector<HTMLElement>(FOCUSABLE));
    (target ?? el).focus({ preventScroll: true });
  }, [role]);

  useEffect(() => {
    const down = (e: PointerEvent) => {
      const t = e.target as Node;
      if (ref.current?.contains(t) || anchor.contains(t)) return;
      onClose(false);
    };
    document.addEventListener("pointerdown", down);
    return () => document.removeEventListener("pointerdown", down);
  }, [anchor, onClose]);

  const onKeyDown = (e: ReactKeyboardEvent) => {
    const el = ref.current;
    if (!el) return;
    if (e.key === "Escape") {
      e.preventDefault();
      e.stopPropagation();
      onClose(true);
      return;
    }
    if (role === "menu") {
      const items = Array.from(el.querySelectorAll<HTMLElement>("[role^=menuitem]:not(:disabled)"));
      const i = items.indexOf(document.activeElement as HTMLElement);
      if (e.key === "ArrowDown") items[(i + 1) % items.length]?.focus();
      else if (e.key === "ArrowUp") items[(i - 1 + items.length) % items.length]?.focus();
      else if (e.key === "Home") items[0]?.focus();
      else if (e.key === "End") items[items.length - 1]?.focus();
      else if (e.key === "Tab") {
        onClose(true);
        return;
      } else return;
      e.preventDefault();
      return;
    }
    if (e.key === "Tab") {
      const f = Array.from(el.querySelectorAll<HTMLElement>(FOCUSABLE));
      if (f.length === 0) {
        e.preventDefault();
        return;
      }
      const first = f[0];
      const last = f[f.length - 1];
      const active = document.activeElement;
      if (e.shiftKey && (active === first || active === el)) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && active === last) {
        e.preventDefault();
        first.focus();
      }
    }
    e.stopPropagation();
  };

  return (
    <>
      {sheet && <motion.div aria-hidden initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="fixed inset-0 z-40 bg-foreground/30" onPointerDown={() => onClose(false)} />}
      <motion.div
        ref={ref}
        role={role}
        aria-label={label}
        aria-modal={sheet ? true : undefined}
        tabIndex={-1}
        onKeyDown={onKeyDown}
        initial={sheet ? { y: "100%" } : { opacity: 0, scale: 0.96 }}
        animate={sheet ? { y: 0 } : { opacity: 1, scale: 1 }}
        exit={sheet ? { y: "100%", transition: { duration: 0.18 } } : { opacity: 0, scale: 0.97, transition: { duration: 0.1 } }}
        transition={SPRING}
        style={{ position: "fixed", transformOrigin: origin, ...pos }}
        className={cn("z-50 overflow-y-auto border bg-popover text-sm text-popover-foreground shadow-raised outline-none", sheet ? "max-h-[82vh] rounded-t-2xl border-b-0 pb-[env(safe-area-inset-bottom)]" : "max-h-[min(30rem,calc(100vh-1rem))] rounded-xl")}
      >
        {sheet && <div aria-hidden className="mx-auto mt-2 h-1 w-9 rounded-full bg-muted-foreground/30" />}
        {children}
      </motion.div>
    </>
  );
}

type MenuItem =
  | { key: string; label: ReactNode; icon?: ReactNode; checked?: boolean; destructive?: boolean; disabled?: boolean; keepOpen?: boolean; hint?: string; onSelect: () => void }
  | { key: string; heading: string }
  | { key: string; separator: true };

function MenuList({ items, onDone }: { items: MenuItem[]; onDone: (restore: boolean) => void }) {
  return (
    <div className="p-1">
      {items.map((it) => {
        if ("heading" in it) return <p key={it.key} className="px-2.5 pb-1 pt-2 text-[11px] font-medium uppercase tracking-wide text-muted-foreground">{it.heading}</p>;
        if ("separator" in it) return <div key={it.key} role="separator" className="-mx-1 my-1 h-px bg-border" />;
        return (
          <button
            key={it.key}
            type="button"
            role={it.checked === undefined ? "menuitem" : "menuitemcheckbox"}
            aria-checked={it.checked}
            disabled={it.disabled}
            tabIndex={-1}
            onClick={() => {
              it.onSelect();
              if (!it.keepOpen) onDone(true);
            }}
            className={cn("flex min-h-10 w-full items-center gap-2.5 rounded-lg px-2.5 text-start outline-none hover:bg-muted focus:bg-muted disabled:opacity-40 [&_svg]:size-4 [&_svg]:shrink-0", it.destructive && "text-destructive")}
          >
            {it.checked !== undefined && (
              <span className={cn("grid size-4 place-items-center rounded border transition-colors", it.checked ? "border-primary bg-primary text-primary-foreground" : "border-input")}>{it.checked && <Check className="size-3" strokeWidth={3} />}</span>
            )}
            {it.icon && <span className={cn(!it.destructive && "text-muted-foreground")}>{it.icon}</span>}
            <span className="min-w-0 flex-1 truncate">{it.label}</span>
            {it.hint && <span className="text-xs text-muted-foreground">{it.hint}</span>}
          </button>
        );
      })}
    </div>
  );
}

/* ============================================================================
   Filter editors
   ========================================================================== */

export type FacetOption = { value: string; label: string; count: number; tone?: Tone };

/** Two thumbs on one track. Pointer and keyboard (arrows, Shift = x10, Home/End); always left-to-right like the numbers it sets. */
function DualRange({ min, max, step, value, onChange, labels: [loLabel, hiLabel] }: { min: number; max: number; step: number; value: [number, number]; onChange: (v: [number, number]) => void; labels: [string, string] }) {
  const track = useRef<HTMLDivElement>(null);
  const active = useRef<0 | 1>(0);
  const span = Math.max(max - min, 1e-9);
  const pct = (v: number) => ((v - min) / span) * 100;
  const snap = (v: number) => Math.min(max, Math.max(min, Math.round((v - min) / step) * step + min));
  const set = (which: 0 | 1, v: number) => {
    const next: [number, number] = [...value];
    next[which] = which === 0 ? Math.min(snap(v), value[1]) : Math.max(snap(v), value[0]);
    if (next[0] !== value[0] || next[1] !== value[1]) onChange(next);
  };
  const fromX = (x: number) => {
    const r = track.current!.getBoundingClientRect();
    return min + ((x - r.left) / r.width) * span;
  };
  const down = (e: ReactPointerEvent<HTMLDivElement>) => {
    const v = fromX(e.clientX);
    active.current = Math.abs(v - value[0]) <= Math.abs(v - value[1]) ? (v > value[1] ? 1 : 0) : 1;
    e.currentTarget.setPointerCapture(e.pointerId);
    set(active.current, v);
  };
  const move = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (e.currentTarget.hasPointerCapture(e.pointerId)) set(active.current, fromX(e.clientX));
  };
  const key = (which: 0 | 1) => (e: ReactKeyboardEvent) => {
    const big = e.shiftKey ? 10 : 1;
    const d = e.key === "ArrowRight" || e.key === "ArrowUp" ? step * big : e.key === "ArrowLeft" || e.key === "ArrowDown" ? -step * big : 0;
    if (d) set(which, value[which] + d);
    else if (e.key === "Home") set(which, min);
    else if (e.key === "End") set(which, max);
    else return;
    e.preventDefault();
  };
  return (
    <div dir="ltr" className="px-2 py-3">
      <div ref={track} onPointerDown={down} onPointerMove={move} className="relative h-5 cursor-pointer touch-none select-none">
        <div className="absolute inset-x-0 top-1/2 h-1 -translate-y-1/2 rounded-full bg-muted" />
        <div className="absolute top-1/2 h-1 -translate-y-1/2 rounded-full bg-primary" style={{ left: `${pct(value[0])}%`, width: `${pct(value[1]) - pct(value[0])}%` }} />
        {([0, 1] as const).map((w) => (
          <button
            key={w}
            type="button"
            role="slider"
            aria-label={w === 0 ? loLabel : hiLabel}
            aria-valuemin={min}
            aria-valuemax={max}
            aria-valuenow={value[w]}
            onKeyDown={key(w)}
            onPointerDown={() => (active.current = w)}
            className={cn("absolute top-1/2 size-5 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-primary bg-background shadow-card transition-transform active:scale-110", FOCUS)}
            style={{ left: `${pct(value[w])}%`, zIndex: w === 1 && value[0] >= max ? 0 : 1 }}
          />
        ))}
      </div>
    </div>
  );
}

function TextFilter({ value, onChange, labels }: { value: FilterValue | undefined; onChange: (v: FilterValue | undefined) => void; labels: GridLabels }) {
  const q = value?.kind === "text" ? value.query : "";
  return (
    <div className="p-3">
      <input data-autofocus value={q} onChange={(e) => onChange(e.target.value ? { kind: "text", query: e.target.value } : undefined)} placeholder={labels.contains} aria-label={labels.contains} className={FIELD_INPUT} />
    </div>
  );
}

function SelectFilter({ value, onChange, facets, labels, tick }: { value: FilterValue | undefined; onChange: (v: FilterValue | undefined) => void; facets: FacetOption[]; labels: GridLabels; tick: () => void }) {
  const [q, setQ] = useState("");
  const selected = value?.kind === "select" ? value.values : [];
  const shown = facets.filter((f) => normalizeSearch(f.label).includes(normalizeSearch(q).trim()));
  const toggle = (v: string) => {
    tick();
    const next = selected.includes(v) ? selected.filter((s) => s !== v) : [...selected, v];
    onChange(next.length ? { kind: "select", values: next } : undefined);
  };
  return (
    <div className="flex flex-col">
      {facets.length > 7 && (
        <div className="border-b p-2">
          <input data-autofocus value={q} onChange={(e) => setQ(e.target.value)} placeholder={labels.searchOptions} aria-label={labels.searchOptions} className={FIELD_INPUT} />
        </div>
      )}
      <ul role="group" aria-label={labels.selectOptions} className="max-h-64 overflow-y-auto p-1">
        {shown.length === 0 && <li className="px-3 py-4 text-center text-xs text-muted-foreground">{labels.noOptions}</li>}
        {shown.map((f) => {
          const on = selected.includes(f.value);
          return (
            <li key={f.value}>
              <button type="button" role="checkbox" aria-checked={on} onClick={() => toggle(f.value)} className={cn("flex min-h-10 w-full items-center gap-2.5 rounded-lg px-2 text-start hover:bg-muted", FOCUS)}>
                <span className={cn("grid size-4 shrink-0 place-items-center rounded border transition-colors", on ? "border-primary bg-primary text-primary-foreground" : "border-input")}>{on && <Check className="size-3" strokeWidth={3} />}</span>
                {f.tone && <span aria-hidden className={cn("size-2 shrink-0 rounded-full", TONE_DOT[f.tone])} />}
                <span className="min-w-0 flex-1 truncate">{f.label}</span>
                <span className="text-xs tabular-nums text-muted-foreground">{f.count}</span>
              </button>
            </li>
          );
        })}
      </ul>
      {selected.length > 0 && (
        <div className="border-t p-1.5">
          <button type="button" onClick={() => onChange(undefined)} className={cn("h-8 w-full rounded-md text-xs font-medium text-muted-foreground hover:bg-muted hover:text-foreground", FOCUS)}>
            {labels.clearFilters}
          </button>
        </div>
      )}
    </div>
  );
}

function NumberField({ value, placeholder, onCommit, label }: { value: number | undefined; placeholder: string; onCommit: (n: number | undefined) => void; label: string }) {
  const [draft, setDraft] = useState(value == null ? "" : String(value));
  useEffect(() => setDraft(value == null ? "" : String(value)), [value]);
  const commit = () => {
    const t = toLatinDigits(draft).replace(/[^\d.-]/g, "");
    const n = t === "" ? undefined : Number(t);
    onCommit(n != null && Number.isFinite(n) ? n : undefined);
  };
  return (
    <input
      dir="ltr"
      inputMode="decimal"
      value={draft}
      aria-label={label}
      placeholder={placeholder}
      onChange={(e) => setDraft(e.target.value)}
      onBlur={commit}
      onKeyDown={(e) => {
        if (e.key === "Enter") commit();
      }}
      className={cn(FIELD_INPUT, "tabular-nums")}
    />
  );
}

function RangeFilter({ value, onChange, domain, format, labels }: { value: FilterValue | undefined; onChange: (v: FilterValue | undefined) => void; domain: { min: number; max: number }; format: (n: number) => string; labels: GridLabels }) {
  const v = value?.kind === "range" ? value : { kind: "range" as const };
  const step = niceStep(domain.max - domain.min);
  const lo = v.min ?? domain.min;
  const hi = v.max ?? domain.max;
  const emit = (min: number | undefined, max: number | undefined) => {
    const a = min != null && min > domain.min ? min : undefined;
    const b = max != null && max < domain.max ? max : undefined;
    onChange(a == null && b == null ? undefined : { kind: "range", min: a, max: b });
  };
  return (
    <div className="p-3">
      <DualRange min={domain.min} max={domain.max} step={step} value={[lo, hi]} onChange={([a, b]) => emit(a, b)} labels={[labels.min, labels.max]} />
      <div className="mt-1 flex items-center gap-2">
        <NumberField value={v.min} placeholder={format(domain.min)} label={labels.min} onCommit={(n) => emit(n, v.max)} />
        <span aria-hidden className="text-muted-foreground">–</span>
        <NumberField value={v.max} placeholder={format(domain.max)} label={labels.max} onCommit={(n) => emit(v.min, n)} />
      </div>
    </div>
  );
}

/** A compact month calendar that picks a from/to range (first press starts, second ends). Arrow keys move by day and week. */
function RangeCalendar({ from, to, onChange, anchor, fmt }: { from?: string; to?: string; onChange: (from?: string, to?: string) => void; anchor: string; fmt: Fmt }) {
  const start = from ?? to ?? anchor;
  const [view, setView] = useState(() => {
    const d = isoToDate(start);
    return { y: d.getUTCFullYear(), m: d.getUTCMonth() };
  });
  const [focusIso, setFocusIso] = useState(start);
  const grid = useRef<HTMLDivElement>(null);
  const refocus = useRef(false);
  const first = new Date(Date.UTC(view.y, view.m, 1));
  const lead = (first.getUTCDay() + 6) % 7; // Monday first
  const cells = Array.from({ length: 42 }, (_, i) => new Date(Date.UTC(view.y, view.m, 1 - lead + i)));
  const monthTitle = df(fmt.locale, { month: "long", year: "numeric", timeZone: "UTC" }).format(first);
  const weekdays = Array.from({ length: 7 }, (_, i) => df(fmt.locale, { weekday: "narrow", timeZone: "UTC" }).format(new Date(Date.UTC(2024, 0, 1 + i))));
  const shift = (n: number) => setView((v) => ({ y: v.y + Math.floor((v.m + n) / 12), m: (((v.m + n) % 12) + 12) % 12 }));
  const pick = (iso: string) => {
    if (!from || to) onChange(iso, undefined);
    else if (iso < from) onChange(iso, from);
    else onChange(from, iso);
  };
  useEffect(() => {
    if (!refocus.current) return;
    refocus.current = false;
    grid.current?.querySelector<HTMLElement>(`[data-iso="${focusIso}"]`)?.focus();
  }, [focusIso, view]);
  const key = (e: ReactKeyboardEvent) => {
    const d = isoToDate(focusIso);
    const by = e.key === "ArrowRight" ? 1 : e.key === "ArrowLeft" ? -1 : e.key === "ArrowDown" ? 7 : e.key === "ArrowUp" ? -7 : 0;
    if (!by) return;
    e.preventDefault();
    d.setUTCDate(d.getUTCDate() + by);
    refocus.current = true;
    setFocusIso(d.toISOString().slice(0, 10));
    setView({ y: d.getUTCFullYear(), m: d.getUTCMonth() });
  };
  return (
    <div className="p-3">
      <div className="mb-2 flex items-center justify-between">
        <button type="button" aria-label="Previous month" onClick={() => shift(-1)} className={ICON_BTN}>
          <ChevronLeft className="rtl:rotate-180" />
        </button>
        <span aria-live="polite" className="text-sm font-medium">{monthTitle}</span>
        <button type="button" aria-label="Next month" onClick={() => shift(1)} className={ICON_BTN}>
          <ChevronRight className="rtl:rotate-180" />
        </button>
      </div>
      <div className="grid grid-cols-7 text-center text-[11px] text-muted-foreground" aria-hidden>
        {weekdays.map((w, i) => <span key={i} className="py-1">{w}</span>)}
      </div>
      <div ref={grid} role="grid" onKeyDown={key} className="grid grid-cols-7">
        {cells.map((d) => {
          const iso = d.toISOString().slice(0, 10);
          const inMonth = d.getUTCMonth() === view.m;
          const end = iso === from || iso === to;
          const between = from && to && iso > from && iso < to;
          return (
            <div key={iso} role="gridcell" className={cn("relative", between && "bg-primary/10", iso === from && to && "rounded-s-full bg-primary/10", iso === to && from && "rounded-e-full bg-primary/10")}>
              <button
                type="button"
                data-iso={iso}
                tabIndex={iso === focusIso ? 0 : -1}
                aria-pressed={end}
                aria-label={df(fmt.locale, { dateStyle: "full", timeZone: "UTC" }).format(d)}
                onFocus={() => setFocusIso(iso)}
                onClick={() => pick(iso)}
                className={cn("grid size-9 w-full place-items-center rounded-full text-xs tabular-nums transition-colors", inMonth ? "text-foreground" : "text-muted-foreground/50", end ? "bg-primary font-semibold text-primary-foreground" : "hover:bg-muted", FOCUS)}
              >
                {d.getUTCDate()}
              </button>
            </div>
          );
        })}
      </div>
      <p className="mt-2 text-center text-xs tabular-nums text-muted-foreground">{from ? `${formatDate(from, fmt)}${to ? ` – ${formatDate(to, fmt)}` : " – …"}` : " "}</p>
    </div>
  );
}

type FilterEditorProps = {
  kind: "text" | "select" | "range" | "date";
  value: FilterValue | undefined;
  onChange: (v: FilterValue | undefined) => void;
  facets: FacetOption[];
  domain: { min: number; max: number } | null;
  dateAnchor: string;
  format: (n: number) => string;
  fmt: Fmt;
  tick: () => void;
};

function FilterEditor({ kind, value, onChange, facets, domain, dateAnchor, format, fmt, tick }: FilterEditorProps) {
  const labels = fmt.labels;
  if (kind === "text") return <TextFilter value={value} onChange={onChange} labels={labels} />;
  if (kind === "select") return <SelectFilter value={value} onChange={onChange} facets={facets} labels={labels} tick={tick} />;
  if (kind === "range") return domain ? <RangeFilter value={value} onChange={onChange} domain={domain} format={format} labels={labels} /> : null;
  const v = value?.kind === "date" ? value : { kind: "date" as const };
  return <RangeCalendar from={v.from} to={v.to} anchor={dateAnchor} fmt={fmt} onChange={(from, to) => onChange(from || to ? { kind: "date", from, to } : undefined)} />;
}

/* ============================================================================
   Cells and inline editors
   ========================================================================== */

function ProgressBar({ value }: { value: number }) {
  const v = Math.min(100, Math.max(0, value));
  return (
    <span data-fit className="flex w-full max-w-36 items-center gap-2">
      <span className="h-1.5 flex-1 overflow-hidden rounded-full bg-muted" aria-hidden>
        <motion.span initial={false} animate={{ width: `${v}%` }} transition={{ type: "spring", stiffness: 160, damping: 24 }} className={cn("block h-full rounded-full", v >= 100 ? "bg-success" : "bg-primary")} />
      </span>
      <span dir="ltr" className="w-9 text-end text-xs tabular-nums text-muted-foreground">{Math.round(v)}%</span>
    </span>
  );
}

function CellView<T>({ col, row, query, fmt, onToggle }: { col: ColumnDef<T>; row: T; query: string; fmt: Fmt; onToggle?: (v: boolean) => void }) {
  const v = col.accessor(row);
  const text = textOf(col, v, fmt);
  const hl = (s: string) => <Highlight text={s} query={query} />;
  if (col.cell) return <>{col.cell(row, { query, text, highlight: hl })}</>;
  const type = typeOf(col);
  if (type === "boolean") {
    if (onToggle) return <SwitchBtn checked={Boolean(v)} label={col.header} onChange={onToggle} tabbable={false} />;
    return v ? <Check aria-label={fmt.labels.yes} className="size-4 text-success" /> : <Minus aria-label={fmt.labels.no} className="size-4 text-muted-foreground/50" />;
  }
  if (isEmpty(v)) return <span data-fit className="text-muted-foreground/60">—</span>;
  switch (type) {
    case "number":
    case "money":
      return <span data-fit dir="ltr" className="block max-w-full truncate tabular-nums">{hl(text)}</span>;
    case "date":
      return <span data-fit dir="ltr" className="block max-w-full truncate tabular-nums text-muted-foreground">{hl(text)}</span>;
    case "progress":
      return <ProgressBar value={Number(v)} />;
    case "status": {
      const o = optionOf(col, v);
      return <Chip tone={o?.tone}>{hl(o?.label ?? String(v))}</Chip>;
    }
    case "tag": {
      const tags = Array.isArray(v) ? v : [String(v)];
      return (
        <span data-fit className="flex max-w-full items-center gap-1" title={tags.join(", ")}>
          {tags.slice(0, 2).map((t) => (
            <span key={t} className="truncate rounded-md border bg-background px-1.5 py-px text-xs text-muted-foreground">{hl(t)}</span>
          ))}
          {tags.length > 2 && <span className="shrink-0 text-xs text-muted-foreground">{fmt.labels.more(tags.length - 2)}</span>}
        </span>
      );
    }
    default:
      return <span data-fit className="block max-w-full truncate">{hl(text)}</span>;
  }
}

const specOf = <T,>(col: ColumnDef<T>): EditableSpec<T> => (typeof col.editable === "object" ? col.editable : {});
const editorOf = <T,>(col: ColumnDef<T>): EditorKind => {
  const s = specOf(col).editor;
  if (s) return s;
  const t = typeOf(col);
  return t === "number" || t === "money" || t === "progress" ? "number" : t === "status" ? "status" : t === "date" ? "date" : "text";
};

type Move = "none" | "next" | "prev" | "blur";

/** The editor that replaces a cell: Enter saves, Escape cancels, Tab saves and moves on, invalid input shakes. */
function CellEditor<T>({ col, row, seed, fmt, onCommit, onCancel }: { col: ColumnDef<T>; row: T; seed?: string; fmt: Fmt; onCommit: (value: CellValue, move: Move) => string | null; onCancel: (viaBlur: boolean) => void }) {
  const spec = specOf(col);
  const kind = editorOf(col);
  const current = col.accessor(row);
  const options = spec.options ?? col.options ?? [];
  const [draft, setDraft] = useState(seed ?? (current == null ? (kind === "status" || kind === "select" ? (options[0]?.value ?? "") : "") : String(current)));
  const [error, setError] = useState<string | null>(null);
  const done = useRef(false);
  const field = useRef<HTMLInputElement & HTMLSelectElement>(null);
  const box = useRef<HTMLDivElement>(null);
  const errId = useId();

  useEffect(() => {
    const el = field.current;
    if (!el) return;
    el.focus();
    if (seed == null && "select" in el && kind !== "date" && kind !== "select" && kind !== "status") el.select();
    // Typed-over cells put the caret after the first character.
  }, [seed, kind]);

  const attempt = (move: Move, raw = draft) => {
    if (done.current) return;
    let value: CellValue;
    if (kind === "number") {
      const t = toLatinDigits(raw).replace(/[^\d.-]/g, "");
      if (t === "") value = null;
      else if (!Number.isFinite(Number(t))) value = Number.NaN;
      else value = Number(t);
      if (typeof value === "number" && Number.isNaN(value)) return fail(fmt.labels.invalidNumber);
    } else value = kind === "text" ? raw.trim() : raw;
    const err = onCommit(value, move);
    if (err) return fail(err);
    done.current = true;
  };
  const fail = (msg: string) => {
    setError(msg);
    if (box.current) animate(box.current, { x: [0, -5, 5, -4, 3, 0] }, { duration: 0.34 });
  };
  const cancel = (viaBlur = false) => {
    if (done.current) return;
    done.current = true;
    onCancel(viaBlur);
  };

  const onKeyDown = (e: ReactKeyboardEvent) => {
    e.stopPropagation();
    if (e.key === "Enter") {
      e.preventDefault();
      attempt("none");
    } else if (e.key === "Escape") {
      e.preventDefault();
      cancel();
    } else if (e.key === "Tab") {
      e.preventDefault();
      attempt(e.shiftKey ? "prev" : "next");
    } else if (kind === "number" && (e.key === "ArrowUp" || e.key === "ArrowDown")) {
      e.preventDefault();
      const n = Number(toLatinDigits(draft).replace(/[^\d.-]/g, "")) || 0;
      setDraft(String(Math.round((n + (e.key === "ArrowUp" ? 1 : -1) * (e.shiftKey ? 10 : 1)) * 100) / 100));
    }
  };

  const common = {
    ref: field,
    "aria-label": col.header,
    "aria-invalid": error ? true : undefined,
    "aria-describedby": error ? errId : undefined,
    onKeyDown,
    onBlur: () => {
      if (done.current) return;
      if (error) cancel(true);
      else {
        attempt("blur");
        if (!done.current) cancel(true);
      }
    },
    className: cn("h-8 w-full min-w-0 rounded-md border bg-background px-2 text-sm shadow-card", error ? "border-destructive" : "border-primary", FOCUS),
  };

  return (
    <div ref={box} data-editor className="relative w-full">
      {kind === "select" || kind === "status" ? (
        <select
          {...common}
          value={draft}
          onChange={(e) => {
            setDraft(e.target.value);
            attempt("none", e.target.value);
          }}
        >
          {options.map((o) => (
            <option key={o.value} value={o.value}>
              {o.label}
            </option>
          ))}
        </select>
      ) : (
        <input
          {...common}
          type={kind === "date" ? "date" : "text"}
          dir={kind === "text" ? undefined : "ltr"}
          inputMode={kind === "number" ? "decimal" : undefined}
          value={draft}
          onChange={(e) => {
            setDraft(kind === "number" ? toLatinDigits(e.target.value).replace(/[^\d.-]/g, "") : e.target.value);
            if (error) setError(null);
          }}
          className={cn(common.className, kind === "number" && "text-end tabular-nums")}
        />
      )}
      {error && (
        <div id={errId} role="alert" className="absolute start-0 top-full z-40 mt-1 flex w-max max-w-56 items-center gap-1.5 rounded-md border border-destructive/40 bg-popover px-2 py-1 text-xs text-destructive shadow-raised">
          <CircleAlert className="size-3.5 shrink-0" />
          {error}
        </div>
      )}
    </div>
  );
}

/* ============================================================================
   Saved views and pager
   ========================================================================== */

function loadViews(key: string | undefined, initial: SavedView[] | undefined): SavedView[] {
  if (key) {
    try {
      const raw = localStorage.getItem(`data-grid:${key}:views`);
      if (raw) return JSON.parse(raw) as SavedView[];
    } catch {
      /* private mode or bad JSON: fall back to the initial views */
    }
  }
  return initial ?? [];
}

const sameJson = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);

function pageList(current: number, count: number): (number | "gap")[] {
  if (count <= 7) return Array.from({ length: count }, (_, i) => i + 1);
  const set = new Set([1, count, current - 1, current, current + 1]);
  if (current <= 3) [2, 3, 4].forEach((n) => set.add(n));
  if (current >= count - 2) [count - 1, count - 2, count - 3].forEach((n) => set.add(n));
  const list = [...set].filter((n) => n >= 1 && n <= count).sort((a, b) => a - b);
  const out: (number | "gap")[] = [];
  list.forEach((n, i) => {
    if (i > 0 && n - list[i - 1] > 1) out.push("gap");
    out.push(n);
  });
  return out;
}

function Pager({
  labels,
  total,
  all,
  from,
  to,
  pageNo,
  pageCount,
  pageSize,
  sizes,
  infinite,
  compact,
  onPage,
  onSize,
  onMore,
}: {
  labels: GridLabels;
  total: number;
  all: number;
  from: number;
  to: number;
  pageNo: number;
  pageCount: number;
  pageSize: number;
  sizes: number[];
  infinite: boolean;
  compact: boolean;
  onPage: (n: number) => void;
  onSize: (n: number) => void;
  onMore: () => void;
}) {
  const [jump, setJump] = useState("");
  const pid = useId();
  const nav = cn(ICON_BTN, "size-9 border bg-card shadow-card");
  const summary = total === 0 ? labels.showingAll(0) : infinite ? labels.showingAll(to) + ` / ${total}` : labels.showing(from, to, total);
  return (
    <div className="dg-noprint flex flex-wrap items-center gap-x-4 gap-y-2 border-t px-3 py-2.5 text-xs text-muted-foreground">
      <p aria-live="off" className="tabular-nums">
        {summary}
        {all !== total && <span className="ms-1.5 opacity-80">({labels.filteredFrom(all)})</span>}
      </p>
      <div className="ms-auto flex flex-wrap items-center gap-2">
        {!compact && (
          <label className="flex items-center gap-1.5">
            <span>{labels.rowsPerPage}</span>
            <select value={pageSize} onChange={(e) => onSize(Number(e.target.value))} className={cn("h-9 rounded-lg border bg-card px-2 text-sm text-foreground shadow-card", FOCUS)}>
              {sizes.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
          </label>
        )}
        {infinite ? (
          to < total && (
            <button type="button" onClick={onMore} className={cn(BTN, "text-xs")}>
              <ChevronDown />
              {labels.loadMore}
            </button>
          )
        ) : (
          <nav aria-label={labels.page} className="flex items-center gap-1">
            <button type="button" aria-label={labels.first} disabled={pageNo <= 1} onClick={() => onPage(1)} className={nav}>
              <ChevronsLeft className="rtl:rotate-180" />
            </button>
            <button type="button" aria-label={labels.previous} disabled={pageNo <= 1} onClick={() => onPage(pageNo - 1)} className={nav}>
              <ChevronLeft className="rtl:rotate-180" />
            </button>
            {compact ? (
              <span className="px-2 tabular-nums text-foreground">{labels.pageOf(pageNo, pageCount)}</span>
            ) : (
              pageList(pageNo, pageCount).map((p, i) =>
                p === "gap" ? (
                  <span key={`g${i}`} aria-hidden className="w-6 text-center">
                    …
                  </span>
                ) : (
                  <button key={p} type="button" aria-label={`${labels.page} ${p}`} aria-current={p === pageNo ? "page" : undefined} onClick={() => onPage(p)} className={cn("relative size-9 rounded-lg text-sm tabular-nums transition-colors", FOCUS, p === pageNo ? "text-primary-foreground" : "text-foreground hover:bg-muted")}>
                    {p === pageNo && <motion.span layoutId={`${pid}-pill`} transition={SPRING} className="absolute inset-0 -z-0 rounded-lg bg-primary" />}
                    <span className="relative">{p}</span>
                  </button>
                ),
              )
            )}
            <button type="button" aria-label={labels.next} disabled={pageNo >= pageCount} onClick={() => onPage(pageNo + 1)} className={nav}>
              <ChevronRight className="rtl:rotate-180" />
            </button>
            <button type="button" aria-label={labels.last} disabled={pageNo >= pageCount} onClick={() => onPage(pageCount)} className={nav}>
              <ChevronsRight className="rtl:rotate-180" />
            </button>
            {!compact && pageCount > 7 && (
              <input
                dir="ltr"
                inputMode="numeric"
                value={jump}
                aria-label={labels.goToPage}
                placeholder="#"
                onChange={(e) => setJump(e.target.value.replace(/\D/g, ""))}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && jump) {
                    onPage(Math.min(pageCount, Math.max(1, Number(jump))));
                    setJump("");
                  }
                }}
                className={cn(FIELD_INPUT, "ms-1 h-9 w-14 text-center tabular-nums")}
              />
            )}
          </nav>
        )}
      </div>
    </div>
  );
}

/* ============================================================================
   Overlay panels: filters, columns, display, views
   ========================================================================== */

function PanelTitle({ children, onBack, back }: { children: ReactNode; onBack?: () => void; back?: string }) {
  return (
    <div className="flex items-center gap-1 border-b px-2 py-1.5">
      {onBack && (
        <button type="button" aria-label={back} onClick={onBack} className={ICON_BTN}>
          <ChevronLeft className="rtl:rotate-180" />
        </button>
      )}
      <h3 className={cn("flex-1 truncate text-sm font-medium", !onBack && "px-1.5")}>{children}</h3>
    </div>
  );
}

type FilterCol = { id: string; header: string; kind: "text" | "select" | "range" | "date"; summary: string | null };

function FiltersPanel({ cols, initialCol, labels, editor, onClearAll, hasActive }: { cols: FilterCol[]; initialCol: string | null; labels: GridLabels; editor: (id: string) => ReactNode; onClearAll: () => void; hasActive: boolean }) {
  const [col, setCol] = useState<string | null>(initialCol);
  const current = cols.find((c) => c.id === col);
  if (current) {
    return (
      <div>
        <PanelTitle onBack={initialCol ? undefined : () => setCol(null)} back={labels.back}>
          {current.header}
        </PanelTitle>
        {editor(current.id)}
      </div>
    );
  }
  return (
    <div>
      <PanelTitle>{labels.filterBy}</PanelTitle>
      {cols.length === 0 && <p className="p-4 text-center text-xs text-muted-foreground">{labels.noFilterable}</p>}
      <ul className="p-1">
        {cols.map((c) => (
          <li key={c.id}>
            <button type="button" onClick={() => setCol(c.id)} className={cn("flex min-h-11 w-full items-center gap-2 rounded-lg px-2.5 text-start hover:bg-muted", FOCUS)}>
              <span className="min-w-0 flex-1">
                <span className="block truncate">{c.header}</span>
                {c.summary && <span className="block truncate text-xs text-primary">{c.summary}</span>}
              </span>
              <ChevronRight className="size-4 text-muted-foreground rtl:rotate-180" />
            </button>
          </li>
        ))}
      </ul>
      {hasActive && (
        <div className="border-t p-1.5">
          <button type="button" onClick={onClearAll} className={cn("h-9 w-full rounded-lg text-sm font-medium text-destructive hover:bg-muted", FOCUS)}>
            {labels.clearAll}
          </button>
        </div>
      )}
    </div>
  );
}

function ColumnsPanel({ items, labels, onToggle, onMove, onShowAll, onReset }: { items: { id: string; header: string; shown: boolean; locked: boolean }[]; labels: GridLabels; onToggle: (id: string) => void; onMove: (id: string, delta: -1 | 1) => void; onShowAll: () => void; onReset: () => void }) {
  const [q, setQ] = useState("");
  const list = items.filter((i) => normalizeSearch(i.header).includes(normalizeSearch(q).trim()));
  return (
    <div>
      <div className="border-b p-2">
        <input data-autofocus value={q} onChange={(e) => setQ(e.target.value)} placeholder={labels.searchColumns} aria-label={labels.searchColumns} className={FIELD_INPUT} />
      </div>
      <ul className="max-h-72 overflow-y-auto p-1">
        {list.map((c, i) => (
          <li key={c.id} className="flex items-center gap-1 rounded-lg hover:bg-muted">
            <button type="button" role="checkbox" aria-checked={c.shown} disabled={c.locked} onClick={() => onToggle(c.id)} className={cn("flex min-h-10 min-w-0 flex-1 items-center gap-2.5 rounded-lg px-2 text-start disabled:opacity-60", FOCUS)}>
              <span className={cn("grid size-4 shrink-0 place-items-center rounded border transition-colors", c.shown ? "border-primary bg-primary text-primary-foreground" : "border-input")}>{c.shown && <Check className="size-3" strokeWidth={3} />}</span>
              <span className="truncate">{c.header}</span>
            </button>
            {q === "" && (
              <>
                <button type="button" aria-label={`${labels.moveUp}: ${c.header}`} disabled={i === 0} onClick={() => onMove(c.id, -1)} className={cn(ICON_BTN, "size-7")}>
                  <ChevronUp />
                </button>
                <button type="button" aria-label={`${labels.moveDown}: ${c.header}`} disabled={i === list.length - 1} onClick={() => onMove(c.id, 1)} className={cn(ICON_BTN, "size-7")}>
                  <ChevronDown />
                </button>
              </>
            )}
          </li>
        ))}
      </ul>
      <div className="flex items-center justify-between gap-2 border-t p-1.5">
        <button type="button" onClick={onShowAll} className={cn("h-8 rounded-md px-2.5 text-xs font-medium hover:bg-muted", FOCUS)}>
          {labels.showAll}
        </button>
        <button type="button" onClick={onReset} className={cn("inline-flex h-8 items-center gap-1.5 rounded-md px-2.5 text-xs font-medium text-muted-foreground hover:bg-muted hover:text-foreground", FOCUS)}>
          <RotateCcw className="size-3.5" />
          {labels.reset}
        </button>
      </div>
    </div>
  );
}

function ViewsPanel({ views, activeId, labels, onApply, onSave, onRename, onDelete, onDefault }: { views: SavedView[]; activeId: string | null; labels: GridLabels; onApply: (v: SavedView) => void; onSave: (name: string) => void; onRename: (id: string, name: string) => void; onDelete: (id: string) => void; onDefault: (id: string) => void }) {
  const [name, setName] = useState("");
  const [editing, setEditing] = useState<string | null>(null);
  const [draft, setDraft] = useState("");
  return (
    <div>
      <ul className="max-h-64 overflow-y-auto p-1">
        {views.length === 0 && <li className="px-3 py-5 text-center text-xs text-muted-foreground">{labels.noViews}</li>}
        {views.map((v) => (
          <li key={v.id} className="group/v flex items-center gap-0.5 rounded-lg hover:bg-muted">
            {editing === v.id ? (
              <input
                data-autofocus
                value={draft}
                aria-label={labels.rename}
                onChange={(e) => setDraft(e.target.value)}
                onBlur={() => setEditing(null)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && draft.trim()) {
                    onRename(v.id, draft.trim());
                    setEditing(null);
                  } else if (e.key === "Escape") {
                    e.stopPropagation();
                    setEditing(null);
                  }
                }}
                className={cn(FIELD_INPUT, "m-1 h-8 flex-1")}
              />
            ) : (
              <button type="button" onClick={() => onApply(v)} className={cn("flex min-h-10 min-w-0 flex-1 items-center gap-2 rounded-lg px-2 text-start", FOCUS)}>
                <Check className={cn("size-4 shrink-0 text-primary", activeId === v.id ? "opacity-100" : "opacity-0")} />
                <span className="truncate">{v.name}</span>
                {v.isDefault && <span className="rounded bg-accent px-1.5 text-[10px] font-medium text-accent-foreground">{labels.defaultView}</span>}
              </button>
            )}
            <button type="button" aria-label={`${v.isDefault ? labels.unsetDefault : labels.setDefault}: ${v.name}`} aria-pressed={Boolean(v.isDefault)} onClick={() => onDefault(v.id)} className={cn(ICON_BTN, "size-8", v.isDefault && "text-warning")}>
              <Star className={v.isDefault ? "fill-current" : undefined} />
            </button>
            <button
              type="button"
              aria-label={`${labels.rename}: ${v.name}`}
              onClick={() => {
                setEditing(v.id);
                setDraft(v.name);
              }}
              className={cn(ICON_BTN, "size-8")}
            >
              <Pencil />
            </button>
            <button type="button" aria-label={`${labels.delete}: ${v.name}`} onClick={() => onDelete(v.id)} className={cn(ICON_BTN, "size-8 hover:text-destructive")}>
              <Trash2 />
            </button>
          </li>
        ))}
      </ul>
      <form
        className="flex gap-1.5 border-t p-2"
        onSubmit={(e) => {
          e.preventDefault();
          if (name.trim()) {
            onSave(name.trim());
            setName("");
          }
        }}
      >
        <input value={name} onChange={(e) => setName(e.target.value)} placeholder={labels.viewName} aria-label={labels.viewName} className={FIELD_INPUT} />
        <button type="submit" disabled={!name.trim()} className={cn(BTN, "bg-primary text-primary-foreground hover:bg-primary/90")}>
          <Save />
          <span className="sr-only">{labels.saveCurrent}</span>
        </button>
      </form>
    </div>
  );
}

/* ============================================================================
   The grid
   ========================================================================== */

type OverlayKind = "filters" | "filter" | "columns" | "display" | "views" | "export" | "col" | "row" | "sort";
type OverlayState = { kind: OverlayKind; anchor: HTMLElement; colId?: string; rowId?: string };
type LItem<T> = { col: ColumnDef<T>; w: number; pin: PinSide; offset: number; edge: boolean };
type NavRow<T> = { type: "header" } | { type: "group"; key: string } | { type: "row"; row: T };
type Block<T> = { group: { key: string; label: string; all: T[]; collapsed: boolean } | null; rows: T[] };
type Toast = { id: number; message: string; action?: { label: string; run: () => void } };

export function DataGrid<T extends { id: string }>(props: DataGridProps<T>) {
  const {
    columns,
    getRowId,
    onRowsChange,
    rowActions,
    bulkActions,
    renderExpanded,
    onRowClick,
    groupable = [],
    pageSizeOptions = [10, 25, 50, 100],
    initialState,
    onStateChange,
    sound = false,
    emptyState,
    loading = false,
    error,
    onRetry,
    canSeeSensitive = false,
    selectable = true,
    persistKey,
    initialViews,
    locale = "en-US",
    currency = "USD",
    cardBreakpoint = 640,
    maxHeight = 520,
    className,
  } = props;

  const labels = useMemo<GridLabels>(() => ({ ...DEFAULT_LABELS, ...props.labels }), [props.labels]);
  const fmt = useMemo<Fmt>(() => ({ locale, currency, labels }), [locale, currency, labels]);
  const uid = useId();
  const reduce = useReducedMotion();
  const rid = useCallback((r: T) => (getRowId ? getRowId(r) : r.id), [getRowId]);
  const snd = useCallback(
    (name: SoundName, v?: number) => {
      if (sound) playSound(name, v);
    },
    [sound],
  );

  const rootRef = useRef<HTMLDivElement>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  const searchRef = useRef<HTMLInputElement>(null);

  // ---- rows: controlled through onRowsChange, otherwise kept here --------------------
  const [localRows, setLocalRows] = useState(props.rows);
  useEffect(() => setLocalRows(props.rows), [props.rows]);
  const rows = onRowsChange ? props.rows : localRows;
  const rowsRef = useRef(rows);
  rowsRef.current = rows;
  const onRowsRef = useRef(onRowsChange);
  onRowsRef.current = onRowsChange;
  const commitRows = useCallback((next: T[], change: GridChange<T>) => {
    rowsRef.current = next;
    if (onRowsRef.current) onRowsRef.current(next, change);
    else setLocalRows(next);
  }, []);

  // ---- persistent grid state ---------------------------------------------------------
  const defaultsFor = (): GridState => ({
    sort: [],
    filters: {},
    hidden: columns.filter((c) => c.defaultHidden).map((c) => c.id),
    order: columns.map((c) => c.id),
    widths: {},
    pins: {},
    density: "comfortable",
    zebra: false,
    groupBy: null,
    pageSize: pageSizeOptions[0] ?? 10,
    infinite: false,
    search: "",
  });
  const [views, setViews] = useState<SavedView[]>(() => loadViews(persistKey, initialViews));
  const [st, setSt] = useState<GridState>(() => {
    const def = views.find((v) => v.isDefault);
    return {
      ...defaultsFor(),
      ...(def && !initialState ? def.state : {}),
      ...initialState,
      ...(props.groupBy !== undefined ? { groupBy: props.groupBy } : {}),
      ...(props.density ? { density: props.density } : {}),
      ...(props.zebra !== undefined ? { zebra: props.zebra } : {}),
    };
  });
  const patch = useCallback((p: Partial<GridState>) => setSt((s) => ({ ...s, ...p })), []);
  useUpdateEffect(() => patch({ groupBy: props.groupBy ?? null }), [props.groupBy]);
  useUpdateEffect(() => {
    if (props.density) patch({ density: props.density });
  }, [props.density]);
  useUpdateEffect(() => {
    if (props.zebra !== undefined) patch({ zebra: props.zebra });
  }, [props.zebra]);

  const [searchInput, setSearchInput] = useState(initialState?.search ?? "");
  const query = useDebounced(searchInput, 160);

  const [page, setPage] = useState(1);
  const [selected, setSelected] = useState<Set<string>>(() => new Set());
  const [expanded, setExpanded] = useState<Set<string>>(() => new Set());
  const [collapsedGroups, setCollapsedGroups] = useState<Set<string>>(() => new Set());
  const [editing, setEditing] = useState<{ rowId: string; colId: string; seed?: string } | null>(null);
  const [nav, setNav] = useState({ r: 0, c: 0 });
  const [overlay, setOverlay] = useState<OverlayState | null>(null);
  const [toast, setToast] = useState<Toast | null>(null);
  const [live, setLive] = useState("");
  const [changed, setChanged] = useState<Set<string>>(() => new Set());
  const [flash, setFlash] = useState<{ key: string; n: number } | null>(null);
  const [printing, setPrinting] = useState(false);
  const [edges, setEdges] = useState({ start: false, end: false });
  const [drag, setDrag] = useState<{ id: string; label: string; x: number; y: number; ix: number | null; top: number; h: number } | null>(null);

  // ---- columns -----------------------------------------------------------------------
  const base = useMemo(() => columns.filter((c) => !c.sensitive || canSeeSensitive), [columns, canSeeSensitive]);
  const colMap = useMemo(() => new Map(base.map((c) => [c.id, c])), [base]);
  const orderedCols = useMemo(() => {
    const known = st.order.filter((id) => colMap.has(id));
    const rest = base.filter((c) => !st.order.includes(c.id)).map((c) => c.id);
    return [...known, ...rest].map((id) => colMap.get(id)!);
  }, [base, colMap, st.order]);
  const pinOf = useCallback((c: ColumnDef<T>): PinSide => st.pins[c.id] ?? c.pin ?? "none", [st.pins]);
  const shown = useMemo(() => {
    const vis = orderedCols.filter((c) => !st.hidden.includes(c.id));
    return [...vis.filter((c) => pinOf(c) === "start"), ...vis.filter((c) => pinOf(c) === "none"), ...vis.filter((c) => pinOf(c) === "end")];
  }, [orderedCols, st.hidden, pinOf]);

  const hasExpand = Boolean(renderExpanded);
  const hasCtrl = selectable || hasExpand;
  const ctrlW = hasCtrl ? (selectable && hasExpand ? 76 : 52) : 0;
  const layout = useMemo(() => {
    const items: LItem<T>[] = shown.map((col) => ({
      col,
      w: Math.min(col.maxWidth ?? 640, Math.max(col.minWidth ?? 72, st.widths[col.id] ?? col.width ?? DEFAULT_WIDTH[typeOf(col)])),
      pin: pinOf(col),
      offset: 0,
      edge: false,
    }));
    let acc = ctrlW;
    let lastStart: LItem<T> | undefined;
    for (const it of items) {
      if (it.pin === "start") {
        it.offset = acc;
        acc += it.w;
        lastStart = it;
      }
    }
    if (lastStart) lastStart.edge = true;
    acc = ACTIONS_W;
    let lastEnd: LItem<T> | undefined;
    for (let i = items.length - 1; i >= 0; i--) {
      if (items[i].pin === "end") {
        items[i].offset = acc;
        acc += items[i].w;
        lastEnd = items[i];
      }
    }
    if (lastEnd) lastEnd.edge = true;
    const template = [...(hasCtrl ? [`${ctrlW}px`] : []), ...items.map((it) => (it.pin === "none" ? `minmax(${it.w}px, ${it.w}fr)` : `${it.w}px`)), `${ACTIONS_W}px`].join(" ");
    const min = ctrlW + ACTIONS_W + items.reduce((a, it) => a + it.w, 0);
    return { items, template, min, startEdgeIsCtrl: !lastStart, endEdgeIsActions: !lastEnd };
  }, [shown, st.widths, pinOf, ctrlW, hasCtrl]);
  const ncols = shown.length + (hasCtrl ? 1 : 0) + 1;

  // ---- search, filter, sort, group, page ---------------------------------------------
  const words = useMemo(() => normalizeSearch(query).split(/\s+/).filter(Boolean), [query]);
  const haystack = useMemo(() => {
    const m = new Map<string, string>();
    if (words.length === 0) return m;
    for (const r of rows) m.set(rid(r), normalizeSearch(shown.map((c) => textOf(c, c.accessor(r), fmt)).join(" \u0001 ")));
    return m;
  }, [rows, shown, fmt, words, rid]);
  const activeFilters = useMemo(() => Object.entries(st.filters).flatMap(([id, f]) => (filterActive(f) && colMap.has(id) ? [{ col: colMap.get(id)!, f }] : [])), [st.filters, colMap]);
  const passesSearch = useCallback((r: T) => words.length === 0 || words.every((w) => haystack.get(rid(r))?.includes(w)), [words, haystack, rid]);
  const passesFilters = useCallback((r: T, skip?: string) => activeFilters.every(({ col, f }) => col.id === skip || passesFilter(col, col.accessor(r), f, fmt)), [activeFilters, fmt]);
  const filtered = useMemo(() => rows.filter((r) => passesSearch(r) && passesFilters(r)), [rows, passesSearch, passesFilters]);
  const sorted = useMemo(() => {
    const keys = st.sort.flatMap((k) => (colMap.has(k.id) ? [{ col: colMap.get(k.id)!, dir: k.dir === "asc" ? 1 : -1 }] : []));
    if (keys.length === 0) return filtered;
    return [...filtered].sort((a, b) => {
      for (const k of keys) {
        const va = k.col.accessor(a);
        const vb = k.col.accessor(b);
        const ea = isEmpty(va);
        const eb = isEmpty(vb);
        if (ea || eb) {
          if (ea && eb) continue;
          return ea ? 1 : -1; // empty values always sink
        }
        const c = compareValues(k.col, va, vb);
        if (c) return c * k.dir;
      }
      return 0;
    });
  }, [filtered, st.sort, colMap]);
  const groupCol = st.groupBy ? colMap.get(st.groupBy) : undefined;
  const groupKeyOf = useCallback(
    (r: T) => {
      if (!groupCol) return "";
      const v = groupCol.accessor(r);
      return isEmpty(v) ? "" : Array.isArray(v) ? v[0] : String(v);
    },
    [groupCol],
  );
  const groups = useMemo(() => {
    if (!groupCol) return null;
    const m = new Map<string, T[]>();
    for (const r of sorted) {
      const k = groupKeyOf(r);
      const list = m.get(k);
      if (list) list.push(r);
      else m.set(k, [r]);
    }
    return m;
  }, [groupCol, sorted, groupKeyOf]);
  const ordered = useMemo(() => (groups ? [...groups.values()].flat() : sorted), [groups, sorted]);

  const total = ordered.length;
  const pageCount = Math.max(1, Math.ceil(total / st.pageSize));
  const pageNo = Math.min(page, pageCount);
  const from = st.infinite ? 0 : (pageNo - 1) * st.pageSize;
  const to = Math.min(total, st.infinite ? pageNo * st.pageSize : from + st.pageSize);
  const pageRows = useMemo(() => (printing ? ordered : ordered.slice(from, to)), [printing, ordered, from, to]);
  const sortSig = JSON.stringify(st.sort);
  const filterSig = JSON.stringify(st.filters);
  useUpdateEffect(() => setPage(1), [query, filterSig, sortSig, st.pageSize, st.infinite, st.groupBy]);

  const blocks = useMemo<Block<T>[]>(() => {
    if (!groupCol || !groups) return [{ group: null, rows: pageRows }];
    const out: Block<T>[] = [];
    for (const r of pageRows) {
      const key = groupKeyOf(r);
      const last = out[out.length - 1];
      if (last?.group?.key === key) last.rows.push(r);
      else {
        const all = groups.get(key) ?? [];
        const v = all[0] ? groupCol.accessor(all[0]) : null;
        out.push({ group: { key, label: key === "" ? labels.empty : textOf(groupCol, Array.isArray(v) ? v[0] : v, fmt), all, collapsed: collapsedGroups.has(key) }, rows: [r] });
      }
    }
    return out;
  }, [groupCol, groups, pageRows, groupKeyOf, collapsedGroups, labels.empty, fmt]);

  const visibleRows = useMemo(() => blocks.flatMap((b) => (b.group?.collapsed ? [] : b.rows)), [blocks]);
  const navRows = useMemo(() => {
    const out: NavRow<T>[] = [{ type: "header" }];
    for (const b of blocks) {
      if (b.group) out.push({ type: "group", key: b.group.key });
      if (!b.group?.collapsed) for (const r of b.rows) out.push({ type: "row", row: r });
    }
    return out;
  }, [blocks]);
  const navRef = useRef({ navRows, ncols, visibleRows, shown, hasCtrl });
  navRef.current = { navRows, ncols, visibleRows, shown, hasCtrl };

  // ---- totals ------------------------------------------------------------------------
  const aggCols = useMemo(() => shown.filter((c) => c.aggregate), [shown]);
  const selectedRows = useMemo(() => (selected.size === 0 ? [] : ordered.filter((r) => selected.has(rid(r)))), [selected, ordered, rid]);
  const selCount = selectedRows.length;
  const totalsOf = useCallback((list: T[]) => Object.fromEntries(aggCols.map((c) => [c.id, aggregateOf(c.aggregate!, list.map((r) => c.accessor(r)))])) as Record<string, number | string | null>, [aggCols]);
  const filteredTotals = useMemo(() => totalsOf(ordered), [totalsOf, ordered]);
  const selectedTotals = useMemo(() => (selCount ? totalsOf(selectedRows) : null), [totalsOf, selectedRows, selCount]);

  // ---- measuring ---------------------------------------------------------------------
  const rootW = useElementWidth(rootRef);
  const narrow = rootW > 0 && rootW < cardBreakpoint;
  const viewW = useElementWidth(scrollRef, narrow);
  const [rtl, setRtl] = useState(false);
  useLayoutEffect(() => {
    if (rootRef.current) setRtl(getComputedStyle(rootRef.current).direction === "rtl");
  });
  const updateEdges = useCallback(() => {
    const el = scrollRef.current;
    if (!el) return;
    const abs = Math.abs(el.scrollLeft);
    const s = abs > 1;
    const e = abs + el.clientWidth < el.scrollWidth - 1;
    setEdges((p) => (p.start === s && p.end === e ? p : { start: s, end: e }));
  }, []);
  useLayoutEffect(updateEdges, [updateEdges, layout.min, viewW, narrow]);

  // ---- helpers for announcements, toasts, overlays -------------------------------------
  const announce = useCallback((m: string) => setLive((p) => (p === m ? `${m}​` : m)), []);
  const toastTimer = useRef<number | undefined>(undefined);
  const showToast = useCallback((message: string, action?: Toast["action"]) => {
    window.clearTimeout(toastTimer.current);
    setToast({ id: Date.now() + Math.random(), message, action });
    toastTimer.current = window.setTimeout(() => setToast(null), 5200);
  }, []);
  useEffect(() => () => window.clearTimeout(toastTimer.current), []);

  const overlayRef = useRef(overlay);
  overlayRef.current = overlay;
  const closeOverlay = useCallback(
    (restore: boolean) => {
      const o = overlayRef.current;
      if (!o) return;
      overlayRef.current = null;
      setOverlay(null);
      snd("close");
      if (restore)
        requestAnimationFrame(() => {
          if (o.anchor.isConnected) o.anchor.focus({ preventScroll: true });
        });
    },
    [snd],
  );
  const openOverlay = (kind: OverlayKind, anchor: HTMLElement, extra?: { colId?: string; rowId?: string }) => {
    const o = overlayRef.current;
    if (o && o.kind === kind && o.anchor === anchor && o.colId === extra?.colId && o.rowId === extra?.rowId) return closeOverlay(true);
    setOverlay({ kind, anchor, ...extra });
    if (!o) snd("open");
  };
  // Leaving the grid's size class swaps popovers and sheets: close what is open.
  useUpdateEffect(() => setOverlay(null), [narrow]);

  // ---- selection -----------------------------------------------------------------------
  const lastClicked = useRef<string | null>(null);
  const setSelection = (next: Set<string>, sound: SoundName | null) => {
    if (sound) snd(sound);
    if (selected.size === 0 && next.size > 0) window.setTimeout(() => snd("pop"), 60);
    setSelected(next);
  };
  const toggleRow = (id: string, shift: boolean) => {
    const next = new Set(selected);
    const turnOn = !selected.has(id);
    if (shift && lastClicked.current && lastClicked.current !== id) {
      const ids = visibleRows.map(rid);
      const a = ids.indexOf(lastClicked.current);
      const b = ids.indexOf(id);
      if (a !== -1 && b !== -1) for (const k of ids.slice(Math.min(a, b), Math.max(a, b) + 1)) turnOn ? next.add(k) : next.delete(k);
    } else if (turnOn) next.add(id);
    else next.delete(id);
    lastClicked.current = id;
    setSelection(next, turnOn ? "check" : "uncheck");
  };
  const pageIds = useMemo(() => pageRows.map(rid), [pageRows, rid]);
  const pageAll = pageIds.length > 0 && pageIds.every((id) => selected.has(id));
  const pageSome = pageIds.some((id) => selected.has(id));
  const toggleAllPage = () => {
    const next = new Set(selected);
    for (const id of pageIds) pageAll ? next.delete(id) : next.add(id);
    setSelection(next, pageAll ? "uncheck" : "check");
  };
  const matchingAll = total > 0 && ordered.every((r) => selected.has(rid(r)));
  const selectAllMatching = () => setSelection(new Set([...selected, ...ordered.map(rid)]), "check");
  const clearSelection = useCallback(() => {
    setSelected(new Set());
    lastClicked.current = null;
  }, []);
  useEffect(() => {
    // Rows that disappeared (deleted, filtered out by the data source) leave the selection.
    setSelected((prev) => {
      if (prev.size === 0) return prev;
      const ids = new Set(rows.map(rid));
      const next = new Set([...prev].filter((id) => ids.has(id)));
      return next.size === prev.size ? prev : next;
    });
  }, [rows, rid]);

  // ---- sorting ---------------------------------------------------------------------------
  const sortLabel = (dir: "asc" | "desc") => (dir === "asc" ? labels.sortAsc : labels.sortDesc).replace(/^Sort /, "").toLowerCase();
  const setSort = (next: SortKey[], changedCol?: ColumnDef<T>) => {
    patch({ sort: next });
    const k = changedCol && next.find((s) => s.id === changedCol.id);
    snd("tick", k ? (k.dir === "asc" ? 0.75 : 0.3) : 0.5);
    announce(k && changedCol ? labels.sortedBy(changedCol.header, sortLabel(k.dir)) : labels.sortCleared);
  };
  const cycleSort = (col: ColumnDef<T>, multi: boolean) => {
    if (col.sortable === false) return;
    const cur = st.sort.find((k) => k.id === col.id);
    if (multi) setSort(!cur ? [...st.sort, { id: col.id, dir: "asc" }] : cur.dir === "asc" ? st.sort.map((k) => (k.id === col.id ? { ...k, dir: "desc" as const } : k)) : st.sort.filter((k) => k.id !== col.id), col);
    else setSort(!cur ? [{ id: col.id, dir: "asc" }] : cur.dir === "asc" ? [{ id: col.id, dir: "desc" }] : [], col);
  };

  // ---- filters ---------------------------------------------------------------------------
  const setFilter = (id: string, f: FilterValue | undefined) =>
    setSt((s) => {
      const filters = { ...s.filters };
      if (f && filterActive(f)) filters[id] = f;
      else delete filters[id];
      return { ...s, filters };
    });
  const clearFilters = () => {
    patch({ filters: {} });
    setSearchInput("");
    snd("close");
  };
  const facetsFor = (colId: string): FacetOption[] => {
    const col = colMap.get(colId);
    if (!col) return [];
    const counts = new Map<string, number>();
    for (const r of rows) {
      if (!passesSearch(r) || !passesFilters(r, colId)) continue;
      for (const k of facetKeys(col, col.accessor(r))) counts.set(k, (counts.get(k) ?? 0) + 1);
    }
    const current = st.filters[colId];
    const keys = new Set<string>([...counts.keys(), ...(col.options?.map((o) => o.value) ?? []), ...(typeOf(col) === "boolean" ? ["true", "false"] : []), ...(current?.kind === "select" ? current.values : [])]);
    const list = [...keys].map((value) => {
      const o = col.options?.find((x) => x.value === value);
      return { value, label: typeOf(col) === "boolean" ? (value === "true" ? labels.yes : labels.no) : (o?.label ?? value), count: counts.get(value) ?? 0, tone: o?.tone };
    });
    const idx = (v: string) => col.options?.findIndex((o) => o.value === v) ?? -1;
    return list.sort((a, b) => (col.options ? idx(a.value) - idx(b.value) : b.count - a.count || collator.compare(a.label, b.label)));
  };
  const domainFor = (col: ColumnDef<T>) => {
    let min = Infinity;
    let max = -Infinity;
    for (const r of rows) {
      const v = col.accessor(r);
      if (isEmpty(v)) continue;
      const n = Number(v);
      if (Number.isFinite(n)) {
        min = Math.min(min, n);
        max = Math.max(max, n);
      }
    }
    return Number.isFinite(min) ? { min: Math.floor(min), max: Math.ceil(max) } : null;
  };
  const dateAnchorFor = (col: ColumnDef<T>) => {
    let max = "";
    for (const r of rows) {
      const v = col.accessor(r);
      if (typeof v === "string" && v > max) max = v;
    }
    return max || new Date().toISOString().slice(0, 10);
  };
  const numFormatFor = (col: ColumnDef<T>) => (n: number) => (typeOf(col) === "money" ? formatMoney(n, col.currency ?? currency, fmt) : formatNumber(n, fmt));
  const filterSummary = (col: ColumnDef<T>, f: FilterValue): string => {
    if (f.kind === "text") return `“${f.query}”`;
    if (f.kind === "select") {
      const names = f.values.map((v) => (typeOf(col) === "boolean" ? (v === "true" ? labels.yes : labels.no) : (col.options?.find((o) => o.value === v)?.label ?? v)));
      return names.length > 2 ? `${names.slice(0, 2).join(", ")} ${labels.more(names.length - 2)}` : names.join(", ");
    }
    if (f.kind === "range") {
      const nf1 = numFormatFor(col);
      return f.min != null && f.max != null ? `${nf1(f.min)} – ${nf1(f.max)}` : f.min != null ? `≥ ${nf1(f.min)}` : `≤ ${nf1(f.max ?? 0)}`;
    }
    return f.from && f.to ? `${formatDate(f.from, fmt)} – ${formatDate(f.to, fmt)}` : f.from ? `≥ ${formatDate(f.from, fmt)}` : `≤ ${formatDate(f.to ?? "", fmt)}`;
  };
  const filterableCols = base.filter((c) => filterKindOf(c) !== "none");
  const activeCount = activeFilters.length;
  useUpdateEffect(() => {
    announce(labels.matches(total));
  }, [query, filterSig]);
  useUpdateEffect(() => {
    announce(labels.pageAnnounce(pageNo, pageCount));
  }, [pageNo]);

  // ---- columns: visibility, order, width, pin ------------------------------------------------
  const moveRelative = (id: string, overId: string, after: boolean) => {
    setSt((s) => {
      const ids = [...orderedCols.map((c) => c.id)];
      const without = ids.filter((x) => x !== id);
      const at = without.indexOf(overId);
      if (at === -1) return s;
      without.splice(after ? at + 1 : at, 0, id);
      return { ...s, order: without };
    });
  };
  const moveBy = (id: string, delta: -1 | 1) => {
    const col = colMap.get(id);
    if (!col) return;
    const group = shown.filter((c) => pinOf(c) === pinOf(col));
    const i = group.findIndex((c) => c.id === id);
    const target = group[i + delta];
    if (target) {
      moveRelative(id, target.id, delta > 0);
      snd("tick", 0.6);
    }
  };
  const toggleHidden = (id: string) => {
    setSt((s) => ({ ...s, hidden: s.hidden.includes(id) ? s.hidden.filter((x) => x !== id) : [...s.hidden, id] }));
    snd("toggle-on");
  };
  const setPin = (id: string, side: PinSide) => {
    patch({ pins: { ...st.pins, [id]: side } });
    snd("lock");
  };
  const setWidth = (col: ColumnDef<T>, w: number) => setSt((s) => ({ ...s, widths: { ...s.widths, [col.id]: Math.round(Math.min(col.maxWidth ?? 640, Math.max(col.minWidth ?? 72, w))) } }));
  const widthOf = (col: ColumnDef<T>) => layout.items.find((i) => i.col.id === col.id)?.w ?? col.width ?? DEFAULT_WIDTH[typeOf(col)];
  const autoFit = (col: ColumnDef<T>) => {
    const root = rootRef.current;
    if (!root) return;
    let best = 0;
    root.querySelectorAll<HTMLElement>(`[data-colid="${CSS.escape(col.id)}"] [data-fit]`).forEach((el) => {
      const head = el.closest('[role="columnheader"]');
      best = Math.max(best, el.scrollWidth + (head ? 76 : 28));
    });
    if (best) {
      setWidth(col, best);
      snd("tick", 0.5);
    }
  };
  const startResize = (e: ReactPointerEvent<HTMLElement>, col: ColumnDef<T>) => {
    if (e.button !== 0) return;
    e.preventDefault();
    e.stopPropagation();
    const el = e.currentTarget;
    el.setPointerCapture(e.pointerId);
    const startX = e.clientX;
    const startW = widthOf(col);
    const sign = getComputedStyle(el).direction === "rtl" ? -1 : 1;
    const move = (ev: PointerEvent) => setWidth(col, startW + (ev.clientX - startX) * sign);
    const up = () => {
      el.removeEventListener("pointermove", move);
      el.removeEventListener("pointerup", up);
      el.removeEventListener("pointercancel", up);
    };
    el.addEventListener("pointermove", move);
    el.addEventListener("pointerup", up);
    el.addEventListener("pointercancel", up);
  };
  const dragRef = useRef<{ over: string | null; after: boolean }>({ over: null, after: false });
  const dragMoved = useRef(false);
  const startColumnDrag = (e: ReactPointerEvent<HTMLElement>, col: ColumnDef<T>) => {
    if (e.button !== 0 || (e.target as HTMLElement).closest("[data-nodrag]")) return;
    const startX = e.clientX;
    const startY = e.clientY;
    const pin = pinOf(col);
    let started = false;
    const move = (ev: PointerEvent) => {
      if (!started) {
        if (Math.hypot(ev.clientX - startX, ev.clientY - startY) < 6) return;
        started = true;
        dragMoved.current = true;
        snd("pop", 0.4);
      }
      let over: string | null = null;
      let ix: number | null = null;
      let top = 0;
      let h = 0;
      let after = false;
      const heads = rootRef.current?.querySelectorAll<HTMLElement>('[role="columnheader"][data-colid]') ?? [];
      for (const hd of heads) {
        const r = hd.getBoundingClientRect();
        const id = hd.dataset.colid!;
        if (ev.clientX >= r.left && ev.clientX <= r.right && id !== col.id) {
          const target = colMap.get(id);
          if (target && pinOf(target) === pin) {
            const leftHalf = ev.clientX < r.left + r.width / 2;
            after = rtl ? leftHalf : !leftHalf; // "after" in reading order
            const physicalRight = after !== rtl;
            over = id;
            ix = physicalRight ? r.right : r.left;
            top = r.top;
            h = r.height;
          }
          break;
        }
      }
      dragRef.current = { over, after };
      setDrag({ id: col.id, label: col.header, x: ev.clientX, y: ev.clientY, ix, top, h });
    };
    const end = () => {
      document.removeEventListener("pointermove", move);
      document.removeEventListener("pointerup", end);
      document.removeEventListener("pointercancel", end);
      if (started) {
        const { over, after } = dragRef.current;
        if (over) {
          moveRelative(col.id, over, after);
          snd("drop");
        }
        setDrag(null);
        window.setTimeout(() => (dragMoved.current = false), 60);
      }
    };
    document.addEventListener("pointermove", move);
    document.addEventListener("pointerup", end);
    document.addEventListener("pointercancel", end);
  };
  const resetLayout = () => {
    const d = defaultsFor();
    patch({ order: d.order, hidden: d.hidden, widths: {}, pins: {} });
    snd("refresh");
  };

  // ---- groups ------------------------------------------------------------------------------
  const toggleGroup = (key: string) => {
    setCollapsedGroups((s) => {
      const n = new Set(s);
      if (n.has(key)) n.delete(key);
      else n.add(key);
      return n;
    });
    snd("tick", 0.4);
  };
  const allGroupKeys = groups ? [...groups.keys()] : [];
  const expandAllGroups = () => setCollapsedGroups(new Set());
  const collapseAllGroups = () => setCollapsedGroups(new Set(allGroupKeys));
  const toggleExpanded = (id: string) => {
    setExpanded((s) => {
      const n = new Set(s);
      if (n.has(id)) n.delete(id);
      else n.add(id);
      return n;
    });
    snd("tick", 0.45);
  };

  // ---- copy, export, print ---------------------------------------------------------------------
  const tsvFor = (list: T[], header = true) => {
    const head = shown.map((c) => c.header).join("\t");
    const body = list.map((r) => shown.map((c) => exportText(c, c.accessor(r), fmt).replace(/[\t\r\n]+/g, " ")).join("\t"));
    return (header ? [head, ...body] : body).join("\n");
  };
  const copyText = async (text: string) => {
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      const ta = document.createElement("textarea");
      ta.value = text;
      ta.style.position = "fixed";
      ta.style.opacity = "0";
      document.body.appendChild(ta);
      ta.select();
      document.execCommand("copy");
      ta.remove();
    }
  };
  const copyRows = (list: T[]) => {
    if (list.length === 0) return;
    void copyText(tsvFor(list));
    snd("success");
    showToast(labels.copied(list.length));
    announce(labels.copied(list.length));
  };
  const downloadCsv = () => {
    const lines = [shown.map((c) => csvCell(c.header)).join(","), ...ordered.map((r) => shown.map((c) => csvCell(exportText(c, c.accessor(r), fmt))).join(","))];
    const blob = new Blob(["﻿" + lines.join("\r\n")], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "export.csv";
    document.body.appendChild(a);
    a.click();
    a.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    snd("send");
    showToast(labels.exported(ordered.length));
  };
  useEffect(() => {
    if (!printing) return;
    const done = () => setPrinting(false);
    window.addEventListener("afterprint", done, { once: true });
    const id = requestAnimationFrame(() => requestAnimationFrame(() => window.print()));
    return () => {
      cancelAnimationFrame(id);
      window.removeEventListener("afterprint", done);
    };
  }, [printing]);

  // ---- saved views -----------------------------------------------------------------------------
  const viewState = (s: GridState): ViewState => ({ sort: s.sort, filters: s.filters, hidden: s.hidden, order: s.order, widths: s.widths, pins: s.pins, density: s.density, zebra: s.zebra, groupBy: s.groupBy });
  const currentView = viewState(st);
  const activeViewId = views.find((v) => sameJson(v.state, currentView))?.id ?? null;
  useUpdateEffect(() => {
    if (!persistKey) return;
    try {
      localStorage.setItem(`data-grid:${persistKey}:views`, JSON.stringify(views));
    } catch {
      /* storage full or blocked */
    }
  }, [views, persistKey]);
  const onStateRef = useRef(onStateChange);
  onStateRef.current = onStateChange;
  useUpdateEffect(() => onStateRef.current?.({ ...st, search: query }), [st, query]);

  // ---- inline editing + undo / redo ----------------------------------------------------------------
  type Change = { rowId: string; colId: string; before: T; after: T };
  const past = useRef<Change[]>([]);
  const future = useRef<Change[]>([]);
  const cellSel = (rowId: string, colId: string) => `[data-rowid="${CSS.escape(rowId)}"][data-colid="${CSS.escape(colId)}"]`;
  const focusCellSoon = (rowId: string, colId: string) => requestAnimationFrame(() => rootRef.current?.querySelector<HTMLElement>(cellSel(rowId, colId))?.focus({ preventScroll: false }));
  const isEditable = (col: ColumnDef<T>) => Boolean(col.editable);
  const nextEditable = (rowId: string, colId: string, dir: 1 | -1) => {
    const { visibleRows: vr, shown: sc } = navRef.current;
    const cells = vr.flatMap((r) => sc.filter(isEditable).map((c) => ({ rowId: rid(r), colId: c.id })));
    const i = cells.findIndex((c) => c.rowId === rowId && c.colId === colId);
    return i === -1 ? undefined : cells[i + dir];
  };
  const finishEdit = (rowId: string, colId: string, move: Move) => {
    setEditing(null);
    if (move === "blur") return; // focus already went somewhere else on purpose
    const nxt = move === "none" ? undefined : nextEditable(rowId, colId, move === "next" ? 1 : -1);
    if (nxt) setEditing({ rowId: nxt.rowId, colId: nxt.colId });
    else focusCellSoon(rowId, colId);
  };
  const replaceRow = (rowId: string, to: T) => rowsRef.current.map((r) => (rid(r) === rowId ? to : r));
  const undo = () => {
    const ch = past.current.pop();
    if (!ch) return;
    future.current.push(ch);
    commitRows(replaceRow(ch.rowId, ch.before), { kind: "undo", rowId: ch.rowId, columnId: ch.colId, previous: ch.after, next: ch.before });
    setChanged((s) => {
      const n = new Set(s);
      if (!past.current.some((p) => p.rowId === ch.rowId && p.colId === ch.colId)) n.delete(`${ch.rowId}:${ch.colId}`);
      return n;
    });
    setFlash((f) => ({ key: `${ch.rowId}:${ch.colId}`, n: (f?.n ?? 0) + 1 }));
    snd("tick", 0.3);
    announce(labels.undone);
    showToast(labels.undone, { label: labels.redo, run: redo });
  };
  const redo = () => {
    const ch = future.current.pop();
    if (!ch) return;
    past.current.push(ch);
    commitRows(replaceRow(ch.rowId, ch.after), { kind: "redo", rowId: ch.rowId, columnId: ch.colId, previous: ch.before, next: ch.after });
    setChanged((s) => new Set(s).add(`${ch.rowId}:${ch.colId}`));
    setFlash((f) => ({ key: `${ch.rowId}:${ch.colId}`, n: (f?.n ?? 0) + 1 }));
    snd("tick", 0.7);
    announce(labels.redone);
    showToast(labels.redone, { label: labels.undo, run: undo });
  };
  const commitEdit = (rowId: string, colId: string, value: CellValue, move: Move): string | null => {
    const col = colMap.get(colId);
    const row = rowsRef.current.find((r) => rid(r) === rowId);
    if (!col || !row) return null;
    const spec = specOf(col);
    let err: string | null | undefined = null;
    if (isEmpty(value) && spec.required) err = labels.required;
    else if (typeof value === "number") err = spec.min != null && value < spec.min ? labels.tooSmall(spec.min) : spec.max != null && value > spec.max ? labels.tooLarge(spec.max) : null;
    if (!err && spec.validate) err = spec.validate(value, row);
    if (err) {
      snd("error");
      return err;
    }
    const prev = col.accessor(row);
    if (sameJson(prev, value) || (isEmpty(prev) && isEmpty(value))) {
      finishEdit(rowId, colId, move);
      return null;
    }
    const after = col.setValue ? col.setValue(row, value) : ({ ...row, [col.id]: value } as T);
    past.current.push({ rowId, colId, before: row, after });
    future.current = [];
    commitRows(replaceRow(rowId, after), { kind: "edit", rowId, columnId: colId, previous: row, next: after });
    setChanged((s) => new Set(s).add(`${rowId}:${colId}`));
    setFlash((f) => ({ key: `${rowId}:${colId}`, n: (f?.n ?? 0) + 1 }));
    snd("success");
    showToast(labels.edited(col.header), { label: labels.undo, run: undo });
    finishEdit(rowId, colId, move);
    return null;
  };
  const startEdit = (rowId: string, colId: string, seed?: string) => {
    const col = colMap.get(colId);
    if (!col || !col.editable || narrow) return;
    if (typeOf(col) === "boolean") {
      const row = rowsRef.current.find((r) => rid(r) === rowId);
      if (row) {
        snd(col.accessor(row) ? "toggle-off" : "toggle-on");
        commitEdit(rowId, colId, !col.accessor(row), "none");
      }
      return;
    }
    setEditing({ rowId, colId, seed });
  };

  // ---- keyboard ---------------------------------------------------------------------------------------
  const focusCell = (r: number, c: number) => {
    const { navRows: nr, ncols: nc } = navRef.current;
    const rr = Math.min(nr.length - 1, Math.max(0, r));
    const cc = Math.min(nc - 1, Math.max(0, c));
    setNav({ r: rr, c: cc });
    rootRef.current?.querySelector<HTMLElement>(`[data-nav="${rr}:${cc}"]`)?.focus();
  };
  const onGridKeyDown = (e: ReactKeyboardEvent<HTMLDivElement>) => {
    const t = e.target as HTMLElement;
    if (t.closest("[data-editor]")) return;
    const cell = t.closest<HTMLElement>("[data-nav]");
    if (!cell) return;
    const [r, c] = cell.dataset.nav!.split(":").map(Number);
    const mod = e.ctrlKey || e.metaKey;
    const key = e.key.toLowerCase();
    const { navRows: nr, ncols: nc, shown: sc, hasCtrl: ctrl } = navRef.current;
    if (mod && key === "z") {
      e.preventDefault();
      if (e.shiftKey) redo();
      else undo();
      return;
    }
    if (mod && key === "y") {
      e.preventDefault();
      redo();
      return;
    }
    if (mod && key === "a" && selectable) {
      e.preventDefault();
      const next = new Set(selected);
      pageIds.forEach((id) => next.add(id));
      setSelection(next, "check");
      return;
    }
    if (mod && key === "c" && selCount > 0 && !window.getSelection()?.toString()) {
      e.preventDefault();
      copyRows(selectedRows);
      return;
    }
    const dx = (rtl ? -1 : 1) * (e.key === "ArrowRight" ? 1 : e.key === "ArrowLeft" ? -1 : 0);
    const dy = e.key === "ArrowDown" ? 1 : e.key === "ArrowUp" ? -1 : 0;
    if (e.altKey && e.key === "ArrowDown") {
      cell.querySelector<HTMLElement>("[data-colmenu]")?.click();
      e.preventDefault();
      return;
    }
    if (dx || dy) {
      e.preventDefault();
      focusCell(r + dy, c + dx);
      return;
    }
    if (e.key === "Home") {
      e.preventDefault();
      focusCell(mod ? 0 : r, 0);
      return;
    }
    if (e.key === "End") {
      e.preventDefault();
      focusCell(mod ? nr.length - 1 : r, nc - 1);
      return;
    }
    if (e.key === "PageDown" || e.key === "PageUp") {
      e.preventDefault();
      focusCell(r + (e.key === "PageDown" ? 8 : -8), c);
      return;
    }
    if (e.key === "Escape") {
      scrollRef.current?.focus();
      return;
    }
    const item = nr[r];
    if (!item) return;
    const di = c - (ctrl ? 1 : 0); // data column index, -1 for the control cell, sc.length for actions
    const col = di >= 0 && di < sc.length ? sc[di] : undefined;
    const isAction = di === sc.length;
    if (item.type === "header") {
      if (e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        if (col) cycleSort(col, e.shiftKey);
        else if (ctrl && di === -1 && selectable) toggleAllPage();
      }
      return;
    }
    if (item.type === "group") {
      if (e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        toggleGroup(item.key);
      }
      return;
    }
    const id = rid(item.row);
    if (e.key === " ") {
      e.preventDefault();
      if (selectable) toggleRow(id, e.shiftKey);
    } else if (e.key === "Enter" || e.key === "F2") {
      e.preventDefault();
      if (isAction) cell.querySelector<HTMLElement>("button")?.click();
      else if (col?.editable && !narrow) startEdit(id, col.id);
      else if (e.key === "Enter" && hasExpand) toggleExpanded(id);
      else if (e.key === "Enter") onRowClick?.(item.row);
    } else if (col?.editable && !mod && !e.altKey && e.key.length === 1 && typeOf(col) !== "boolean") {
      e.preventDefault();
      startEdit(id, col.id, e.key);
    }
  };
  const onGridFocus = (e: React.FocusEvent<HTMLDivElement>) => {
    const cell = (e.target as HTMLElement).closest<HTMLElement>("[data-nav]");
    if (!cell) return;
    const [r, c] = cell.dataset.nav!.split(":").map(Number);
    setNav((p) => (p.r === r && p.c === c ? p : { r, c }));
  };
  const onGridDoubleClick = (e: React.MouseEvent<HTMLDivElement>) => {
    const cell = (e.target as HTMLElement).closest<HTMLElement>("[data-rowid][data-colid]");
    if (cell && !(e.target as HTMLElement).closest("button, input, select")) startEdit(cell.dataset.rowid!, cell.dataset.colid!);
  };
  // "/" focuses the search box while the pointer or focus is on this grid.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "/" || e.ctrlKey || e.metaKey || e.altKey) return;
      const t = e.target as HTMLElement | null;
      if (t && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName))) return;
      const root = rootRef.current;
      if (!root || !(root.matches(":hover") || root.contains(document.activeElement))) return;
      e.preventDefault();
      searchRef.current?.focus();
      searchRef.current?.select();
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, []);

  /* ==========================================================================
     Rendering helpers
     ========================================================================== */

  const isNav = (r: number, c: number) => Math.min(nav.r, navRows.length - 1) === r && Math.min(nav.c, ncols - 1) === c;
  const animateRows = !reduce && pageRows.length <= 50;
  const alignOf = (c: ColumnDef<T>) => c.align ?? (typeOf(c) === "number" || typeOf(c) === "money" ? "end" : "start");
  const justify = (a: "start" | "center" | "end") => (a === "end" ? "justify-end text-end" : a === "center" ? "justify-center text-center" : "justify-start text-start");
  const cellBase = "relative flex min-h-[var(--dg-row)] min-w-0 items-center bg-inherit px-3 py-1 outline-none focus-visible:z-[8] focus-visible:ring-[3px] focus-visible:ring-inset focus-visible:ring-ring/50";
  const startShadow = "after:pointer-events-none after:absolute after:inset-y-0 after:-end-3 after:w-3 after:bg-linear-to-r after:from-foreground/10 after:to-transparent after:content-[''] rtl:after:bg-linear-to-l";
  const endShadow = "after:pointer-events-none after:absolute after:inset-y-0 after:-start-3 after:w-3 after:bg-linear-to-l after:from-foreground/10 after:to-transparent after:content-[''] rtl:after:bg-linear-to-r";
  const pinStyle = (it: LItem<T>): CSSProperties | undefined => (it.pin === "none" ? undefined : it.pin === "start" ? { position: "sticky", insetInlineStart: it.offset } : { position: "sticky", insetInlineEnd: it.offset });
  const pinClass = (it: LItem<T>, z: string) => cn(it.pin !== "none" && z, it.edge && it.pin === "start" && edges.start && startShadow, it.edge && it.pin === "end" && edges.end && endShadow);
  const ctrlStyle: CSSProperties = { position: "sticky", insetInlineStart: 0 };
  const ctrlClass = (z: string) => cn(z, layout.startEdgeIsCtrl && edges.start && startShadow);
  const actionsStyle: CSSProperties = { position: "sticky", insetInlineEnd: 0 };
  const actionsClass = (z: string) => cn(z, layout.endEdgeIsActions && edges.end && endShadow);
  const rowBg = "bg-card";
  const hoverBg = "hover:bg-[color-mix(in_oklab,var(--card),var(--accent)_55%)]";
  const zebraBg = "bg-[color-mix(in_oklab,var(--card),var(--muted)_55%)]";
  const selectedBg = "bg-[color-mix(in_oklab,var(--card),var(--primary)_10%)] hover:bg-[color-mix(in_oklab,var(--card),var(--primary)_14%)]";
  const groupBg = "bg-[color-mix(in_oklab,var(--card),var(--muted)_85%)]";
  const headBg = "bg-[color-mix(in_oklab,var(--card),var(--muted)_70%)]";
  const rowActionsFor = (row: T): RowAction<T>[] => (typeof rowActions === "function" ? rowActions(row) : (rowActions ?? []));

  const actionsButton = (row: T, size: string) => (
    <button
      type="button"
      tabIndex={-1}
      aria-label={`${labels.rowActions}`}
      aria-haspopup="menu"
      aria-expanded={overlay?.kind === "row" && overlay.rowId === rid(row)}
      onClick={(e) => {
        e.stopPropagation();
        openOverlay("row", e.currentTarget, { rowId: rid(row) });
      }}
      className={cn(ICON_BTN, size)}
    >
      <Ellipsis />
    </button>
  );

  const skeletonBar = (i: number, j: number) => (
    <span className="relative block h-3 overflow-hidden rounded-full bg-muted" style={{ width: `${48 + ((i * 37 + j * 23) % 44)}%` }}>
      <span className="absolute inset-0 -translate-x-full bg-linear-to-r from-transparent via-foreground/10 to-transparent motion-safe:animate-[dg-shimmer_1.4s_ease-in-out_infinite]" />
    </span>
  );

  const renderState = () => {
    if (loading) return null;
    const box = (children: ReactNode) => (
      <div role="row">
        <div role="gridcell" aria-colspan={ncols} className="sticky start-0 flex flex-col items-center gap-3 px-6 py-14 text-center" style={{ width: narrow ? undefined : viewW || undefined }}>
          {children}
        </div>
      </div>
    );
    if (error)
      return box(
        <>
          <span className="grid size-11 place-items-center rounded-full bg-destructive/10 text-destructive">
            <TriangleAlert className="size-5" />
          </span>
          <div>
            <p className="font-medium">{labels.errorTitle}</p>
            <p className="mt-0.5 text-xs text-muted-foreground">{error}</p>
          </div>
          {onRetry && (
            <button type="button" onClick={onRetry} className={BTN}>
              <RotateCcw />
              {labels.retry}
            </button>
          )}
        </>,
      );
    if (rows.length === 0)
      return box(
        emptyState ?? (
          <>
            <span className="grid size-11 place-items-center rounded-full bg-muted text-muted-foreground">
              <Inbox className="size-5" />
            </span>
            <div>
              <p className="font-medium">{labels.noDataTitle}</p>
              <p className="mt-0.5 text-xs text-muted-foreground">{labels.noDataText}</p>
            </div>
          </>
        ),
      );
    if (total === 0)
      return box(
        <>
          <span className="grid size-11 place-items-center rounded-full bg-muted text-muted-foreground">
            <SearchX className="size-5" />
          </span>
          <div>
            <p className="font-medium">{labels.noResultsTitle}</p>
            <p className="mt-0.5 text-xs text-muted-foreground">{labels.noResultsText}</p>
          </div>
          <button type="button" onClick={clearFilters} className={BTN}>
            {labels.clearFilters}
          </button>
        </>,
      );
    return null;
  };

  /* ---- header ---------------------------------------------------------------------------- */
  const hdrCell = "relative flex min-h-10 min-w-0 items-center bg-inherit px-3 outline-none focus-visible:z-[8] focus-visible:ring-[3px] focus-visible:ring-inset focus-visible:ring-ring/50";
  const hoverReveal = "opacity-0 transition-opacity group-hover/h:opacity-100 focus-visible:opacity-100 [@media(hover:none)]:opacity-100";

  const renderHeaderCell = (it: LItem<T>, i: number) => {
    const col = it.col;
    const ci = i + (hasCtrl ? 1 : 0);
    const sortIdx = st.sort.findIndex((k) => k.id === col.id);
    const sk = st.sort[sortIdx];
    const sortable = col.sortable !== false;
    const fkind = filterKindOf(col);
    const fActive = filterActive(st.filters[col.id]);
    const a = alignOf(col);
    return (
      <div
        key={col.id}
        role="columnheader"
        aria-colindex={ci + 1}
        aria-sort={sk ? (sk.dir === "asc" ? "ascending" : "descending") : sortable ? "none" : undefined}
        data-colid={col.id}
        data-nav={`0:${ci}`}
        tabIndex={isNav(0, ci) ? 0 : -1}
        style={pinStyle(it)}
        onPointerDown={(e) => startColumnDrag(e, col)}
        onClick={(e) => {
          if (dragMoved.current || (e.target as HTMLElement).closest("[data-nosort]")) return;
          cycleSort(col, e.shiftKey);
        }}
        className={cn(hdrCell, "group/h select-none gap-0.5", sortable && "cursor-pointer", pinClass(it, "z-[6]"), drag?.id === col.id && "opacity-40")}
      >
        <span className={cn("flex min-w-0 items-center gap-1", a === "end" ? "ms-auto" : a === "center" ? "mx-auto" : "me-auto")}>
          <span data-fit className="truncate text-xs font-semibold tracking-wide text-muted-foreground">{col.header}</span>
          {sortable && (
            <span className="relative grid size-4 shrink-0 place-items-center text-foreground">
              <AnimatePresence initial={false} mode="popLayout">
                {sk ? (
                  <motion.span key="s" initial={{ opacity: 0, scale: 0.6 }} animate={{ opacity: 1, scale: 1, rotate: sk.dir === "asc" ? 0 : 180 }} exit={{ opacity: 0, scale: 0.6 }} transition={SPRING}>
                    <ArrowUp className="size-3.5" />
                  </motion.span>
                ) : (
                  <ArrowUp className="size-3.5 text-muted-foreground opacity-0 transition-opacity group-hover/h:opacity-40" />
                )}
              </AnimatePresence>
            </span>
          )}
          {st.sort.length > 1 && sk && <span className="grid size-4 shrink-0 place-items-center rounded-full bg-primary text-[10px] font-bold tabular-nums text-primary-foreground">{sortIdx + 1}</span>}
        </span>
        {fkind !== "none" && (
          <button
            type="button"
            data-nodrag
            data-nosort
            tabIndex={-1}
            aria-label={`${labels.filterColumn}: ${col.header}`}
            aria-haspopup="dialog"
            onClick={(e) => {
              e.stopPropagation();
              openOverlay("filter", e.currentTarget, { colId: col.id });
            }}
            className={cn(ICON_BTN, "size-7", fActive ? "bg-accent text-primary" : hoverReveal)}
          >
            <ListFilter />
            {fActive && <span aria-hidden className="absolute end-1 top-1 size-1.5 rounded-full bg-primary" />}
          </button>
        )}
        <button
          type="button"
          data-nodrag
          data-nosort
          data-colmenu
          tabIndex={-1}
          aria-label={`${labels.columnMenu}: ${col.header}`}
          aria-haspopup="menu"
          onClick={(e) => {
            e.stopPropagation();
            openOverlay("col", e.currentTarget, { colId: col.id });
          }}
          className={cn(ICON_BTN, "size-7", hoverReveal)}
        >
          <ChevronDown />
        </button>
        <span
          role="separator"
          aria-orientation="vertical"
          aria-label={`${labels.resizeColumn}: ${col.header}`}
          data-nodrag
          data-nosort
          onPointerDown={(e) => startResize(e, col)}
          onClick={(e) => e.stopPropagation()}
          onDoubleClick={(e) => {
            e.stopPropagation();
            autoFit(col);
          }}
          className="absolute inset-y-0 -end-1.5 z-10 w-3 cursor-col-resize touch-none after:absolute after:inset-y-2 after:start-1/2 after:w-px after:bg-border after:transition-[background-color,width] hover:after:w-0.5 hover:after:bg-primary"
        />
      </div>
    );
  };

  /* ---- body rows -------------------------------------------------------------------------- */
  const renderDataCell = (row: T, it: LItem<T>, i: number, r: number) => {
    const col = it.col;
    const id = rid(row);
    const ci = i + (hasCtrl ? 1 : 0);
    const key = `${id}:${col.id}`;
    const isEd = editing?.rowId === id && editing.colId === col.id;
    const boolEditable = col.editable && typeOf(col) === "boolean";
    return (
      <div
        key={col.id}
        role="gridcell"
        aria-colindex={ci + 1}
        data-nav={`${r}:${ci}`}
        data-rowid={id}
        data-colid={col.id}
        tabIndex={isNav(r, ci) ? 0 : -1}
        style={pinStyle(it)}
        className={cn(cellBase, "scroll-mt-12 scroll-ms-16", justify(alignOf(col)), pinClass(it, "z-[5]"), isEd && "z-[15]")}
      >
        {isEd ? (
          <CellEditor key={editing.seed} col={col} row={row} seed={editing.seed} fmt={fmt} onCommit={(v, m) => commitEdit(id, col.id, v, m)} onCancel={(viaBlur) => finishEdit(id, col.id, viaBlur ? "blur" : "none")} />
        ) : (
          <CellView col={col} row={row} query={query} fmt={fmt} onToggle={boolEditable ? (v) => commitEdit(id, col.id, v, "none") : undefined} />
        )}
        {changed.has(key) && !isEd && <span aria-hidden className="pointer-events-none absolute end-0 top-0 size-0 border-[5px] border-transparent border-e-primary border-t-primary" />}
        {flash?.key === key && <motion.span key={flash.n} aria-hidden className="pointer-events-none absolute inset-0 bg-primary/20" initial={{ opacity: 1 }} animate={{ opacity: 0 }} transition={{ duration: 1.1 }} />}
      </div>
    );
  };

  const renderRow = (row: T, r: number, i: number, absolute: number) => {
    const id = rid(row);
    const isSel = selected.has(id);
    const isOpen = hasExpand && expanded.has(id);
    return (
      <motion.div key={id} role="presentation" layout={animateRows ? "position" : false} transition={{ layout: SPRING }}>
        <div
          role="row"
          aria-rowindex={absolute + 2}
          aria-selected={selectable ? isSel : undefined}
          aria-expanded={hasExpand ? isOpen : undefined}
          onClick={onRowClick ? () => onRowClick(row) : undefined}
          className={cn("group/row relative grid border-b transition-[background-color,box-shadow] duration-150 [grid-template-columns:var(--dg-cols)]", isSel ? cn(selectedBg, "z-[1] shadow-[0_3px_10px_-6px_oklch(0_0_0/0.4)]") : cn(st.zebra && i % 2 === 1 ? zebraBg : rowBg, hoverBg), onRowClick && "cursor-pointer")}
        >
          {hasCtrl && (
            <div role="gridcell" aria-colindex={1} data-nav={`${r}:0`} tabIndex={isNav(r, 0) ? 0 : -1} style={ctrlStyle} className={cn(cellBase, "justify-center gap-1", ctrlClass("z-[5]"))}>
              {selectable && <Box checked={isSel} label={`${labels.selectRow}`} onToggle={(e) => toggleRow(id, e.shiftKey)} />}
              {hasExpand && (
                <button type="button" tabIndex={-1} aria-label={isOpen ? labels.collapseRow : labels.expandRow} aria-expanded={isOpen} onClick={(e) => (e.stopPropagation(), toggleExpanded(id))} className={cn(ICON_BTN, "size-7")}>
                  <ChevronDown className={cn("transition-transform duration-200", isOpen ? "rotate-0" : "-rotate-90 rtl:rotate-90")} />
                </button>
              )}
            </div>
          )}
          {layout.items.map((it, ii) => renderDataCell(row, it, ii, r))}
          <div role="gridcell" aria-colindex={ncols} data-nav={`${r}:${ncols - 1}`} tabIndex={isNav(r, ncols - 1) ? 0 : -1} style={actionsStyle} className={cn(cellBase, "justify-center", actionsClass("z-[5]"))}>
            {actionsButton(row, "size-8")}
          </div>
        </div>
        <AnimatePresence initial={false}>
          {isOpen && renderExpanded && (
            <motion.div key="detail" role="row" initial={{ height: 0, opacity: 0 }} animate={{ height: "auto", opacity: 1 }} exit={{ height: 0, opacity: 0 }} transition={{ type: "spring", stiffness: 380, damping: 38 }} className="overflow-clip border-b bg-muted/30">
              <div role="gridcell" aria-colspan={ncols} className="sticky start-0 p-4" style={{ width: viewW || undefined }}>
                {renderExpanded(row)}
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </motion.div>
    );
  };

  const renderGroupRow = (g: NonNullable<Block<T>["group"]>, r: number) => {
    const gt = aggCols.length ? totalsOf(g.all) : {};
    return (
      <div key={`g:${g.key}`} role="row" aria-expanded={!g.collapsed} onClick={() => toggleGroup(g.key)} className={cn("relative grid cursor-pointer border-b text-sm font-medium [grid-template-columns:var(--dg-cols)]", groupBg, "hover:bg-[color-mix(in_oklab,var(--card),var(--accent)_70%)]")}>
        {hasCtrl && (
          <div role="gridcell" aria-colindex={1} data-nav={`${r}:0`} tabIndex={isNav(r, 0) ? 0 : -1} style={ctrlStyle} className={cn(cellBase, "justify-center", ctrlClass("z-[5]"))}>
            <ChevronDown aria-hidden className={cn("size-4 text-muted-foreground transition-transform duration-200", g.collapsed ? "-rotate-90 rtl:rotate-90" : "rotate-0")} />
          </div>
        )}
        {layout.items.map((it, ii) => {
          const ci = ii + (hasCtrl ? 1 : 0);
          const v = gt[it.col.id];
          return (
            <div key={it.col.id} role="gridcell" aria-colindex={ci + 1} data-nav={`${r}:${ci}`} tabIndex={isNav(r, ci) ? 0 : -1} style={pinStyle(it)} className={cn(cellBase, justify(alignOf(it.col)), pinClass(it, "z-[5]"))}>
              {ii === 0 ? (
                <span className="flex min-w-0 items-center gap-2">
                  <span className="truncate">{g.label}</span>
                  <span className="rounded-full bg-background px-1.5 text-xs tabular-nums text-muted-foreground">{g.all.length}</span>
                </span>
              ) : v != null && it.col.aggregate ? (
                <span data-fit dir="ltr" className="truncate tabular-nums text-muted-foreground">{formatAggregate(it.col, it.col.aggregate, v, fmt)}</span>
              ) : null}
            </div>
          );
        })}
        <div role="gridcell" aria-colindex={ncols} data-nav={`${r}:${ncols - 1}`} tabIndex={isNav(r, ncols - 1) ? 0 : -1} style={actionsStyle} className={cn(cellBase, actionsClass("z-[5]"))} />
      </div>
    );
  };

  const renderFooterRow = (label: string, totals: Record<string, number | string | null>, tone: "total" | "selected") => (
    <div className={cn("grid [grid-template-columns:var(--dg-cols)] border-t text-sm font-semibold", tone === "selected" ? "bg-[color-mix(in_oklab,var(--card),var(--primary)_9%)]" : headBg)}>
      {hasCtrl && <div role="gridcell" style={ctrlStyle} className={cn(cellBase, ctrlClass("z-[5]"))} />}
      {layout.items.map((it, ii) => {
        const v = totals[it.col.id];
        const agg = it.col.aggregate;
        return (
          <div key={it.col.id} role="gridcell" style={pinStyle(it)} className={cn(cellBase, "min-h-11", justify(alignOf(it.col)), pinClass(it, "z-[5]"))}>
            {ii === 0 && !agg ? (
              <span className={cn("truncate text-xs font-semibold uppercase tracking-wide", tone === "selected" ? "text-primary" : "text-muted-foreground")}>{label}</span>
            ) : agg && v != null ? (
              typeof v === "number" ? (
                <RollingNumber value={v} format={(n) => formatAggregate(it.col, agg, n, fmt)} className="truncate" />
              ) : (
                <span dir="ltr" className="truncate tabular-nums">{v}</span>
              )
            ) : null}
          </div>
        );
      })}
      <div role="gridcell" style={actionsStyle} className={cn(cellBase, actionsClass("z-[5]"))} />
    </div>
  );

  const renderTable = () => {
    let r = 0;
    let vi = 0;
    let absolute = from;
    const stateRow = renderState();
    return (
      <div ref={scrollRef} tabIndex={-1} onScroll={updateEdges} className="dg-scroll relative overflow-auto overscroll-x-contain outline-none" style={{ maxHeight: printing ? undefined : maxHeight }}>
        <div
          role="grid"
          aria-label={labels.gridLabel}
          aria-rowcount={total + 1 + (aggCols.length ? 1 : 0)}
          aria-colcount={ncols}
          aria-multiselectable={selectable || undefined}
          aria-busy={loading || undefined}
          onKeyDown={onGridKeyDown}
          onFocus={onGridFocus}
          onDoubleClick={onGridDoubleClick}
          className="relative w-full"
          style={{ minWidth: layout.min, ["--dg-cols" as string]: layout.template } as CSSProperties}
        >
          <div role="row" aria-rowindex={1} className={cn("sticky top-0 z-20 grid border-b [grid-template-columns:var(--dg-cols)]", headBg)}>
            {hasCtrl && (
              <div role="columnheader" aria-colindex={1} data-nav="0:0" tabIndex={isNav(0, 0) ? 0 : -1} style={ctrlStyle} className={cn(hdrCell, "justify-center", ctrlClass("z-[6]"))}>
                {selectable && <Box checked={pageAll} indeterminate={!pageAll && pageSome} label={labels.selectAllRows} onToggle={toggleAllPage} />}
              </div>
            )}
            {layout.items.map(renderHeaderCell)}
            <div role="columnheader" aria-colindex={ncols} aria-label={labels.rowActions} data-nav={`0:${ncols - 1}`} tabIndex={isNav(0, ncols - 1) ? 0 : -1} style={actionsStyle} className={cn(hdrCell, actionsClass("z-[6]"))} />
          </div>

          {loading && (
            <div role="presentation" aria-hidden>
              {Array.from({ length: Math.min(st.pageSize, 8) }, (_, i) => (
                <div key={i} className="grid border-b [grid-template-columns:var(--dg-cols)]" style={{ minHeight: ROW_H[st.density] }}>
                  {hasCtrl && <div className="flex items-center justify-center"><span className="size-4 rounded bg-muted" /></div>}
                  {layout.items.map((it, j) => (
                    <div key={it.col.id} className={cn("flex items-center px-3", justify(alignOf(it.col)))} style={pinStyle(it)}>
                      {skeletonBar(i, j)}
                    </div>
                  ))}
                  <div />
                </div>
              ))}
            </div>
          )}
          {stateRow}

          {!loading && !error && total > 0 && (
            <motion.div key={`${pageNo}:${st.infinite}`} role="rowgroup" initial={reduce ? false : { opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.16 }}>
              {blocks.map((b, bi) => {
                const gr = b.group ? ++r : 0;
                const header = b.group ? renderGroupRow(b.group, gr) : null;
                const visible = !b.group?.collapsed;
                const rowsOut = visible
                  ? b.rows.map((row) => {
                      r += 1;
                      return renderRow(row, r, vi++, absolute++);
                    })
                  : [];
                if (!visible) absolute += b.rows.length;
                return (
                  <div key={b.group ? `b:${b.group.key}:${bi}` : "b"} role="presentation">
                    {header}
                    {b.group ? (
                      <AnimatePresence initial={false}>
                        {visible && (
                          <motion.div key="rows" role="presentation" initial={{ height: 0, opacity: 0 }} animate={{ height: "auto", opacity: 1 }} exit={{ height: 0, opacity: 0 }} transition={{ type: "spring", stiffness: 420, damping: 42 }} className="overflow-clip">
                            {rowsOut}
                          </motion.div>
                        )}
                      </AnimatePresence>
                    ) : (
                      rowsOut
                    )}
                  </div>
                );
              })}
            </motion.div>
          )}

          {aggCols.length > 0 && !loading && !error && total > 0 && (
            <div role="rowgroup" className="sticky bottom-0 z-20 bg-card shadow-[0_-6px_12px_-10px_oklch(0_0_0/0.35)]">
              <AnimatePresence initial={false}>
                {selectedTotals && (
                  <motion.div key="sel" role="row" initial={{ height: 0, opacity: 0 }} animate={{ height: "auto", opacity: 1 }} exit={{ height: 0, opacity: 0 }} transition={SPRING} className="overflow-clip">
                    {renderFooterRow(`${labels.selectedTotals} · ${selCount}`, selectedTotals, "selected")}
                  </motion.div>
                )}
              </AnimatePresence>
              <div role="row">{renderFooterRow(`${labels.totals} · ${total}`, filteredTotals, "total")}</div>
            </div>
          )}
        </div>
      </div>
    );
  };

  /* ---- card layout (narrow containers) --------------------------------------------------------- */
  const cardParts = (() => {
    const eligible = shown.filter((c) => c.card !== "hide");
    const title = eligible.find((c) => c.card === "title") ?? eligible.find((c) => typeOf(c) === "text") ?? eligible[0];
    const badge = eligible.find((c) => c.card === "badge") ?? eligible.find((c) => typeOf(c) === "status" && c !== title);
    const rest = eligible.filter((c) => c !== title && c !== badge);
    const rank = (c: ColumnDef<T>) => (["money", "number", "date"].includes(typeOf(c)) ? 0 : 1);
    const tagged = rest.filter((c) => c.card === "field");
    const fields = (tagged.length ? tagged : rest.filter((c) => c.card !== "detail").sort((a, b) => rank(a) - rank(b))).slice(0, 3);
    return { title, badge, fields, detail: rest.filter((c) => !fields.includes(c)) };
  })();

  const renderCard = (row: T, i: number) => {
    const id = rid(row);
    const isSel = selected.has(id);
    const isOpen = expanded.has(id);
    const { title, badge, fields, detail } = cardParts;
    const canOpen = detail.length > 0 || hasExpand;
    const cell = (c: ColumnDef<T>) => <CellView col={c} row={row} query={query} fmt={fmt} />;
    return (
      <motion.li key={id} layout={animateRows ? "position" : false} transition={{ layout: SPRING }} aria-selected={selectable ? isSel : undefined} onClick={onRowClick ? () => onRowClick(row) : undefined} className={cn("relative border-b px-3 py-3 transition-colors", isSel ? selectedBg : st.zebra && i % 2 === 1 ? zebraBg : rowBg)}>
        <div className="flex items-start gap-3">
          {selectable && (
            <div className="grid size-10 shrink-0 place-items-center">
              <Box checked={isSel} label={labels.selectRow} onToggle={(e) => toggleRow(id, e.shiftKey)} />
            </div>
          )}
          <div className="min-w-0 flex-1 py-1.5">
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0 font-medium">{title && cell(title)}</div>
              {badge && <div className="shrink-0">{cell(badge)}</div>}
            </div>
            {fields.length > 0 && (
              <dl className="mt-2 grid grid-cols-3 gap-x-3 gap-y-1">
                {fields.map((c) => (
                  <div key={c.id} className="min-w-0">
                    <dt className="truncate text-[11px] text-muted-foreground">{c.header}</dt>
                    <dd className="flex min-w-0 text-sm">{cell(c)}</dd>
                  </div>
                ))}
              </dl>
            )}
            <AnimatePresence initial={false}>
              {isOpen && (
                <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: "auto", opacity: 1 }} exit={{ height: 0, opacity: 0 }} transition={{ type: "spring", stiffness: 380, damping: 38 }} className="overflow-clip">
                  <dl className="mt-3 grid grid-cols-2 gap-x-3 gap-y-2 border-t pt-3">
                    {detail.map((c) => (
                      <div key={c.id} className="min-w-0">
                        <dt className="truncate text-[11px] text-muted-foreground">{c.header}</dt>
                        <dd className="flex min-w-0 text-sm">{cell(c)}</dd>
                      </div>
                    ))}
                  </dl>
                  {renderExpanded && <div className="mt-3">{renderExpanded(row)}</div>}
                </motion.div>
              )}
            </AnimatePresence>
            {canOpen && (
              <button type="button" aria-expanded={isOpen} onClick={(e) => (e.stopPropagation(), toggleExpanded(id))} className={cn("-ms-2 mt-1 inline-flex min-h-10 items-center gap-1 rounded-lg px-2 text-xs font-medium text-primary hover:bg-muted", FOCUS)}>
                <ChevronDown className={cn("size-3.5 transition-transform", isOpen && "rotate-180")} />
                {isOpen ? labels.collapseRow : labels.expandRow}
              </button>
            )}
          </div>
          {actionsButton(row, "size-10")}
        </div>
      </motion.li>
    );
  };

  const renderCards = () => {
    const stateRow = renderState();
    let i = 0;
    return (
      <div aria-busy={loading || undefined}>
        {selectable && total > 0 && !loading && (
          <div className="flex items-center gap-3 border-b px-3 py-1 text-xs text-muted-foreground">
            <div className="grid size-10 place-items-center">
              <Box checked={pageAll} indeterminate={!pageAll && pageSome} label={labels.selectAllRows} onToggle={toggleAllPage} />
            </div>
            {labels.selectAllRows}
          </div>
        )}
        {loading && (
          <ul aria-hidden>
            {Array.from({ length: 4 }, (_, k) => (
              <li key={k} className="space-y-2 border-b px-4 py-4">
                <div className="h-3.5 w-2/3 overflow-hidden rounded-full bg-muted">{skeletonBar(k, 0)}</div>
                {skeletonBar(k, 2)}
                {skeletonBar(k, 4)}
              </li>
            ))}
          </ul>
        )}
        {stateRow && <div role="grid" aria-label={labels.gridLabel}>{stateRow}</div>}
        {!loading && !error && total > 0 && (
          <ul role="list" aria-label={labels.gridLabel}>
            {blocks.map((b, bi) => (
              <li key={b.group ? `b:${b.group.key}:${bi}` : "b"} role="presentation" className="list-none">
                {b.group && (
                  <button type="button" aria-expanded={!b.group.collapsed} onClick={() => toggleGroup(b.group!.key)} className={cn("flex min-h-11 w-full items-center gap-2 border-b px-3 text-start text-sm font-medium", groupBg, FOCUS)}>
                    <ChevronDown className={cn("size-4 text-muted-foreground transition-transform", b.group.collapsed && "-rotate-90 rtl:rotate-90")} />
                    <span className="truncate">{b.group.label}</span>
                    <span className="rounded-full bg-background px-1.5 text-xs tabular-nums text-muted-foreground">{b.group.all.length}</span>
                  </button>
                )}
                <ul role="list">{b.group?.collapsed ? null : b.rows.map((row) => renderCard(row, i++))}</ul>
              </li>
            ))}
          </ul>
        )}
        {aggCols.length > 0 && !loading && total > 0 && (
          <dl className="grid grid-cols-2 gap-x-3 gap-y-1 border-t px-4 py-3 text-xs">
            {aggCols.map((c) => {
              const v = (selectedTotals ?? filteredTotals)[c.id];
              return v == null || !c.aggregate ? null : (
                <div key={c.id} className="flex items-baseline justify-between gap-2">
                  <dt className="truncate text-muted-foreground">{selectedTotals ? labels.selectedTotals : labels.totals} · {c.header}</dt>
                  <dd className="font-semibold">{typeof v === "number" ? <RollingNumber value={v} format={(n) => formatAggregate(c, c.aggregate!, n, fmt)} /> : v}</dd>
                </div>
              );
            })}
          </dl>
        )}
      </div>
    );
  };

  /* ==========================================================================
     Overlay content
     ========================================================================== */

  const editorFor = (colId: string): ReactNode => {
    const col = colMap.get(colId);
    if (!col) return null;
    const kind = filterKindOf(col);
    if (kind === "none") return null;
    const active = filterActive(st.filters[colId]);
    return (
      <>
        <FilterEditor
          kind={kind}
          value={st.filters[colId]}
          onChange={(f) => setFilter(colId, f)}
          facets={kind === "select" ? facetsFor(colId) : []}
          domain={kind === "range" ? domainFor(col) : null}
          dateAnchor={kind === "date" ? dateAnchorFor(col) : ""}
          format={numFormatFor(col)}
          fmt={fmt}
          tick={() => snd("select")}
        />
        {active && kind !== "select" && (
          <div className="border-t p-1.5">
            <button type="button" onClick={() => setFilter(colId, undefined)} className={cn("h-8 w-full rounded-md text-xs font-medium text-muted-foreground hover:bg-muted hover:text-foreground", FOCUS)}>
              {labels.clearFilters}
            </button>
          </div>
        )}
      </>
    );
  };
  const filterCols: FilterCol[] = filterableCols.map((c) => {
    const f = st.filters[c.id];
    return { id: c.id, header: c.header, kind: filterKindOf(c) as FilterCol["kind"], summary: f && filterActive(f) ? filterSummary(c, f) : null };
  });

  const colMenuItems = (colId: string, anchor: HTMLElement): MenuItem[] => {
    const col = colMap.get(colId);
    if (!col) return [];
    const sk = st.sort.find((k) => k.id === colId);
    const pin = pinOf(col);
    const group = shown.filter((c) => pinOf(c) === pin);
    const gi = group.findIndex((c) => c.id === colId);
    const items: MenuItem[] = [];
    if (col.sortable !== false)
      items.push(
        { key: "asc", label: labels.sortAsc, icon: <ArrowUp />, hint: sk?.dir === "asc" ? "✓" : undefined, onSelect: () => setSort([{ id: colId, dir: "asc" }], col) },
        { key: "desc", label: labels.sortDesc, icon: <ArrowDown />, hint: sk?.dir === "desc" ? "✓" : undefined, onSelect: () => setSort([{ id: colId, dir: "desc" }], col) },
      );
    if (sk) items.push({ key: "nosort", label: labels.clearSort, icon: <X />, onSelect: () => setSort(st.sort.filter((k) => k.id !== colId), col) });
    if (filterKindOf(col) !== "none") items.push({ key: "sep0", separator: true }, { key: "filter", label: labels.filterColumn, icon: <ListFilter />, keepOpen: true, onSelect: () => setOverlay({ kind: "filter", anchor, colId }) });
    items.push({ key: "sep1", separator: true });
    if (pin !== "start") items.push({ key: "pins", label: labels.pinStart, icon: <Pin />, onSelect: () => setPin(colId, "start") });
    if (pin !== "end") items.push({ key: "pine", label: labels.pinEnd, icon: <Pin className="-scale-x-100" />, onSelect: () => setPin(colId, "end") });
    if (pin !== "none") items.push({ key: "unpin", label: labels.unpin, icon: <PinOff />, onSelect: () => setPin(colId, "none") });
    items.push(
      { key: "sep2", separator: true },
      { key: "ml", label: rtl ? labels.moveRight : labels.moveLeft, icon: <ChevronLeft className="rtl:rotate-180" />, disabled: gi <= 0, onSelect: () => moveBy(colId, -1) },
      { key: "mr", label: rtl ? labels.moveLeft : labels.moveRight, icon: <ChevronRight className="rtl:rotate-180" />, disabled: gi >= group.length - 1, onSelect: () => moveBy(colId, 1) },
      { key: "fit", label: labels.autoFit, icon: <MoveHorizontal />, onSelect: () => autoFit(col) },
      { key: "wide", label: labels.widen, icon: <ChevronsRight className="rtl:rotate-180" />, keepOpen: true, onSelect: () => setWidth(col, widthOf(col) + 40) },
      { key: "narrow", label: labels.narrow, icon: <ChevronsLeft className="rtl:rotate-180" />, keepOpen: true, onSelect: () => setWidth(col, widthOf(col) - 40) },
    );
    if (col.hideable !== false) items.push({ key: "sep3", separator: true }, { key: "hide", label: labels.hide, icon: <EyeOff />, onSelect: () => toggleHidden(colId) });
    return items;
  };

  const renderOverlay = () => {
    if (!overlay) return null;
    const { kind, anchor } = overlay;
    let node: ReactNode = null;
    let role: "dialog" | "menu" = "dialog";
    let label: string = kind;
    let width = 300;
    let align: "start" | "end" = "end";
    if (kind === "filters" || kind === "filter") {
      label = labels.filters;
      width = 320;
      align = kind === "filters" ? "start" : "end";
      node = <FiltersPanel key={overlay.colId ?? "all"} cols={filterCols} initialCol={overlay.colId ?? null} labels={labels} editor={editorFor} hasActive={activeCount > 0} onClearAll={clearFilters} />;
    } else if (kind === "columns") {
      label = labels.columns;
      node = (
        <ColumnsPanel
          items={orderedCols.map((c) => ({ id: c.id, header: c.header, shown: !st.hidden.includes(c.id), locked: c.hideable === false }))}
          labels={labels}
          onToggle={toggleHidden}
          onMove={(id, d) => {
            const i = orderedCols.findIndex((c) => c.id === id);
            const t = orderedCols[i + d];
            if (t) {
              moveRelative(id, t.id, d > 0);
              snd("tick", 0.6);
            }
          }}
          onShowAll={() => patch({ hidden: [] })}
          onReset={resetLayout}
        />
      );
    } else if (kind === "display") {
      label = labels.display;
      width = 296;
      node = (
        <div className="divide-y">
          <div className="space-y-2 p-3">
            <p className="text-xs font-medium text-muted-foreground">{labels.density}</p>
            <Segmented
              idPrefix={uid}
              label={labels.density}
              value={st.density}
              onChange={(d) => {
                patch({ density: d });
                snd("tick", d === "compact" ? 0.3 : d === "comfortable" ? 0.5 : 0.7);
              }}
              options={[
                { value: "compact", label: labels.compact },
                { value: "comfortable", label: labels.comfortable },
                { value: "spacious", label: labels.spacious },
              ]}
            />
          </div>
          <div className="space-y-1 p-3">
            <label className="flex min-h-9 items-center justify-between gap-3">
              <span>{labels.stripes}</span>
              <SwitchBtn label={labels.stripes} checked={st.zebra} onChange={(v) => (patch({ zebra: v }), snd(v ? "toggle-on" : "toggle-off"))} />
            </label>
            <label className="flex min-h-9 items-center justify-between gap-3">
              <span>{labels.infinite}</span>
              <SwitchBtn label={labels.infinite} checked={st.infinite} onChange={(v) => (patch({ infinite: v }), snd(v ? "toggle-on" : "toggle-off"))} />
            </label>
          </div>
          {groupable.length > 0 && (
            <div className="space-y-2 p-3">
              <label className="block space-y-1.5">
                <span className="text-xs font-medium text-muted-foreground">{labels.groupBy}</span>
                <select value={st.groupBy ?? ""} onChange={(e) => (patch({ groupBy: e.target.value || null }), snd("select"))} className={cn(FIELD_INPUT, "bg-card")}>
                  <option value="">{labels.none}</option>
                  {groupable.flatMap((id) => (colMap.has(id) ? [<option key={id} value={id}>{colMap.get(id)!.header}</option>] : []))}
                </select>
              </label>
              {groupCol && (
                <div className="flex gap-2">
                  <button type="button" onClick={expandAllGroups} className={cn(BTN, "h-8 flex-1 text-xs")}>
                    <ChevronsUpDown />
                    {labels.expandAll}
                  </button>
                  <button type="button" onClick={collapseAllGroups} className={cn(BTN, "h-8 flex-1 text-xs")}>
                    <ChevronsDownUp />
                    {labels.collapseAll}
                  </button>
                </div>
              )}
            </div>
          )}
          <div className="p-1.5">
            <button type="button" onClick={resetLayout} className={cn("flex h-9 w-full items-center gap-2 rounded-lg px-2.5 text-sm text-muted-foreground hover:bg-muted hover:text-foreground", FOCUS)}>
              <RotateCcw className="size-4" />
              {labels.resetLayout}
            </button>
          </div>
        </div>
      );
    } else if (kind === "views") {
      label = labels.views;
      width = 300;
      node = (
        <ViewsPanel
          views={views}
          activeId={activeViewId}
          labels={labels}
          onApply={(v) => {
            patch(v.state);
            snd("select");
            closeOverlay(true);
          }}
          onSave={(name) => {
            setViews((vs) => [...vs, { id: `v${Date.now().toString(36)}`, name, state: currentView }]);
            snd("success");
          }}
          onRename={(id, name) => setViews((vs) => vs.map((v) => (v.id === id ? { ...v, name } : v)))}
          onDelete={(id) => (setViews((vs) => vs.filter((v) => v.id !== id)), snd("delete"))}
          onDefault={(id) => (setViews((vs) => vs.map((v) => ({ ...v, isDefault: v.id === id ? !v.isDefault : false }))), snd("toggle-on"))}
        />
      );
    } else {
      role = "menu";
      width = 224;
      let items: MenuItem[] = [];
      if (kind === "export") {
        label = labels.export;
        items = [
          { key: "csv", label: labels.downloadCsv, icon: <Download />, hint: String(total), onSelect: downloadCsv },
          { key: "copy", label: labels.copySelected, icon: <Copy />, disabled: selCount === 0, hint: selCount ? String(selCount) : undefined, onSelect: () => copyRows(selectedRows) },
          { key: "print", label: labels.print, icon: <Printer />, onSelect: () => setPrinting(true) },
        ];
      } else if (kind === "col" && overlay.colId) {
        label = labels.columnMenu;
        width = 232;
        items = colMenuItems(overlay.colId, anchor);
      } else if (kind === "row") {
        label = labels.rowActions;
        const row = rows.find((r) => rid(r) === overlay.rowId);
        if (row) {
          items = [
            ...rowActionsFor(row).map((a) => ({ key: a.id, label: a.label, icon: a.icon, destructive: a.destructive, disabled: a.disabled, onSelect: () => (a.destructive && snd("delete"), a.onSelect(row)) })),
            ...(rowActionsFor(row).length ? [{ key: "sepr", separator: true as const }] : []),
            { key: "copyrow", label: labels.copyRow, icon: <Copy />, onSelect: () => copyRows([row]) },
          ];
        }
      } else if (kind === "sort") {
        label = labels.sort;
        items = base
          .filter((c) => c.sortable !== false)
          .map((c) => {
            const k = st.sort.find((s) => s.id === c.id);
            return { key: c.id, label: c.header, hint: k ? (k.dir === "asc" ? "↑" : "↓") : undefined, keepOpen: true, onSelect: () => cycleSort(c, false) };
          });
      }
      node = <MenuList items={items} onDone={closeOverlay} />;
    }
    return (
      <OverlayShell key={`${kind}:${overlay.colId ?? ""}:${overlay.rowId ?? ""}`} anchor={anchor} role={role} label={label} width={width} align={align} sheet={narrow && (kind === "filters" || kind === "filter")} bounds={rootRef.current} onClose={closeOverlay}>
        {node}
      </OverlayShell>
    );
  };

  /* ==========================================================================
     The component
     ========================================================================== */

  const tbLabel = (text: string, from: "@xl" | "@2xl" = "@2xl") => <span className={cn("hidden", from === "@xl" ? "@xl:inline" : "@2xl:inline")}>{text}</span>;
  const chipFor = (col: ColumnDef<T>, f: FilterValue) => (
    <motion.span key={col.id} layout initial={{ opacity: 0, scale: 0.85 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.85 }} transition={SPRING} className="inline-flex h-8 max-w-full items-center rounded-full border bg-card text-xs shadow-card">
      <button type="button" aria-haspopup="dialog" onClick={(e) => openOverlay("filter", e.currentTarget, { colId: col.id })} className={cn("flex h-full min-w-0 items-center gap-1 rounded-s-full ps-3 pe-1.5 hover:bg-muted", FOCUS)}>
        <span className="text-muted-foreground">{col.header}</span>
        <span className="truncate font-medium">{filterSummary(col, f)}</span>
      </button>
      <button type="button" aria-label={`${labels.clearFilters}: ${col.header}`} onClick={() => (setFilter(col.id, undefined), snd("close"))} className={cn("grid h-full w-8 shrink-0 place-items-center rounded-e-full text-muted-foreground hover:bg-muted hover:text-foreground", FOCUS)}>
        <X className="size-3.5" />
      </button>
    </motion.span>
  );
  const bannerKind = selectable && !loading && pageRows.length > 0 && total > pageRows.length ? (matchingAll ? "all" : pageAll ? "page" : null) : null;
  const showPager = !loading && !error && rows.length > 0 && total > 0;

  return (
    <div
      ref={rootRef}
      data-dg-root
      className={cn("@container relative isolate flex min-w-0 flex-col gap-3 text-sm text-foreground", className)}
      style={{ ["--dg-row" as string]: `${ROW_H[st.density]}px` } as CSSProperties}
    >
      <style>{`@keyframes dg-shimmer{from{transform:translateX(-100%)}to{transform:translateX(100%)}}@media print{body *{visibility:hidden!important}[data-dg-print],[data-dg-print] *{visibility:visible!important}[data-dg-print]{position:absolute!important;inset-inline-start:0!important;top:0!important;width:100%!important;border:0!important;box-shadow:none!important}[data-dg-print] .dg-scroll{max-height:none!important;overflow:visible!important}[data-dg-print] [role=columnheader],[data-dg-print] [role=gridcell],[data-dg-print] [role=row]{position:static!important}.dg-noprint{display:none!important}}`}</style>

      {/* toolbar */}
      <div className="dg-noprint flex flex-wrap items-center gap-2">
        <div className="relative min-w-44 flex-1 @xl:max-w-sm">
          <Search aria-hidden className="pointer-events-none absolute inset-y-0 start-3 my-auto size-4 text-muted-foreground" />
          <input
            ref={searchRef}
            role="searchbox"
            value={searchInput}
            aria-label={labels.searchLabel}
            placeholder={labels.searchPlaceholder}
            onChange={(e) => setSearchInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Escape" && searchInput) {
                e.stopPropagation();
                setSearchInput("");
              }
            }}
            className={cn(FIELD_INPUT, "ps-9 pe-9")}
          />
          {searchInput ? (
            <button type="button" aria-label={labels.clearSearch} onClick={() => (setSearchInput(""), searchRef.current?.focus())} className={cn(ICON_BTN, "absolute end-0.5 top-1/2 size-8 -translate-y-1/2")}>
              <X />
            </button>
          ) : (
            <kbd aria-hidden className="pointer-events-none absolute end-2.5 top-1/2 hidden -translate-y-1/2 rounded border bg-muted px-1.5 text-[11px] text-muted-foreground @xl:block">/</kbd>
          )}
        </div>
        <button type="button" aria-label={labels.filters} aria-haspopup="dialog" aria-expanded={overlay?.kind === "filters"} onClick={(e) => openOverlay("filters", e.currentTarget)} className={BTN}>
          <ListFilter />
          {tbLabel(labels.filters, "@xl")}
          <AnimatePresence initial={false}>
            {activeCount > 0 && (
              <motion.span key="n" initial={{ scale: 0 }} animate={{ scale: 1 }} exit={{ scale: 0 }} transition={SPRING} className="grid h-5 min-w-5 place-items-center rounded-full bg-primary px-1 text-[11px] font-semibold tabular-nums text-primary-foreground">
                {activeCount}
              </motion.span>
            )}
          </AnimatePresence>
        </button>
        {groupCol && (
          <span className="flex gap-1">
            <button type="button" aria-label={labels.expandAll} onClick={expandAllGroups} className={cn(BTN, "px-2.5")}>
              <ChevronsUpDown />
            </button>
            <button type="button" aria-label={labels.collapseAll} onClick={collapseAllGroups} className={cn(BTN, "px-2.5")}>
              <ChevronsDownUp />
            </button>
          </span>
        )}
        <span className="ms-auto flex flex-wrap items-center gap-2">
          {narrow && (
            <button type="button" aria-label={labels.sort} aria-haspopup="menu" onClick={(e) => openOverlay("sort", e.currentTarget)} className={BTN}>
              <ArrowUp />
              {tbLabel(labels.sort)}
            </button>
          )}
          <button type="button" aria-label={labels.columns} aria-haspopup="dialog" aria-expanded={overlay?.kind === "columns"} onClick={(e) => openOverlay("columns", e.currentTarget)} className={BTN}>
            <Columns3 />
            {tbLabel(labels.columns)}
          </button>
          <button type="button" aria-label={labels.display} aria-haspopup="dialog" aria-expanded={overlay?.kind === "display"} onClick={(e) => openOverlay("display", e.currentTarget)} className={BTN}>
            <SlidersHorizontal />
            {tbLabel(labels.display)}
          </button>
          <button type="button" aria-label={labels.views} aria-haspopup="dialog" aria-expanded={overlay?.kind === "views"} onClick={(e) => openOverlay("views", e.currentTarget)} className={BTN}>
            <Bookmark className={activeViewId ? "fill-primary/20 text-primary" : undefined} />
            {tbLabel(labels.views)}
          </button>
          <button type="button" aria-label={labels.export} aria-haspopup="menu" aria-expanded={overlay?.kind === "export"} onClick={(e) => openOverlay("export", e.currentTarget)} className={BTN}>
            <Download />
            {tbLabel(labels.export)}
          </button>
        </span>
      </div>

      {/* active filter chips */}
      <AnimatePresence initial={false}>
        {activeFilters.length > 0 && (
          <motion.div key="chips" initial={{ height: 0, opacity: 0 }} animate={{ height: "auto", opacity: 1 }} exit={{ height: 0, opacity: 0 }} transition={SPRING} className="dg-noprint -my-1 overflow-hidden">
            <div className="flex flex-wrap items-center gap-1.5 px-0.5 py-1">
              <AnimatePresence initial={false} mode="popLayout">
                {activeFilters.map(({ col, f }) => chipFor(col, f))}
              </AnimatePresence>
              <button type="button" onClick={clearFilters} className={cn("h-8 rounded-full px-2.5 text-xs font-medium text-muted-foreground hover:bg-muted hover:text-foreground", FOCUS)}>
                {labels.clearAll}
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* select-all-matching banner */}
      <AnimatePresence initial={false}>
        {bannerKind && (
          <motion.div key="banner" role="status" initial={{ height: 0, opacity: 0 }} animate={{ height: "auto", opacity: 1 }} exit={{ height: 0, opacity: 0 }} transition={SPRING} className="dg-noprint -my-1 overflow-hidden">
            <div className="flex flex-wrap items-center justify-center gap-x-3 gap-y-1 rounded-lg bg-accent px-3 py-2 text-center text-sm text-accent-foreground">
              <span>{bannerKind === "all" ? labels.allMatchingSelected(total) : labels.rowsOnPage(pageRows.length)}</span>
              <button type="button" onClick={bannerKind === "all" ? clearSelection : selectAllMatching} className={cn("rounded-md px-1.5 font-semibold underline underline-offset-2 hover:bg-background/60", FOCUS)}>
                {bannerKind === "all" ? labels.clearSelection : labels.selectAllMatching(total)}
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* the table or the cards */}
      <div data-dg-print={printing ? "" : undefined} className="relative overflow-hidden rounded-xl border bg-card shadow-card">
        {loading && <span role="status" className="sr-only">{labels.loading}</span>}
        {narrow ? renderCards() : renderTable()}
        {showPager && (
          <Pager
            labels={labels}
            total={total}
            all={rows.length}
            from={from + 1}
            to={to}
            pageNo={pageNo}
            pageCount={pageCount}
            pageSize={st.pageSize}
            sizes={pageSizeOptions}
            infinite={st.infinite}
            compact={narrow}
            onPage={(n) => {
              setPage(n);
              snd("tick", n / pageCount);
              scrollRef.current?.scrollTo({ top: 0 });
            }}
            onSize={(n) => (patch({ pageSize: n }), snd("select"))}
            onMore={() => (setPage(pageNo + 1), snd("tick", 0.6))}
          />
        )}
      </div>

      <AnimatePresence>{overlay && renderOverlay()}</AnimatePresence>

      {drag && (
        <>
          {drag.ix != null && <div aria-hidden className="pointer-events-none fixed z-50 w-0.5 rounded-full bg-primary shadow-[0_0_0_3px_color-mix(in_oklab,var(--primary),transparent_75%)]" style={{ left: drag.ix - 1, top: drag.top, height: drag.h }} />}
          <div aria-hidden className="pointer-events-none fixed z-50 flex items-center gap-1.5 rounded-lg border bg-popover px-2.5 py-1.5 text-xs font-medium shadow-raised" style={{ left: drag.x + 12, top: drag.y + 10 }}>
            <GripVertical className="size-3.5 text-muted-foreground" />
            {drag.label}
          </div>
        </>
      )}

      {/* bulk bar and toast ride the bottom edge of the viewport while the grid is on screen */}
      <div className="dg-noprint pointer-events-none sticky bottom-4 z-30 h-0">
        <div className="absolute inset-x-0 bottom-0 flex flex-col items-center gap-2 px-3">
          <AnimatePresence>
            {toast && (
              <motion.div key={toast.id} role="status" initial={{ opacity: 0, y: 12, scale: 0.96 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: 8, scale: 0.97, transition: { duration: 0.14 } }} transition={SPRING} className="pointer-events-auto flex max-w-full items-center gap-2 rounded-xl border bg-popover py-1.5 ps-4 pe-1.5 text-sm shadow-raised">
                <span className="truncate">{toast.message}</span>
                {toast.action && (
                  <button type="button" onClick={() => (toast.action!.run(), void 0)} className={cn("inline-flex h-8 items-center gap-1.5 rounded-lg px-2.5 font-medium text-primary hover:bg-muted", FOCUS)}>
                    {toast.action.label === labels.redo ? <Redo2 className="size-4" /> : <Undo2 className="size-4" />}
                    {toast.action.label}
                  </button>
                )}
                <button type="button" aria-label={labels.clearSearch} onClick={() => setToast(null)} className={cn(ICON_BTN, "size-8")}>
                  <X />
                </button>
              </motion.div>
            )}
          </AnimatePresence>
          <AnimatePresence>
            {selCount > 0 && (
              <motion.div key="bulk" role="toolbar" aria-label={labels.selectedCount(selCount)} initial={{ opacity: 0, y: 28, scale: 0.94 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: 20, scale: 0.96, transition: { duration: 0.14 } }} transition={{ type: "spring", stiffness: 420, damping: 30 }} className="pointer-events-auto flex max-w-full flex-wrap items-center gap-1 rounded-2xl border bg-popover p-1.5 shadow-raised">
                <span className="flex items-center gap-1.5 ps-3 pe-2 text-sm font-medium">
                  <RollingNumber value={selCount} format={(n) => String(Math.round(n))} className="min-w-4 text-end" />
                  <span className="text-muted-foreground">{labels.selectedCount(selCount).replace(/^\d+\s*/, "")}</span>
                </span>
                {(bulkActions ?? []).map((a) => (
                  <button
                    key={a.id}
                    type="button"
                    onClick={() => {
                      snd(a.destructive ? "delete" : "click");
                      a.onRun(selectedRows, { clear: clearSelection, updateRows: (fn) => commitRows(fn(rowsRef.current), { kind: "bulk" }) });
                    }}
                    className={cn("inline-flex h-10 items-center gap-1.5 rounded-xl px-3 text-sm font-medium transition-[background-color,transform] active:scale-95 hover:bg-muted [&_svg]:size-4", a.destructive && "text-destructive", FOCUS)}
                  >
                    {a.icon}
                    {a.label}
                  </button>
                ))}
                <button type="button" aria-label={labels.copySelected} onClick={() => copyRows(selectedRows)} className={cn(ICON_BTN, "size-10 rounded-xl")}>
                  <Copy />
                </button>
                <button type="button" aria-label={labels.clearSelection} onClick={() => (clearSelection(), snd("uncheck"))} className={cn(ICON_BTN, "size-10 rounded-xl")}>
                  <X />
                </button>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </div>

      <div aria-live="polite" role="status" className="sr-only">
        {live}
      </div>
    </div>
  );
}
