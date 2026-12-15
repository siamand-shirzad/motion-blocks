import { useCallback, useEffect, useMemo, useState } from "react";
import { BadgeCheck, Ban, CopyPlus, Eye, Trash2 } from "lucide-react";

import type { BlockMeta } from "@/gallery/types";
import { DataGrid, type BulkAction, type ColumnDef, type Density, type Option, type RowAction, type SavedView, type ViewState } from "@/blocks/data-grid";

export type { ColumnDef, DataGridProps, GridState, SavedView } from "@/blocks/data-grid";

export const meta: BlockMeta = {
  slug: "data-grid",
  title: "Data grid",
  category: "Data & charts",
  interaction: "Press",
  layout: "wide",
  description:
    "The full back-office table: multi-column sort, Persian-safe search with highlights, per-column filters, column hide/reorder/resize/pin, row selection with a bulk bar, inline editing with undo, grouping, totals, pages or load-more, saved views, CSV export, and a card layout in narrow containers.",
  controls: [
    { name: "dense", label: "Density", type: "select", options: ["Compact", "Comfortable", "Spacious"], default: "Comfortable" },
    { name: "stripes", label: "Striped rows", type: "boolean", default: false },
    { name: "showCost", label: "Show margin (sensitive)", type: "boolean", default: true },
    { name: "state", label: "State", type: "select", options: ["Ready", "Loading", "Empty", "Error"], default: "Ready" },
    { name: "groupBy", label: "Group by", type: "select", options: ["None", "Status", "Owner"], default: "None" },
    { name: "sound", label: "Sound", type: "boolean", default: true },
  ],
};

/* ---- deterministic sample data -------------------------------------------------------- */

type Status = "Draft" | "Issued" | "Paid" | "Overdue" | "Cancelled";
type Invoice = {
  id: string;
  number: string;
  customer: string;
  company: string;
  region: string;
  owner: string;
  status: Status;
  issued: string;
  due: string;
  amount: number;
  collected: number;
  margin: number;
  tags: string[];
  autoRemind: boolean;
  terms: string;
};

const OWNERS = ["Maya Chen", "Daniel Ortiz", "Priya Nair", "Tom Becker", "Lena Fischer"];
const FIRST = ["Ava", "Liam", "Noah", "Emma", "Olivia", "Lucas", "Mia", "Ethan", "Zoe", "Isla", "Leo", "Nora", "Omar", "Sofia", "Hugo", "Iris", "Kai", "Ruth", "Jonas", "Clara"];
const LAST = ["Walker", "Hughes", "Moreau", "Okafor", "Lindqvist", "Rossi", "Tanaka", "Silva", "Novak", "Haddad", "Kowalski", "Brandt", "Reyes", "Sato", "Dubois"];
const COMPANIES = ["Northwind Interiors", "Brightline Builders", "Cedar & Stone", "Harbor Drywall Co.", "Ridgeway Contracting", "Lumen Studio", "Atlas Ceilings", "Fieldstone Homes", "Oakmont Supply", "Pinecrest Renovations", "Summit Partitions", "Willow Creek Dev"];
const REGIONS = ["North", "South", "East", "West", "Central"];
const TAGS = ["Wholesale", "Retail", "Contract", "Rush", "Repeat", "Export", "Pickup"];
const TERMS = ["Net 14", "Net 30", "Net 45", "Due on receipt"];
const STATUS_OPTIONS: Option[] = [
  { value: "Draft", label: "Draft", tone: "neutral" },
  { value: "Issued", label: "Issued", tone: "info" },
  { value: "Paid", label: "Paid", tone: "success" },
  { value: "Overdue", label: "Overdue", tone: "danger" },
  { value: "Cancelled", label: "Cancelled", tone: "accent" },
];
const TODAY = "2026-12-01";
const EMPTY: Invoice[] = [];

function mulberry32(seed: number) {
  return () => {
    seed |= 0;
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function addDays(iso: string, n: number) {
  const d = new Date(`${iso}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

function makeInvoices(count: number): Invoice[] {
  const rnd = mulberry32(20261201);
  const pick = <V,>(list: V[]) => list[Math.floor(rnd() * list.length)];
  return Array.from({ length: count }, (_, i) => {
    const issued = addDays("2026-01-04", Math.floor(rnd() * 330));
    const termsText = pick(TERMS);
    const net = termsText === "Net 14" ? 14 : termsText === "Net 30" ? 30 : termsText === "Net 45" ? 45 : 0;
    const due = addDays(issued, net);
    const roll = rnd();
    let status: Status = roll < 0.07 ? "Draft" : roll < 0.12 ? "Cancelled" : roll < 0.62 ? "Paid" : "Issued";
    if (status === "Issued" && due < TODAY) status = "Overdue";
    if (status === "Draft" && issued < "2026-11-10") status = "Issued";
    const amount = Math.round((300 + Math.pow(rnd(), 2.2) * 24000) * 100) / 100;
    const collected = status === "Paid" ? 100 : status === "Draft" || status === "Cancelled" ? 0 : Math.floor(rnd() * 8) * 10;
    const tagCount = Math.floor(rnd() * 3);
    const tags = Array.from(new Set(Array.from({ length: tagCount }, () => pick(TAGS))));
    return {
      id: `inv-${i + 1}`,
      number: `INV-${String(2400 + i).padStart(5, "0")}`,
      customer: `${pick(FIRST)} ${pick(LAST)}`,
      company: pick(COMPANIES),
      region: pick(REGIONS),
      owner: pick(OWNERS),
      status,
      issued,
      due,
      amount,
      collected,
      margin: Math.round(amount * (0.12 + rnd() * 0.22) * 100) / 100,
      tags,
      autoRemind: rnd() > 0.45,
      terms: termsText,
    };
  });
}

const initials = (name: string) => name.split(" ").map((p) => p[0]).join("").slice(0, 2);
const money = (n: number) => new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" }).format(n);

/* ---- columns ---------------------------------------------------------------------------- */

const COLUMNS: ColumnDef<Invoice>[] = [
  { id: "number", header: "Invoice", accessor: (r) => r.number, width: 128, pin: "start", hideable: false, filter: "text", card: "title" },
  {
    id: "customer",
    header: "Customer",
    accessor: (r) => r.customer,
    width: 200,
    editable: { required: true, validate: (v) => (typeof v === "string" && v.trim().split(/\s+/).length < 2 ? "Enter a first and last name" : null) },
    aggregate: "count",
    cell: (r, { highlight }) => (
      <span data-fit className="flex min-w-0 items-center gap-2">
        <span aria-hidden className="grid size-6 shrink-0 place-items-center rounded-full bg-accent text-[10px] font-semibold text-accent-foreground">{initials(r.customer)}</span>
        <span className="truncate">{highlight(r.customer)}</span>
      </span>
    ),
  },
  { id: "company", header: "Company", accessor: (r) => r.company, width: 190, filter: "select", card: "detail" },
  { id: "status", header: "Status", type: "status", accessor: (r) => r.status, options: STATUS_OPTIONS, width: 132, editable: { editor: "status" } },
  { id: "issued", header: "Issued", type: "date", accessor: (r) => r.issued, width: 124, editable: { editor: "date", required: true } },
  { id: "due", header: "Due", type: "date", accessor: (r) => r.due, width: 124, editable: { editor: "date", required: true } },
  {
    id: "amount",
    header: "Amount",
    type: "money",
    accessor: (r) => r.amount,
    width: 144,
    aggregate: "sum",
    editable: { editor: "number", required: true, min: 1, max: 250000 },
  },
  { id: "collected", header: "Collected", type: "progress", accessor: (r) => r.collected, width: 160, aggregate: "avg", card: "detail" },
  { id: "owner", header: "Owner", accessor: (r) => r.owner, width: 150, filter: "select", editable: { editor: "select", options: OWNERS.map((o) => ({ value: o, label: o })) }, card: "detail" },
  { id: "tags", header: "Tags", type: "tag", accessor: (r) => r.tags, width: 178, card: "detail" },
  { id: "margin", header: "Margin", type: "money", accessor: (r) => r.margin, width: 130, aggregate: "sum", sensitive: true, card: "detail" },
  { id: "autoRemind", header: "Auto-remind", type: "boolean", accessor: (r) => r.autoRemind, width: 112, editable: true, card: "hide" },
  { id: "region", header: "Region", accessor: (r) => r.region, width: 110, filter: "select", defaultHidden: true, card: "detail" },
];

const DEFAULT_VIEW: ViewState = {
  sort: [],
  filters: {},
  hidden: COLUMNS.filter((c) => c.defaultHidden).map((c) => c.id),
  order: COLUMNS.map((c) => c.id),
  widths: {},
  pins: {},
  density: "comfortable",
  zebra: false,
  groupBy: null,
};
const VIEWS: SavedView[] = [
  { id: "v-overdue", name: "Overdue, largest first", state: { ...DEFAULT_VIEW, sort: [{ id: "amount", dir: "desc" }], filters: { status: { kind: "select", values: ["Overdue"] } } } },
  { id: "v-big", name: "Big open invoices", isDefault: false, state: { ...DEFAULT_VIEW, density: "compact", sort: [{ id: "due", dir: "asc" }], filters: { amount: { kind: "range", min: 10000 }, status: { kind: "select", values: ["Issued", "Overdue"] } } } },
];

/* ---- demo ---------------------------------------------------------------------------------- */

export default function Demo({ dense, stripes, showCost, state, groupBy, sound }: { dense: string; stripes: boolean; showCost: boolean; state: string; groupBy: string; sound: boolean }) {
  const [rows, setRows] = useState<Invoice[]>(() => makeInvoices(240));
  const [mode, setMode] = useState(state);
  useEffect(() => setMode(state), [state]);

  // "Loading" and "Error" are held states in the gallery; Retry reloads for a moment, then shows the rows.
  const retry = useCallback(() => {
    setMode("Loading");
    window.setTimeout(() => setMode("Ready"), 1100);
  }, []);

  const markPaid = useCallback((ids: Set<string>) => setRows((rs) => rs.map((r) => (ids.has(r.id) ? { ...r, status: "Paid" as const, collected: 100 } : r))), []);
  const rowActions = useCallback(
    (row: Invoice): RowAction<Invoice>[] => [
      { id: "view", label: "View invoice", icon: <Eye />, onSelect: () => undefined },
      {
        id: "dupe",
        label: "Duplicate",
        icon: <CopyPlus />,
        onSelect: (r) => setRows((rs) => [{ ...r, id: `${r.id}-copy-${rs.length}`, number: `${r.number}-C`, status: "Draft", collected: 0 }, ...rs]),
      },
      { id: "paid", label: "Mark as paid", icon: <BadgeCheck />, disabled: row.status === "Paid" || row.status === "Cancelled", onSelect: (r) => markPaid(new Set([r.id])) },
      { id: "cancel", label: "Cancel invoice", icon: <Ban />, disabled: row.status === "Cancelled", onSelect: (r) => setRows((rs) => rs.map((x) => (x.id === r.id ? { ...x, status: "Cancelled" } : x))) },
      { id: "delete", label: "Delete", icon: <Trash2 />, destructive: true, onSelect: (r) => setRows((rs) => rs.filter((x) => x.id !== r.id)) },
    ],
    [markPaid],
  );
  const bulkActions = useMemo<BulkAction<Invoice>[]>(
    () => [
      { id: "paid", label: "Mark paid", icon: <BadgeCheck />, onRun: (sel, api) => (markPaid(new Set(sel.map((r) => r.id))), api.clear()) },
      { id: "cancel", label: "Cancel", icon: <Ban />, onRun: (sel, api) => (api.updateRows((rs) => rs.map((r) => (sel.some((s) => s.id === r.id) ? { ...r, status: "Cancelled" as const } : r))), api.clear()) },
      { id: "delete", label: "Delete", icon: <Trash2 />, destructive: true, onRun: (sel, api) => (api.updateRows((rs) => rs.filter((r) => !sel.some((s) => s.id === r.id))), api.clear()) },
    ],
    [markPaid],
  );

  const expanded = useCallback(
    (r: Invoice) => (
      <div className="grid gap-x-8 gap-y-3 text-sm @lg:grid-cols-3">
        <div>
          <p className="text-xs text-muted-foreground">Billed to</p>
          <p className="font-medium">{r.company}</p>
          <p className="text-muted-foreground">{r.customer}, {r.region} region</p>
        </div>
        <div>
          <p className="text-xs text-muted-foreground">Terms</p>
          <p className="font-medium">{r.terms}</p>
          <p className="text-muted-foreground">Due {r.due}</p>
        </div>
        <div>
          <p className="text-xs text-muted-foreground">Balance</p>
          <p className="font-medium tabular-nums" dir="ltr">{money(r.amount * (1 - r.collected / 100))}</p>
          <p className="text-muted-foreground">{r.collected}% of {money(r.amount)} collected</p>
        </div>
      </div>
    ),
    [],
  );

  const density = dense.toLowerCase() as Density;
  return (
    <div className="w-full">
      <DataGrid<Invoice>
        rows={mode === "Empty" ? EMPTY : rows}
        columns={COLUMNS}
        onRowsChange={(next) => mode !== "Empty" && setRows(next)}
        rowActions={rowActions}
        bulkActions={bulkActions}
        renderExpanded={expanded}
        groupBy={groupBy === "Status" ? "status" : groupBy === "Owner" ? "owner" : null}
        groupable={["status", "owner", "company", "region"]}
        pageSizeOptions={[10, 25, 50, 100]}
        density={density}
        zebra={stripes}
        initialViews={VIEWS}
        persistKey="demo-invoices"
        loading={mode === "Loading"}
        error={mode === "Error" ? "The invoices service did not answer in time." : null}
        onRetry={retry}
        canSeeSensitive={showCost}
        sound={sound}
        maxHeight={460}
        currency="USD"
      />
      <p className="mt-3 text-xs text-muted-foreground">
        Try: shift-click headers to sort by two columns, press / to search, double-click Amount to edit then Ctrl+Z, drag a header to reorder. Switch the gallery to RTL and the pinned column, handles and menus mirror.
      </p>
    </div>
  );
}
