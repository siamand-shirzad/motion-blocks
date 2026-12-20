import { CATEGORIES, categoryRank, getCategory, isCategoryId, type CategoryId } from "./categories";
import { metas as rawMetas, demoLoaders } from "./generated-catalog";
import type { BlockMeta } from "./types";

// The catalog never lists blocks by hand. The generated manifest holds their
// metadata; demo code and raw source are loaded only when they are needed.
export const BLOCKS: BlockMeta[] = rawMetas
  .filter((meta) => Boolean(meta?.slug))
  .map((meta) => (isCategoryId(meta.category) ? meta : { ...meta, category: CATEGORIES[0].id }))
  .sort(
    (a, b) =>
      categoryRank(a.category) - categoryRank(b.category) ||
      a.title.localeCompare(b.title),
  );

// A crowded category is not one A–Z list. Related blocks share a row group.
// New blocks can set `section` in their meta; these patterns keep the existing
// catalog grouped without touching every file at once.
type GroupRule = { label: string; match: RegExp; order?: RegExp[] };

const WITHIN: Partial<Record<CategoryId, GroupRule[]>> = {
  "inputs-controls": [
    { label: "Text entry", match: /autocomplete|chat input|copy field|expanding search|floating label|format bar|one-time code|password reveal|tag input|upload dropzone/i },
    { label: "Pickers", match: /country wheel|date range|date reel|file wheel|magnet select|option wheel|picker|palette|status picker|seat map|sleep/i },
    { label: "Sliders & dials", match: /slider|gauge|humidity|range|tape|time scrubber|segment timer|slosh/i },
    { label: "Toggles", match: /liquid toggle|check key|vpn|like|escape/i },
    { label: "Actions", match: /confirm send|hold to delete|pay button|slide to confirm|sweep button|signature/i },
    { label: "Play", match: /coin|dice|emoji reactions|ink bloom|asset swap|path panel|peek rating|rolling counter|sound/i },
  ],
  "lists-gestures": [
    { label: "Tasks", match: /checklist|todo|roster|priority queue/i },
    { label: "Swipe & drag", match: /crumple|drag ball|dust delete|edge back|liquid arrange|slingshot|swipe deck|pull to refresh/i },
  ],
  "feedback-status": [
    { label: "Loaders", match: /loader|loading state|load cards|thinking|generate/i },
    { label: "Progress & meters", match: /progress|context meter|password strength|uptime|live vote/i },
    { label: "Notifications", match: /island|toast|feedback bar|form error|confirm|glide tip|activity stack/i },
    { label: "Celebration", match: /confetti|milestone badge|streak counter/i },
  ],
  "navigation-layout": [
    { label: "Sidebars & panels", match: /sidebar|resizable|resize frame|split view|icon bar|toolbar|dock/i },
    { label: "Tabs & menus", match: /tabs|tab bar|command|dropdown|accordion|faq|tree view|radial/i },
    { label: "Flow & actions", match: /carousel|orbit cards|progress tracker|stepper|share pill|liquid create/i },
  ],
  "data-charts": [
    { label: "Charts", match: /composed chart|market chart|price chart|stacked bars|race bars|pillars|radar|heart rate|expenses|odds/i },
    { label: "Flows", match: /blast radius|hub diagram|income flow|money flow|route covered|roadmap/i },
    { label: "Globes & time", match: /globe|line sphere|world clock/i },
    { label: "Tables", match: /data grid|sparkline table|comparison matrix/i },
  ],
  "media-players": [
    { label: "Players", match: /cover player|goo record|listen|music island|step player|vinyl player|piano/i },
    { label: "Images & stories", match: /album shelf|aspect|image compare|image gen|image shimmer|image trail|stories/i },
    { label: "Voice & editing", match: /huddle|voice chat|voice note|scrubber|wave trim|wake slider/i },
  ],
  "text-effects": [
    { label: "Reveals", match: /ascii wake|code reveal|falling text|flap board|foggy word|heat word|shimmer text|text blur|text fade|text rise/i },
    { label: "Physics", match: /dot swarm|gravity tags|magnetic|metaballs|particles|smudge/i },
    { label: "Cursor & ambient", match: /eye tracker|selection actions|glass bubble|page ripple/i },
  ],
  "cards-surfaces": [
    { label: "Cards", match: /avatar group|billing card|card fan|card stack|card swap|dot cards|profile card|tilt/i },
    { label: "Surfaces", match: /access request|action node|connect sources|image accordion|spec inspector|progressive blur|skeleton morph|private balance|price flow|grip note/i },
    { label: "Paper & depth", match: /edge light|folder|folding bill|genie|light|page peel|standing calendar|ticket/i },
  ],
  "ios-liquid-glass": [
    { label: "Glass", match: /glass/i },
    { label: "Sheets & menus", match: /action sheet|alert dialog|bottom sheet|context menu|notification stack|page stack|swipe actions/i },
    { label: "Controls", match: /control center|ios picker|ios stepper|volume hud|large title/i },
    { label: "Motion", match: /app jiggle|fluid hover|rubber list|spring detent/i },
  ],
  "steppers-morphing": [
    { label: "Morph", match: /morph/i },
    { label: "Steppers", match: /stepper|invoice steps|timeline/i },
  ],
  // App components follow the job, and `order` is the sequence inside that job.
  "app-components": [
    { label: "Navigation", match: /sidebar|tab shell|command menu|segmented/i, order: [/app sidebar/i, /command menu/i, /sidebar layouts/i, /segmented/i, /tab shell/i] },
    { label: "Tasks", match: /task table|todo list|task checklist|triage inbox|work timer/i, order: [/task table/i, /todo list/i, /task checklist/i, /triage/i, /work timer/i] },
    { label: "Boards", match: /kanban|sales flow|workflow strip|swipe row/i, order: [/kanban/i, /workflow strip/i, /sales flow/i, /swipe row/i] },
    { label: "Schedule", match: /date|calendar|agenda|week planner/i, order: [/month calendar/i, /date range/i, /week planner/i, /date picker/i, /day agenda/i] },
    { label: "People", match: /assignee|entity|customer categor|online strip|workload|avatar/i, order: [/assignee/i, /entity/i, /customer categor/i, /workload/i, /online strip/i, /avatar/i] },
    { label: "Messages", match: /chat|voice message|notification|announcement/i, order: [/chat thread/i, /chat poll/i, /chat gallery/i, /voice message/i, /notification bell/i, /notification dropdown/i, /announcement/i] },
    { label: "Tables", match: /data table|expand table|expandable invoices|line items/i, order: [/data table/i, /expand/i, /line items/i] },
    { label: "Money", match: /invoice paper|cheque|payment|aging|document total|receivables|profit table/i, order: [/invoice paper/i, /document total/i, /payment/i, /receivables/i, /aging/i, /cheque board/i, /cheque timeline/i, /profit/i] },
    { label: "Stock", match: /count sheet|stock level|warehouse stock|reorder planner/i, order: [/count sheet/i, /stock level/i, /warehouse/i, /reorder/i] },
    { label: "Metrics", match: /heatmap|area chart|pipeline|leaderboard|stat card|status badge/i, order: [/stat card/i, /status badge/i, /area chart/i, /pipeline/i, /leaderboard/i, /heatmap/i] },
    { label: "Controls", match: /theme picker|number input|form dialog|shortcut recorder/i, order: [/number input/i, /form dialog/i, /shortcut recorder/i, /theme picker/i] },
  ],
  "whiteboard-diagrams": [
    { label: "Sketching", match: /drawing pad|vector pen|bezier editor|image annotator/i },
    { label: "Diagrams", match: /flowchart|diagram nodes|mind map|org chart|node editor|whiteboard/i },
  ],
  "app-screens": [
    { label: "Dashboards", match: /analytics|sales dashboard|warehouse ops|support desk/i },
    { label: "Settings", match: /settings|profile/i },
    { label: "Auth", match: /sign in|sign up|reset password|verify code/i },
    { label: "Onboarding", match: /onboarding|welcome tour|paywall/i },
    { label: "System", match: /command search|empty states|error pages|notifications centre/i },
  ],
  "ai-interfaces": [
    { label: "Chat", match: /agent ask|agent avatar|agent screen|chat panel|prompt bar|streaming text|tool chips|selection actions|code block/i },
    { label: "Agents & tasks", match: /automation sentence|task plan|task rows|thinking trace|loading state/i },
    { label: "Cards", match: /approval card|expired approval|context cards|insight cards|recommendation card|credential setup/i },
    { label: "Tables & data", match: /diff table|filter table|records table|finetune inspector/i },
    { label: "Navigation", match: /sidebar nav|command search|flowchart canvas|model switcher/i },
  ],
};

export type Chunk = { label: string | null; items: BlockMeta[] };

function hayOf(meta: BlockMeta) {
  return `${meta.title} ${meta.slug.replace(/-/g, " ")} ${meta.section ?? ""}`;
}

/** Group the blocks of a category into ordered sections. */
export function chunksFor(category: CategoryId, items: BlockMeta[]): Chunk[] {
  const rules = WITHIN[category] ?? [];
  const hasExplicitSections = items.some((item) => Boolean(item.section));
  if (!rules.length && !hasExplicitSections) return [{ label: null, items }];

  const buckets: { label: string; order?: RegExp[]; items: BlockMeta[] }[] = rules.map((rule) => ({
    label: rule.label,
    order: rule.order,
    items: [],
  }));
  const extra = new Map<string, { label: string; items: BlockMeta[] }>();
  const rest: BlockMeta[] = [];

  for (const item of items) {
    if (item.section) {
      const ruleIndex = rules.findIndex((rule) => rule.label === item.section);
      if (ruleIndex !== -1) {
        buckets[ruleIndex]!.items.push(item);
      } else {
        const bucket = extra.get(item.section) ?? { label: item.section, items: [] };
        bucket.items.push(item);
        extra.set(item.section, bucket);
      }
      continue;
    }
    const ruleIndex = rules.findIndex((rule) => rule.match.test(hayOf(item)));
    if (ruleIndex === -1) rest.push(item);
    else buckets[ruleIndex]!.items.push(item);
  }

  const rank = (order: RegExp[] | undefined, item: BlockMeta) => {
    if (!order) return 0;
    const index = order.findIndex((rule) => rule.test(hayOf(item)));
    return index === -1 ? order.length : index;
  };
  for (const bucket of buckets) {
    bucket.items.sort(
      (a, b) => rank(bucket.order, a) - rank(bucket.order, b) || a.title.localeCompare(b.title),
    );
  }

  const chunks: Chunk[] = buckets
    .filter((bucket) => bucket.items.length > 0)
    .map(({ label, items: bucketItems }) => ({ label, items: bucketItems }));
  for (const bucket of extra.values()) {
    bucket.items.sort((a, b) => a.title.localeCompare(b.title));
    chunks.push(bucket);
  }
  if (rest.length) chunks.push({ label: "More", items: rest });
  return chunks;
}

/** The order a person meets the blocks: category, then job, then sequence inside that job. */
export const READING: BlockMeta[] = CATEGORIES.flatMap((category) =>
  chunksFor(
    category.id,
    BLOCKS.filter((meta) => meta.category === category.id),
  ).flatMap((chunk) => chunk.items),
);

export function blocksInCategory(category: CategoryId) {
  return BLOCKS.filter((meta) => meta.category === category);
}

export function titleOf(slug: string) {
  return BLOCKS.find((meta) => meta.slug === slug)?.title ?? slug;
}

export function metaFor(slug: string) {
  return BLOCKS.find((meta) => meta.slug === slug);
}

/** Category counts for whatever scope and search are active, before the category filter. */
export function countByCategory(items: BlockMeta[]) {
  const counts = new Map<CategoryId, number>(CATEGORIES.map((category) => [category.id, 0]));
  for (const item of items) counts.set(item.category, (counts.get(item.category) ?? 0) + 1);
  return counts;
}

/** The searchable text of a block, including a visitor's private note. */
export function searchText(meta: BlockMeta, note?: string) {
  return [
    meta.title,
    meta.description,
    meta.interaction,
    meta.slug.replace(/-/g, " "),
    getCategory(meta.category).label,
    ...(meta.tags ?? []),
    note ?? "",
  ]
    .join(" ")
    .toLowerCase();
}

const lazyCache = new Map<string, ReturnType<typeof makeLazy>>();

function makeLazy(slug: string) {
  const loader = demoLoaders[slug];
  if (!loader) return null;
  return loader;
}

/** Load a demo's code on demand. The metadata is always available; the component is not. */
export function demoLoader(slug: string) {
  if (!lazyCache.has(slug)) lazyCache.set(slug, makeLazy(slug));
  return lazyCache.get(slug) ?? null;
}
